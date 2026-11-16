import { useMemo } from "react";
import { StyleSheet, useWindowDimensions, View, type DimensionValue } from "react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { Sk, SkeletonSweep, SkLine, SkRise, useSkCardStyle } from "./Skeleton";

// Armazones de carga POR PANTALLA (rehechos nov 2026): cada uno calca la pantalla REAL de hoy —
// mismas piezas, mismo orden, mismos tamaños—, para que al llegar los datos el contenido aparezca
// donde ya estaba su hueco y nada salte.
//
//   Hoy        → tarjeta de meta + secciones con CARPETAS (pestaña arriba a la izquierda).
//   Hábitos    → eyebrow + mascota suelta (sin caja) + "Día x de y" + puntos, tarjeta de Progreso
//                con su cuadrícula de 15×6, y Desafíos de hoy.
//   Notas      → cuadrícula de 2 columnas (la vista por defecto).
//   Calendario → barra de mes + grilla + filtros + agenda.
//   Ligas      → medalla + nombre + "termina en", premios del podio, tabla de posiciones.
//
// Reglas de estilo (lo que antes se veía mal): nada de bloques grises gigantes; las piezas son
// finas y redondeadas, las ilustraciones son una forma suave (no un rectángulo), y solo lleva
// "piel de tarjeta" lo que en la pantalla real es una tarjeta.
//
// La cabecera de cada pantalla (título, monedas, buscador, pestañas) se pinta SIEMPRE fuera del
// armazón: aquí va solo la zona de contenido. Cada pieza numera su `i` de arriba abajo para el
// revelado en cascada.

// -----------------------------------------------------------------------------
// Piezas comunes
// -----------------------------------------------------------------------------

/** Etiqueta de sección ("SIN HORA", "DESAFÍOS DE HOY"): línea corta y fina. */
function SkSectionLabel({ i, width = 96 }: { i: number; width?: number }) {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  return <SkLine i={i} style={[s.sectionLabel, { width }]} />;
}

/** Carpeta de rutina (ItemCard de Hoy): pestaña arriba a la izquierda + cuerpo con check, nombre
 *  y la fila de metadatos (día · #etiqueta · rutina 0/4). */
function SkFolder({ i, width, chips = 3 }: { i: number; width: DimensionValue; chips?: number }) {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  return (
    <SkRise i={i}>
      <Sk style={s.folderTab} />
      <Sk style={s.folderBody}>
        <View style={s.folderRow}>
          <View style={[s.folderCheck, { borderColor: t.colors.cardLip }]} />
          <View style={s.folderText}>
            <View style={[s.inkLine, { width, height: 16, backgroundColor: t.colors.cardLip }]} />
            <View style={s.folderMeta}>
              {[18, 46, 70].slice(0, chips).map((w, k) => (
                <View key={k} style={[s.inkLine, { width: w, height: 10, backgroundColor: t.colors.cardLip }]} />
              ))}
            </View>
          </View>
        </View>
      </Sk>
    </SkRise>
  );
}

/** Fila clásica (agenda del calendario): check redondo + nombre + una meta. */
function SkRow({ i, width }: { i: number; width: DimensionValue }) {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const card = useSkCardStyle();
  return (
    <SkRise i={i}>
      <View style={[s.row, card]}>
        <Sk style={s.rowCheck} />
        <View style={s.rowBody}>
          <Sk style={[s.line16, { width }]} />
          <Sk style={[s.line10, { width: 64 }]} />
        </View>
      </View>
    </SkRise>
  );
}

// -----------------------------------------------------------------------------
// Hoy — meta + carpetas
// -----------------------------------------------------------------------------

export function RoutinesSkeleton() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const card = useSkCardStyle();
  const SECTIONS: DimensionValue[][] = [
    ["68%", "54%", "62%"],
    ["58%", "70%"],
  ];
  let i = 1;

  return (
    <SkeletonSweep>
      <View style={s.list}>
        {/* Tarjeta de meta ("Primera semana. Bien" + barra + "0 / 90 días"). */}
        <SkRise i={0}>
          <View style={[s.goalCard, card]}>
            <Sk style={[s.line18, { width: "56%" }]} />
            <View style={s.goalBarRow}>
              <Sk style={s.goalBar} />
              <Sk style={s.goalFlag} />
            </View>
            <Sk style={[s.line12, { width: 88 }]} />
          </View>
        </SkRise>

        {SECTIONS.map((rows, si) => (
          <View key={si} style={s.section}>
            <SkSectionLabel i={i++} width={si === 0 ? 84 : 70} />
            <View style={s.folders}>
              {rows.map((w, ri) => (
                <SkFolder key={ri} i={i++} width={w} />
              ))}
            </View>
          </View>
        ))}
      </View>
    </SkeletonSweep>
  );
}

// -----------------------------------------------------------------------------
// Hábitos — mascota + Progreso + Desafíos
// -----------------------------------------------------------------------------

export function HabitsSkeleton() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const card = useSkCardStyle();
  const { width } = useWindowDimensions();
  // La mascota real ocupa ~1/4 del ancho; acá una forma suave de ese tamaño, no una caja.
  const pet = Math.round(Math.min(170, Math.max(120, width * 0.36)));

  return (
    <SkeletonSweep>
      <View style={s.list}>
        <View style={s.petZone}>
          <SkLine i={0} style={[s.line12, { width: 96 }]} />
          <SkRise i={1}>
            <Sk style={{ width: pet, height: Math.round(pet * 1.08), borderRadius: pet / 2 }} />
          </SkRise>
          <SkLine i={2} style={[s.line16, { width: 104 }]} />
          <SkRise i={2} style={s.dots}>
            {[0, 1, 2].map((k) => (
              <Sk key={k} style={s.dot} />
            ))}
          </SkRise>
        </View>

        {/* Tarjeta de Progreso con la cuadrícula del año (15 × 6). */}
        <SkRise i={3}>
          <View style={[s.progressCard, card]}>
            <Sk style={[s.line12, { width: 92 }]} />
            <View style={s.heatGrid}>
              {Array.from({ length: 6 }).map((_, r) => (
                <View key={r} style={s.heatRow}>
                  {Array.from({ length: 15 }).map((__, c) => (
                    <View key={c} style={[s.heatCell, { backgroundColor: t.heat[0] }]} />
                  ))}
                </View>
              ))}
            </View>
            <Sk style={[s.line12, { width: 96, alignSelf: "flex-end" }]} />
          </View>
        </SkRise>

        <View style={s.section}>
          <SkSectionLabel i={4} width={132} />
          {[0, 1].map((k) => (
            <SkRise key={k} i={5 + k}>
              <View style={[s.challenge, card]}>
                <Sk style={s.challengeIcon} />
                <View style={s.challengeBody}>
                  <Sk style={[s.line18, { width: k === 0 ? "54%" : "64%" }]} />
                  <Sk style={[s.line12, { width: "88%" }]} />
                  <Sk style={s.challengeBar} />
                </View>
              </View>
            </SkRise>
          ))}
        </View>
      </View>
    </SkeletonSweep>
  );
}

// -----------------------------------------------------------------------------
// Notas — cuadrícula de 2 columnas
// -----------------------------------------------------------------------------

export function NotesSkeleton() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const card = useSkCardStyle();
  // Alturas distintas por columna, como en la cuadrícula real (cada nota mide lo que su texto).
  const COLS: number[][] = [
    [3, 2, 4],
    [2, 4, 2],
  ];
  let i = 0;

  return (
    <SkeletonSweep>
      <View style={s.notesGrid}>
        {COLS.map((col, ci) => (
          <View key={ci} style={s.notesCol}>
            {col.map((lines, ni) => (
              <SkRise key={ni} i={i++}>
                <View style={[s.noteCard, card]}>
                  <Sk style={[s.line16, { width: "72%" }]} />
                  {Array.from({ length: lines }).map((_, li) => (
                    <Sk key={li} style={[s.line10, { width: li === lines - 1 ? "58%" : "100%" }]} />
                  ))}
                  <Sk style={s.noteTag} />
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
// Calendario — barra de mes + grilla + filtros + agenda
// -----------------------------------------------------------------------------

// Días con evento (el puntito debajo): sin ellos la grilla se ve muerta.
const CAL_DOTS = new Set([3, 8, 12, 17, 23, 29, 34]);

export function CalendarSkeleton() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);

  return (
    <SkeletonSweep>
      <View style={s.list}>
        <View style={s.monthBar}>
          <SkLine i={0} style={s.navBtn} />
          <SkLine i={0} style={[s.line18, { width: 132 }]} />
          <SkLine i={0} style={s.navBtn} />
        </View>

        <View style={s.weekRow}>
          {Array.from({ length: 7 }).map((_, n) => (
            <View key={n} style={s.weekCell}>
              <SkLine i={1} style={s.weekHead} />
            </View>
          ))}
        </View>

        <View style={s.grid}>
          {Array.from({ length: 6 }).map((_, wi) => (
            <View key={wi} style={s.weekRow}>
              {Array.from({ length: 7 }).map((__, ci) => (
                <SkRise key={ci} i={2 + wi} style={s.weekCell}>
                  <Sk style={s.dayCircle} />
                  <View style={[s.dayDot, { backgroundColor: CAL_DOTS.has(wi * 7 + ci) ? t.colors.textFaint : "transparent" }]} />
                </SkRise>
              ))}
            </View>
          ))}
        </View>

        <View style={s.pills}>
          {[58, 68, 66, 62].map((w, n) => (
            <SkLine key={n} i={8} style={[s.pill, { width: w }]} />
          ))}
        </View>

        <View style={s.section}>
          <SkSectionLabel i={9} width={120} />
          <View style={s.folders}>
            <SkRow i={10} width="58%" />
            <SkRow i={11} width="70%" />
          </View>
        </View>
      </View>
    </SkeletonSweep>
  );
}

// -----------------------------------------------------------------------------
// Ligas — medalla + premios del podio + tabla
// -----------------------------------------------------------------------------

export function LeaguesSkeleton() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const card = useSkCardStyle();

  return (
    <SkeletonSweep>
      <View style={s.list}>
        {/* Medalla de la liga + nombre + "Termina en …" */}
        <SkRise i={0} style={s.leagueHead}>
          <Sk style={s.medal} />
          <View style={s.leagueHeadText}>
            <Sk style={[s.line22, { width: 128 }]} />
            <Sk style={[s.line12, { width: 150 }]} />
          </View>
        </SkRise>

        {/* Premios del podio: 3 filas con medalla + texto + cofres */}
        <SkRise i={1}>
          <View style={[s.podiumCard, card]}>
            <Sk style={[s.line12, { width: 140 }]} />
            {[2, 1, 1].map((chests, k) => (
              <View key={k} style={s.podiumRow}>
                <Sk style={s.podiumMedal} />
                <Sk style={[s.line16, { flex: 1, maxWidth: k === 0 ? 170 : 140 }]} />
                <View style={s.chests}>
                  {Array.from({ length: chests }).map((_, c) => (
                    <Sk key={c} style={s.chest} />
                  ))}
                </View>
              </View>
            ))}
          </View>
        </SkRise>

        {/* Tabla de posiciones */}
        <SkRise i={2}>
          <View style={[s.standings, card]}>
            {[0, 1, 2, 3].map((k) => (
              <View key={k} style={[s.standRow, k === 0 && { backgroundColor: t.colors.surface2 }]}>
                {/* La fila propia va resaltada: sus piezas, un tono más oscuro para que se lean. */}
                <Sk style={[s.podiumMedal, k === 0 && { backgroundColor: t.colors.cardLip }]} />
                <Sk style={[s.avatar, k === 0 && { backgroundColor: t.colors.cardLip }]} />
                <Sk style={[s.line16, { flex: 1, maxWidth: 120 }, k === 0 && { backgroundColor: t.colors.cardLip }]} />
                <Sk style={[s.line16, { width: 50 }, k === 0 && { backgroundColor: t.colors.cardLip }]} />
              </View>
            ))}
          </View>
        </SkRise>
      </View>
    </SkeletonSweep>
  );
}

// -----------------------------------------------------------------------------

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    // Mismo encuadre que las listas reales.
    list: { paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.sm, gap: t.spacing.xl },
    section: { gap: t.spacing.md },
    folders: { gap: t.spacing.md },

    // Líneas de texto: alto ≈ cuerpo del texto real, extremos redondos.
    line10: { height: 10, borderRadius: 5 },
    line12: { height: 12, borderRadius: 6 },
    line16: { height: 16, borderRadius: 8 },
    line18: { height: 18, borderRadius: 9 },
    line22: { height: 24, borderRadius: 12 },
    inkLine: { borderRadius: 6 },
    sectionLabel: { height: 12, borderRadius: 6 },

    // -- Hoy --
    goalCard: { borderRadius: t.radius.lg, padding: t.spacing.xl, gap: t.spacing.md },
    goalBarRow: { flexDirection: "row", alignItems: "center", gap: t.spacing.md },
    goalBar: { flex: 1, height: 12, borderRadius: 6 },
    goalFlag: { width: 22, height: 26, borderRadius: 6 },
    folderTab: { width: "38%", height: 10, borderTopLeftRadius: 10, borderTopRightRadius: 10, marginBottom: -1 },
    folderBody: { borderRadius: t.radius.lg, borderTopLeftRadius: 0, paddingVertical: 16, paddingHorizontal: t.spacing.lg },
    folderRow: { flexDirection: "row", alignItems: "center", gap: t.spacing.lg },
    folderCheck: { width: 40, height: 40, borderRadius: 20, borderWidth: 4 },
    folderText: { flex: 1, gap: 10 },
    folderMeta: { flexDirection: "row", gap: t.spacing.md },

    // -- Filas (agenda) --
    row: { flexDirection: "row", alignItems: "center", gap: t.spacing.md, borderRadius: t.radius.md, paddingVertical: 14, paddingHorizontal: t.spacing.lg },
    rowCheck: { width: 36, height: 36, borderRadius: 18 },
    rowBody: { flex: 1, gap: 8 },

    // -- Hábitos --
    petZone: { alignItems: "center", gap: t.spacing.md, paddingTop: t.spacing.xl },
    dots: { flexDirection: "row", gap: 10 },
    dot: { width: 12, height: 12, borderRadius: 6 },
    progressCard: { borderRadius: t.radius.lg, padding: t.spacing.xl, gap: t.spacing.lg },
    heatGrid: { gap: 6 },
    heatRow: { flexDirection: "row", justifyContent: "space-between" },
    heatCell: { width: "5.4%", aspectRatio: 1, borderRadius: 4 },
    challenge: { flexDirection: "row", alignItems: "center", gap: t.spacing.lg, borderRadius: t.radius.lg, padding: t.spacing.lg },
    challengeIcon: { width: 56, height: 56, borderRadius: 14 },
    challengeBody: { flex: 1, gap: 10 },
    challengeBar: { height: 8, borderRadius: 4, width: "100%" },

    // -- Notas --
    notesGrid: { flexDirection: "row", gap: t.spacing.md, paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.md },
    notesCol: { flex: 1, gap: t.spacing.md },
    noteCard: { borderRadius: t.radius.md, padding: t.spacing.lg, gap: 9 },
    noteTag: { width: 52, height: 18, borderRadius: 9, marginTop: 4 },

    // -- Calendario --
    monthBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    navBtn: { width: 34, height: 34, borderRadius: 17 },
    weekRow: { flexDirection: "row" },
    weekCell: { flex: 1, alignItems: "center", gap: 4 },
    weekHead: { width: 14, height: 10, borderRadius: 5 },
    grid: { gap: 4 },
    // Un número del día (no un círculo lleno): 42 círculos grandes se leían como un muro gris.
    dayCircle: { width: 18, height: 13, borderRadius: 6, marginVertical: 8 },
    dayDot: { width: 5, height: 5, borderRadius: 3 },
    pills: { flexDirection: "row", gap: t.spacing.sm },
    pill: { height: 30, borderRadius: 15 },

    // -- Ligas --
    leagueHead: { flexDirection: "row", alignItems: "center", gap: t.spacing.xl },
    medal: { width: 72, height: 72, borderRadius: 36 },
    leagueHeadText: { gap: 10 },
    podiumCard: { borderRadius: t.radius.lg, padding: t.spacing.xl, gap: t.spacing.lg },
    podiumRow: { flexDirection: "row", alignItems: "center", gap: t.spacing.md },
    podiumMedal: { width: 26, height: 26, borderRadius: 13 },
    chests: { marginLeft: "auto", flexDirection: "row", gap: 6 },
    chest: { width: 42, height: 42, borderRadius: 10 },
    standings: { borderRadius: t.radius.lg, padding: t.spacing.md, gap: 4 },
    standRow: { flexDirection: "row", alignItems: "center", gap: t.spacing.md, borderRadius: t.radius.md, paddingVertical: 12, paddingHorizontal: t.spacing.md },
    avatar: { width: 46, height: 46, borderRadius: 23 },
  });
