/**
 * Dueño de la plataforma (Recallyah): los correos de ADMIN_BILLING_EMAILS pueden
 * entrar a CUALQUIER gimnasio del Board como dueño, sin figurar en su personal.
 * Es la misma lista que da el rol `admin:owner` en el backoffice.
 */
export function isPlatformOwner(email: string | null | undefined): boolean {
  const e = (email ?? '').trim().toLowerCase();
  if (!e) return false;
  return (process.env.ADMIN_BILLING_EMAILS ?? '')
    .split(',')
    .map((x) => x.replace(/["']/g, '').trim().toLowerCase())
    .filter(Boolean)
    .includes(e);
}
