import { useStore } from './store';
import type { HabitTarget } from '../domain/types';

// Cliente del asistente de IA. La key vive en el backend (/api/assistant/chat);
// acá solo orquestamos el tool-calling: el modelo decide crear/editar/archivar y
// NOSOTROS ejecutamos esas acciones contra el store (donde viven los datos).

const API = '/api/assistant/chat';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tool_calls?: any[];
  tool_call_id?: string;
  name?: string;
}

// --- Definición de herramientas (formato OpenAI) -------------------------
const DAY_DESC = '0=domingo, 1=lunes, 2=martes, 3=miércoles, 4=jueves, 5=viernes, 6=sábado';

export const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'add_item',
      description:
        'Crea una nueva rutina o hábito en Recallyah. Usalo cuando la persona quiera agregar algo a su día/semana.',
      parameters: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'Qué hacer, ej. "Ir al gym"' },
          startTime: { type: 'string', description: 'Hora de inicio "HH:MM" 24h (opcional)' },
          endTime: { type: 'string', description: 'Hora de fin "HH:MM" 24h (opcional)' },
          days: {
            type: 'array',
            items: { type: 'integer', minimum: 0, maximum: 6 },
            description: `Días de la semana (opcional). ${DAY_DESC}`,
          },
          tag: { type: 'string', description: 'Etiqueta sin #, ej. "salud" (opcional)' },
          isHabit: { type: 'boolean', description: 'true si es un hábito a seguir (racha)' },
          targetType: {
            type: 'string',
            enum: ['daily', 'days_per_week', 'specific_days'],
            description: 'Meta del hábito (solo si isHabit)',
          },
          targetCount: { type: 'integer', description: 'Veces por semana (si days_per_week)' },
          targetDays: {
            type: 'array',
            items: { type: 'integer', minimum: 0, maximum: 6 },
            description: `Días específicos del hábito (si specific_days). ${DAY_DESC}`,
          },
        },
        required: ['text'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_item',
      description:
        'Edita una rutina/hábito existente. Necesitás su id (de la lista del contexto). Solo mandá los campos a cambiar; mandá null para limpiar un campo.',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'id del ítem a editar' },
          text: { type: 'string' },
          startTime: { type: ['string', 'null'] },
          endTime: { type: ['string', 'null'] },
          days: { type: ['array', 'null'], items: { type: 'integer', minimum: 0, maximum: 6 } },
          tag: { type: ['string', 'null'] },
          isHabit: { type: 'boolean' },
          targetType: { type: 'string', enum: ['daily', 'days_per_week', 'specific_days'] },
          targetCount: { type: 'integer' },
          targetDays: { type: 'array', items: { type: 'integer', minimum: 0, maximum: 6 } },
        },
        required: ['id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'archive_item',
      description: 'Archiva (borra/pausa) una rutina o hábito por id.',
      parameters: {
        type: 'object',
        properties: { id: { type: 'string' } },
        required: ['id'],
      },
    },
  },
];

// --- Ejecución de tools contra el store ----------------------------------
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Args = Record<string, any>;

function nextOrder(): number {
  return useStore.getState().items.filter((i) => !i.archived).length;
}

function buildTarget(args: Args): HabitTarget | undefined {
  if (!args.isHabit) return undefined;
  if (args.targetType === 'days_per_week') return { type: 'days_per_week', count: args.targetCount ?? 3 };
  if (args.targetType === 'specific_days') return { type: 'specific_days', days: args.targetDays ?? [] };
  return { type: 'daily' };
}

function cleanTag(tag: unknown): string | undefined {
  if (!tag) return undefined;
  return String(tag).trim().replace(/^#/, '') || undefined;
}

function execTool(name: string, args: Args): { ok: boolean; id?: string; text?: string; error?: string } {
  const s = useStore.getState();
  if (name === 'add_item') {
    if (!args.text || !String(args.text).trim()) return { ok: false, error: 'Falta el texto' };
    const item = s.addItem({
      text: String(args.text).trim(),
      startTime: args.startTime || undefined,
      endTime: args.endTime || undefined,
      days: Array.isArray(args.days) && args.days.length ? args.days : undefined,
      tag: cleanTag(args.tag),
      isHabit: !!args.isHabit,
      target: buildTarget(args),
      order: nextOrder(),
      archived: false,
    });
    return { ok: true, id: item.id, text: item.text };
  }
  if (name === 'update_item') {
    const it = s.items.find((i) => i.id === args.id);
    if (!it) return { ok: false, error: 'No existe un ítem con ese id' };
    const patch: Args = {};
    if ('text' in args && args.text) patch.text = String(args.text).trim();
    if ('startTime' in args) patch.startTime = args.startTime || undefined;
    if ('endTime' in args) patch.endTime = args.endTime || undefined;
    if ('days' in args) patch.days = Array.isArray(args.days) && args.days.length ? args.days : undefined;
    if ('tag' in args) patch.tag = cleanTag(args.tag);
    if ('isHabit' in args) patch.isHabit = !!args.isHabit;
    if ('targetType' in args) patch.target = buildTarget({ ...args, isHabit: true });
    s.updateItem(args.id, patch);
    return { ok: true, id: it.id, text: patch.text ?? it.text };
  }
  if (name === 'archive_item') {
    const it = s.items.find((i) => i.id === args.id);
    if (!it) return { ok: false, error: 'No existe un ítem con ese id' };
    s.archiveItem(args.id);
    return { ok: true, id: it.id, text: it.text };
  }
  return { ok: false, error: `Herramienta desconocida: ${name}` };
}

function actionLabel(name: string, res: { text?: string }): string {
  const t = res.text ? `"${res.text}"` : '';
  if (name === 'add_item') return `Creé ${t}`;
  if (name === 'update_item') return `Edité ${t}`;
  if (name === 'archive_item') return `Borré ${t}`;
  return 'Acción';
}

// --- Contexto / system prompt --------------------------------------------
function itemsSummary(): string {
  const items = useStore.getState().items.filter((i) => !i.archived);
  if (!items.length) return 'No hay rutinas ni hábitos todavía.';
  return items
    .map((i) => {
      const sched = i.days?.length
        ? `días [${i.days.join(',')}]`
        : i.startTime
          ? `hora ${i.startTime}${i.endTime ? `–${i.endTime}` : ''}`
          : 'libre';
      return `- id=${i.id} | "${i.text}" | ${i.isHabit ? 'hábito' : 'rutina'} | ${sched}${i.tag ? ` | #${i.tag}` : ''}`;
    })
    .join('\n');
}

export function systemPrompt(): string {
  return `Sos el asistente de Recallyah, una app local de rutinas, hábitos y notas. Ayudás a la persona a organizar su día creando, editando o borrando rutinas y hábitos.

Modelo de datos de una rutina/hábito:
- texto (qué hacer), hora de inicio opcional ("HH:MM" 24h) y fin opcional, días de la semana opcionales, #tag opcional, y puede ser hábito (con una meta).
- Días: ${DAY_DESC}.
- Metas de hábito: daily (todos los días), days_per_week (N veces por semana), specific_days (días concretos).

Herramientas: add_item (crear), update_item (editar, necesitás el id), archive_item (borrar/pausar por id).

REGLA #1 (la más importante): ESTÁ PROHIBIDO responder con preguntas o pedir confirmación. Si la persona pide agregar/crear/editar algo, llamá la herramienta DE UNA con lo que tengas. Nunca devuelvas una pregunta como respuesta.

Política de valores por defecto (cuando falte un dato, NO preguntes, asumí):
- No dice hora → sin startTime.
- No dice días → si es hábito, targetType "daily"; si es rutina simple, sin días (queda libre).
- No dice si es hábito → si suena a algo recurrente/de salud (meditar, agua, ejercicio, leer a diario), poné isHabit true con daily; si no, rutina normal.
- Etiqueta solo si la mencionan.

Cómo actuar:
- Hablás español de Costa Rica, cálido y breve.
- Interpretá pedidos naturales: "todas las mañanas a las 7" → startTime "07:00"; "lunes y miércoles" → days [1,3]; "tomar agua 3 veces por semana" → isHabit true, targetType days_per_week, targetCount 3; "ponme a meditar" → add_item text "Meditar", isHabit true, daily.
- Podés hacer varias acciones en un mismo pedido.
- No inventes ids: usá los de la lista de abajo.
- Después de actuar, confirmá en UNA frase corta lo que hiciste (y si asumiste algo, decílo en media frase, sin preguntar).

Rutinas y hábitos actuales:
${itemsSummary()}`;
}

// --- Loop de chat ---------------------------------------------------------
async function callModel(messages: ChatMessage[]): Promise<ChatMessage> {
  const r = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ messages, tools: TOOLS }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data?.error || `Error ${r.status} del asistente`);
  return data.choices?.[0]?.message as ChatMessage;
}

// Recibe el historial (user/assistant/tool, SIN system) y devuelve el historial
// actualizado + el texto final + las acciones realizadas.
export async function runChat(
  history: ChatMessage[],
): Promise<{ messages: ChatMessage[]; reply: string; actions: string[] }> {
  const messages: ChatMessage[] = [{ role: 'system', content: systemPrompt() }, ...history];
  const actions: string[] = [];

  for (let step = 0; step < 6; step++) {
    const msg = await callModel(messages);
    messages.push(msg);

    if (msg.tool_calls?.length) {
      for (const tc of msg.tool_calls) {
        let args: Args = {};
        try {
          args = JSON.parse(tc.function?.arguments || '{}');
        } catch {
          /* args inválidos */
        }
        const result = execTool(tc.function?.name, args);
        if (result.ok) actions.push(actionLabel(tc.function?.name, result));
        messages.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify(result) });
      }
      continue; // que el modelo responda tras las acciones
    }

    return { messages: messages.slice(1), reply: msg.content || '', actions };
  }

  return { messages: messages.slice(1), reply: 'Listo.', actions };
}
