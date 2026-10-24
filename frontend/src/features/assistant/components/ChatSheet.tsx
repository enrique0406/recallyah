import { useEffect, useRef, useState } from 'react';
import { getUser, updateProfile } from '@/data/auth';
import Modal from '@/shared/ui/Modal';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import i18n, { intlLocale } from '@/i18n/appI18n';
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'framer-motion';
import { ArrowUp } from '@/shared/ui/icons';
import { extractItems, MAX_INPUT_CHARS, type ExtractedItem } from '@/data/ai';
import { ApiError } from '@/data/http';
import { useStore } from '@/data/store';
import { useTags } from '@/data/tagStore';
import { useTheme } from '@/data/theme';
import { FREE_LIMITS, isPro } from '@/shared/pro';
import { useProModal } from '@/data/proModal';

// Cuenta palabras (separadas por espacios) del texto del pedido.
function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

// Captura por voz o texto (≤12s de dictado, ≤500 caracteres). La IA SOLO crea
// hábitos/rutinas: devuelve JSON, la app los crea (varios a la vez si conviene)
// y el sheet se cierra mostrando la pantalla donde aparecen.

const MAX_SECONDS = 12;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SR: any =
  typeof window !== 'undefined' &&
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

// Captura, no conversación: el copy deja claro que esto crea hábitos/rutinas a
// partir de voz o texto, no que sea un chat que responde.
function pickGreeting(name?: string): string {
  const n = name?.trim();
  const pool = [
    i18n.t('assistant.saludos.queCreamos'),
    n ? i18n.t('assistant.saludos.decimeConNombre', { name: n }) : i18n.t('assistant.saludos.decimeSinNombre'),
    i18n.t('assistant.saludos.dictaOEscribi'),
    i18n.t('assistant.saludos.captura'),
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

// Tags existentes (no archivados) para que la IA reutilice y no duplique.
// Etiquetas existentes (del sistema nuevo) para dar contexto a la IA.
function currentTags(): string[] {
  return useTags.getState().tags.map((t) => t.name);
}

export default function ChatSheet() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [greeting, setGreeting] = useState('');
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(MAX_SECONDS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Consentimiento de la IA (igual que la app): sin él el backend responde 403,
  // así que se pide antes de abrir el chat la primera vez.
  const [askConsent, setAskConsent] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);

  const controls = useDragControls();
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const name = useTheme((s) => s.name);
  const addItem = useStore((s) => s.addItem);
  const showPro = useProModal((s) => s.show);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recRef = useRef<any>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimers = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
    timeoutRef.current = null;
    intervalRef.current = null;
  };

  const stopListening = () => {
    clearTimers();
    try {
      recRef.current?.stop();
    } catch {
      /* ignore */
    }
    setListening(false);
  };

  const openChat = () => {
    if (!getUser()?.aiConsent) {
      setAskConsent(true);
      return;
    }
    setGreeting(pickGreeting(name));
    setError(null);
    setInput('');
    setOpen(true);
  };

  const close = () => {
    stopListening();
    setOpen(false);
    setBusy(false);
    setError(null);
    setInput('');
  };

  // Limpieza al desmontar (corre solo una vez).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => stopListening(), []);

  // El asistente NO se auto-abre: se invoca con el botón flotante (.chat-trigger).
  // Así la home respira y el momento de palomear es el protagonista al entrar.

  const startListening = () => {
    if (!SR || listening) return;
    setError(null);
    const rec = new SR();
    // Dictado en el idioma de la app (en español, es-ES como antes).
    rec.lang = i18n.language === 'es' ? 'es-ES' : intlLocale();
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;
    let acc = '';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (e: any) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) acc += r[0].transcript;
        else interim += r[0].transcript;
      }
      setInput((acc + interim).trim().slice(0, MAX_INPUT_CHARS));
    };
    rec.onerror = () => stopListening();
    rec.onend = () => {
      clearTimers();
      setListening(false);
    };
    recRef.current = rec;
    setSecondsLeft(MAX_SECONDS);
    setListening(true);
    rec.start();

    // Corte duro a los 12s + cuenta regresiva.
    timeoutRef.current = setTimeout(stopListening, MAX_SECONDS * 1000);
    intervalRef.current = setInterval(() => {
      setSecondsLeft((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
  };

  const toggleMic = () => (listening ? stopListening() : startListening());

  const submit = async (raw: string) => {
    const text = raw.trim().slice(0, MAX_INPUT_CHARS);
    if (!text || busy) return;
    // Límite del plan gratis: máx N palabras por pedido. Avisa en el chat y abre
    // el modal de Pro; conserva el texto para que el usuario lo acorte.
    if (!isPro() && countWords(text) > FREE_LIMITS.aiWords) {
      stopListening();
      setError(t('assistant.errores.limitePalabras', { aiWordLimit: FREE_LIMITS.aiWords }));
      showPro();
      return;
    }
    stopListening();
    setBusy(true);
    setError(null);

    let res;
    try {
      res = await extractItems(text, currentTags());
    } catch (e) {
      // 429 = se acabaron los pedidos del día (3 en gratis) → ofrecer Pro, que es
      // la salida real; "probá de nuevo" sería mentirle, hoy no va a andar.
      const quotaExceeded = e instanceof ApiError && e.status === 429;
      setError(
        quotaExceeded
          ? (e as ApiError).message
          : t('auth.errores.sinConexion'),
      );
      if (quotaExceeded && !isPro()) showPro();
      setBusy(false);
      return;
    }

    if (!res.ok) {
      setError(res.message || t('assistant.errores.noEntendi'));
      setBusy(false);
      return;
    }

    // Mapea al store conectando la etiqueta de la IA al sistema de tags NUEVO:
    // crea el Tag (si hay cupo) y puebla item.tags, en vez del campo `tag` legado.
    const base = useStore.getState().items.filter((i) => !i.archived).length;
    const tagsApi = useTags.getState();
    res.items.forEach((it: ExtractedItem, i) => {
      const raw = it.tag?.trim().toLowerCase();
      let tags: string[] | undefined;
      if (raw) {
        tagsApi.createTag(raw); // crea si hay cupo y no existe; no-op si ya existe
        if (tagsApi.find(raw)) tags = [raw]; // usable si existe (creado o previo)
      }
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- se destructuran para excluirlos de `rest`
      const { steps: _steps, kind: _kind, ...rest } = it;
      addItem({ ...rest, tag: undefined, tags, order: base + i, archived: false });
    });

    // Mostrar dónde aparecieron: Hábitos si todos lo son, si no Rutinas.
    const route = res.items.every((it) => it.isHabit) ? '/habitos' : '/';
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

  const headline = busy
    ? t('assistant.creando')
    : listening
      ? t('assistant.escuchando', { secondsLeft })
      : greeting;

  return (
    <>
      <button className="chat-trigger" onClick={openChat} aria-label={t('assistant.crearPorVozOTexto')}>
        <img src="/chatbot-icon.png" alt="" />
      </button>

      <AnimatePresence>
        {askConsent && (
          <Modal title={t('assistant.consentimiento.titulo')} onClose={() => !savingConsent && setAskConsent(false)}>
            <p className="cfg-confirm-text">{t('assistant.consentimiento.cuerpo')}</p>
            <p className="cfg-confirm-text">
              {t('assistant.consentimiento.masDetalles')}{' '}
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setAskConsent(false);
                  navigate('/legal/privacidad');
                }}
              >
                {t('assistant.consentimiento.politicaPrivacidad')}
              </button>
              .
            </p>
            <div className="cfg-confirm-actions">
              <button className="btn-ghost" onClick={() => setAskConsent(false)} disabled={savingConsent}>
                {t('ajustes.dialogos.ahoraNo')}
              </button>
              <button
                className="cfg-pro-btn"
                disabled={savingConsent}
                onClick={() => {
                  setSavingConsent(true);
                  updateProfile({ aiConsent: true })
                    .then(() => {
                      setAskConsent(false);
                      openChat();
                    })
                    .catch(() => setError(t('assistant.consentimiento.errorGuardar')))
                    .finally(() => setSavingConsent(false));
                }}
              >
                {savingConsent ? t('general.auth.guardando') : t('assistant.consentimiento.aceptarYContinuar')}
              </button>
            </div>
          </Modal>
        )}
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
                  key={headline}
                  className="chat-greeting"
                  initial={reduce ? false : { opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.32 }}
                >
                  {headline}
                </motion.div>
                {error && <div className="chat-error">{error}</div>}
              </div>

              <div className="chat-input">
                <input
                  className="chat-field"
                  placeholder={listening ? t('assistant.escuchandoPlaceholder') : t('assistant.inputPlaceholder')}
                  value={input}
                  maxLength={MAX_INPUT_CHARS}
                  disabled={busy}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void submit(input);
                    }
                  }}
                />
                {SR && (
                  <button
                    className={`chat-wave ${listening ? 'recording' : ''}`}
                    onClick={toggleMic}
                    disabled={busy}
                    aria-label={listening ? t('assistant.detenerDictado') : t('assistant.dictarPorVoz')}
                    aria-pressed={listening}
                  >
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                  </button>
                )}
                <button
                  className="chat-send"
                  onClick={() => void submit(input)}
                  disabled={!input.trim() || busy}
                  aria-label={t('tabs.rutinas.crear')}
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
