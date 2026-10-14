// Allowlist de admin en el CLIENTE — mismo criterio que ADMIN_BILLING_EMAILS
// del backend (shared/auth/admin.guard.ts), pero para gatear herramientas
// puramente visuales del lado del cliente (ej. la vista previa de geckos en
// PetZone). NO es una barrera de seguridad: no protege datos ni mutaciones,
// solo evita que un usuario real vea el botón. Cualquier chequeo que mueva
// datos sigue yendo por /admin/* en el backend, con AdminGuard de verdad.
const ADMIN_EMAILS = ((import.meta.env.VITE_ADMIN_EMAILS as string | undefined) ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export function isAdminEmail(email: string | null | undefined): boolean {
  return !!email && ADMIN_EMAILS.includes(email.trim().toLowerCase());
}
