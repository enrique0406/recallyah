# Implementar sistema de skins de tarjetas de categoría — Recallyah

## Contexto

Recallyah es un monorepo React Native / Expo (SDK 56) con backend NestJS + Prisma + MySQL.
Las tarjetas de categoría muestran un tag (`#estudio`), un contador (`2/2`) y una barra de progreso.
Hoy son un color plano. Vamos a convertirlas en **skins coleccionables** que el usuario compra.

Implementá el sistema completo: tipos, motor de derivación de color, los 8 skins, y el componente.

## Modelo de negocio (define la arquitectura)

Hay **dos monedas** y **dos familias de skin**. La familia determina el precio y la mecánica.

| Familia | Moneda | Precio | Se obtiene con | Color |
|---|---|---|---|---|
| Tintable | GeckoCoins | 120 | Cumplir hábitos + ver anuncios | El usuario elige el matiz |
| Fijo | GCoins | 35 | Compra con dinero real (IAP) | Paleta cerrada, no editable |

Un skin **tintable** guarda desplazamientos de matiz, no colores. Recibe un matiz base
(el de la categoría) y deriva toda su paleta. Un solo arte sirve para infinitas categorías.

Un skin **fijo** trae su paleta completa hardcodeada. Existe porque su identidad visual
depende de colores específicos y se destruye al rotarlos.

Esa diferencia es la justificación del precio. No la borres "simplificando" ambas
familias en una sola.

## Tipos

```ts
type Stop = { dh: number; s: number; l: number; a?: number }

type TintableSkin = {
  kind: 'tintable'
  id: string
  name: string
  rarity: Rarity
  price: { currency: 'geckocoins'; amount: 120 }
  stops: Record<string, Stop>   // desplazamientos relativos al matiz base
}

type FixedSkin = {
  kind: 'fixed'
  id: string
  name: string
  rarity: Rarity
  price: { currency: 'gcoins'; amount: 35 }
  palette: Record<string, string>   // hex literales
}

type Skin = TintableSkin | FixedSkin
type Rarity = 'comun' | 'raro' | 'epico' | 'legendario' | 'mitico' | 'unico'
```

Función de derivación:

```ts
const hsl = (baseHue: number, c: Stop) =>
  `hsl(${(baseHue + c.dh + 360) % 360} ${c.s}% ${c.l}%${c.a != null ? ` / ${c.a}` : ''})`
```

Regla dura: **solo rota el matiz**. La saturación y la luminosidad de cada stop son fijas.
Eso es lo que mantiene el contraste constante en todas las variantes. Si dejás que varíen,
vas a tener texto ilegible en algunas categorías y no lo vas a detectar.

## Los 4 skins tintables (120 GeckoCoins)

Escogidos porque sus desplazamientos son cortos y aguantan cualquier matiz sin ensuciarse.

### 1. `libreta` — común
Papel con renglones, línea de margen y agujeros de argolla. Monocromático: todos los stops
usan `dh: 0`, solo varían S y L.

- `paper`: dh 0, s 42, l 95
- `rule`: dh 0, s 22, l 80 — renglones horizontales cada 20px, offset vertical 13px
- `margin`: dh 0, s 72, l 62 — línea vertical de 1.5px a 30px del borde izquierdo
- `hole`: dh 0, s 25, l 86 — 3 círculos de 8px a 11px del borde
- `text`: dh 0, s 50, l 24
- `label`: dh 0, s 35, l 42
- `bar`: dh 0, s 40, l 55

El contenido lleva `margin-left: 20px` para no chocar con los agujeros.

### 2. `medalla` — legendario
Metal grabado. Desplazamientos mínimos (0, −8, −14), por eso se lee como material sólido.

- Fondo: `linear-gradient(160deg, [dh 0, s 70, l 72], [dh −8, s 62, l 50] 60%, [dh −14, s 60, l 33])`
- Guilloché: dos `repeating-linear-gradient` cruzados a 45° y −45°,
  `rgba(255,255,255,.14)` y `rgba(0,0,0,.09)`, franjas de 1px cada 8px
- Brillo: círculo de 118px, `rgba(255,255,255,.17)`, esquina superior izquierda, desbordado
- `text`: dh −14, s 65, l 16
- `label`: dh −14, s 50, l 26

### 3. `neon` — épico
Grid oscuro con glow. Monocromático puro, el resplandor hace todo el trabajo.

- Fondo: dh 0, s 22, l 7
- Grid: líneas de 1px cada 17px en ambos ejes, color dh 0 / s 90 / l 62 / alpha .17
- Glow: círculo de 135px, dh 0 / s 95 / l 60 / alpha .26, esquina inferior izquierda
- `text`: dh 0, s 80, l 93
- `label`: dh 0, s 85, l 72
- `bar`: dh 0, s 90, l 60

### 4. `constelacion` — raro
Cielo nocturno con estrellas que titilan. Desplazamientos medios (0, +35, +75) y un acento
cálido a +50 para las estrellas.

- Fondo: `linear-gradient(170deg, [dh 0, s 45, l 13], [dh +35, s 42, l 24] 55%, [dh +75, s 40, l 36])`
- 3 estrellas de 2–3px en posiciones fijas, con animación de opacidad `.25 → 1 → .25`
  en ciclos **de duración distinta** (2.4s, 3.1s, 2.8s) y con delays distintos. Si les ponés
  la misma duración parpadean sincronizadas y se ve como un error de render, no como un cielo.
- Una estrella usa el acento cálido: dh +50, s 90, l 80
- Halo lunar: círculo de 105px, dh +50 / s 85 / l 75 / alpha .14, esquina inferior derecha
- `text`: `#fff` · `label`: dh 0, s 30, l 85 · `bar`: dh +50, s 85, l 72

## Los 4 skins de color fijo (35 GCoins)

Estos NO se tintan. Su paleta es literal.

### 5. `holografico` — mítico
Foil iridiscente animado. Es el ancla de la tienda: el único con gradiente en movimiento continuo.

- Fondo: `linear-gradient(110deg, #FFB3C7, #C6B9FF, #9FE8E0, #FFE29A, #FFB3C7)`
- `background-size: 200% 100%`, animación lineal infinita de 6s desplazando la posición
  de `0%` a `200%`
- `text`: `rgba(60,25,55,.92)` · `label`: `rgba(60,25,55,.7)`

### 6. `kintsugi` — único
Mármol negro con la grieta rellena de oro. Va bloqueado: no se compra, se desbloquea al
**recuperar una racha después de perderla**. Precio 0, `unlockCondition: 'streak_recovered'`.

- Fondo: `linear-gradient(150deg, #1E1E22, #2C2B31 40%, #141416)`
- Grieta: path SVG en zigzag horizontal, **doble trazo** — primero `#C9962E` a 3.2px,
  encima `#F5D98A` a 1.2px. El doble trazo es lo que le da volumen al oro; con un solo
  trazo se ve como una raya amarilla.
- 2 ramificaciones cortas saliendo del path principal
- `text`: `#F7EFDD` · `label`: `rgba(240,212,154,.65)` · `bar`: gradiente `#C9962E → #F5D98A`

### 7. `vitral` — legendario
Vidrio emplomado. 6 polígonos irregulares con borde negro grueso.

- Base `#0E0E10`, SVG con `preserveAspectRatio="none"` para que estire con la tarjeta
- Polígonos: `#C8455E`, `#E08A3C`, `#D8C24E`, `#7A3FA8`, `#2F6FB5`, `#2E9E6B`
- Plomo: `stroke #0B0B0D`, `stroke-width 3.5`
- Luz: `radial-gradient(ellipse at 30% 20%, rgba(255,255,255,.28), transparent 65%)` encima
- Texto blanco **con `textShadow` obligatorio** (`0 1px 3px rgba(0,0,0,.65)`) — sin eso
  desaparece sobre el polígono amarillo

### 8. `titanio` — épico
Metal cepillado con reflejo anisotrópico y un brillo que barre la tarjeta. Es fijo por la
razón más limpia de todas: **es acromático**. No tiene matiz que rotar, tintarlo no significa
nada. Si alguien pregunta por qué no se puede elegir color, esa es la respuesta.

- Fondo: `linear-gradient(100deg, #6E7278, #B9BEC4 22%, #84898F 38%, #D6DBE0 52%, #7C8087 70%, #AEB3B9 88%, #63676D)`
  — las 7 paradas son lo que simula el reflejo del metal. Con menos se ve como un gris plano.
- Microrayas: `repeating-linear-gradient(100deg, rgba(255,255,255,.09) 0 1px, transparent 1px 3px)`
  al mismo ángulo que el gradiente base
- Barrido: franja vertical de 44px, `linear-gradient(90deg, transparent, rgba(255,255,255,.5), transparent)`,
  inclinada `skewX(-18deg)`, cruzando de izquierda a derecha en 5s con pausa entre ciclos
  (animá de `-120%` a `320%` pero terminá el recorrido al 55% del keyframe, el resto es la pausa)
- `text`: `#1C2024` · `label`: `rgba(28,32,36,.72)` · `bar`: `rgba(28,32,36,.6)`



**Sin assets de imagen.** Todo se construye con `View` posicionadas en absoluto,
`react-native-svg` y gradientes de `expo-linear-gradient`. Nada de PNG.

**Recorte:** contenedor con `overflow: 'hidden'` y `borderRadius: 16`. Los blobs son
`View` con `borderRadius: 999` posicionados fuera de los límites.

**Rendimiento — esto es crítico.** El holográfico y el titanio animan en loop continuo. En una FlatList
con 15 tarjetas visibles eso mata la batería y tira los FPS en gama media (que es el grueso
del parque Android en Costa Rica). Implementá:

- Animación con `react-native-reanimated` corriendo en el UI thread, nunca `Animated` de RN
- `onViewableItemsChanged` de la FlatList para pausar la animación de todo lo que salga
  del viewport
- Congelar animaciones durante el scroll activo, reanudar al soltar
- Respetar `AccessibilityInfo.isReduceMotionEnabled()` — si está activo, render estático

**Contraste:** ningún color de texto hardcodeado en los tintables. Todo sale de la función
de derivación. Escribí un test que recorra los 8 skins × 12 matices (cada 30°) y valide
ratio de contraste ≥ 4.5:1 entre `text` y el fondo dominante.

## Entregables

1. `src/features/skins/types.ts` — tipos
2. `src/features/skins/derive.ts` — función `hsl()` y helpers de derivación
3. `src/features/skins/catalog.ts` — los 8 skins definidos
4. `src/features/skins/CategoryCard.tsx` — componente, recibe `skin`, `hue`, `label`, `progress`
5. `src/features/skins/renderers/` — un renderer por skin
6. Test de contraste
7. Una pantalla de preview que muestre los 8 skins × 3 matices en grid, para QA visual

## Fuera de alcance por ahora

No implementes la tienda, el flujo de compra, ni la persistencia del skin equipado.
Solo el sistema de render y el catálogo. La tienda va en un ticket aparte.
