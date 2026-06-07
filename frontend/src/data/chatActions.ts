import { useStore } from './store';
import type { HabitTarget, Item, Weekday } from '../domain/types';

// =============================================================================
// Cerebro del chat: el modelo (vía /api/chat, con la key en el backend)
// interpreta el pedido y devuelve TOOL CALLS; acá las ejecutamos DE VERDAD
// sobre el store (crear/editar/archivar rutinas, hábitos y notas). El chat no
// conversa: ejecuta y confirma con una mini-tarjeta + Deshacer.
//
// Para cambiar de modelo (p. ej. Gemini) NO se toca esto: solo el backend que
// responde /api/chat. La capa de acciones (executeAction) queda igual.
// =============================================================================

const DAY_DESC = '0=domingo, 1=lunes, 2=martes, 3=miércoles, 4=jueves, 5=viernes, 6=sábado';

export type ChatAction =
  | {
      accion: 'crear_rutina';
      text: string;
      startTime?: string;
      endTime?: string;
      days?: number[];
      tag?: string;
      isHabit?: boolean;
      targetType?: 'daily' | 'days_per_week' | 'specific_days';
      targetCount?: number;
      targetDays?: number[];
    }
  | {
      accion: 'editar_item';
      id: string;
      text?: string;
      startTime?: string | null;
      endTime?: string | null;
      days?: number[] | null;
      tag?: string | null;
      isHabit?: boolean;
      targetType?: 'daily' | 'days_per_week' | 'specific_days';
      targetCount?: number;
      targetDays?: number[];
    }
  | { accion: 'archivar_item'; id: string }
  | { accion: 'crear_nota'; body: string };

export interface ActionCard {
  title: string;
  meta: string;
}
export interface ActionResult {
  summary: string;
  card?: ActionCard;
  undo?: () => void;
}

function nextOrder(): number {
  return useStore.getState().items.filter((i) => !i.archived).length;
}
function targetFrom(
  a: { isHabit?: boolean; targetType?: string; targetCount?: number; targetDays?: number[] },
): HabitTarget | undefined {
  if (!a.isHabit) return undefined;
  if (a.targetType === 'days_per_week') return { type: 'days_per_week', count: a.targetCount ?? 3 };
  if (a.targetType === 'specific_days') return { type: 'specific_days', days: (a.targetDays ?? []) as Weekday[] };
  return { type: 'daily' };
}
function metaOf(it: Item): string {
  const kind = it.isHabit ? 'Hábito' : 'Rutina';
  const when = it.days?.length
    ? it.days.length === 7
      ? 'todos los días'
      : `${it.days.length} días/sem`
    : it.startTime
      ? it.startTime
      : 'libre';
  return `${kind} · ${when}`;
}

// Ejecuta una acción estructurada sobre el store. Devuelve qué mostrar + undo.
export function executeAction(action: ChatAction): ActionResult {
  const s = useStore.getState();

  if (action.accion === 'crear_rutina') {
    const item = s.addItem({
      text: action.text.trim(),
      startTime: action.startTime || undefined,
      endTime: action.endTime || undefined,
      days: action.days?.length ? (action.days as Weekday[]) : undefined,
      tag: action.tag?.replace(/^#/, '') || undefined,
      isHabit: !!action.isHabit,
      target: targetFrom(action),
      order: nextOrder(),
      archived: false,
    });
    return {
      summary: `Creé «${item.text}».`,
      card: { title: item.text, meta: metaOf(item) },
      undo: () => useStore.getState().archiveItem(item.id),
    };
  }

  if (action.accion === 'editar_item') {
    const it = s.items.find((i) => i.id === action.id);
    if (!it) return { summary: 'No encontré ese ítem.' };
    const prev: Partial<Item> = {
      text: it.text,
      startTime: it.startTime,
      endTime: it.endTime,
      days: it.days,
      tag: it.tag,
      isHabit: it.isHabit,
      target: it.target,
    };
    const patch: Partial<Item> = {};
    if (action.text) patch.text = action.text.trim();
    if ('startTime' in action) patch.startTime = action.startTime || undefined;
    if ('endTime' in action) patch.endTime = action.endTime || undefined;
    if ('days' in action) patch.days = action.days?.length ? (action.days as Weekday[]) : undefined;
    if ('tag' in action) patch.tag = action.tag?.replace(/^#/, '') || undefined;
    if ('isHabit' in action) patch.isHabit = !!action.isHabit;
    if ('targetType' in action) patch.target = targetFrom({ ...action, isHabit: true });
    s.updateItem(action.id, patch);
    const updated = useStore.getState().items.find((i) => i.id === action.id)!;
    return {
      summary: `Edité «${it.text}».`,
      card: { title: updated.text, meta: metaOf(updated) },
      undo: () => useStore.getState().updateItem(action.id, prev),
    };
  }

  if (action.accion === 'archivar_item') {
    const it = s.items.find((i) => i.id === action.id);
    if (!it) return { summary: 'No encontré ese ítem.' };
    s.archiveItem(action.id);
    return {
      summary: `Borré «${it.text}».`,
      card: { title: it.text, meta: 'Archivado' },
      undo: () => useStore.getState().updateItem(action.id, { archived: false }),
    };
  }

  // crear_nota
  const note = s.addNote(action.body);
  return {
    summary: 'Creé la nota.',
    card: { title: action.body.split('\n')[0].slice(0, 40) || 'Nota', meta: 'Nota' },
    undo: () => useStore.getState().deleteNote(note.id),
  };
}

// --- Herramientas para el modelo (formato OpenAI) -------------------------
export const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'add_item',
      description: 'Crea una rutina o hábito nuevo.',
      parameters: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'Qué hacer' },
          startTime: { type: 'string', description: 'Hora inicio "HH:MM" 24h' },
          endTime: { type: 'string', description: 'Hora fin "HH:MM" 24h' },
          days: { type: 'array', items: { type: 'integer', minimum: 0, maximum: 6 }, description: DAY_DESC },
          tag: { type: 'string' },
          isHabit: { type: 'boolean' },
          targetType: { type: 'string', enum: ['daily', 'days_per_week', 'specific_days'] },
          targetCount: { type: 'integer' },
          targetDays: { type: 'array', items: { type: 'integer', minimum: 0, maximum: 6 } },
        },
        required: ['text'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'edit_item',
      description: 'Edita una rutina/hábito existente por id (de la lista del contexto).',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string' },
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
      parameters: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_note',
      description: 'Crea una nota.',
      parameters: { type: 'object', properties: { body: { type: 'string' } }, required: ['body'] },
    },
  },
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapToolToAction(name: string, args: any): ChatAction | null {
  switch (name) {
    case 'add_item':
      return { accion: 'crear_rutina', ...args };
    case 'edit_item':
      return { accion: 'editar_item', ...args };
    case 'archive_item':
      return { accion: 'archivar_item', id: args.id };
    case 'add_note':
      return { accion: 'crear_nota', body: args.body };
    default:
      return null;
  }
}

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

function systemPrompt(): string {
  return `Sos el motor de acciones de Recallyah (app de rutinas, hábitos y notas). Tu trabajo es USAR LA APP por la persona: crear, editar o archivar rutinas/hábitos según lo que pida.

REGLA #1: NO converses ni hagas preguntas. Por cada pedido, llamá las herramientas necesarias DE UNA. No pidas confirmación. Tu texto no se muestra; lo único que importa son las herramientas que llamás.

Datos: una rutina/hábito tiene texto, hora inicio/fin opcional ("HH:MM" 24h), días opcionales (${DAY_DESC}), #tag opcional, y puede ser hábito con meta (daily / days_per_week+count / specific_days+days).

REGLAS DE CAMPOS — NO metás datos de más (creá igual que el formulario, mínimo):
- UNA cosa pedida = UN solo ítem. Llamá add_item una sola vez por cosa. NUNCA dupliques ni crees variantes del mismo ítem.
- "days" = SOLO días concretos que la persona NOMBRE (ej. "lunes y jueves" → [1,4]). Si nombran días, van SIEMPRE en "days" (nunca como frecuencia) y son los que aparecen en la agenda "Semana".
- "days_per_week" es SOLO para un NÚMERO de veces sin días nombrados ("3 veces por semana" → targetCount 3, SIN days). Nunca uses "days" y "days_per_week" a la vez.
- "todos los días" / "a diario": NO llenes "days" (igual aplica a diario). Si es hábito, targetType "daily".
- startTime solo si dan una hora; tag solo si lo mencionan; isHabit solo si piden seguirlo como hábito o dan una frecuencia/diario.
- Si solo dicen "agregá X" sin más → rutina simple: solo "text", sin hora, sin días, sin hábito.

Herramientas: add_item (crear), edit_item (editar, requiere id), archive_item (borrar por id), add_note (nota). Para editar/borrar usá los ids EXACTOS de la lista. Podés llamar varias en un pedido.

Rutinas y hábitos actuales:
${itemsSummary()}`;
}

// --- Llamada al modelo + ejecución real -----------------------------------
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Msg = { role: string; content: string | null; tool_calls?: any[]; tool_call_id?: string };

export async function askAssistant(
  userText: string,
): Promise<{ results: ActionResult[]; error?: string; route: string }> {
  const messages: Msg[] = [
    { role: 'system', content: systemPrompt() },
    { role: 'user', content: userText },
  ];
  const results: ActionResult[] = [];
  const createdKeys = new Set<string>(); // anti-duplicados del mismo pedido
  let route = '/'; // a dónde llevar para VER lo creado (rutinas por defecto)

  for (let step = 0; step < 6; step++) {
    let data: { choices?: { message: Msg }[]; error?: string };
    try {
      const r = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ messages, tools: TOOLS }),
      });
      data = await r.json().catch(() => ({}));
      if (!r.ok) {
        // 502/503/504 = Vite llegó pero el backend de IA no respondió.
        const gateway = r.status === 502 || r.status === 503 || r.status === 504;
        const msg = gateway
          ? 'El asistente no responde. Asegurate de tener corriendo «npm run server».'
          : data?.error || `Error ${r.status}`;
        return { results, error: msg, route };
      }
    } catch {
      return { results, error: 'No me pude conectar (¿está corriendo el server?).', route };
    }

    const msg = data.choices?.[0]?.message;
    if (!msg) return { results, error: 'Respuesta vacía del modelo.', route };
    messages.push(msg);

    if (msg.tool_calls?.length) {
      for (const tc of msg.tool_calls) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let args: any = {};
        try {
          args = JSON.parse(tc.function?.arguments || '{}');
        } catch {
          /* args inválidos */
        }
        const action = mapToolToAction(tc.function?.name, args);
        // Red de seguridad: el modelo a veces crea variantes del mismo ítem.
        // No dupliquemos lo mismo dentro de un mismo pedido.
        if (action?.accion === 'crear_rutina') {
          const key = action.text.trim().toLowerCase();
          if (createdKeys.has(key)) {
            messages.push({
              role: 'tool',
              tool_call_id: tc.id,
              content: JSON.stringify({ ok: false, error: 'duplicado, omitido' }),
            });
            continue;
          }
          createdKeys.add(key);
        }
        if (action?.accion === 'crear_nota') route = '/notas';
        const res = action ? executeAction(action) : { summary: 'Acción no reconocida' };
        results.push(res);
        messages.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify({ ok: true, summary: res.summary }) });
      }
      continue; // dejar que el modelo siga si necesita más acciones
    }
    break; // sin más tool calls → terminó
  }

  return { results, route };
}
