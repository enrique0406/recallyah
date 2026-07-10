import { useCallback, useEffect, useRef, useState } from "react";
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";

// Corte duro del dictado, igual que el web (ChatSheet).
export const MAX_SECONDS = 12;

// El evento `error` trae códigos de la Web Speech API. Traducimos solo los que
// el usuario puede accionar; el resto cae al mensaje genérico.
const ERROR_MESSAGES: Record<string, string> = {
  "not-allowed": "Necesito permiso del micrófono para dictar.",
  "service-not-allowed": "Este teléfono no tiene dictado por voz disponible.",
  "language-not-supported": "El dictado en español no está disponible acá.",
  "audio-capture": "No pude usar el micrófono.",
  network: "Sin conexión para transcribir. Probá escribiendo.",
  "no-speech": "No te escuché. Probá de nuevo.",
};

/**
 * Dictado por voz (fase 2 del asistente). Calca el flujo del web: `es-ES`,
 * resultados parciales en vivo, corte a los 12s con cuenta regresiva.
 *
 * A diferencia del web —donde cada `result` trae el acumulado de la sesión— en
 * Android con `continuous` cada final es un segmento nuevo, así que acumulamos
 * los finales y mostramos el parcial en curso pegado al final.
 */
export function useDictation({
  onText,
  onError,
  maxChars,
}: {
  onText: (text: string) => void;
  onError?: (message: string) => void;
  maxChars: number;
}) {
  const onTextRef = useRef(onText);
  const onErrorRef = useRef(onError);
  onTextRef.current = onText;
  onErrorRef.current = onError;

  // El módulo nativo solo existe en el dev build recompilado; si falta, la onda
  // no se muestra (igual que el web esconde el botón sin SpeechRecognition).
  const [supported] = useState(() => {
    try {
      return ExpoSpeechRecognitionModule.isRecognitionAvailable();
    } catch {
      return false;
    }
  });

  const [listening, setListening] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(MAX_SECONDS);

  const finalRef = useRef("");
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimers = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
    timeoutRef.current = null;
    intervalRef.current = null;
  }, []);

  // Sin reconocedor en el sistema nunca arrancamos, así que no hay nada que
  // cortar: no tocamos el módulo nativo. La hoja llama a `stop()` al cerrarse
  // aunque el dictado no exista.
  const stop = useCallback(() => {
    clearTimers();
    if (!supported) return;
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {
      /* ya estaba detenido */
    }
    setListening(false);
  }, [clearTimers, supported]);

  useSpeechRecognitionEvent("result", (event) => {
    const chunk = event.results[0]?.transcript?.trim();
    if (!chunk) return;
    const merged = `${finalRef.current} ${chunk}`.trim();
    if (event.isFinal) finalRef.current = merged;
    onTextRef.current(merged.slice(0, maxChars));
  });

  useSpeechRecognitionEvent("error", (event) => {
    // `aborted` es el corte que pedimos nosotros (cerrar la hoja): no es un fallo.
    if (event.error !== "aborted") {
      onErrorRef.current?.(
        ERROR_MESSAGES[event.error] ?? "No pude escuchar. Probá escribiendo.",
      );
    }
    clearTimers();
    setListening(false);
  });

  useSpeechRecognitionEvent("end", () => {
    clearTimers();
    setListening(false);
  });

  // Si la hoja se desmonta escuchando, cortamos el reconocedor nativo.
  useEffect(
    () => () => {
      clearTimers();
      if (!supported) return;
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {
        /* no estaba activo */
      }
    },
    [clearTimers, supported],
  );

  const start = useCallback(async () => {
    if (!supported || listening) return;

    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!perm.granted) {
      onErrorRef.current?.(ERROR_MESSAGES["not-allowed"]);
      return;
    }

    finalRef.current = "";
    setSecondsLeft(MAX_SECONDS);
    setListening(true);

    ExpoSpeechRecognitionModule.start({
      lang: "es-ES",
      interimResults: true,
      continuous: true,
      maxAlternatives: 1,
    });

    timeoutRef.current = setTimeout(stop, MAX_SECONDS * 1000);
    intervalRef.current = setInterval(() => {
      setSecondsLeft((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
  }, [supported, listening, stop]);

  const toggle = useCallback(() => {
    if (listening) stop();
    else void start();
  }, [listening, start, stop]);

  return { supported, listening, secondsLeft, start, stop, toggle };
}
