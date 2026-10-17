import { UnauthorizedException } from '@nestjs/common';
import type { User } from '@prisma/client';

// Inicio de sesión con Google / Apple: MISMO CORREO = MISMA CUENTA, sin duplicar
// por `sub` y sin caer en una cuenta pre-registrada por otro (ver linkIdentity).
// La criptografía no corre acá: se mockean los verificadores de Google y Apple.

const googleVerify = jest.fn();
jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: googleVerify })),
}));
const appleVerify = jest.fn();
jest.mock('jose', () => ({
  createRemoteJWKSet: () => ({}),
  jwtVerify: (...args: unknown[]) => appleVerify(...args),
}));

import { AuthService } from './auth.service';

function user(over: Partial<User> = {}): User {
  return {
    id: 'u1',
    email: 'ana@gmail.com',
    passwordHash: null,
    name: null,
    googleSub: null,
    appleSub: null,
    tokenVersion: 0,
    emailVerified: false,
    emailVerifiedAt: null,
    ...over,
  } as User;
}

function setup(env: Record<string, string> = { GOOGLE_CLIENT_ID: 'web.apps.googleusercontent.com', APPLE_AUDIENCES: 'com.recallyah.app' }) {
  const prisma = {
    user: {
      findUnique: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockImplementation(({ data }) => Promise.resolve(user({ ...data, tokenVersion: 0 }))),
      create: jest.fn().mockImplementation(({ data }) => Promise.resolve(user({ id: 'nuevo', ...data }))),
    },
  };
  const jwt = { sign: jest.fn().mockReturnValue('jwt') };
  const config = { get: (k: string) => env[k] };
  const svc = new AuthService(prisma as never, jwt as never, config as never, {} as never, {} as never, {} as never);
  return { svc, prisma };
}

const googleOk = (payload: Record<string, unknown>) =>
  googleVerify.mockResolvedValue({ getPayload: () => ({ sub: 'g-1', email: 'Ana@Gmail.com', email_verified: true, name: 'Ana', ...payload }) });

describe('AuthService · Google', () => {
  it('rechaza un token que Google no valida', async () => {
    const { svc } = setup();
    googleVerify.mockRejectedValue(new Error('bad'));
    await expect(svc.loginWithGoogle('x')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rechaza un correo no verificado por Google', async () => {
    const { svc, prisma } = setup();
    googleOk({ email_verified: false });
    await expect(svc.loginWithGoogle('x')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('sin configurar, no entra', async () => {
    const { svc } = setup({});
    await expect(svc.loginWithGoogle('x')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('entra por `sub` aunque el correo de Google haya cambiado (no duplica)', async () => {
    const { svc, prisma } = setup();
    googleOk({ email: 'otro@gmail.com' });
    prisma.user.findUnique.mockImplementation(({ where }) => Promise.resolve(where.googleSub === 'g-1' ? user({ name: 'Ana' }) : null));
    const r = await svc.loginWithGoogle('x');
    expect(r.user.id).toBe('u1');
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('liga a la cuenta existente con contraseña y correo verificado, sin tocar la clave', async () => {
    const { svc, prisma } = setup();
    googleOk({});
    prisma.user.findUnique.mockImplementation(({ where }) =>
      Promise.resolve(where.email === 'ana@gmail.com' ? user({ passwordHash: 'h', emailVerified: true, name: 'Anita' }) : null),
    );
    await svc.loginWithGoogle('x');
    const { data } = prisma.user.update.mock.calls[0][0];
    expect(data).toEqual({ googleSub: 'g-1' }); // no pisa nombre ni contraseña
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('pre-registro: correo nunca verificado → borra la clave y cierra sesiones', async () => {
    const { svc, prisma } = setup();
    googleOk({});
    prisma.user.findUnique.mockImplementation(({ where }) =>
      Promise.resolve(where.email === 'ana@gmail.com' ? user({ passwordHash: 'del-atacante' }) : null),
    );
    await svc.loginWithGoogle('x');
    const { data } = prisma.user.update.mock.calls[0][0];
    expect(data.passwordHash).toBeNull();
    expect(data.tokenVersion).toEqual({ increment: 1 });
    expect(data.emailVerified).toBe(true);
    expect(data.googleSub).toBe('g-1');
  });

  it('el correo ya está ligado a OTRA cuenta de Google → no entra', async () => {
    const { svc, prisma } = setup();
    googleOk({});
    prisma.user.findUnique.mockImplementation(({ where }) =>
      Promise.resolve(where.email === 'ana@gmail.com' ? user({ googleSub: 'g-viejo', emailVerified: true }) : null),
    );
    await expect(svc.loginWithGoogle('x')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('cuenta nueva: guarda el sub y queda verificada', async () => {
    const { svc, prisma } = setup();
    googleOk({});
    await svc.loginWithGoogle('x');
    const { data } = prisma.user.create.mock.calls[0][0];
    expect(data).toMatchObject({ email: 'ana@gmail.com', googleSub: 'g-1', emailVerified: true, name: 'Ana' });
  });
});

describe('AuthService · Apple', () => {
  it('pasa issuer y audiencias a la verificación', async () => {
    const { svc } = setup();
    appleVerify.mockResolvedValue({ payload: { sub: 'a-1', email: 'x@privaterelay.appleid.com', email_verified: 'true' } });
    await svc.loginWithApple('tok');
    expect(appleVerify.mock.calls[0][2]).toEqual({ issuer: 'https://appleid.apple.com', audience: ['com.recallyah.app'] });
  });

  it('rechaza un token inválido', async () => {
    const { svc } = setup();
    appleVerify.mockRejectedValue(new Error('bad'));
    await expect(svc.loginWithApple('tok')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('con el sub ya ligado entra aunque Apple no mande correo', async () => {
    const { svc, prisma } = setup();
    appleVerify.mockResolvedValue({ payload: { sub: 'a-1' } });
    prisma.user.findUnique.mockImplementation(({ where }) => Promise.resolve(where.appleSub === 'a-1' ? user({ name: 'Ana' }) : null));
    const r = await svc.loginWithApple('tok');
    expect(r.user.id).toBe('u1');
  });

  it('sin sub ligado y sin correo → no entra', async () => {
    const { svc } = setup();
    appleVerify.mockResolvedValue({ payload: { sub: 'a-1' } });
    await expect(svc.loginWithApple('tok')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('el nombre solo llega la 1ª vez y no pisa el elegido', async () => {
    const { svc, prisma } = setup();
    appleVerify.mockResolvedValue({ payload: { sub: 'a-1', email: 'ana@gmail.com', email_verified: true } });
    prisma.user.findUnique.mockImplementation(({ where }) =>
      Promise.resolve(where.email === 'ana@gmail.com' ? user({ emailVerified: true, name: 'Elegido' }) : null),
    );
    await svc.loginWithApple('tok', 'Ana Pérez');
    expect(prisma.user.update.mock.calls[0][0].data).toEqual({ appleSub: 'a-1' });
  });
});
