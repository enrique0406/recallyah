import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'framer-motion';
import { ArrowUp } from '@/shared/ui/icons';
import { askAssistant } from '@/data/chatActions';
import { useTheme } from '@/data/theme';

// Chat minimalista como bottom sheet. NO conversa: el usuario pide, el AI
// EJECUTA la acción en la app (crea/edita rutinas, hábitos, notas) y el sheet
// se cierra; lo creado aparece en su pantalla. Si falla, queda abierto con un
// aviso corto.

function timeGreeting(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'Buenos días';
  if (h >= 12 && h < 19) return 'Buenas tardes';
  if (h >= 19) return 'Buenas noches';
  return 'Trasnochando, ¿eh?';
}

// Frase corta y variada para captar la atención al abrir (usa el nombre si hay).
function pickGreeting(name?: string): string {
  const n = name?.trim();
  const t = timeGreeting();
  // Solo "Buenos/Buenas …" suena bien con el nombre pegado.
  const tWithName = n && t.startsWith('Buen') ? `${t}, ${n}` : t;
  const pool = [
    n ? `Hola, ${n}` : '¡Hola!',
    tWithName,
    n ? `¿Listo, ${n}?` : '¿Estás listo?',
    '¿Qué hacemos hoy?',
    n ? `Bienvenido, ${n}` : 'Bienvenido a Recallyah',
    '¿En qué te ayudo?',
    'Manos a la obra',
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

export default function ChatSheet() {
  const [open, setOpen] = useState(false);
  const [greeting, setGreeting] = useState('');
  const [input, setInput] = useState('');
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controls = useDragControls();
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const name = useTheme((s) => s.name);

  const openChat = () => {
    setGreeting(pickGreeting(name)); // frase fresca cada vez que se abre
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setBusy(false);
    setError(null);
    setInput('');
  };

  const onSubmit = async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    // El AI interpreta y EJECUTA la acción real en la app (data/chatActions).
    const { results, error: err, route } = await askAssistant(text);
    if (err) {
      setError(err);
      setBusy(false);
      return;
    }
    if (!results.length) {
      setError('No entendí el pedido, probá de otra forma.');
      setBusy(false);
      return;
    }
    // Listo: cerrar el chat y mostrar la pantalla donde aparece lo creado.
    close();
    navigate(route);
  };

  const sheetMotion = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }
    : {
        initial: { y: '100%' },
        animate: { y: 0 },
        exit: { y: '100%' },
        transition: { type: 'spring' as const, damping: 34, stiffness: 340 },
      };

  return (
    <>
      {/* Disparador TEMPORAL (esquina superior derecha). Definir luego si va como
          FAB, ícono en header o gesto. */}
      <button className="chat-trigger" onClick={openChat} aria-label="Abrir chat">
        <img src="/chatbot-icon.png" alt="" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="chat-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          >
            <motion.div
              className="chat-sheet"
              {...sheetMotion}
              drag="y"
              dragControls={controls}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.5 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 120) close();
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="chat-handle" onPointerDown={(e) => controls.start(e)} aria-hidden />

              <div className="chat-body">
                <motion.div
                  key={busy ? 'busy' : greeting}
                  className="chat-greeting"
                  initial={reduce ? false : { opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.32 }}
                >
                  {busy ? 'Creando…' : greeting}
                </motion.div>
                {error && <div className="chat-error">{error}</div>}
              </div>

              <div className="chat-input">
                <input
                  className="chat-field"
                  placeholder="Escribí algo…"
                  value={input}
                  disabled={busy}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void onSubmit(input);
                    }
                  }}
                />
                <button
                  className={`chat-wave ${recording ? 'recording' : ''}`}
                  onClick={() => setRecording((r) => !r)}
                  aria-label={recording ? 'Detener dictado' : 'Dictar por voz'}
                  aria-pressed={recording}
                >
                  {/* Onda de audio dibujada a mano (no existe en el set de íconos). */}
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                </button>
                <button
                  className="chat-send"
                  onClick={() => void onSubmit(input)}
                  disabled={!input.trim() || busy}
                  aria-label="Enviar"
                >
                  <ArrowUp size={20} />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
