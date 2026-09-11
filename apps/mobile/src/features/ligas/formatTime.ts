export function splitRecoveredTime(total: number): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
} {
  const sec = Math.max(0, Math.trunc(total));
  return {
    days: Math.floor(sec / 86400),
    hours: Math.floor((sec % 86400) / 3600),
    minutes: Math.floor((sec % 3600) / 60),
    seconds: sec % 60,
  };
}

export function parseInviteInput(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  const fromQuery = text.match(/[?&](?:code|inviteCode|invite)=([A-Za-z0-9]{6})\b/i);
  if (fromQuery) return fromQuery[1].toUpperCase();
  const parts = text.split(/[/?#&=]/).filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    if (/^[A-Za-z0-9]{6}$/.test(parts[i])) return parts[i].toUpperCase();
  }
  if (/^[A-Za-z0-9]{6}$/.test(text)) return text.toUpperCase();
  return null;
}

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
