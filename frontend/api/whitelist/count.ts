// Vercel Serverless Function — cuántos anotados hay (para "N en la lista").
//   GET /api/whitelist/count  →  { count }
// Lee el total de la lista de Brevo (BREVO_LIST_ID). Si no hay lista/clave, 0.

export default async function handler(_req: any, res: any) {
  const apiKey = process.env.BREVO_API_KEY;
  const listId = process.env.BREVO_LIST_ID;
  if (!apiKey || !listId) return res.status(200).json({ count: 0 });

  try {
    const r = await fetch(`https://api.brevo.com/v3/contacts/lists/${listId}`, {
      headers: { 'api-key': apiKey, accept: 'application/json' },
    });
    const data: any = await r.json().catch(() => ({}));
    return res.status(200).json({ count: data.totalSubscribers ?? data.uniqueSubscribers ?? 0 });
  } catch {
    return res.status(200).json({ count: 0 });
  }
}
