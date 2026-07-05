import { apiFetch, ApiError } from './http';

export interface JoinResult {
  ok: boolean;
  message: string;
}

// Datos del alta: el correo es obligatorio; el resto es opcional y se guarda
// como atributos del contacto (nombre, hábito que más cuesta, app que usa).
export interface JoinPayload {
  email: string;
  name?: string;
  habit?: string;
  usesApp?: string;
}

// Anota un correo en la whitelist de la beta. Devuelve un resultado con mensaje
// claro (éxito, duplicado, inválido o error de red) para mostrar en el landing.
export async function joinWhitelist(
  payload: JoinPayload,
  turnstileToken?: string,
): Promise<JoinResult> {
  try {
    const res = await apiFetch<{ ok: boolean; message: string }>('/whitelist', {
      method: 'POST',
      // Solo se envían los campos con valor (evita atributos vacíos en Brevo).
      body: {
        email: payload.email,
        source: 'landing',
        ...(payload.name ? { name: payload.name } : {}),
        ...(payload.habit ? { habit: payload.habit } : {}),
        ...(payload.usesApp ? { usesApp: payload.usesApp } : {}),
      },
      turnstileToken,
    });
    return { ok: true, message: res.message };
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status === 409) return { ok: false, message: 'Ese correo ya está en la lista 🙌' };
      if (e.status === 400) return { ok: false, message: 'Ingresá un correo válido.' };
      if (e.status === 403) return { ok: false, message: 'No pudimos verificar que sos humano. Recargá e intentá de nuevo.' };
      if (e.status === 429) return { ok: false, message: 'Demasiados intentos, probá en un minuto.' };
    }
    return { ok: false, message: 'No se pudo conectar. Probá de nuevo.' };
  }
}
