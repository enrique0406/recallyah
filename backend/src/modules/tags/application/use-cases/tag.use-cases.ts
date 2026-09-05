import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import {
  ITEM_REPOSITORY,
  type ItemRepository,
} from '../../../items/domain/item.repository.port';
import { RecalcPetPointsUseCase } from '../../../pet/application/use-cases/pet.use-cases';
import { TAG_REPOSITORY, type TagRepository } from '../../domain/tag.repository.port';
import { STORE_REPOSITORY, type StoreRepository } from '../../../store/domain/store.repository.port';
import { canUseColor, canUseSkin } from '../../../../core/domain/tag-catalog';
import {
  MAX_TAGS_FREE,
  MAX_TAGS_PRO,
  normalizeTagName,
  type CreateTagData,
  type TagEntity,
} from '../../domain/tag.entity';

// Errores tipados: el store del frontend los mapea por `code` (empty / exists /
// cap / color-taken) en vez de leer texto.
export type TagErrorCode =
  | 'empty'
  | 'exists'
  | 'cap'
  | 'color-taken'
  | 'color-locked'
  | 'skin-locked';

const TAG_ERROR_MESSAGES: Record<TagErrorCode, string> = {
  empty: 'El nombre de la etiqueta no puede estar vacío',
  exists: 'Ya existe una etiqueta con ese nombre',
  cap: `Llegaste al máximo de ${MAX_TAGS_FREE} etiquetas del plan gratis`,
  'color-taken': 'Ese color ya lo usa otra etiqueta',
  'color-locked': 'Ese color todavía no es tuyo. Conseguilo en la tienda.',
  'skin-locked': 'Ese skin todavía no es tuyo. Conseguilo en la tienda.',
};

// Lanza un error HTTP con cuerpo { code, message } (legible por máquina), no un
// 500 feo. 'empty' es 400; el resto son conflictos (409).
function throwTagError(code: TagErrorCode, message = TAG_ERROR_MESSAGES[code]): never {
  const body = { code, message };
  if (code === 'empty') throw new BadRequestException(body);
  throw new ConflictException(body);
}

// Traduce el choque de UNIQUE de Prisma (P2002) al code correcto: el constraint
// de color (tags_userId_color_key) → 'color-taken'; el de nombre → 'exists'.
function mapUniqueViolation(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    const target = e.meta?.target;
    const fields = Array.isArray(target) ? target.join(',') : String(target ?? '');
    throwTagError(fields.includes('color') ? 'color-taken' : 'exists');
  }
  throw e;
}

// Verifica que el color sea usable por este usuario.
//
// ⚠️ ESTO ES UNA DEFENSA, NO UNA VALIDACIÓN DE FORMA. El color viaja DESDE el
// cliente tanto al crear como al recolorear, así que sin este chequeo cualquiera
// se queda un color de paquete mandando el hex a mano — no hace falta ni salir
// de la consola del navegador.
//
// Un hex que no esté en el catálogo se acepta: hay tags viejos con colores que
// ya no figuran en la lista, y bloquearlos rompería cuentas que hoy funcionan.
// El regex del DTO ya garantiza que sea un color válido.
async function assertColorUnlocked(
  store: StoreRepository,
  userId: string,
  color: string,
): Promise<void> {
  const owned = await store.ownedSkus(userId);
  if (!canUseColor(color, owned)) throwTagError('color-locked');
}

@Injectable()
export class CreateTagUseCase {
  constructor(
    @Inject(TAG_REPOSITORY) private readonly repo: TagRepository,
    @Inject(STORE_REPOSITORY) private readonly store: StoreRepository,
    private readonly prisma: PrismaService,
  ) {}

  async execute(userId: string, data: CreateTagData): Promise<TagEntity> {
    const name = normalizeTagName(data.name);
    if (!name) throwTagError('empty');

    await assertColorUnlocked(this.store, userId, data.color);

    // TOPE por plan (regla de negocio, no schema): contar antes de insertar.
    // Mismo criterio que los items: consulta puntual de isPro solo al crear.
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { isPro: true },
    });
    const cap = user?.isPro ? MAX_TAGS_PRO : MAX_TAGS_FREE;
    const count = await this.repo.countByUser(userId);
    if (count >= cap) {
      throwTagError(
        'cap',
        user?.isPro
          ? `Llegaste al máximo de ${MAX_TAGS_PRO} etiquetas.`
          : `Llegaste al máximo de ${MAX_TAGS_FREE} etiquetas del plan gratis. Con Pro tenés hasta ${MAX_TAGS_PRO}.`,
      );
    }

    // Unicidad (nombre y color) la FUERZA la DB; capturamos el constraint y
    // devolvemos un code limpio en vez de un 500.
    try {
      return await this.repo.create(userId, { id: data.id, name, color: data.color });
    } catch (e) {
      mapUniqueViolation(e);
    }
  }
}

@Injectable()
export class UpdateTagColorUseCase {
  constructor(
    @Inject(TAG_REPOSITORY) private readonly repo: TagRepository,
    @Inject(STORE_REPOSITORY) private readonly store: StoreRepository,
  ) {}

  async execute(userId: string, id: string, color: string): Promise<TagEntity> {
    await assertColorUnlocked(this.store, userId, color);
    try {
      return await this.repo.updateColor(userId, id, color);
    } catch (e) {
      mapUniqueViolation(e); // color ya tomado por otro tag → 'color-taken'
    }
  }
}

// Equipar / des-equipar un skin a una etiqueta. Defensa igual que el color: el
// skinId viaja del cliente, así que se valida posesión (comprado en la tienda).
// skinId null = des-equipar (siempre permitido).
@Injectable()
export class UpdateTagSkinUseCase {
  constructor(
    @Inject(TAG_REPOSITORY) private readonly repo: TagRepository,
    @Inject(STORE_REPOSITORY) private readonly store: StoreRepository,
  ) {}

  async execute(userId: string, id: string, skinId: string | null): Promise<TagEntity> {
    const owned = await this.store.ownedSkus(userId);
    if (!canUseSkin(skinId, owned)) throwTagError('skin-locked');
    return this.repo.updateSkin(userId, id, skinId);
  }
}

@Injectable()
export class DeleteTagUseCase {
  constructor(
    @Inject(TAG_REPOSITORY) private readonly repo: TagRepository,
    @Inject(ITEM_REPOSITORY) private readonly items: ItemRepository,
    private readonly recalcPoints: RecalcPetPointsUseCase,
  ) {}

  // Borra el tag. Por defecto (withItems=false) el ON DELETE CASCADE solo limpia
  // item_tags: el tag se despega de sus eventos y LOS EVENTOS SIGUEN VIVOS.
  //
  // Con withItems=true se borran (tombstone, ver DeleteItemUseCase/schema) TAMBIÉN
  // los eventos que lo tenían. La confirmación ("#gym está en N eventos") la
  // maneja el cliente; acá solo se ejecuta lo que pidió.
  async execute(userId: string, id: string, withItems = false): Promise<void> {
    if (withItems) {
      const itemIds = await this.items.findIdsByTag(userId, id);
      for (const itemId of itemIds) await this.items.delete(userId, itemId);
      // Antes faltaba: dejaba `PetState.puntos` sin recalcular tras borrar items
      // por esta vía (a diferencia de DeleteItemUseCase, que sí lo hace). Con el
      // tombstone esto ya no debería cambiar el total, pero se llama igual por
      // las mismas razones (auto-reparable, barato).
      await this.recalcPoints.execute(userId);
    }
    return this.repo.delete(userId, id);
  }
}

@Injectable()
export class ListTagsUseCase {
  constructor(@Inject(TAG_REPOSITORY) private readonly repo: TagRepository) {}

  execute(userId: string): Promise<TagEntity[]> {
    return this.repo.findAllByUser(userId);
  }
}
