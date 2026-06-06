// Proxy de IA para Recallyah. Mantiene la OPENAI_API_KEY del lado del servidor
// (NUNCA llega al frontend). El cliente llama /api/chat; este server le agrega
// la key y reenvía a OpenAI. La orquestación de tools (crear/editar rutinas)
// la hace el cliente, porque los datos viven en su store local.
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '.env') });

const KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
const PORT = process.env.PORT || 8787;

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true, model: MODEL, keyLoaded: !!KEY }));

app.post('/api/chat', async (req, res) => {
  if (!KEY) {
    return res.status(500).json({ error: 'Falta OPENAI_API_KEY en server/.env' });
  }
  try {
    const { messages, tools, tool_choice, temperature } = req.body ?? {};
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({
        model: MODEL,
        messages,
        tools,
        tool_choice: tool_choice ?? (tools ? 'auto' : undefined),
        temperature: temperature ?? 0.4,
      }),
    });
    const data = await r.json();
    if (!r.ok) {
      console.error('[OpenAI error]', data?.error || data);
      return res.status(r.status).json({ error: data?.error?.message || 'Error de OpenAI' });
    }
    res.json(data);
  } catch (e) {
    console.error('[proxy error]', e);
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.listen(PORT, () => {
  console.log(`[recallyah] proxy de IA en http://localhost:${PORT}  (modelo: ${MODEL})`);
  if (!KEY) console.warn('[recallyah] ⚠ Falta OPENAI_API_KEY en server/.env');
});
