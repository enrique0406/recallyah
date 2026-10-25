import { useEffect, useState, type ReactNode } from "react";
import { View } from "react-native";
import { Stack } from "expo-router";
// Efecto de módulo: inicializa i18next (detecta idioma del SO) ANTES de que
// se monte cualquier pantalla, así el primer render ya sale en el idioma
// correcto.
import "../src/i18n/config";
import { LanguageProvider } from "../src/i18n/LanguageProvider";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "../src/auth/AuthContext";
import { CounterSheetProvider } from "../src/features/habits/counterSheet";
import { StylePickerProvider } from "../src/features/store/stylePicker";
import { GeckoLayer } from "../src/features/notifications/GeckoLayer";
import { RemindersSync } from "../src/features/reminders/RemindersSync";
import { PushTokenSync } from "../src/features/notifications/PushTokenSync";
import { AppDaySync } from "../src/features/habits/AppDaySync";
import { WidgetSync } from "../src/widgets/WidgetSync";
import { WidgetTutorialTrigger } from "../src/features/widgets/WidgetTutorialTrigger";
import { WidgetTutorialModal } from "../src/features/widgets/WidgetTutorialModal";
import { WIDGETS_ENABLED } from "../src/widgets/enabled";
import { ProUpgrade } from "../src/features/config/ProUpgrade";
import { TimerSync } from "../src/features/habits/TimerSync";
import { queryClient } from "../src/lib/query";
import { fetchSnapshot, SNAPSHOT_KEY } from "../src/features/habits/api";
import { useTheme } from "../src/theme/useTheme";
import { ThemeModeProvider } from "../src/theme/ThemeMode";
import { useBrandFonts } from "../src/theme/fonts";
import { BootSplash } from "../src/features/boot/BootSplash";
import {
  SkeletonWindowProvider,
  useStartSkeletonWindow,
} from "../src/features/boot/useSkeletonGate";
import { bootMark } from "../src/lib/boottrace";
import { warmUpSound } from "../src/lib/sound";
import { initAds } from "../src/features/ads";
import { initRevenueCat, RevenueCatSync } from "../src/features/revenuecat";
import { AppDialog } from "../src/shell/dialog";
import { MiniToast } from "../src/shell/MiniToast";
import { RewardToast } from "../src/shell/RewardToast";
import { ChestScreen } from "../src/features/chests/ChestScreen";
import { PotionScreen } from "../src/features/inventory/PotionScreen";
import { StreakModals } from "../src/features/streak/StreakModals";
import { PetModals } from "../src/features/habits/PetModals";
import { StreakBadgeModal } from "../src/features/streak/StreakBadgeModal";
import { DailyWelcome } from "../src/features/celebration/DailyWelcome";
import { GymStatusSync } from "../src/features/gym/GymStatusSync";

// El nativo y el BootSplash muestran la misma imagen (lockup pequeño con
// recallyah). preventAutoHide evita que expo-router baje el nativo antes.
void SplashScreen.preventAutoHideAsync();

// Puerta de arranque (portada del BootGate del web): muestra el BootSplash
// animado ENCIMA de la app hasta que (a) pasó un mínimo de marca (~1.1s) y
// (b) el AuthProvider resolvió la sesión. Ahí dispara el "bloom" de salida y,
// al terminar, desmonta el splash revelando la app. La app se monta detrás desde
// el inicio, así el redirect a /login o /home ocurre tapado por el splash.
function BootGate({ children, fontsLoaded }: { children: ReactNode; fontsLoaded: boolean }) {
  const { status } = useAuth();
  const [phase, setPhase] = useState<"splash" | "leaving" | "done">("splash");
  const [minDone, setMinDone] = useState(false);
  // El armazón toma la posta del splash: la ventana se abre justo cuando el
  // splash termina de disolverse, no antes (si no, el mínimo se consumiría tapado
  // por el splash y no se vería nada).
  const startSkeletonWindow = useStartSkeletonWindow();

  // Mínimo de marca: garantiza que el splash no "parpadee". Bajado de 600ms a
  // 300ms — con el prefetch del snapshot, esperar más solo era tiempo regalado.
  useEffect(() => {
    const t = setTimeout(() => {
      bootMark("mínimo de marca cumplido (300ms)");
      setMinDone(true);
    }, 300);
    return () => clearTimeout(t);
  }, []);

  // El splash se va SOLO cuando la fuente de marca ya cargó, además de resolver la
  // sesión y el mínimo de marca. Clave: las pantallas se montan detrás recién con
  // la fuente lista (ver RootLayout), así Bricolage nunca se mide con la fuente del
  // sistema (más angosta) → no clipa el último glifo.
  useEffect(() => {
    if (phase === "splash" && minDone && status !== "loading" && fontsLoaded) {
      bootMark(`todo listo → bloom de salida (status=${status}, fuentes=${fontsLoaded})`);
      setPhase("leaving");
    }
  }, [phase, minDone, status, fontsLoaded]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {phase !== "done" && (
        <BootSplash
          leaving={phase === "leaving"}
          fontsReady={fontsLoaded}
          onExited={() => {
            bootMark("splash desmontado → ARMAZÓN VISIBLE");
            setPhase("done");
            startSkeletonWindow();
            // UMP puede mostrar un formulario nativo. Si arranca debajo del
            // splash el usuario no lo toca, el consentimiento queda en false y
            // los anuncios se apagan hasta matar la app.
            void initAds();
          }}
        />
      )}
    </View>
  );
}

// ARRANQUE: pide el snapshot apenas hay sesión CONFIRMADA, y no antes.
//
// Vivía suelto en el efecto de RootLayout, que corre FUERA del AuthProvider: en
// una instalación nueva (o con el llavero vacío) el GET /data salía sin
// Authorization y el backend contestaba 401. Y un 401 no es gratis en el
// api-client: borra el token de memoria Y del llavero (ver client.ts), con un
// `onUnauthorized` que en móvil no hace nada. Resultado: si ese 401 aterrizaba
// después de que el registro guardó su token, se llevaba puesto el token recién
// emitido — cuenta creada, sesión "activa" en la UI, cero datos y sin vuelta al
// login.
//
// Ahora espera a `authed`, así que cuesta un /auth/me de más antes de salir. Se
// paga con gusto: igual el BootGate no levanta el splash hasta que la sesión
// resuelve, y el snapshot sigue viajando en paralelo con la carga de fuentes.
function SnapshotPrefetch() {
  const { status } = useAuth();

  useEffect(() => {
    if (status !== "authed") return;
    bootMark("sesión lista → prefetch GET /data");
    void queryClient.prefetchQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  }, [status]);

  return null;
}

// Raíz de la app: el AuthProvider vive dentro del árbol de navegación (usa
// useRouter/useSegments) y protege las rutas. Sin headers nativos: cada pantalla
// arma su propio layout con el sistema visual de la web.
// Stack navegable + StatusBar, DENTRO del ThemeModeProvider para que el esquema
// (fondo de las pantallas y estilo de los íconos de estado) respete el override
// de tema del usuario, no solo el del SO.
function ThemedStack() {
  const t = useTheme();
  return (
    <>
      {/* Íconos de la barra de estado contrastando con el esquema activo. */}
      <StatusBar style={t.scheme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: t.colors.bg },
          animation: "fade_from_bottom",
          animationDuration: 320,
        }}
      />
    </>
  );
}

export default function RootLayout() {
  // Carga las fuentes de marca al arrancar. GATEAMOS el montaje de las pantallas
  // con esto: si una pantalla se mide antes de que Bricolage cargue, RN cachea el
  // ancho de la fuente del sistema (más angosta) y al entrar Bricolage clipa el
  // último glifo (Semana→Seman). Montándolas recién con la fuente lista, cada
  // texto se mide una sola vez y con la fuente correcta.
  const [fontsLoaded, fontError] = useBrandFonts();
  // Si la fuente fallara (raro: van bundleadas), montamos igual con la del sistema
  // en vez de quedar trabados en el splash.
  const fontsReady = fontsLoaded || !!fontError;

  // El splash nativo (mismo lockup) lo baja BootSplash.onLayout.

  // El snapshot ya no se pide acá: este efecto corre fuera del AuthProvider y no
  // puede saber si hay sesión. Lo pide <SnapshotPrefetch/>, que sí está adentro y
  // espera a `authed` (ver arriba el porqué).
  useEffect(() => {
    warmUpSound(); // construye el AudioPlayer nativo ahora, no en el primer palomeo
    // RevenueCat: configura el SDK una sola vez, anónimo (el appUserID real lo
    // asocia <RevenueCatSync/> apenas la sesión resuelve). Sin paywall ni
    // compras visibles todavía — solo deja el SDK listo. Idempotente y a
    // prueba de binarios sin el módulo nativo o sin API key.
    void initRevenueCat();
    // Mobile Ads arranca cuando el splash se va (ver BootGate.onExited).
  }, []);

  useEffect(() => {
    if (fontsReady) bootMark("fuentes de marca listas");
  }, [fontsReady]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <LanguageProvider>
      <ThemeModeProvider>
        <KeyboardProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              {/* Snapshot en cuanto la sesión está confirmada. NO va gateado por
                  `fontsReady`: la red tiene que correr en paralelo con las fuentes. */}
              <SnapshotPrefetch />
              {/* Sincroniza el appUserID de RevenueCat con la sesión (login/logout/
                  cambio de usuario). Tampoco va gateado por `fontsReady`: es plomería,
                  no UI. */}
              <RevenueCatSync />
              <StylePickerProvider>
              <CounterSheetProvider>
                {/* La ventana del armazón de carga: envuelve al BootGate (que la
                    abre al irse el splash) y a las pantallas (que la leen). */}
                <SkeletonWindowProvider>
                  <BootGate fontsLoaded={fontsReady}>
                    {/* Montamos las pantallas SOLO con la fuente lista (anti-clip). */}
                    {fontsReady ? <ThemedStack /> : null}
                    {/* Hoja de Pro: HERMANA del Stack, no de una pantalla en particular
                        (antes vivía en (tabs)/_layout.tsx). `showPro(...)` se puede
                        llamar desde CUALQUIER pantalla (p.ej. /tienda, que se apila
                        ENCIMA de (tabs) en el Stack raíz) — montada adentro de (tabs),
                        su Modal quedaba atrás de la pantalla apilada y no se veía hasta
                        volver a (tabs). Acá arriba, por delante de todo el Stack. */}
                    {fontsReady ? <ProUpgrade /> : null}
                    {/* Tutorial "cómo agregar el widget" (solo iOS): la hoja que lo
                        pinta. Se abre desde el trigger automático de acá abajo o
                        desde la fila de Ajustes — mismo store, un solo lugar donde
                        vive el <Modal/>. Widgets desactivados (ver
                        src/widgets/enabled.ts) — nada llama a showWidgetTutorial()
                        mientras tanto, pero se deja gateado igual por las dudas. */}
                    {fontsReady && WIDGETS_ENABLED ? <WidgetTutorialModal /> : null}
                    {/* Toasts del gecko: por encima de las pantallas, bajo el splash. */}
                    {fontsReady ? <GeckoLayer /> : null}
                    {/* Cofre a pantalla completa (Parte 8) y mini notificaciones de
                        premio (+XP, +monedas, barra del cofre). Dentro del
                        QueryClientProvider: leen el snapshot y /chests. */}
                    {fontsReady ? <ChestScreen /> : null}
                    {fontsReady ? <PotionScreen /> : null}
                    {fontsReady ? <StreakModals /> : null}
                    {fontsReady ? <PetModals /> : null}
                    {fontsReady ? <RewardToast /> : null}
                    {/* Recordatorios de evento del SO (notificaciones locales). */}
                    {fontsReady ? <RemindersSync /> : null}
                    {fontsReady ? <TimerSync /> : null}
                    {/* Push del gecko: registra el token si ya hay permiso. */}
                    {fontsReady ? <PushTokenSync /> : null}
                    {/* Día de uso: de acá sale la racha de conexión del gecko. */}
                    {fontsReady ? <AppDaySync /> : null}
                    {/* Resumen semanal: aparece solo, una vez, al abrir la app un lunes
                        (ver WeeklySummaryTrigger). El modal vive acá para que el trigger
                        y una futura entrada manual (Ajustes) puedan compartirlo. */}
                    {/* Resumen semanal APAGADO: lo reemplaza la pantalla de la racha
                        (spec 6.1). Se deja el código por si Oscar lo quiere de vuelta. */}
                    {/* Insignia de racha 10/30/50/100 días (Parte 6, estilo TikTok). */}
                    {fontsReady ? <StreakBadgeModal /> : null}
                    {/* Bienvenida diaria con Coral (una vez al día). */}
                    {fontsReady ? <DailyWelcome /> : null}
                    {/* Resultado de la solicitud al gimnasio (aprobado / no). */}
                    {fontsReady ? <GymStatusSync /> : null}
                    {/* Al quinto día distinto de uso, abre el tutorial del widget UNA vez.
                        Widgets desactivados (ver src/widgets/enabled.ts) — no montado. */}
                    {fontsReady && WIDGETS_ENABLED ? <WidgetTutorialTrigger /> : null}
                    {/* Widget de racha 2×2 (iOS): empuja tema+copy a la extensión nativa.
                        Widgets desactivados (ver src/widgets/enabled.ts) — no montado. */}
                    {fontsReady && WIDGETS_ENABLED ? <WidgetSync /> : null}
                  </BootGate>
                </SkeletonWindowProvider>
              </CounterSheetProvider>
              </StylePickerProvider>
            </AuthProvider>
          </QueryClientProvider>
          {/* Diálogos de la app (confirmaciones, avisos, premios). Fuera del
              QueryClientProvider y del BootGate a propósito: es la capa más
              alta, y un fallo de arranque también tiene que poder avisar. */}
          <AppDialog />
          <MiniToast />
        </KeyboardProvider>
      </ThemeModeProvider>
      </LanguageProvider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
