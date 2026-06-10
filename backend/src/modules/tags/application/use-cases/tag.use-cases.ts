import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TAG_REPOSITORY, type TagRepository } from '../../domain/tag.repository.port';
import {
  MAX_TAGS_FREE,
  normalizeTagName,
  type CreateTagData,
  type TagEntity,
} from '../../domain/tag.entity';

// Errores tipados: el store del frontend los mapea por `code` (empty / exists /
// cap / color-taken) en vez de leer texto.
export type TagErrorCode = 'empty' | 'exists' | 'cap' | 'color-taken';

const TAG_ERROR_MESSAGES: Record<TagErrorCode, string> = {
  empty: 'El nombre de la etiqueta no puede estar vacío',
  exists: 'Ya existe una etiqueta con ese nombre',
  cap: 'Llegaste al máximo de 5 etiquetas del plan gratis',
  'color-taken': 'Ese color ya lo usa otra etiqueta',
};

// Lanza un error HTTP con cuerpo { code, message } (legible por máquina), no un
// 500 feo. 'empty' es 400; el resto son conflictos (409).
function throwTagError(code: TagErrorCode): never {
  const body = { code, message: TAG_ERROR_MESSAGES[code] };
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

@Injectable()
export class CreateTagUseCase {
  constructor(@Inject(TAG_REPOSITORY) private readonly repo: TagRepository) {}

  async execute(userId: string, data: CreateTagData): Promise<TagEntity> {
    const name = normalizeTagName(data.name);
    if (!name) throwTagError('empty');

    // TOPE de 5 (regla de negocio, no schema): contar antes de insertar.
    const count = await this.repo.countByUser(userId);
    if (count >= MAX_TAGS_FREE) throwTagError('cap');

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
  constructor(@Inject(TAG_REPOSITORY) private readonly repo: TagRepository) {}

  async execute(userId: string, id: string, color: string): Promise<TagEntity> {
    try {
      return await this.repo.updateColor(userId, id, color);
    } catch (e) {
      mapUniqueViolation(e); // color ya tomado por otro tag → 'color-taken'
    }
  }
}

@Injectable()
export class DeleteTagUseCase {
  constructor(@Inject(TAG_REPOSITORY) private readonly repo: TagRepository) {}

  // Borra el tag; el ON DELETE CASCADE limpia item_tags = lo quita de TODOS los
  // eventos. La confirmación "#gym está en N eventos" la maneja el frontend.
  execute(userId: string, id: string): Promise<void> {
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
