// UUID v4 para claves de idempotencia de cliente. No hay lib de uuid en el
// proyecto y no hace falta una acá: esto NO es criptográfico, solo tiene que ser
// único por request para que un reintento de red no aplique el cambio dos veces
// (la seguridad real la da el unique del libro mayor en el servidor).
export function uuidv4(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
