import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { runChat, type ChatMessage } from '@/data/assistant';
import { Sparkles, X, Mic, Send, Volume2, VolumeX } from '@/shared/ui/icons';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SR: any =
  typeof window !== 'undefined' &&
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
const ttsAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;

const GREETING: ChatMessage = {
  role: 'assistant',
  content:
    '¡Hola! Soy tu asistente. Decime qué querés organizar y lo agrego: por ejemplo “gym lunes y miércoles a las 6” o “tomar agua 3 veces por semana”.',
};

export default function Assistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speak, setSpeak] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recRef = useRef<any>(null);

  // Autoscroll al último mensaje.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading, open]);

  const speakText = (t: string) => {
    if (!ttsAvailable || !t) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(t);
      u.lang = 'es-ES';
      window.speechSynthesis.speak(u);
    } catch {
      /* ignore */
    }
  };

  const toggleSpeak = () => {
    if (speak) window.speechSynthesis?.cancel();
    setSpeak((v) => !v);
  };

  const startListening = () => {
    if (!SR) return;
    const rec = new SR();
    rec.lang = 'es-ES';
    rec.interimResults = true;
    rec.continuous = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (e: any) => {
      let txt = '';
      for (let i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript;
      setInput(txt);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const toggleMic = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
    } else {
      startListening();
    }
  };

  const send = async (textArg?: string) => {
    const content = (textArg ?? input).trim();
    if (!content || loading) return;
    if (listening) {
      recRef.current?.stop();
      setListening(false);
    }
    const base: ChatMessage[] = [...messages, { role: 'user', content }];
    setMessages(base);
    setInput('');
    setLoading(true);
    try {
      const { messages: updated, reply, actions } = await runChat(base);
      if (!reply && actions.length) updated.push({ role: 'assistant', content: `${actions.join('. ')}.` });
      setMessages(updated);
      if (speak) speakText(reply || actions.join('. '));
    } catch (e) {
      setMessages([...base, { role: 'assistant', content: `⚠ ${(e as Error).message}` }]);
    } finally {
      setLoading(false);
    }
  };

  // Solo se muestran burbujas de usuario y de asistente con texto.
  const visible = messages.filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content);

  return (
    <>
      <button
        className="assist-fab"
        onClick={() => setOpen(true)}
        aria-label="Abrir asistente"
      >
        <Sparkles />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          >
            <motion.div
              className="assist-sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sheet-grip" />
              <div className="assist-head">
                <span className="assist-title">
                  <Sparkles size={16} /> Asistente
                </span>
                <div className="assist-head__actions">
                  {ttsAvailable && (
                    <button
                      className={`assist-icon ${speak ? 'on' : ''}`}
                      onClick={toggleSpeak}
                      aria-label={speak ? 'Silenciar voz' : 'Leer respuestas en voz'}
                      aria-pressed={speak}
                    >
                      {speak ? <Volume2 size={18} /> : <VolumeX size={18} />}
                    </button>
                  )}
                  <button className="assist-icon" onClick={() => setOpen(false)} aria-label="Cerrar">
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="assist-msgs" ref={scrollRef}>
                {visible.map((m, i) => (
                  <div key={i} className={`assist-bubble assist-bubble--${m.role}`}>
                    {m.content}
                  </div>
                ))}
                {loading && (
                  <div className="assist-bubble assist-bubble--assistant assist-typing">
                    <span />
                    <span />
                    <span />
                  </div>
                )}
              </div>

              <div className="assist-input">
                {SR && (
                  <button
                    className={`assist-icon assist-mic ${listening ? 'on' : ''}`}
                    onClick={toggleMic}
                    aria-label={listening ? 'Detener dictado' : 'Dictar por voz'}
                    aria-pressed={listening}
                  >
                    <Mic size={20} />
                  </button>
                )}
                <textarea
                  className="assist-text"
                  placeholder={listening ? 'Escuchando…' : 'Escribí o dictá…'}
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                />
                <button
                  className="assist-send"
                  onClick={() => void send()}
                  disabled={!input.trim() || loading}
                  aria-label="Enviar"
                >
                  <Send size={18} />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
