import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OAuth2Client } from 'google-auth-library';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import * as bcrypt from 'bcryptjs';
import type { User, Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { EmailService } from '../../../email/email.service';
import { PlanService } from '../../billing/application/plan.service';
import { LoginBackoffService } from './login-backoff.service';
import {
  parseOnboardingProfile,
  type OnboardingProfile,
} from './onboarding-profile';

export type { OnboardingProfile } from './onboarding-profile';

// Coste de bcrypt. 12 rondas es el mínimo recomendado para 2026 (más lento de
// forzar por fuerza bruta sin penalizar de forma perceptible el login).
const BCRYPT_ROUNDS = 12;

// Personaje (VOZ de las notificaciones del gecko) asignado al azar al registrarse.
const NOTIF_CHARACTERS = ['blue', 'purple', 'green', 'pink', 'yellow'] as const;
function randomCharacterId(): string {
  return NOTIF_CHARACTERS[Math.floor(Math.random() * NOTIF_CHARACTERS.length)];
}

// Claims de los tokens de un solo propósito (reset / verificación de correo).
interface PurposeToken {
  sub: string;
  purpose: 'pwd-reset' | 'email-verify';
  tv?: number;
  email?: string;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string | null;
  emailVerified: boolean;
  isPro: boolean;
  aiConsent: boolean;
  locale: string;
  onboardingProfile: OnboardingProfile | null;
  onboardingCompletado: boolean;
  /** Contraseña inventada por Recallyah (alta de gym): hay que cambiarla antes de entrar. */
  mustChangePassword: boolean;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

// Auth nativo: el backend es la autoridad de identidad. Email+contraseña con
// bcrypt y Google vía verificación del ID token. En todos los casos emite un
// JWT propio que el controller mete en una cookie httpOnly.
// Techo de la verificación del id_token contra Google (ver el constructor).
const GOOGLE_TIMEOUT_MS = 10_000;

// Llaves públicas de Apple para verificar el identityToken de "Iniciar sesión
// con Apple" (jose las cachea y las rota solo).
const APPLE_ISSUER = 'https://appleid.apple.com';
const APPLE_JWKS = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'));

/** Lista separada por comas de una variable de entorno (vacíos fuera). */
const listOf = (v: string | undefined) => (v ?? '').split(',').map((x) => x.trim()).filter(Boolean);

@Injectable()
export class AuthService {
  private readonly logger = new Logger('Auth');
  private readonly googleClientId: string;
  /** Todos los client IDs válidos de Google (web + Android + iOS). */
  private readonly googleAudiences: string[];
  /** Audiencias válidas de Apple: bundle id de la app (y Service ID de la web). */
  private readonly appleAudiences: string[];
  private readonly google: OAuth2Client;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly email: EmailService,
    private readonly plan: PlanService,
    private readonly backoff: LoginBackoffService,
  ) {
    this.googleClientId = this.config.get<string>('GOOGLE_CLIENT_ID') ?? '';
    // Cada plataforma tiene su client ID (web, Android, iOS); el token que manda
    // la app trae el suyo como audiencia. GOOGLE_CLIENT_IDS los suma al de la web.
    this.googleAudiences = [...new Set([this.googleClientId, ...listOf(this.config.get<string>('GOOGLE_CLIENT_IDS'))].filter(Boolean))];
    this.appleAudiences = listOf(this.config.get<string>('APPLE_AUDIENCES') ?? 'com.recallyah.app');
    // `verifyIdToken` sale a la red (baja los certificados públicos de Google), y
    // sin timeout esa llamada puede quedar colgada ocupando el proceso. La lib no
    // usa `fetch`, así que el techo va por gaxios (su transporte), donde sí aborta
    // el socket de verdad. Hoy Google login está apagado (GOOGLE_CLIENT_ID vacío);
    // esto lo deja protegido para cuando se encienda.
    this.google = new OAuth2Client({
      clientId: this.googleClientId,
      transporterOptions: { timeout: GOOGLE_TIMEOUT_MS },
    });
  }

  async register(email: string, password: string, name?: string): Promise<AuthResult> {
    const e = this.normalizeEmail(email);
    const existing = await this.prisma.user.findUnique({ where: { email: e } });
    if (existing) throw new ConflictException('Ya existe una cuenta con ese correo.');

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await this.prisma.user.create({
      data: { email: e, passwordHash, name: name?.trim() || null, characterId: randomCharacterId() },
    });

    // Correos best-effort: no bloquean ni revierten el alta si Brevo falla.
    void this.sendWelcomeEmail(user).catch((err) =>
      this.logger.warn(`No se envió el correo de bienvenida a ${user.email}: ${err}`),
    );
    void this.sendVerificationEmail(user).catch((err) =>
      this.logger.warn(`No se envió la verificación a ${user.email}: ${err}`),
    );

    return this.result(user);
  }

  // --- Correos transaccionales de auth -------------------------------------

  async sendWelcomeEmail(user: User): Promise<void> {
    await this.email.sendTemplate('welcome', user.email, {
      NOMBRE: user.name?.trim() ?? '',
      APP_URL: this.appUrl(),
    });
  }

  // Verificación de correo: token de 24h. El enlace abre el front, que postea
  // el token a POST /auth/verify-email.
  async sendVerificationEmail(user: User): Promise<void> {
    const token = this.jwt.sign(
      { sub: user.id, purpose: 'email-verify', email: user.email },
      { expiresIn: '24h' },
    );
    const verifyUrl = `${this.appUrl()}/verificar-correo?token=${encodeURIComponent(token)}`;
    await this.email.sendTemplate('verify-email', user.email, {
      NOMBRE: user.name?.trim() ?? '',
      VERIFY_URL: verifyUrl,
    });
  }

  async verifyEmail(token: string): Promise<void> {
    const payload = this.verifyPurposeToken(token, 'email-verify');
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.email !== payload.email) {
      throw new BadRequestException('El enlace de verificación no es válido.');
    }
    if (user.emailVerified) return; // idempotente: ya verificado
    await this.prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true, emailVerifiedAt: new Date() },
    });
  }

  // Reenvía el correo de verificación al usuario autenticado. Idempotente: si ya
  // está verificado no manda nada. Best-effort: no revienta si Brevo falla.
  async resendVerification(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.emailVerified) return;
    await this.sendVerificationEmail(user);
  }

  // --- Restablecer contraseña ----------------------------------------------

  // Genera el token de reset (1h) y manda el correo. No revela si el correo
  // existe (anti-enumeración): siempre se responde igual desde el controller.
  async requestPasswordReset(email: string): Promise<void> {
    const e = this.normalizeEmail(email);
    const user = await this.prisma.user.findUnique({ where: { email: e } });
    // Sin contraseña pero con correo verificado (entró con Google/Apple, o se le
    // borró la clave al ligar) → también puede crearse una por este enlace.
    if (!user || (!user.passwordHash && !user.emailVerified)) return;
    const token = this.jwt.sign(
      { sub: user.id, purpose: 'pwd-reset', tv: user.tokenVersion },
      { expiresIn: '1h' },
    );
    const resetUrl = `${this.appUrl()}/restablecer-contrasena?token=${encodeURIComponent(token)}`;
    await this.email.sendTemplate('reset-password', user.email, {
      NOMBRE: user.name?.trim() ?? '',
      RESET_URL: resetUrl,
    });
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const payload = this.verifyPurposeToken(token, 'pwd-reset');
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw new BadRequestException('El enlace de restablecimiento no es válido.');
    // tokenVersion debe coincidir: si cambió (otro reset o "cerrar sesiones"),
    // el enlace ya no sirve. Esto da uso único.
    if ((payload.tv ?? 0) !== user.tokenVersion) {
      throw new BadRequestException('El enlace ya fue usado o expiró. Pedí uno nuevo.');
    }
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    // Sube tokenVersion: invalida ESTE token (un solo uso) y cierra las demás
    // sesiones por seguridad.
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, tokenVersion: { increment: 1 }, mustChangePassword: false },
    });
  }

  // Cambia la contraseña del usuario autenticado. Exige la actual. Rota
  // tokenVersion (cierra las demás sesiones) y re-firma para ESTE dispositivo,
  // igual que revokeOtherSessions, así el que cambió la clave sigue adentro.
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<{ token: string }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.passwordHash) {
      // Cuentas solo-Google no tienen contraseña que cambiar.
      throw new BadRequestException('Tu cuenta no usa contraseña.');
    }
    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) throw new UnauthorizedException('La contraseña actual no es correcta.');
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, tokenVersion: { increment: 1 }, mustChangePassword: false },
    });
    return { token: this.sign(updated) };
  }

  // Verifica firma + expiración + propósito de un token de un solo uso.
  private verifyPurposeToken(token: string, purpose: PurposeToken['purpose']): PurposeToken {
    let payload: PurposeToken;
    try {
      payload = this.jwt.verify<PurposeToken>(token);
    } catch {
      throw new BadRequestException('El enlace expiró o no es válido.');
    }
    if (payload.purpose !== purpose) {
      throw new BadRequestException('El enlace no es válido.');
    }
    return payload;
  }

  private appUrl(): string {
    return (this.config.get<string>('APP_URL') ?? 'http://localhost:5173').replace(/\/+$/, '');
  }

  // El login es el endpoint más atacable: es el único que le dice a un extraño si
  // acertó. El rate limit por IP no frena un ataque distribuido (una prueba por IP),
  // así que el freno de verdad es el backoff por CORREO — el dato que el atacante no
  // puede rotar mientras ataca ESA cuenta.
  //
  // El chequeo va ANTES de bcrypt a propósito: con 12 rondas, cada intento cuesta
  // ~250ms de CPU. Verificar primero convierte un DoS de CPU barato en un Map lookup.
  async login(email: string, password: string, ctx?: { ip: string; userAgent: string }): Promise<AuthResult> {
    const e = this.normalizeEmail(email);
    this.backoff.assertPuedeIntentar(e);

    const user = await this.prisma.user.findUnique({ where: { email: e } });
    if (!user?.passwordHash) {
      // También cuenta como fallo: si no, probar correos INEXISTENTES sería gratis
      // y quedaría un canal para enumerar cuentas midiendo el tiempo de respuesta.
      this.backoff.registrarFallo(e);
      throw new UnauthorizedException('Correo o contraseña incorrectos.');
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      this.backoff.registrarFallo(e);
      throw new UnauthorizedException('Correo o contraseña incorrectos.');
    }

    this.backoff.registrarExito(e);
    this.avisarSiEsAdmin(user.email, ctx);
    return this.result(user);
  }

  // Si la cuenta tiene CUALQUIER rol de admin (dueño, billing o encargado regional
  // CR/MX), avisa por correo. Dos destinatarios, sin duplicar: ADMIN_ALERT_EMAIL
  // (el dueño, se entera de TODO login admin, sea suyo o de un encargado) y la
  // propia cuenta que entró (así cada encargado se entera de SU sesión — si no
  // fue él, lo sabe de inmediato). Fire-and-forget: un fallo del correo nunca
  // tumba el login.
  private avisarSiEsAdmin(email: string, ctx?: { ip: string; userAgent: string }): void {
    const norm = email.trim().toLowerCase();
    const listas = ['ADMIN_READ_EMAILS', 'ADMIN_BILLING_EMAILS', 'ADMIN_REGION_CR_EMAILS', 'ADMIN_REGION_MX_EMAILS'];
    const esAdmin = listas.some((v) =>
      (this.config.get<string>(v) ?? '').split(',').map((x) => x.trim().toLowerCase()).includes(norm),
    );
    if (!esAdmin) return;

    const dueño = this.config.get<string>('ADMIN_ALERT_EMAIL') ?? 'owu16100@gmail.com';
    const destinatarios = new Set([dueño.trim().toLowerCase(), norm]);
    for (const to of destinatarios) {
      void this.email
        .sendAdminLoginAlert(to, email, ctx?.ip ?? 'desconocida', ctx?.userAgent ?? 'desconocido')
        .catch(() => undefined);
    }
  }

  async loginWithGoogle(idToken: string): Promise<AuthResult> {
    if (!this.googleAudiences.length) {
      throw new UnauthorizedException('Google no está configurado en el backend.');
    }
    let email: string | undefined;
    let name: string | undefined;
    let sub: string | undefined;
    let emailVerified = false;
    try {
      const ticket = await this.google.verifyIdToken({
        idToken,
        audience: this.googleAudiences,
      });
      const payload = ticket.getPayload();
      sub = payload?.sub;
      email = payload?.email;
      name = payload?.name;
      emailVerified = payload?.email_verified === true;
    } catch {
      throw new UnauthorizedException('No se pudo verificar la sesión de Google.');
    }
    if (!sub) throw new UnauthorizedException('No se pudo verificar la sesión de Google.');
    if (!email) throw new UnauthorizedException('Google no devolvió un correo.');
    // REQUISITO al encender Google login: el correo tiene que estar VERIFICADO por
    // Google. Sin esto, ligamos la cuenta por un correo que el titular de Google no
    // demostró poseer — un atacante con un correo no verificado en su Google podría
    // aterrizar sobre una cuenta email/contraseña existente que use ese mismo correo.
    if (!emailVerified) {
      throw new UnauthorizedException('Tu correo de Google no está verificado.');
    }

    return this.result(await this.linkIdentity('googleSub', sub, email, name));
  }

  /**
   * "Iniciar sesión con Apple". `identityToken` es el JWT que devuelve Apple en
   * el teléfono; `name` solo llega la PRIMERA vez (Apple no lo repite).
   */
  async loginWithApple(identityToken: string, name?: string): Promise<AuthResult> {
    if (!this.appleAudiences.length) throw new UnauthorizedException('Apple no está configurado en el backend.');
    let email: string | undefined;
    let sub: string | undefined;
    let verified = false;
    try {
      const { payload } = await jwtVerify(identityToken, APPLE_JWKS, { issuer: APPLE_ISSUER, audience: this.appleAudiences });
      sub = typeof payload.sub === 'string' ? payload.sub : undefined;
      email = typeof payload.email === 'string' ? payload.email : undefined;
      verified = payload.email_verified === true || payload.email_verified === 'true';
    } catch {
      throw new UnauthorizedException('No se pudo verificar la sesión de Apple.');
    }
    if (!sub) throw new UnauthorizedException('No se pudo verificar la sesión de Apple.');
    // Apple manda el correo SOLO si el token lo trae; con el `sub` ya ligado se
    // entra igual aunque no venga.
    const linked = await this.prisma.user.findUnique({ where: { appleSub: sub } });
    if (linked) return this.result(await this.fillName(linked, name));
    if (!email) throw new UnauthorizedException('Apple no devolvió un correo.');
    // Igual que Google: solo se liga por un correo que Apple garantiza.
    if (!verified) throw new UnauthorizedException('Su correo de Apple no está verificado.');
    return this.result(await this.linkIdentity('appleSub', sub, email, name));
  }

  /**
   * MISMO CORREO = MISMA CUENTA (Oscar, 16 oct). Orden:
   *  1. Ya hay cuenta con este `sub` del proveedor → esa (aunque haya cambiado
   *     el correo en Google/Apple; no se duplica).
   *  2. Hay cuenta con el mismo correo (con contraseña, Google o Apple) → se liga
   *     el `sub` y se entra. El proveedor verificó el correo, así que la cuenta
   *     queda verificada. Si la cuenta tenía contraseña y su correo NUNCA se
   *     verificó, alguien pudo registrarla antes que el dueño real del correo
   *     (pre-registro): se borra esa contraseña y se cierran sus sesiones
   *     (Oscar, 16 oct). El dueño puede crear una nueva con "olvidé mi contraseña".
   *  3. Si no, se crea la cuenta.
   * El nombre solo se completa si la cuenta no tenía uno (nunca pisa el que eligió).
   */
  private async linkIdentity(
    field: 'googleSub' | 'appleSub',
    sub: string,
    email: string,
    name?: string,
  ): Promise<User> {
    const where: Prisma.UserWhereUniqueInput = field === 'googleSub' ? { googleSub: sub } : { appleSub: sub };
    const bySub = await this.prisma.user.findUnique({ where });
    if (bySub) return this.fillName(bySub, name);

    const e = this.normalizeEmail(email);
    const nombre = name?.trim() || null;
    const existing = await this.prisma.user.findUnique({ where: { email: e } });
    if (existing) {
      // El correo ya está ligado a OTRA cuenta de este proveedor (p. ej. un correo
      // de empresa reasignado a otra persona): no se entra por correo.
      if (existing[field] && existing[field] !== sub) {
        throw new UnauthorizedException('Este correo ya está ligado a otra cuenta. Entre con su contraseña.');
      }
      const data: Prisma.UserUpdateInput = { [field]: sub };
      if (!existing.name && nombre) data.name = nombre;
      if (!existing.emailVerified) {
        data.emailVerified = true;
        data.emailVerifiedAt = new Date();
        if (existing.passwordHash) {
          data.passwordHash = null;
          data.tokenVersion = { increment: 1 };
        }
      }
      return this.prisma.user.update({ where: { id: existing.id }, data });
    }
    return this.prisma.user.create({
      data: {
        email: e,
        name: nombre,
        [field]: sub,
        characterId: randomCharacterId(),
        emailVerified: true,
        emailVerifiedAt: new Date(),
      },
    });
  }

  private async fillName(user: User, name?: string): Promise<User> {
    const nombre = name?.trim();
    if (user.name || !nombre) return user;
    return this.prisma.user.update({ where: { id: user.id }, data: { name: nombre } });
  }

  async me(userId: string): Promise<PublicUser | null> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    return user ? this.toPublic(user) : null;
  }

  // Actualiza el perfil del usuario autenticado: el nombre (vacío o solo espacios
  // lo borra, igual que en el alta) y el consentimiento de IA.
  //
  // `aiConsentAt` guarda CUÁNDO se aceptó: si Apple o Play preguntan cómo se
  // obtuvo el consentimiento, la fecha es la prueba. Al revocar se limpia, para
  // que un consentimiento viejo no quede colgado como si siguiera vigente.
  async updateProfile(
    userId: string,
    patch: {
      name?: string;
      aiConsent?: boolean;
      locale?: string;
      onboardingProfile?: OnboardingProfile;
    },
  ): Promise<PublicUser> {
    const data: {
      name?: string | null;
      aiConsent?: boolean;
      aiConsentAt?: Date | null;
      locale?: string;
      onboardingProfile?: Prisma.InputJsonValue;
    } = {};
    if (patch.name !== undefined) data.name = patch.name.trim() || null;
    if (patch.aiConsent !== undefined) {
      data.aiConsent = patch.aiConsent;
      data.aiConsentAt = patch.aiConsent ? new Date() : null;
    }
    // Ya validado contra SUPPORTED_LOCALES por el DTO (@IsIn) — acá solo se guarda.
    // Determina el idioma del push del gecko (ver notifications/domain/push-copy.ts).
    if (patch.locale !== undefined) data.locale = patch.locale;
    if (patch.onboardingProfile !== undefined) {
      data.onboardingProfile = {
        ...patch.onboardingProfile,
      };
    }
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: data as Prisma.UserUpdateInput,
    });
    return this.toPublic(user);
  }

  // Borra la cuenta y TODO su contenido de forma permanente. Todas las relaciones
  // del schema cuelgan de User con onDelete: Cascade (items, completions, notas,
  // tags, pet, skins, app_days, estados/eventos de notificación y push subs), así
  // que basta con borrar el User: la base limpia el resto en cascada.
  async deleteAccount(userId: string): Promise<void> {
    await this.prisma.user.delete({ where: { id: userId } });
  }

  // "Cerrar todas las demás sesiones": sube tokenVersion → los JWT viejos (con
  // el tv anterior) quedan inválidos en el guard. Re-firma para el dispositivo
  // actual con el tv nuevo, así este sigue logueado y los demás caen.
  async revokeOtherSessions(userId: string): Promise<{ token: string }> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    });
    return { token: this.sign(user) };
  }

  private result(user: User): AuthResult {
    return { user: this.toPublic(user), token: this.sign(user) };
  }

  private sign(user: User): string {
    // `tv` (tokenVersion) viaja en el token para poder revocar todas las sesiones.
    return this.jwt.sign({ sub: user.id, email: user.email, tv: user.tokenVersion });
  }

  // Activa el plan Pro SIN cobro (regalo): cuentas de prueba y la del revisor de
  // Apple. El Pro de pago NO pasa por acá — entra por POST /billing/verify, que
  // valida el recibo contra la tienda.
  //
  // `proSource = 'grant'` es lo que protege a estas cuentas del cron que expira
  // suscripciones: no tienen ninguna que renovar, y sin la marca les apagaría el Pro.
  //
  // TODO(cuentas): cuando las compras estén vivas, esto debería quedar detrás de
  // una flag de admin. Hoy cualquiera con sesión puede autoregalarse Pro.
  async activatePro(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { isPro: true, proSource: 'grant' },
    });
    // Volver a Pro DESCONGELA lo que el plan gratis había congelado. Sin esto, a
    // quien vuelve a Pro le quedaban los items con candado igual: pagaba (o le
    // regalaban el plan) y no recuperaba nada. Verificado: 12 items → downgrade →
    // 2 congelados → Pro → 0 congelados.
    await this.plan.syncPlan(userId);
    return this.toPublic(user);
  }

  private toPublic(user: User): PublicUser {
    const raw = (user as User & { onboardingProfile?: Prisma.JsonValue | null }).onboardingProfile;
    const onboardingProfile = parseOnboardingProfile(raw ?? null);
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerified: user.emailVerified,
      isPro: user.isPro,
      aiConsent: user.aiConsent,
      locale: user.locale,
      onboardingProfile,
      onboardingCompletado: onboardingProfile !== null,
      mustChangePassword: user.mustChangePassword,
    };
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}
