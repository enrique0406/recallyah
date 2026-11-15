import { Linking } from "react-native";

// Imágenes y videos de un ejercicio (v2 de la app). El gimnasio los pone como LINK
// en el Board; acá solo se muestran. Nunca se descarga nada por nuestra cuenta: una
// imagen se pide con <Image source={{ uri }}>, y el video se abre fuera de la app.

/** Solo http(s): descarta "javascript:", "file:", vacíos y texto suelto. */
export function safeHttpUrl(raw: string | null | undefined): string | null {
  const v = (raw ?? "").trim();
  if (!/^https?:\/\/[^\s]+$/i.test(v)) return null;
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Id de un video de YouTube (watch?v=, youtu.be/, shorts/, embed/), o null. */
export function youtubeId(raw: string | null | undefined): string | null {
  const url = safeHttpUrl(raw);
  if (!url) return null;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^(www|m)\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.split("/")[1] ?? null;
    else if (host === "youtube.com" || host === "music.youtube.com") {
      if (u.pathname === "/watch") id = u.searchParams.get("v");
      else {
        const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([^/?#]+)/);
        id = m ? m[1] : null;
      }
    }
    return id && /^[\w-]{6,20}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** Miniatura de un video (para mostrarla mientras el video se abre fuera de la app). */
export function youtubeThumb(raw: string | null | undefined): string | null {
  const id = youtubeId(raw);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}

/** ¿Este paso trae algo para mostrar? (decide si aparece el botón "Ver cómo"). */
export function hasExerciseMedia(step: { mediaUrl?: string | null; youtubeUrl?: string | null }): boolean {
  return !!safeHttpUrl(step.mediaUrl) || !!safeHttpUrl(step.youtubeUrl);
}

/** Abre un link fuera de la app (YouTube app o navegador). Devuelve false si no pudo. */
export async function openExternal(raw: string | null | undefined): Promise<boolean> {
  const url = safeHttpUrl(raw);
  if (!url) return false;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
