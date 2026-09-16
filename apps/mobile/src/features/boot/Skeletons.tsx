import { useMemo } from "react";
import { StyleSheet, useWindowDimensions, View, type DimensionValue } from "react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { Sk, SkeletonSweep, SkLine, SkRise, useSkCardStyle } from "./Skeleton";

// Armazones de carga POR PANTALLA, portados del AppSkeleton del web: cada uno
// calca la posición real de los elementos de su sección (tarjetas, zona de la
// mascota, grilla del mes, agenda…), no un spinner genérico. Así, cuando llegan
// los datos, el contenido aparece DONDE ya estaba su hueco y la pantalla no
// salta.
//
// Diferencia deliberada con el web: en móvil, la cabecera de cada pantalla
// (título, buscador, lentes) se pinta SIEMPRE — está fuera del `isLoading` —, así
// que el skeleton cubre solo la zona de la lista. El web tiene que dibujar
// también la cabecera porque allá el armazón reemplaza la app entera.
//
// Cada armazón se envuelve en <SkeletonSweep> (el reloj compartido del shimmer)
// y numera sus piezas de arriba abajo con `i` para el revelado en cascada.

// -----------------------------------------------------------------------------
// Piezas comunes
// -----------------------------------------------------------------------------

/** Tarjeta tipo rutina/hábito: check redondo + nombre + chips de meta. Calca
 *  ItemCard/HabitRow (check 36, padding 14/16, gap 12, radio 12). */
function SkCard({
  i,
  width,
  chips = 2,
  heat = false,
}: {
  i: number;
  /** Ancho de la línea del nombre: las tarjetas reales no tienen todas el mismo
   *  largo de texto, y un armazón con todas iguales se ve artificial. */
  width: DimensionValue;
  chips?: number;
  heat?: boolean;
}) {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const card = useSkCardStyle();

  return (
    <SkRise i={i}>
      <View style={[s.card, card]}>
        <Sk style={s.check} />
        <View style={s.cardBody}>
          <Sk style={[s.name, { width }]} />
          {chips > 0 && (
            <View style={s.meta}>
              {Array.from({ length: chips }).map((_, k) => (
                <Sk key={k} style={[s.chip, { width: k === 0 ? 54 : 38 }]} />
              ))}
            </View>
          )}
          {heat && (
            <View style={s.miniHeat}>
              {Array.from({ length: 14 }).map((_, k) => (
                <View key={k} style={[s.miniCell, { backgroundColor: t.heat[0] }]} />
              ))}
            </View>
          )}
        </View>
      </View>
    </SkRise>
  );
}

// -----------------------------------------------------------------------------
// Rutinas — cabeceras de franja + tarjetas
// -----------------------------------------------------------------------------

/** Dos franjas ("Mañana", "Tarde") con sus tarjetas: la forma más habitual de la
 *  lente "Hoy", que es la que abre por defecto. */
export function RoutinesSkeleton() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const SECTIONS: { width: DimensionValue; chips: number }[][] = [
    [
      { width: "62%", chips: 2 },
      { width: "72%", chips: 1 },
      { width: "50%", chips: 2 },
    ],
    [
      { width: "66%", chips: 1 },
      { width: "55%", chips: 0 },
    ],
  ];
  let i = 0;

  return (
    <SkeletonSweep>
      <View style={s.list}>
        {SECTIONS.map((cards, si) => (
          <View key={si} style={s.daypart}>
            <SkLine i={i++} style={s.daypartHead} />
            <View style={s.group}>
              {cards.map((c, ci) => (
                <SkCard key={ci} i={i++} width={c.width} chips={c.chips} />
              ))}
            </View>
          </View>
        ))}
      </View>
    </SkeletonSweep>
  );
}

// -----------------------------------------------------------------------------
// Hábitos — zona de la mascota + card de progreso + filas con mini-heatmap
// -----------------------------------------------------------------------------

export function HabitsSkeleton() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const card = useSkCardStyle();
  const { width } = useWindowDimensions();
  // Mismo cálculo que PetZone: el gecko ocupa 66% del ancho (acotado) en un
  // escenario cuadrado (antes 0.82× de alto, recortaba las animaciones).
  const petSize = Math.round(Math.min(300, Math.max(210, width * 0.66)));

  const ROWS: DimensionValue[] = ["64%", "52%", "70%"];
  let i = 2; // 0 y 1 los usan la zona de mascota y la card de progreso

  return (
    <SkeletonSweep>
      <View style={s.list}>
        {/* Zona de la mascota: eyebrow + el escenario del gecko + fase + barra. */}
        <SkRise i={0}>
          <View style={[s.petZone, card]}>
            <Sk style={s.petLabel} />
            <Sk style={[s.petStage, { width: petSize, height: petSize }]} />
            <Sk style={s.petPhase} />
            <Sk style={s.petTrack} />
          </View>
        </SkRise>

        {/* Card de progreso: eyebrow → cifra grande + subtítulo → divisor → metas. */}
        <SkRise i={1}>
          <View style={[s.progCard, card]}>
            <Sk style={s.progLabel} />
            <View style={s.progHero}>
              <View style={s.progHeroText}>
                <Sk style={s.progBig} />
                <Sk style={s.progBigSub} />
              </View>
            </View>
            <View style={[s.progDivider, { backgroundColor: t.colors.border }]} />
            <View style={s.progMetaGroup}>
              <Sk style={s.progMetaRow} />
              <Sk style={[s.progMetaRow, { width: "62%" }]} />
            </View>
          </View>
        </SkRise>

        <View style={s.group}>
          {ROWS.map((w, ri) => (
            <SkCard key={ri} i={i++} width={w} chips={2} heat />
          ))}
        </View>
      </View>
    </SkeletonSweep>
  );
}

// -----------------------------------------------------------------------------
// Notas — grupos ("Hoy", "Esta semana") con filas: punto + título + preview + tag
// -----------------------------------------------------------------------------

export function NotesSkeleton() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const card = useSkCardStyle();
  const GROUPS = [3, 2];
  let i = 0;

  return (
    <SkeletonSweep>
      <View style={s.notesList}>
        {GROUPS.map((count, gi) => (
          <View key={gi} style={s.group}>
            <SkLine i={i++} style={s.groupTitle} />
            {Array.from({ length: count }).map((_, ni) => (
              <SkRise key={ni} i={i++}>
                <View style={[s.noteRow, card]}>
                  <Sk style={s.noteDot} />
                  <View style={s.noteBody}>
                    <Sk style={s.noteTitle} />
                    <Sk style={s.notePreview} />
                    <Sk style={s.noteTag} />
                  </View>
                </View>
              </SkRise>
            ))}
          </View>
        ))}
      </View>
    </SkeletonSweep>
  );
}

// -----------------------------------------------------------------------------
// Calendario — barra de mes + grilla de 6 semanas + filtros + agenda del día
// -----------------------------------------------------------------------------

// Celdas con evento (el puntito debajo del número): sin ellas la grilla se ve
// muerta y no anticipa lo que va a aparecer.
const CAL_DOTS = new Set([3, 8, 12, 17, 23, 29, 34]);

// Orden del revelado en cascada, de arriba abajo. A diferencia de las otras
// pantallas (una pieza = un paso), acá hay bloques que entran JUNTOS: los 7 días
// de la cabecera comparten paso, y la grilla avanza por FILA — 42 retardos
// distintos se leerían como ruido, no como cascada.
const CAL_I = {
  navPrev: 0,
  monthTitle: 1,
  navNext: 2,
  weekHead: 3,
  gridRow0: 4, // filas 4..9 (6 semanas)
  pills: 10, // 10..13 (4 filtros)
  dayHead: 14,
  firstCard: 15,
} as const;

export function CalendarSkeleton() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);

  return (
    <SkeletonSweep>
      <View style={s.list}>
        {/* Barra de mes: ‹ + "Julio 2026" + › */}
        <View style={s.monthBar}>
          <SkLine i={CAL_I.navPrev} style={s.navBtn} />
          <SkLine i={CAL_I.monthTitle} style={s.monthTitle} />
          <SkLine i={CAL_I.navNext} style={s.navBtn} />
        </View>

        {/* Cabecera L M M J V S D */}
        <View style={s.weekRow}>
          {Array.from({ length: 7 }).map((_, n) => (
            <View key={n} style={s.weekHeadCell}>
              <SkLine i={CAL_I.weekHead} style={s.weekHead} />
            </View>
          ))}
        </View>

        {/* Grilla del mes: 6 semanas × 7 días. */}
        <View style={s.grid}>
          {Array.from({ length: 6 }).map((_, wi) => (
            <View key={wi} style={s.gridWeek}>
              {Array.from({ length: 7 }).map((_, ci) => (
                <SkRise key={ci} i={CAL_I.gridRow0 + wi} style={s.cell}>
                  <Sk style={s.dayCircle} />
                  {CAL_DOTS.has(wi * 7 + ci) && (
                    <View style={[s.dayDot, { backgroundColor: t.colors.textFaint }]} />
                  )}
                </SkRise>
              ))}
            </View>
          ))}
        </View>

        {/* Filtro por tipo: Todos / Rutinas / Hábitos / Eventos */}
        <View style={s.pills}>
          {[58, 68, 66, 62].map((w, n) => (
            <SkLine key={n} i={CAL_I.pills + n} style={[s.pill, { width: w }]} />
          ))}
        </View>

        {/* Agenda del día seleccionado */}
        <SkLine i={CAL_I.dayHead} style={s.dayHead} />
        <View style={s.group}>
          <SkCard i={CAL_I.firstCard} width="58%" chips={1} />
          <SkCard i={CAL_I.firstCard + 1} width="68%" chips={1} />
        </View>
      </View>
    </SkeletonSweep>
  );
}

// -----------------------------------------------------------------------------

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    // Mismo encuadre que el contentContainerStyle de cada lista real.
    list: { paddingHorizontal: t.spacing.lg, paddingTop: 4 },
    notesList: { paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.md, gap: t.spacing.lg },
    group: { gap: t.spacing.sm },

    // -- Tarjeta (ItemCard / HabitRow) --
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.md,
      borderRadius: t.radius.md,
      paddingVertical: 14,
      paddingHorizontal: t.spacing.lg,
    },
    check: { width: 36, height: 36, borderRadius: t.radius.full },
    cardBody: { flex: 1, minWidth: 0, gap: 7 },
    name: { height: 15, borderRadius: 6 },
    meta: { flexDirection: "row", gap: t.spacing.sm },
    chip: { height: 13, borderRadius: t.radius.pill },
    miniHeat: {
      flexDirection: "row",
      gap: 4,
      alignSelf: "flex-start",
      marginTop: 4,
      paddingVertical: 5,
      paddingHorizontal: 6,
      borderRadius: 8,
      backgroundColor: t.colors.surface2,
    },
    miniCell: { width: 11, height: 11, borderRadius: 3 },

    // -- Rutinas --
    daypart: { marginBottom: t.spacing.lg },
    daypartHead: { width: 78, height: 11, borderRadius: 4, marginTop: t.spacing.md, marginBottom: t.spacing.sm },

    // -- Hábitos: zona de mascota --
    petZone: {
      borderRadius: t.radius.lg,
      paddingTop: t.spacing.lg,
      paddingBottom: t.spacing.md,
      paddingHorizontal: t.spacing.lg,
      alignItems: "center",
      gap: t.spacing.sm,
      marginBottom: t.spacing.sm,
    },
    petLabel: { width: 96, height: 12, borderRadius: 4 },
    petStage: { borderRadius: t.radius.lg },
    petPhase: { width: 74, height: 11, borderRadius: 4 },
    petTrack: { alignSelf: "stretch", height: 26, borderRadius: t.radius.pill, marginTop: t.spacing.sm },

    // -- Hábitos: card de progreso --
    progCard: { borderRadius: t.radius.lg, padding: 16, gap: 14, marginBottom: t.spacing.sm },
    progLabel: { width: 110, height: 12, borderRadius: 4 },
    progHero: { flexDirection: "row", alignItems: "center", gap: 16 },
    progHeroText: { flex: 1, minWidth: 0, gap: 6 },
    progBig: { width: "55%", height: 24, borderRadius: 6 },
    progBigSub: { width: "78%", height: 13, borderRadius: 5 },
    progDivider: { height: 1 },
    progMetaGroup: { gap: 8 },
    progMetaRow: { width: "80%", height: 13, borderRadius: 5 },

    // -- Notas --
    groupTitle: { width: 84, height: 11, borderRadius: 4 },
    noteRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: t.spacing.md,
      borderRadius: t.radius.lg,
      paddingVertical: t.spacing.md,
      paddingHorizontal: t.spacing.md,
    },
    noteDot: { width: 12, height: 12, borderRadius: t.radius.full, marginTop: 3 },
    noteBody: { flex: 1, gap: 6 },
    noteTitle: { width: "55%", height: 15, borderRadius: 6 },
    notePreview: { width: "85%", height: 12, borderRadius: 5, opacity: 0.7 },
    noteTag: { width: 46, height: 13, borderRadius: t.radius.pill, marginTop: 2 },

    // -- Calendario --
    monthBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: t.spacing.md,
    },
    navBtn: { width: 40, height: 40, borderRadius: t.radius.full },
    monthTitle: { width: 150, height: 18, borderRadius: 6 },
    weekRow: { flexDirection: "row", marginBottom: 6 },
    weekHeadCell: { flex: 1, alignItems: "center" },
    weekHead: { width: 18, height: 10, borderRadius: 4 },
    grid: { gap: 4, marginBottom: t.spacing.lg },
    gridWeek: { flexDirection: "row" },
    cell: { flex: 1, height: 46, alignItems: "center", justifyContent: "center" },
    dayCircle: { width: 34, height: 34, borderRadius: t.radius.full },
    dayDot: { position: "absolute", bottom: 5, width: 4, height: 4, borderRadius: t.radius.full, opacity: 0.5 },
    pills: { flexDirection: "row", gap: t.spacing.sm, marginBottom: t.spacing.md },
    pill: { height: 38, borderRadius: t.radius.pill },
    dayHead: { width: 190, height: 15, borderRadius: 6, marginBottom: t.spacing.md },
  });
