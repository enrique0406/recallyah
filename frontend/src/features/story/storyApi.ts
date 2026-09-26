const EMAIL_KEY = 'recallyah-historia-email';

export function storyEmail(): string | null {
  return localStorage.getItem(EMAIL_KEY);
}

export function saveStoryEmail(email: string) {
  localStorage.setItem(EMAIL_KEY, email.trim().toLowerCase());
}

export async function enterStory(email: string): Promise<void> {
  const res = await fetch('/api/story/enter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, acceptTerms: true }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const message = body?.message;
    throw new Error(Array.isArray(message) ? message[0] : message || 'No se pudo guardar el correo.');
  }
  saveStoryEmail(email);
}

export function trackStory(type: string, payload?: Record<string, unknown>) {
  const email = storyEmail();
  if (!email) return;
  void fetch('/api/story/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, type, payload }),
  }).catch(() => undefined);
}
