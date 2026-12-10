/**
 * The surfaces Sunna's palette reaches that the token seam cannot, built from
 * the slots in `slots.ts`.
 *
 * The background is a screen-space ground below #root. The shell chrome that should
 * show it (frame, sidebar, centre column, right track, bottom row, conversation root)
 * opts out of its own background; portalled menus, dialogs and global pages keep their
 * first-party opaque grounds, so only decoration is transparent.
 *
 * The background stays a body::after pseudo-element rather than an element.
 * mix-blend-mode only composites inside the nearest stacking context, so a
 * wrapper around it would isolate it from the page and render it as an
 * unblended image. The figures and pet are real elements because they need no
 * blending.
 *
 * Every tunable geometry value is read from a custom property whose fallback is
 * the shipped default, so the bottom-right board moves and fades a layer by
 * writing variables on :root. Variables rather than inline styles because the
 * first party owns the style attribute of the elements we decorate: a re-render
 * would erase direct writes, while :root survives it.
 *
 * The right panel in light mode: its box (ui-sidebar-right `.panel`) reads
 * --dsw-alias-bg-base, the same token as the conversation column behind it, so
 * the alias seam cannot give it its own color. The panel takes a data
 * attribute when open, which is a stable hook, and the token values are
 * re-declared on that element so the whole subtree reparents onto the hair
 * green.
 *
 * Both are coupled to first-party structure: the selector below names
 * ui-sidebar-right's attribute, and the transparency allowlist names the shell
 * frame, its columns and the conversation root. If either moves, re-point here
 * rather than at the shell.
 */
import { BACKGROUND_BLEND, DOCK_BG_FLAG, MSG_BG_FLAG, MSG_RADIUS_DEFAULT, MSG_RADIUS_VARIABLE, MSG_TINT_DEFAULT, MSG_TINT_VARIABLE, assetUrl, defaultTheme, layerById, resolveLayer } from './slots.ts'
import type { ResolvedLayer } from './slots.ts'

/** Id of the injected skin sheet, so re-registration replaces it instead of stacking. */
export const STYLE_ID = 'dsh-ui-zzz-sunna-skin'

/** Id of the injected board sheet, owned by `panel.ts`. */
export const BOARD_STYLE_ID = 'dsh-ui-zzz-sunna-board'

/** Class of the board root element. */
export const BOARD_CLASS = 'dsz-sunna-board'

/**
 * Light-mode panel ladder on PANEL_LIGHT.bg. Every label entry is at or above
 * 4.5:1 on the ground. The border is included because the panel box draws its
 * own left edge from it: left unoverridden, the recolored panel keeps a
 * neutral grey seam against the conversation column.
 */
export const SKIN_PANEL_LIGHT = {
  bg: '#73CAC0',
  'label-primary': '#0B241F',
  'label-secondary': '#1F3E37',
  'label-tertiary': '#274941',
  'label-caption': '#274941',
  'border-l4': '#57B5A2',
} as const

/** Class names of the figure and pet elements the browser half creates. */
export const FIGURE_CLASS = 'dsz-sunna-figure'
export const FIGURE_LEFT_CLASS = 'dsz-sunna-figure--left'
export const FIGURE_RIGHT_CLASS = 'dsz-sunna-figure--right'
export const PET_CLASS = 'dsz-sunna-pet'

/** The art and geometry the default theme gives one layer. */
function shipped(id: string): ResolvedLayer {
  return resolveLayer(defaultTheme(), layerById(id))
}

/**
 * Shipped default of one layer field, as a CSS fallback. Read through the default
 * theme, so the stylesheet and the board cannot drift apart.
 * @param id - layer id.
 * @param field - which default to read.
 * @param scale - divide the value by this (100 turns a percentage into a fraction).
 */
function fallback(id: string, field: 'size' | 'position' | 'opacity', scale = 1): string {
  return String(shipped(id).defaults[field] / scale)
}

/** Shipped default of the second position axis, for the free-standing figure. */
function fallbackY(id: string): string {
  const defaults = shipped(id).defaults
  return String(defaults.positionY ?? defaults.position)
}

/** Sheet applied over the composed theme, derived from the default theme's art. */
export function buildSkinCss(): string {
  // Fallbacks keep every surface painted even when the board never mounts. They
  // come from the default theme; a theme the board selects overrides them through
  // the variables, so switching needs no rebuild.
  const art = (url: string | undefined): string => (url === undefined ? 'none' : `url("${url}")`)
  /** Dark-ground fallback for a layer: its dark art, or the light art if it has none. */
  const darkArt = (id: string): string => {
    const layer = shipped(id)
    return art(assetUrl(layer.fileDark ?? layer.file))
  }
  const leftArt = art(assetUrl(shipped('left').file))
  const rightArt = art(assetUrl(shipped('right').file))
  const petArt = art(assetUrl(shipped('pet').file))
  const composerArt = art(assetUrl('backgrounds/wangxiang-tianshi/five-subjects.webp'))
  const leftArtDark = darkArt('left')
  const rightArtDark = darkArt('right')
  const petArtDark = darkArt('pet')

  const rules: string[] = [
    `
/* The wallpaper is a ground, not a tint over the UI. Put the app above it so menus,
   dialogs and global pages keep their own first-party grounds; the shell chrome that
   should show the art opts out below. */
#root {
  position: relative;
  z-index: 2;
}

body:not([data-ds-dark-theme]) [data-sidebar-right-open] {
  --dsw-alias-bg-base: ${SKIN_PANEL_LIGHT.bg};
  --dsw-alias-label-primary: ${SKIN_PANEL_LIGHT['label-primary']};
  --dsw-alias-label-secondary: ${SKIN_PANEL_LIGHT['label-secondary']};
  --dsw-alias-label-tertiary: ${SKIN_PANEL_LIGHT['label-tertiary']};
  --dsw-alias-label-caption: ${SKIN_PANEL_LIGHT['label-caption']};
  --dsw-alias-border-l4: ${SKIN_PANEL_LIGHT['border-l4']};
}

/* Standing figures are free fixed elements: both axes come from the board, so neither
   is tied to a column or an edge. Each is anchored by its bottom centre, which keeps
   the feet on the selected Y while X moves it across the window. */
.${FIGURE_CLASS} {
  position: fixed;
  background-repeat: no-repeat;
  background-position: bottom center;
  background-size: contain;
  pointer-events: none;
  /* Above the wallpaper ground, below the app tree (z-index 2), so cards and the composer\n     always cover the figures. */
  z-index: 1;
}

.${FIGURE_LEFT_CLASS} {
  left: calc(var(--dsz-left-pos, ${fallback('left', 'position')}) * 1vw);
  top: calc(var(--dsz-left-pos-y, ${fallbackY('left')}) * 1vh);
  width: min(70vw, 760px);
  height: calc(var(--dsz-left-size, ${fallback('left', 'size')}) * 1vh);
  transform: translate(-50%, -100%);
  opacity: var(--dsz-left-opacity, ${fallback('left', 'opacity', 100)});
  background-image: var(--dsz-left-image, ${leftArt});
}

.${FIGURE_RIGHT_CLASS} {
  left: calc(var(--dsz-right-pos, ${fallback('right', 'position')}) * 1vw);
  top: calc(var(--dsz-right-pos-y, ${fallbackY('right')}) * 1vh);
  width: min(70vw, 760px);
  height: calc(var(--dsz-right-size, ${fallback('right', 'size')}) * 1vh);
  transform: translate(-50%, -100%);
  opacity: var(--dsz-right-opacity, ${fallback('right', 'opacity', 100)});
  background-image: var(--dsz-right-image, ${rightArt});
}

/* Group portrait inside the composer card, as a quiet right-hand illustration behind the
   controls. The card's module class is the only hook it exposes; its own position:
   relative anchors the pseudo. isolation keeps the negative-z layer above the card's
   fill and beneath its text and buttons, so the input still reads as one control. */
[data-composer-seat] [class*="_card"] {
  isolation: isolate;
}

[data-composer-seat] [class*="_card"]::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background-image: ${composerArt};
  background-repeat: no-repeat;
  background-position: right 10px bottom 0;
  background-size: contain;
  opacity: 0.32;
  pointer-events: none;
}

/* The statistics strip under the composer card. When enabled it carries the input
   surface colour, nearly opaque, with the same radius as the message bubbles so the
   small readings stay legible over the wallpaper. */
html[${DOCK_BG_FLAG}] [data-composer-dock] {
  background: color-mix(in srgb, var(--dsw-specific-input-major, #1f2e2b) 88%, transparent);
  /* The dock has a first-party padding-top: 4px. Clipping to the content box keeps the
     ground aligned with the readings instead of extending into that top gap, which
     otherwise makes the text look low in the band. */
  background-clip: content-box;
  border-radius: calc(var(${MSG_RADIUS_VARIABLE}, ${String(MSG_RADIUS_DEFAULT)}) * 1px);
}

/* The pet is the one surface the pointer has to reach, because it is dragged into
   place rather than positioned by a slider. It keeps its place above everything,
   and the board (z-index 10001) still outranks it, so the corner control stays
   clickable even when the two overlap. */
.${PET_CLASS} {
  position: fixed;
  left: calc(var(--dsz-pet-x, 24) * 1px);
  top: calc(var(--dsz-pet-y, 24) * 1px);
  width: calc(var(--dsz-pet-size, ${fallback('pet', 'size')}) * 1px);
  height: calc(var(--dsz-pet-size, ${fallback('pet', 'size')}) * 1px);
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
  background-image: var(--dsz-pet-image, ${petArt});
  opacity: var(--dsz-pet-opacity, ${fallback('pet', 'opacity', 100)});
  pointer-events: auto;
  cursor: grab;
  touch-action: none;
  z-index: 10000;
}

.${PET_CLASS}[data-dragging] {
  cursor: grabbing;
}

/* Dark ground: the same variables, read through the -image-dark pair. A layer with
   one image for both modes publishes that image under both names, so this needs no
   per-layer condition. Without it a figure that ships a second colourway would
   keep painting the light one. */
body[data-ds-dark-theme] .${FIGURE_LEFT_CLASS} {
  background-image: var(--dsz-left-image-dark, ${leftArtDark});
}

body[data-ds-dark-theme] .${FIGURE_RIGHT_CLASS} {
  background-image: var(--dsz-right-image-dark, ${rightArtDark});
}

body[data-ds-dark-theme] .${PET_CLASS} {
  background-image: var(--dsz-pet-image-dark, ${petArtDark});
}`,
  ]

  const backgroundArt = shipped('background')
  const background = assetUrl(backgroundArt.file)
  if (background !== undefined) {
    // The dark page gets its own image when the art ships a second colourway: the
    // two blends want opposite grounds — multiply wants a light one, screen a dark
    // one — so a single picture cannot serve both.
    const backgroundDark = art(assetUrl(backgroundArt.fileDark ?? backgroundArt.file))
    rules.unshift(`
body::after {
  content: "";
  position: fixed;
  inset: 0;
  /* Clear the desktop caption, so the top bar stays one continuous strip
     instead of having the figure's head poke through it. */
  top: var(--dsh-windows-titlebar-height, 0px);
  z-index: 0;
  background-image: var(--dsz-background-image, url("${background}"));
  background-size: auto calc(var(--dsz-background-size, ${fallback('background', 'size')}) * 1%);
  background-position: calc(var(--dsz-background-pos, ${fallback('background', 'position')}) * 1%) 50%;
  background-repeat: no-repeat;
  pointer-events: none;
}

/* The board's slider is the whole strength: no per-mode factor, so 100% really is
   an opaque backdrop instead of a fifth of one. The two modes then differ by blend
   mode alone, which already reads very differently on a light and a dark ground. */
body:not([data-ds-dark-theme])::after {
  mix-blend-mode: ${BACKGROUND_BLEND.light.blend};
  opacity: var(--dsz-background-opacity, ${fallback('background', 'opacity', 100)});
}

body[data-ds-dark-theme]::after {
  background-image: var(--dsz-background-image-dark, ${backgroundDark});
  mix-blend-mode: ${BACKGROUND_BLEND.dark.blend};
  opacity: var(--dsz-background-opacity, ${fallback('background', 'opacity', 100)});
}`)
  }

  // The shell is the transparency allowlist, independent of which page is open:
  // every wrapper that contains the shell overlay (frame and any shell-level wrapper
  // around it) drops its fill, as does every direct column of the frame (sidebar,
  // centre, right track, bottom row), the sidebar's own root (its figure is a
  // background-image, so only the fill is cleared), the composer seat and its stack,
  // and the conversation root. Functional surfaces inside — menus, dialogs, global
  // pages, cards — paint their own first-party backgrounds and stay opaque.
  rules.push(`
html body *:has([data-shell-overlay]),
div:has(> [data-shell-overlay]) > *,
:has(> [data-shell-overlay]) > div:first-of-type > [data-slot] > *,
[data-shell-bottom],
[data-composer-seat],
[data-composer-seat] > *,
div[data-phase]:has([data-conversation-content]):not([data-sidebar-right-open] *),
[data-plugin-panel],
[data-testid="task-manager-page"] {
  background: transparent !important;
}

/* The plugin page paints its sticky header with a generated fill; clearing only the
   page root would leave a solid band over the wallpaper. The bar itself is marked
   with data-natural, which is a stable first-party attribute. */
[data-plugin-panel] [data-natural]::before {
  background: transparent !important;
}

/* The sidebar's bottom fade is a gradient to the sidebar fill; left in place it keeps
   painting an opaque band across the wallpaper even though the column itself is
   transparent. Its class is _scrollFade_<hash> (capital F), so the shell's existing
   _fade matcher misses it — match the module name directly and ignore the tag. */
:has(> [data-shell-overlay]) > div:first-of-type [class*="scrollFade"] {
  display: none !important;
}`)

  rules.push(`
/* The sidebar column keeps its own 0.5px hairline, which disappears on a transparent
   ground. Give the left/right column boundary an explicit 1px l2 line in every preset. */
div:has(> [data-shell-overlay]) > div:first-of-type {
  border-right: 1px solid var(--dsw-alias-border-l2, rgb(0 0 0 / 0.18)) !important;
}`)

  rules.push(`
/* Flush sidebar: a theme can ask for the column to take the content colour and be
   divided from it by a hairline, rather than painting its own fill over the
   backdrop. The board sets the flag when the selected theme asks for it, so this
   follows a theme switch with no rebuild. Both the column and the sidebar root are
   named, because the fill variable may be declared on either of them. */
html[data-dsz-flush-sidebar] :has(> [data-shell-overlay]) > div:first-of-type,
html[data-dsz-flush-sidebar] :has(> [data-shell-overlay]) > div:first-of-type > [data-slot] > * {
  --dsw-specific-sidebar-fill: var(--dsw-alias-bg-base);
}

html[data-dsz-flush-sidebar] :has(> [data-shell-overlay]) > div:first-of-type {
  border-right: 1px solid var(--dsw-alias-border-l1, rgb(0 0 0 / 0.12));
}`)

  rules.push(`
/* New-session button: transparent background, so the sidebar fill and figure
   show through and the control reads as part of the column. The brand button
   shares this aria-label but sits inside the window-drag logo row, so it is
   excluded here and keeps its own paint. Hover keeps its original feedback. */
:has(> [data-shell-overlay]) > div:first-of-type *:not([data-window-drag]) > button[aria-label="新建会话"] {
  background-color: transparent;
}

/* Account button, at the foot of the sidebar: give it the same outline the
   new-session button carries, so the two read as the same kind of control. The
   first party paints no border there and its class names are hashed, so the
   aria-label is the stable hook — a rename would drop the outline silently. The
   colour comes from the theme's border tier rather than the literal the first
   party uses, so it also survives light mode. */
:has(> [data-shell-overlay]) button[aria-label="账号菜单"] {
  border: 1px solid var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.16));
}`)

  rules.push(`
/* Settings dialog: the first-party panel carries only the 0.5px elevation stroke
   of --dsw-alias-border-l4, which disappears against Sunna's figures and recolored
   grounds. Give it the same l2 outline the board and the account button wear, so
   the raised surface reads as raised. The panel is portalled beside #root, so the
   data-shortcut-modal attribute — not a hashed module class — is the stable hook. */
[data-shortcut-modal="settings"] {
  border: 1px solid var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.16));
}`)

  rules.push(`
/* Workspace browser bottom fade: an opaque gradient pinned to the list's bottom
   edge, transparent -> sidebar fill. Behind a figure it paints a band straight
   across the art, which is why the shell already drops it on the translucent
   macOS sidebar. Removed here for the same reason. The selector matches the CSS
   Modules name (hash_local) on a span, so the sidebar root's \`fading\` class
   cannot be hit. */
:has(> [data-shell-overlay]) > div:first-of-type span[class*="_fade"] {
  display: none;
}`)

  rules.push(`
/* Per-message reading bubbles. User messages ship their own; the assistant transcript
   is bare text on the wallpaper. The blend is now a ground below the app, so each
   bubble is a semi-transparent veil over exactly one message: the art stays faintly
   present through the tint while the text gets a calmer, rounded panel. The theme's
   label colour is the opposite luminance in each mode, keeping the veil readable in
   both. Applied per flow item, never to the whole column, so each message owns its own
   panel. User/steering/turn-trigger rows already carry first-party chrome and are left
   alone; question replies (the user's answer card) must not sit on an agent bubble
   either, so a flow item containing [data-question-reply] is skipped. Hidden and empty
   seats contribute nothing. */
html[${MSG_BG_FLAG}] :is([data-chat-flow], [data-slot="conversation.chat.flow"])
  > :is([data-chat-flow-kind], [data-chat-group-key]):not([data-chat-flow-kind="user"]):not([data-chat-flow-kind="steering"]):not([data-chat-flow-kind="turn-trigger"]):not(:has([data-question-reply])):not([hidden]):not(:empty) {
  background: color-mix(in srgb, var(--dsw-alias-label-primary, #e8f3ef) calc(var(${MSG_TINT_VARIABLE}, ${String(MSG_TINT_DEFAULT)}) * 1%), transparent);
  border-radius: calc(var(${MSG_RADIUS_VARIABLE}, ${String(MSG_RADIUS_DEFAULT)}) * 1px);
  padding: 6px 10px;
}`)

  return rules.join('\n')
}

/** Sheet for the tuning board, kept apart from the skin so a board change never reflows the app. */
export function buildBoardCss(): string {
  return `
.${BOARD_CLASS} {
  position: fixed;
  right: 14px;
  bottom: 14px;
  z-index: 10001;
  box-sizing: border-box;
  width: 236px;
  max-height: calc(100vh - 28px);
  display: flex;
  flex-direction: column;
  border: 1px solid var(--dsw-alias-border-l2, rgb(255 255 255 / 0.14));
  border-radius: 12px;
  background: color-mix(in srgb, var(--dsw-alias-bg-base, #14110f) 88%, transparent);
  backdrop-filter: blur(14px);
  color: var(--dsw-alias-label-primary, #eaeaea);
  font: 12px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif;
  box-shadow: 0 10px 30px rgb(0 0 0 / 0.38);
}

.${BOARD_CLASS}__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--dsw-alias-border-l1, rgb(255 255 255 / 0.08));
}

/* Collapsed, the board is only its glyph: a round button parked in the corner
   until the next tuning pass. */
.${BOARD_CLASS}[data-collapsed] {
  width: auto;
  border-radius: 999px;
  box-shadow: 0 6px 20px rgb(0 0 0 / 0.42);
}

.${BOARD_CLASS}[data-collapsed] .${BOARD_CLASS}__head {
  padding: 5px;
  border-bottom: 0;
}

.${BOARD_CLASS}[data-collapsed] .${BOARD_CLASS}__title {
  display: none;
}

.${BOARD_CLASS}[data-collapsed] .${BOARD_CLASS}__fold {
  width: 38px;
  height: 38px;
  border-radius: 999px;
  color: var(--dsw-alias-label-primary, #eee);
}

.${BOARD_CLASS}__title {
  flex: 1;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.${BOARD_CLASS}__fold {
  all: unset;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  cursor: pointer;
  color: var(--dsw-alias-label-secondary, #bbb);
}

.${BOARD_CLASS}__fold:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgb(255 255 255 / 0.08));
  color: var(--dsw-alias-label-primary, #fff);
}

/* Fold control: the faction logo, not a drawn glyph. */
.${BOARD_CLASS}__logo {
  display: block;
  width: 20px;
  height: 20px;
  object-fit: contain;
  pointer-events: none;
}

.${BOARD_CLASS}[data-collapsed] .${BOARD_CLASS}__logo {
  width: 28px;
  height: 28px;
}

.${BOARD_CLASS}[data-collapsed] .${BOARD_CLASS}__body {
  display: none;
}

.${BOARD_CLASS}__body {
  overflow-y: auto;
  padding: 4px 10px 10px;
}

/* Theme picker: one chip per declared theme, so the whole look is one click away. */
.${BOARD_CLASS}__themes {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 4px 0 8px;
  border-bottom: 1px solid var(--dsw-alias-border-l1, rgb(255 255 255 / 0.08));
}

.${BOARD_CLASS}__theme {
  all: unset;
  padding: 3px 10px;
  border-radius: 999px;
  cursor: pointer;
  font-size: 11px;
  line-height: 1.6;
  background: var(--dsw-alias-interactive-bg-hover, rgb(255 255 255 / 0.08));
  color: var(--dsw-alias-label-secondary, #bbb);
}

.${BOARD_CLASS}__theme:hover {
  color: var(--dsw-alias-label-primary, #fff);
}

.${BOARD_CLASS}__theme[data-active] {
  background: var(--dsw-alias-state-business-primary, #3fd0bc);
  color: var(--dsw-alias-bg-base, #14110f);
  font-weight: 600;
}

/* Variant picker: one swatch per piece of art a layer offers, painted as the art
   itself so a choice is recognisable without reading a tooltip. */
.${BOARD_CLASS}__variants {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 8px;
}

.${BOARD_CLASS}__variant {
  all: unset;
  box-sizing: border-box;
  position: relative;
  width: 30px;
  height: 30px;
  border-radius: 7px;
  cursor: pointer;
  border: 1px solid var(--dsw-alias-border-l2, rgb(255 255 255 / 0.14));
  background-color: var(--dsw-alias-interactive-bg-hover, rgb(255 255 255 / 0.08));
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
}

/* The entry the theme ships as its default carries a corner dot, so it stays
   identifiable once someone has picked something else. */
.${BOARD_CLASS}__variant[data-default]::after {
  content: '';
  position: absolute;
  right: 2px;
  bottom: 2px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--dsw-alias-state-business-primary, #3fd0bc);
  box-shadow: 0 0 0 1px var(--dsw-alias-bg-base, #14110f);
}

.${BOARD_CLASS}__variant:hover {
  border-color: var(--dsw-alias-label-secondary, #bbb);
}

.${BOARD_CLASS}__variant[data-active] {
  border-color: var(--dsw-alias-state-business-primary, #3fd0bc);
  background-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #3fd0bc) 22%, transparent);
}

.${BOARD_CLASS}__layer {
  padding: 8px 0;
  border-bottom: 1px solid var(--dsw-alias-border-l1, rgb(255 255 255 / 0.06));
}

.${BOARD_CLASS}__layer[data-inert] {
  opacity: 0.45;
}

.${BOARD_CLASS}__name {
  display: flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  font-weight: 600;
}

.${BOARD_CLASS}__label {
  flex: 1;
}

.${BOARD_CLASS}__caret {
  color: var(--dsw-alias-label-tertiary, #8b8b8b);
  transition: transform 150ms ease;
}

.${BOARD_CLASS}__layer[data-open] .${BOARD_CLASS}__caret {
  transform: rotate(90deg);
}

/* Controls stay out of the way until the layer is opened. */
.${BOARD_CLASS}__rows {
  display: none;
}

.${BOARD_CLASS}__layer[data-open] .${BOARD_CLASS}__rows {
  display: block;
}

.${BOARD_CLASS}__row {
  display: grid;
  grid-template-columns: 52px 1fr 34px;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  color: var(--dsw-alias-label-secondary, #bbb);
}

.${BOARD_CLASS}__row input[type="range"] {
  width: 100%;
  height: 3px;
  accent-color: var(--dsw-alias-state-business-primary, #3fd0bc);
}

.${BOARD_CLASS}__row output {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

/* A switch row: checkbox plus its label, no range track or value cell. */
.${BOARD_CLASS}__row--toggle {
  grid-template-columns: auto 1fr;
  cursor: pointer;
}

.${BOARD_CLASS}__row--toggle input[type="checkbox"] {
  accent-color: var(--dsw-alias-state-business-primary, #3fd0bc);
}

.${BOARD_CLASS}__reset {
  all: unset;
  display: block;
  width: 100%;
  margin-top: 10px;
  padding: 5px 0;
  text-align: center;
  cursor: pointer;
  border-radius: 7px;
  background: var(--dsw-alias-interactive-bg-hover, rgb(255 255 255 / 0.08));
  color: var(--dsw-alias-label-primary, #eee);
}

.${BOARD_CLASS}__reset:hover {
  background: var(--dsw-alias-interactive-bg-active, rgb(255 255 255 / 0.14));
}`
}
