import type { AppCategory } from "./recoveredTime";

// Mapa curado de paquetes → categoría. Lo que no está acá es "other" (neutro).
// Redes / juegos / entretenimiento restan; música y productividad no.
const PACKAGES: Record<string, AppCategory> = {
  // Social
  "com.instagram.android": "social",
  "com.facebook.katana": "social",
  "com.facebook.lite": "social",
  "com.twitter.android": "social",
  "com.zhiliaoapp.musically": "social", // TikTok
  "com.ss.android.ugc.aweme": "social",
  "com.snapchat.android": "social",
  "com.whatsapp": "social",
  "org.telegram.messenger": "social",
  "com.discord": "social",
  "com.reddit.frontpage": "social",
  "com.linkedin.android": "social",
  "com.pinterest": "social",
  "com.google.android.youtube": "entertainment",
  "com.google.android.apps.youtube.music": "music",
  "com.netflix.mediaclient": "entertainment",
  "com.amazon.avod.thirdpartyclient": "entertainment",
  "com.disney.disneyplus": "entertainment",
  "tv.twitch.android.app": "entertainment",
  "com.spotify.music": "music",
  "com.apple.android.music": "music",
  "com.android.vending": "other",
  "com.google.android.gm": "productivity",
  "com.microsoft.office.outlook": "productivity",
  "com.google.android.apps.docs.editors.docs": "productivity",
  "com.notion.id": "productivity",
  "com.todoist": "productivity",
  "com.slack": "productivity",
  // Juegos frecuentes (el resto de juegos cae en heurística de abajo)
  "com.king.candycrushsaga": "games",
  "com.supercell.clashofclans": "games",
  "com.roblox.client": "games",
  "com.mojang.minecraftpe": "games",
};

const GAME_HINT = /(game|juego|play\.games|unity|unreal)/i;

export function categoryOfPackage(packageName: string): AppCategory {
  const known = PACKAGES[packageName];
  if (known) return known;
  if (GAME_HINT.test(packageName)) return "games";
  return "other";
}
