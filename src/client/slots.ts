/**
 * Themes: which art each skin layer draws, and the geometry it starts from.
 *
 * A theme is a complete look — one set of images across the layers, plus the
 * starting size, position and opacity for each. The board switches between them
 * at runtime and that needs no rebuild, because the art is already published as
 * custom properties: the board writes `--dsz-<layer>-image` and `skin.ts` reads
 * it with the first theme's art as the stylesheet fallback.
 *
 * To add a theme: drop its images into `assets/` in the package root (the host
 * half serves that directory), append a `ThemePack` to `THEMES`, and give it a
 * label for the board. A theme only declares the layers it actually uses —
 * anything left out gets no art and the layer's baseline geometry. `SOURCES.md`
 * records where the shipped art comes from and how it was prepared.
 *
 * A layer can also offer `variants`: several pieces of art the board lets the user
 * pick between. The list lives either on the layer (art that belongs to the
 * character, like the pet's expressions, and is shared by every theme) or on the
 * theme's own entry for that layer (a choice that only makes sense under one look,
 * like which key art backs the overlay theme). A theme's list wins.
 *
 * A layer `id` doubles as the custom-property infix: the board writes
 * `--dsz-<id>-image|image-dark|size|pos|pos-y|opacity` and
 * `skin.ts` reads them, so a board change lands without rebuilding the sheet.
 */
import { ASSET_PREFIX } from '../paths.ts'

/** Starting geometry for one layer. */
export interface LayerDefaults {
  readonly visible: boolean
  readonly size: number
  readonly position: number
  /** Second axis for layers that can be placed freely (the standing figure). */
  readonly positionY?: number
  /** Percentage of full strength; higher reads as more solid. */
  readonly opacity: number
  /** Index into the layer's `variants`, for a layer that offers a choice. */
  readonly variant?: number
}

/** One piece of art a layer lets the user pick. */
export interface LayerVariant {
  readonly file: string
  /**
   * Art for the dark ground. Omit it when one image serves both modes — the usual
   * case for a backdrop, since the blend mode already differs.
   *
   * Worth avoiding on a picker: an entry that quietly swaps pictures in dark mode
   * makes that entry look like a no-op there, because it shows the same art as
   * whichever other entry names that dark picture.
   */
  readonly fileDark?: string
  /**
   * Art for the swatch itself, when the button should not preview `file`. A
   * mode-following entry needs this: its thumbnail has to show both colourways at
   * once, or it looks identical to the entry naming its light cut.
   */
  readonly swatch?: string
  /** Short name for the picker, read out as the swatch's tooltip. */
  readonly label: string
}

/** One layer's art inside one theme. */
export interface ThemeLayer {
  /** Art on the light ground; `null` leaves the layer with no art at all. */
  readonly file: string | null
  /**
   * Art on the dark ground. Omit it when one image serves both modes; set it to
   * `null` to hide the layer in dark mode only.
   *
   * A mirrored figure has to ship as its own file rather than as a `scaleX(-1)`
   * transform: the sidebar art rides on the sidebar root's own background layer,
   * so a transform there would mirror the whole column and its list too.
   */
  readonly fileDark?: string | null
  /**
   * Pickable alternatives **within this theme**. Takes precedence over the layer's
   * own list, so a choice that only makes sense under one look stays there.
   */
  readonly variants?: readonly LayerVariant[]
  /**
   * Overrides the layer's baseline geometry. Merged onto the baseline rather than
   * replacing it, so a theme can set only the field it cares about — for instance
   * which of its variants opens first.
   */
  readonly defaults?: Partial<LayerDefaults>
}

/** A theme's layer entry with every field filled in. */
export interface ResolvedLayer {
  readonly file: string | null
  /** `undefined` when the theme ships no dark variant; `null` hides it in dark. */
  readonly fileDark?: string | null | undefined
  readonly variants?: readonly LayerVariant[] | undefined
  readonly defaults: LayerDefaults
}

/** A complete look: one set of art, plus the geometry it starts from. */
export interface ThemePack {
  readonly id: string
  readonly label: string
  /**
   * Let the sidebar take the content colour and be divided from it by a hairline,
   * instead of carrying a fill of its own. Suits a backdrop-led theme, where the
   * art already covers the page and a second fill competes with it.
   */
  readonly flushSidebar?: boolean
  /** Art per layer id; a layer left out gets no art and the baseline geometry. */
  readonly layers: Readonly<Partial<Record<string, ThemeLayer>>>
}

/**
 * Layer structure: what the board controls, and the geometry a theme starts from
 * when it does not override it. Independent of which theme is loaded.
 */
export interface LayerSpec {
  readonly id: string
  readonly label: string
  /** Bounds for the size control. */
  readonly sizeRange: readonly [number, number]
  /** What the position control moves, named for the board row. */
  readonly positionLabel: string
  /**
   * Optional second axis. Present only for layers placed freely on the window
   * (the standing figure); the first axis is `position`.
   */
  readonly positionYLabel?: string
  /**
   * Let the element be dragged anywhere on the window instead of being placed by
   * a position slider. Only sensible for a surface small enough not to matter if
   * it sits over other content, and where an exact spot beats a symmetric margin.
   */
  readonly draggable?: boolean
  /**
   * Art every theme can pick from. Used when the loaded theme does not declare its
   * own list for this layer — the pet's expressions belong to the character and
   * therefore to all themes, while a backdrop choice belongs to one.
   */
  readonly variants?: readonly LayerVariant[]
  readonly defaults: LayerDefaults
}

/**
 * How the backdrop art blends into each ground.
 *
 * There is deliberately no opacity factor here. The board's slider is the whole
 * strength, so a slider at 100 means a genuinely opaque backdrop; scaling it by a
 * per-mode factor made the top of the slider worth only ~20%, which reads as "the
 * slider does nothing". The two modes differ by blend mode alone, and multiply vs
 * screen already read very differently on their own grounds.
 */
export const BACKGROUND_BLEND = {
  light: { blend: 'multiply' as const },
  dark: { blend: 'screen' as const },
} as const

/**
 * Figures every preset can switch between. Declared on the layer rather than on a
 * preset, because the two presets share one figure library: 立绘 only decides that
 * the sidebar is visible by default, 背景 that it starts hidden.
 */
const FIGURE_VARIANTS: readonly LayerVariant[] = [
  {
    file: 'backgrounds/sunna/sunna-01-casual.webp',
    fileDark: 'backgrounds/sunna/sunna-02-teatime-flip.webp',
    label: '千夏 · 休闲',
  },
  { file: 'backgrounds/sunna/sunna-02-teatime-flip.webp', label: '千夏 · 茶歇（镜像）' },
  { file: 'backgrounds/sunna/sunna-04-uniform.webp', label: '千夏 · 制服' },
]

/**
 * Every wallpaper the background layer can switch between. Shared by both presets:
 * 立绘 opens on the portrait art, 背景 opens on the mode-following 09/08 pair, and the
 * board can swap to any other candidate without leaving the preset.
 */
const BACKGROUND_VARIANTS: readonly LayerVariant[] = [
  {
    file: 'backgrounds/sunna/sunna-09-art.webp',
    fileDark: 'backgrounds/sunna/sunna-08-art.webp',
    swatch: 'icons/sunna/sunna-bg-auto.webp',
    label: '跟随明暗 · 浅 09 / 深 08',
  },
  { file: 'backgrounds/sunna/sunna-07-art.webp', label: '意象影画 · 绿粉' },
  { file: 'backgrounds/sunna/sunna-08-art.webp', label: '意象影画 · 暗' },
  { file: 'backgrounds/sunna/sunna-09-art.webp', label: '意象影画 · 亮' },
  { file: 'backgrounds/wangxiang-tianshi/desktop-01.webp', label: '三人出击' },
  { file: 'backgrounds/wangxiang-tianshi/desktop-02.webp', label: 'ANGEL 全员' },
  { file: 'backgrounds/wangxiang-tianshi/desktop-03.webp', label: '客厅日常' },
  { file: 'backgrounds/wangxiang-tianshi/desktop-04.webp', label: '舞台演出' },
  { file: 'backgrounds/wangxiang-tianshi/desktop-05.webp', label: '街头旅行' },
  { file: 'backgrounds/wangxiang-tianshi/desktop-06.webp', label: '合影' },
  { file: 'backgrounds/airui/banner-01.webp', label: '爱芮影画 01' },
  { file: 'backgrounds/airui/banner-02.webp', label: '爱芮影画 02' },
  { file: 'backgrounds/airui/banner-03.webp', label: '爱芮影画 03' },
  { file: 'backgrounds/nangongyu/banner-01.webp', label: '南宫羽影画 01' },
  { file: 'backgrounds/nangongyu/banner-02.webp', label: '南宫羽影画 02' },
  { file: 'backgrounds/nangongyu/banner-03.webp', label: '南宫羽影画 03' },
]

/** Board rows in display order. */
export const LAYERS: readonly LayerSpec[] = [
  {
    id: 'left',
    label: '左立绘',
    sizeRange: [10, 150],
    positionLabel: '横向位置',
    positionYLabel: '纵向位置',
    variants: FIGURE_VARIANTS,
    // Opens bottom-left; both axes are free, so the figure can be moved anywhere.
    defaults: { visible: true, size: 75, position: 12, positionY: 100, opacity: 45 },
  },
  {
    id: 'right',
    label: '右立绘',
    sizeRange: [10, 150],
    positionLabel: '横向位置',
    positionYLabel: '纵向位置',
    variants: FIGURE_VARIANTS,
    // Opens bottom-right with the tuned seat: size 98, X 86, feet on the floor.
    defaults: { visible: true, size: 98, position: 86, positionY: 100, opacity: 45, variant: 2 },
  },
  {
    id: 'background',
    label: '背景',
    sizeRange: [30, 220],
    positionLabel: '横向位置',
    variants: BACKGROUND_VARIANTS,
    // Bars a figure from reading as wallpaper: the backdrop is a mix-blend layer
    // over the whole viewport, so past roughly a quarter strength it stops being
    // atmosphere and starts competing with the text.
    defaults: { visible: true, size: 110, position: 90, opacity: 20 },
  },
  {
    id: 'pet',
    label: '挂件',
    sizeRange: [40, 220],
    positionLabel: '边距',
    // Dragged straight to wherever it belongs; the board keeps size and opacity.
    draggable: true,
    // Stickers grouped by character under assets/icons/. The 千夏 Q set opens first,
    // followed by 愛芮 and 南宮羽, each with its character prefix in the label.
    variants: [
      { file: 'icons/sunna/sunna-15-q01.webp', label: '千夏 Q版 01' },
      { file: 'icons/sunna/sunna-15-q02.webp', label: '千夏 Q版 02' },
      { file: 'icons/sunna/sunna-15-q03.webp', label: '千夏 Q版 03' },
      { file: 'icons/sunna/sunna-15-q04.webp', label: '千夏 Q版 04' },
      { file: 'icons/sunna/sunna-15-q05.webp', label: '千夏 Q版 05' },
      { file: 'icons/sunna/sunna-15-q06.webp', label: '千夏 Q版 06' },
      { file: 'icons/airui/airui-01.webp', label: '愛芮 01' },
      { file: 'icons/airui/airui-02.webp', label: '愛芮 02' },
      { file: 'icons/airui/airui-03.webp', label: '愛芮 03' },
      { file: 'icons/airui/airui-04.webp', label: '愛芮 04' },
      { file: 'icons/airui/airui-05.webp', label: '愛芮 05' },
      { file: 'icons/airui/airui-06.webp', label: '愛芮 06' },
      { file: 'icons/nangongyu/nangongyu-01.webp', label: '南宮羽 01' },
      { file: 'icons/nangongyu/nangongyu-02.webp', label: '南宮羽 02' },
      { file: 'icons/nangongyu/nangongyu-03.webp', label: '南宮羽 03' },
      { file: 'icons/nangongyu/nangongyu-04.webp', label: '南宮羽 04' },
      { file: 'icons/nangongyu/nangongyu-05.webp', label: '南宮羽 05' },
      { file: 'icons/nangongyu/nangongyu-06.webp', label: '南宮羽 06' },
    ],
    defaults: { visible: true, size: 120, position: 24, opacity: 100, variant: 0 },
  },
]

/**
 * Opacity of the background the conversation's own content blocks paint, in
 * percent.
 *
 * Global rather than per-theme, and deliberately not a layer: there is no art
 * behind it. It answers to legibility — how much of the figures shows through a
 * code block or a tool card — so a theme switch must not reset it.
 *
 * One value reaches every such block because the first party paints them all
 * from a single alias token; `tokens.ts` thins that token by this number. 100
 * leaves them exactly as the first party draws them.
 */
export const CONTENT_BG_DEFAULT = 100

/**
 * Custom property carrying the content opacity above.
 *
 * Shared rather than written twice: the board publishes it on :root and
 * `tokens.ts` reads it inside the content-block values, so a typo on either side
 * leaves the slider driving nothing — a failure that looks exactly like a slider
 * that does nothing, with no console error to follow.
 */
export const CONTENT_BG_VARIABLE = '--dsz-content-bg'

/**
 * Whether each assistant message gets its own reading bubble.
 *
 * User messages ship with a bubble; the assistant transcript is bare text sitting
 * on the wallpaper. The wallpaper is a ground below the app, and only the conversation
 * canvas lets it through, so each message bubble is a semi-transparent veil over exactly
 * that message: the art stays faintly present while the text gets a calmer panel. The
 * theme's label colour is the opposite luminance in each mode, keeping the veil readable
 * in both. No layer surgery, no measurement, per message.
 *
 * Global rather than per-theme, like the content opacity: a legibility setting, so
 * switching the look must not silently turn it off. On by default, because bare
 * assistant text is the one surface that reads poorly out of the box.
 */
export const MSG_BG_DEFAULT = true

/**
 * How much of the opposite-tone label colour each bubble mixes in, in percent.
 * Semi-transparent on purpose: the wallpaper stays faintly present through the bubble
 * instead of the message becoming a hard slab.
 */
export const MSG_TINT_DEFAULT = 12

/** Custom property carrying the tint percent, written by the board, read by the sheet. */
export const MSG_TINT_VARIABLE = '--dsz-msg-tint'

/** Corner radius of each message bubble, in pixels. */
export const MSG_RADIUS_DEFAULT = 12

/** Custom property carrying the radius, written by the board, read by the sheet. */
export const MSG_RADIUS_VARIABLE = '--dsz-msg-r'

/** Root attribute the board sets while per-message bubbles are on. */
export const MSG_BG_FLAG = 'data-dsz-msg-bg'

/**
 * Whether the composer's statistics strip gets its own ground. Off means the readings
 * sit on the wallpaper like any other bare surface; on gives them the input surface
 * colour, rounded to match the message bubbles. Global like the message setting.
 */
export const DOCK_BG_DEFAULT = true

/** Root attribute the board sets while the composer status strip has a ground. */
export const DOCK_BG_FLAG = 'data-dsz-dock-bg'

/**
 * The shipped themes, in board order. The first one is the default: it is what
 * `skin.ts` bakes in as the stylesheet fallback, so it paints even on a profile
 * where the board never mounts.
 *
 * The two are named for what carries the look rather than for which outfit the
 * art happens to show, so a third one has an obvious slot to claim.
 */
export const THEMES: readonly ThemePack[] = [
  {
    // 立绘 preset: the standing figure opens visible, over the portrait backdrop.
    // Both layers still expose the full shared variant lists, so the preset only
    // decides what is enabled first, not what can be chosen.
    id: 'portrait',
    label: '立绘',
    layers: {
      left: {
        file: 'backgrounds/sunna/sunna-01-casual.webp',
        fileDark: 'backgrounds/sunna/sunna-02-teatime-flip.webp',
        defaults: { variant: 0 },
      },
      right: {
        file: 'backgrounds/sunna/sunna-04-uniform.webp',
        defaults: { variant: 2 },
      },
      background: {
        file: 'backgrounds/sunna/sunna-09-art.webp',
        fileDark: 'backgrounds/sunna/sunna-08-art.webp',
        // 立绘 preset is about the figures: the wallpaper starts unchecked.
        defaults: { visible: false, variant: 0 },
      },
    },
  },
  {
    // 背景 preset: both figures start hidden and the mode-following 09/08 pair opens.
    // The column is flush, so the backdrop is the subject; enabling a figure or picking
    // another wallpaper uses the same shared variant lists as 立绘.
    id: 'overlay',
    label: '背景',
    flushSidebar: true,
    layers: {
      left: {
        file: 'backgrounds/sunna/sunna-01-casual.webp',
        fileDark: 'backgrounds/sunna/sunna-02-teatime-flip.webp',
        defaults: { visible: false, size: 68, position: 12, positionY: 100, opacity: 45, variant: 0 },
      },
      right: {
        file: 'backgrounds/sunna/sunna-04-uniform.webp',
        defaults: { visible: false, opacity: 45, variant: 2 },
      },
      background: {
        // `file`/`fileDark` are the stylesheet fallback for a profile where the board
        // never mounts: 09 keeps a near-white ground, 08 a near-black one.
        file: 'backgrounds/sunna/sunna-09-art.webp',
        fileDark: 'backgrounds/sunna/sunna-08-art.webp',
        defaults: { variant: 0 },
      },
    },
  },
]

/**
 * Theme ids that shipped under an earlier name. The board files each theme's
 * tuning under its id, so a rename has to be followed here — otherwise that
 * tuning would be orphaned and the theme would come back at its defaults.
 */
const LEGACY_THEME_IDS: Readonly<Record<string, string>> = {
  teatime: 'portrait',
  uniform: 'overlay',
}

/** The theme the stylesheet falls back to. */
export function defaultTheme(): ThemePack {
  const first = THEMES[0]
  if (first === undefined) throw new Error('no theme is declared')
  return first
}

/** The current id for a stored one, or undefined when no theme answers to it. */
export function canonicalThemeId(id: string): string | undefined {
  const renamed = LEGACY_THEME_IDS[id] ?? id
  return THEMES.some(theme => theme.id === renamed) ? renamed : undefined
}

/** Look a theme up by id, following a rename and falling back to the default. */
export function themeById(id: string): ThemePack {
  return THEMES.find(theme => theme.id === canonicalThemeId(id)) ?? defaultTheme()
}

/** Look a layer up by id. */
export function layerById(id: string): LayerSpec {
  const found = LAYERS.find(layer => layer.id === id)
  if (found === undefined) throw new Error(`no layer is declared with id ${id}`)
  return found
}

/** The art and geometry a theme gives one layer, with the baseline filled in. */
export function resolveLayer(theme: ThemePack, layer: LayerSpec): ResolvedLayer {
  const art = theme.layers[layer.id]
  return {
    file: art?.file ?? null,
    fileDark: art?.fileDark,
    // A theme's own list wins, so a backdrop choice stays with its theme while the
    // pet's expressions — declared on the layer — reach every theme.
    variants: art?.variants ?? layer.variants,
    // Merged, not replaced: a theme that only wants to move the opening variant
    // keeps the layer's baseline size, position and opacity.
    defaults: { ...layer.defaults, ...art?.defaults },
  }
}

/** The art a layer draws at a stored index, or undefined when it has no list. */
export function pickedVariant(resolved: ResolvedLayer, index: number): LayerVariant | undefined {
  return resolved.variants?.[index]
}

/** Asset URL for a slot, or undefined when the surface is hidden. */
export function assetUrl(file: string | null): string | undefined {
  return file === null ? undefined : `${ASSET_PREFIX}/${file}`
}
