import { useMemo, type ReactNode } from "react";
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from "react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { Sk, SkeletonSweep, SkLine, SkRise } from "./Skeleton";

// Armazones de carga MINIMALISTAS (nov 2026): pocas piezas, bloques planos (sin borde, labio ni
// sombra) y una o dos líneas por bloque. Solo insinúan la forma de cada pantalla —dónde va la
// mascota, que hay carpetas, que las notas van en dos columnas— sin dibujar cada detalle.
//
// La cabecera de cada pantalla (título, monedas, buscador, pestañas) se pinta SIEMPRE fuera del
// armazón: aquí va solo la zona de contenido. `i` numera de arriba abajo para el revelado en cascada.

/** Bloque plano: el fondo de tarjeta del tema, sin borde ni sombra. */
function Block({ i, children, style }: { i: number; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  return (
    <SkRise i={i}>
      <View style={[s.block, style]}>{children}</View>
    </SkRise>
  );
}

/** Carpeta de rutina: pestañita + cuerpo con una sola línea. */
function Folder({ i, width }: { i: number; width: DimensionValue }) {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  return (
    <SkRise i={i}>
      <Sk style={s.folderTab} />
      <Sk style={s.folderBody}>
        <View style={[s.inner, { width, backgroundColor: t.colors.cardLip }]} />
      </Sk>
    </SkRise>
  );
}

// -----------------------------------------------------------------------------
// Hoy
// -----------------------------------------------------------------------------

export function RoutinesSkeleton() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  return (
    <SkeletonSweep>
      <View style={s.list}>
        <SkLine i={0} style={[s.label, { width: 84 }]} />
        <View style={s.stack}>
          {(["56%", "44%", "62%", "48%"] as DimensionValue[]).map((w, k) => (
            <Folder key={k} i={k + 1} width={w} />
          ))}
        </View>
      </View>
    </SkeletonSweep>
  );
}

// -----------------------------------------------------------------------------
// Hábitos
// -----------------------------------------------------------------------------

export function HabitsSkeleton() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  return (
    <SkeletonSweep>
      <View style={s.list}>
        <View style={s.center}>
          <SkRise i={0}>
            <Sk style={s.pet} />
          </SkRise>
          <SkLine i={1} style={[s.line, { width: 96 }]} />
        </View>
        <Block i={2}>
          <Sk style={[s.line, { width: 84 }]} />
          <Sk style={s.area} />
        </Block>
        <Block i={3}>
          <View style={s.row}>
            <Sk style={s.square} />
            <View style={s.rowText}>
              <Sk style={[s.line, { width: "60%" }]} />
              <Sk style={[s.lineSm, { width: "85%" }]} />
            </View>
          </View>
        </Block>
      </View>
    </SkeletonSweep>
  );
}

// -----------------------------------------------------------------------------
// Notas
// -----------------------------------------------------------------------------

export function NotesSkeleton() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const COLS: number[][] = [
    [92, 64, 80],
    [64, 92, 64],
  ];
  let i = 0;
  return (
    <SkeletonSweep>
      <View style={s.notes}>
        {COLS.map((col, c) => (
          <View key={c} style={s.notesCol}>
            {col.map((h, k) => (
              <Block key={k} i={i++} style={{ height: h + 40 }}>
                <Sk style={[s.line, { width: "70%" }]} />
                <Sk style={[s.lineSm, { width: "90%" }]} />
              </Block>
            ))}
          </View>
        ))}
      </View>
    </SkeletonSweep>
  );
}

// -----------------------------------------------------------------------------
// Calendario (solo se abre desde el widget de calendario)
// -----------------------------------------------------------------------------

export function CalendarSkeleton() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  return (
    <SkeletonSweep>
      <View style={s.list}>
        <SkLine i={0} style={[s.line, { width: 132, alignSelf: "center" }]} />
        <View style={s.calGrid}>
          {Array.from({ length: 5 }).map((_, r) => (
            <SkRise key={r} i={1 + r} style={s.calRow}>
              {Array.from({ length: 7 }).map((__, c) => (
                <Sk key={c} style={s.calDay} />
              ))}
            </SkRise>
          ))}
        </View>
        <View style={s.stack}>
          {(["58%", "46%"] as DimensionValue[]).map((w, k) => (
            <Folder key={k} i={7 + k} width={w} />
          ))}
        </View>
      </View>
    </SkeletonSweep>
  );
}

// -----------------------------------------------------------------------------
// Ligas
// -----------------------------------------------------------------------------

export function LeaguesSkeleton() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  return (
    <SkeletonSweep>
      <View style={s.list}>
        <SkRise i={0} style={s.row}>
          <Sk style={s.medal} />
          <View style={s.rowText}>
            <Sk style={[s.line, { width: 110 }]} />
            <Sk style={[s.lineSm, { width: 140 }]} />
          </View>
        </SkRise>
        <Block i={1}>
          <Sk style={[s.lineSm, { width: 120 }]} />
          <Sk style={[s.line, { width: "70%" }]} />
          <Sk style={[s.line, { width: "55%" }]} />
        </Block>
        <Block i={2}>
          {[0, 1, 2].map((k) => (
            <View key={k} style={s.row}>
              <Sk style={s.avatar} />
              <Sk style={[s.line, { flex: 1, maxWidth: 140 }]} />
            </View>
          ))}
        </Block>
      </View>
    </SkeletonSweep>
  );
}

// -----------------------------------------------------------------------------

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    list: { paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.md, gap: t.spacing.xl },
    stack: { gap: t.spacing.md },
    center: { alignItems: "center", gap: t.spacing.md },
    row: { flexDirection: "row", alignItems: "center", gap: t.spacing.md },
    rowText: { flex: 1, gap: 8 },

    // Bloque plano: superficie del tema, esquinas suaves, nada más.
    block: { backgroundColor: t.colors.surface, borderRadius: t.radius.lg, padding: t.spacing.lg, gap: t.spacing.md },

    label: { height: 10, borderRadius: 5 },
    line: { height: 12, borderRadius: 6 },
    lineSm: { height: 9, borderRadius: 5 },
    inner: { height: 12, borderRadius: 6 },

    folderTab: { width: "34%", height: 8, borderTopLeftRadius: 8, borderTopRightRadius: 8, marginBottom: -1 },
    folderBody: { height: 64, borderRadius: t.radius.lg, borderTopLeftRadius: 0, justifyContent: "center", paddingHorizontal: t.spacing.xl },

    pet: { width: 104, height: 104, borderRadius: 52 },
    area: { height: 72, borderRadius: t.radius.md },
    square: { width: 44, height: 44, borderRadius: 12 },

    notes: { flexDirection: "row", gap: t.spacing.md, paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.md },
    notesCol: { flex: 1, gap: t.spacing.md },

    calGrid: { gap: 14 },
    calRow: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 6 },
    calDay: { width: 16, height: 10, borderRadius: 5 },

    medal: { width: 56, height: 56, borderRadius: 28 },
    avatar: { width: 32, height: 32, borderRadius: 16 },
  });
