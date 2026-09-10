// Vercel Serverless Function — cuántos anotados hay (para "N en la lista").
//   GET /api/whitelist/count  →  { count }
// Lee el total de la lista de Brevo (BREVO_LIST_ID). Si no hay lista/clave, 0.

interface ApiResponse {
  status(code: number): ApiResponse;
  json(body: unknown): unknown;
}

interface BrevoListResponse {
  totalSubscribers?: number;
  uniqueSubscribers?: number;
}

export default async function handler(_req: unknown, res: ApiResponse) {
  const apiKey = process.env.BREVO_API_KEY;
  const listId = process.env.BREVO_LIST_ID;
  if (!apiKey || !listId) return res.status(200).json({ count: 0 });

  try {
    const r = await fetch(`https://api.brevo.com/v3/contacts/lists/${listId}`, {
      headers: { 'api-key': apiKey, accept: 'application/json' },
    });
    const data = (await r.json().catch(() => ({}))) as BrevoListResponse;
    return res.status(200).json({ count: data.totalSubscribers ?? data.uniqueSubscribers ?? 0 });
  } catch {
    return res.status(200).json({ count: 0 });
  }
}
