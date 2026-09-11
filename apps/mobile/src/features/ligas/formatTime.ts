export function formatRecoveredSeconds(
  total: number,
  tr: (key: string, opts: { count: number }) => string,
): string {
  const sec = Math.max(0, Math.trunc(total));
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const parts: string[] = [];
  if (d > 0) parts.push(tr("tabs.ligas.tiempo.d", { count: d }));
  if (h > 0 || d > 0) parts.push(tr("tabs.ligas.tiempo.h", { count: h }));
  if (m > 0 || h > 0 || d > 0) parts.push(tr("tabs.ligas.tiempo.m", { count: m }));
  parts.push(tr("tabs.ligas.tiempo.s", { count: s }));
  return parts.join(" ");
}
