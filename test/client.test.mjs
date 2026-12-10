import { access } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import test from 'node:test'

import { LAYER_SOURCE, TOKENS } from '../src/client/tokens.ts'
import { BOARD_CLASS, FIGURE_LEFT_CLASS, FIGURE_RIGHT_CLASS, SKIN_PANEL_LIGHT, STYLE_ID, buildBoardCss, buildSkinCss } from '../src/client/skin.ts'
import { BACKGROUND_BLEND, CONTENT_BG_DEFAULT, CONTENT_BG_VARIABLE, LAYERS, MSG_BG_DEFAULT, MSG_BG_FLAG, MSG_RADIUS_DEFAULT, MSG_RADIUS_VARIABLE, MSG_TINT_DEFAULT, MSG_TINT_VARIABLE, THEMES, assetUrl, defaultTheme, layerById, resolveLayer, themeById } from '../src/client/slots.ts'
import { ASSET_EXTENSIONS, ASSET_PREFIX } from '../src/paths.ts'

const PACKAGE_NAME = 'dsh-ui-zzz-sunna'

/** The package assets directory, as declared by the slots. */
const ASSETS_DIR = fileURLToPath(new URL('../assets/', import.meta.url))

// ui-theme's inspectable names all use these two prefixes. A typo here is
// accepted by the registry but changes nothing visible, so the test is the
// only thing that catches it.
const TOKEN_NAME = /^--dsw-(?:alias|specific)-[a-z0-9]+(?:-[a-z0-9]+)*$/

const SURFACES = ['bg-base', 'bg-layer-1', 'bg-layer-2', 'bg-overlay']
const FOREGROUNDS = ['label-primary', 'label-secondary', 'brand-primary',
  'state-error-primary', 'state-success-primary', 'state-warn-primary']

test('every token name is an accepted --dsw-* alias', () => {
  for (const name of Object.keys(TOKENS)) {
    assert.match(name, TOKEN_NAME, `${name} is not an inspectable theme token name`)
  }
})

test('every value is a non-empty { light, dark } pair', () => {
  for (const [name, modes] of Object.entries(TOKENS)) {
    for (const scheme of ['light', 'dark']) {
      const value = modes[scheme]
      assert.equal(typeof value, 'string', `${name}.${scheme} must be a string`)
      assert.notEqual(value.trim(), '', `${name}.${scheme} must not be empty`)
    }
  }
})

test('the layer source owns the package id', () => {
  // One layer per source: a stale source would keep a dead brand layer in the
  // composition after the package is renamed or replaced.
  assert.equal(LAYER_SOURCE, PACKAGE_NAME)
})

test('the palette covers every surface the shell renders', () => {
  // The built-in Appearance row and the conversation column need a background,
  // a raised surface, an overlay, two border tiers, both label tiers, a brand
  // accent, the three state colors, and a sidebar fill.
  const required = [
    '--dsw-alias-bg-base',
    '--dsw-alias-bg-layer-1',
    '--dsw-alias-bg-layer-2',
    '--dsw-alias-bg-overlay',
    '--dsw-alias-border-l1',
    '--dsw-alias-border-l2',
    '--dsw-alias-brand-primary',
    '--dsw-alias-label-primary',
    '--dsw-alias-label-secondary',
    '--dsw-alias-state-error-primary',
    '--dsw-alias-state-success-primary',
    '--dsw-alias-state-warn-primary',
    '--dsw-specific-sidebar-fill',
  ]
  const missing = required.filter((name) => !(name in TOKENS))
  assert.deepEqual(missing, [], `palette is missing ${missing.join(', ')}`)
})

test('every label and accent clears WCAG on every surface, both schemes', () => {
  // A wrong hex here is invisible until someone squints, so this is the check
  // that actually protects the palette. Labels need AAA; accents and states
  // need AA, which covers normal-size text and UI markers.
  for (const scheme of ['light', 'dark']) {
    for (const surface of SURFACES) {
      const ground = TOKENS[`--dsw-alias-${surface}`][scheme]
      for (const foreground of FOREGROUNDS) {
        const ink = TOKENS[`--dsw-alias-${foreground}`][scheme]
        const contrast = ratio(ink, ground)
        const floor = foreground === 'label-primary' ? 7 : 4.5
        assert.ok(
          contrast >= floor,
          `${scheme} ${foreground} on ${surface} is ${contrast.toFixed(2)}:1, below ${floor}:1`,
        )
      }
    }
  }
})

test('theme and layer ids are unique, and an unknown theme falls back to the default', () => {
  // The board keys its stored values by these ids, so a duplicate would make two
  // themes share one set of tuning and one of them would silently lose its own.
  const themeIds = THEMES.map((theme) => theme.id)
  assert.equal(new Set(themeIds).size, themeIds.length, `duplicate theme id in ${themeIds.join(', ')}`)
  const layerIds = LAYERS.map((layer) => layer.id)
  assert.equal(new Set(layerIds).size, layerIds.length, `duplicate layer id in ${layerIds.join(', ')}`)

  assert.equal(defaultTheme(), THEMES[0], 'the default theme must be the first one declared')
  assert.equal(themeById('no-such-theme'), THEMES[0])
  assert.equal(themeById(themeIds[0]).id, themeIds[0])
})

test('a renamed theme id still resolves, so the tuning filed under it is not orphaned', () => {
  // The board stores each theme's values under its id. Renaming a theme without
  // carrying the old id across would silently reset whatever had been tuned, and
  // the theme would come back at its defaults.
  assert.equal(themeById('teatime').id, 'portrait')
  assert.equal(themeById('uniform').id, 'overlay')
  for (const id of THEMES.map((theme) => theme.id)) {
    assert.equal(themeById(id).id, id, `${id} must resolve to itself`)
  }
})

test('every theme is labelled, ships art, and only names layers that exist', () => {
  // A theme with no art would be an empty entry in the picker, and a typo in a
  // layer key would be accepted silently while drawing nothing.
  for (const theme of THEMES) {
    assert.notEqual(theme.label.trim(), '', `${theme.id} has no label for the picker`)
    for (const id of Object.keys(theme.layers)) {
      assert.doesNotThrow(() => layerById(id), `${theme.id} declares unknown layer ${id}`)
    }
    const withArt = LAYERS.filter((layer) => resolveLayer(theme, layer).file !== null)
    assert.ok(withArt.length > 0, `${theme.id} ships no art on any layer`)
  }
})

test('every asset a theme declares exists in assets/ and the host will serve it', async () => {
  // Two silent failures, both invisible at runtime: a declared file that was
  // never committed, and an extension the host route refuses to answer.
  const declared = new Set()
  for (const theme of THEMES) {
    for (const layer of LAYERS) {
      const art = resolveLayer(theme, layer)
      for (const file of [art.file, art.fileDark ?? null]) {
        if (file !== null) declared.add(file)
      }
    }
  }

  assert.ok(declared.size > 0, 'no theme declares any art at all')
  for (const file of declared) {
    try {
      await access(join(ASSETS_DIR, file))
    } catch {
      assert.fail(`${file} is declared in a theme but missing from assets/`)
    }
    const extension = `.${file.split('.').pop()}`
    assert.notEqual(
      ASSET_EXTENSIONS[extension], undefined,
      `${file} uses ${extension}, which the host asset route will not serve`,
    )
  }
})

test('the skin sheet gates both modes and keeps the panel out of dark', () => {
  // The selectors are the whole coupling point: a wrong attribute name or a
  // missing mode gate makes the tint apply everywhere, or nowhere.
  const css = buildSkinCss()
  assert.match(css, /body:not\(\[data-ds-dark-theme\]\)::after/)
  assert.match(css, /body\[data-ds-dark-theme\]::after/)
  assert.match(css, /body:not\(\[data-ds-dark-theme\]\)\s*\[data-sidebar-right-open\]/)
  assert.match(css, new RegExp(`mix-blend-mode: ${BACKGROUND_BLEND.light.blend}`))
  assert.match(css, new RegExp(`mix-blend-mode: ${BACKGROUND_BLEND.dark.blend}`))

  // The sheet bakes in the default theme's backdrop, so the skin still paints
  // when the board never mounts.
  const backdrop = resolveLayer(defaultTheme(), layerById('background')).file
  assert.notEqual(backdrop, null)
  assert.match(css, new RegExp(`url\\("${ASSET_PREFIX}/${backdrop}"\\)`))

  // Every layer reads its dark image through its own variable. Without that rule a
  // theme shipping a second colourway would keep painting the light one, since the
  // dark block only restates what it names.
  for (const layer of ['background', 'left', 'right', 'pet']) {
    assert.match(css, new RegExp(`--dsz-${layer}-image-dark`), `${layer} never reads its dark image`)
  }
})

test('a hidden slot resolves to no asset, an open one to the served prefix', () => {
  // This is the hide switch: null means the element is never appended, so a
  // typo here reads as "the skin did nothing".
  assert.equal(assetUrl(null), undefined)
  assert.equal(assetUrl('backgrounds/sunna/portrait.webp'), `${ASSET_PREFIX}/backgrounds/sunna/portrait.webp`)
})

test('the default theme ships one left figure per mode', () => {
  // Two modes pointing at the same file would make the theme split a no-op. They
  // must be separate files: the left figure carries its own dark cut.
  const left = resolveLayer(defaultTheme(), layerById('left'))
  assert.notEqual(left.file, null)
  assert.notEqual(left.fileDark, undefined)
  assert.notEqual(left.fileDark, null)
  assert.notEqual(left.file, left.fileDark)
})

test('the 背景 preset hides both figures while 立绘 shows them', () => {
  // The 背景 preset is about the key art, so both figures are opt-in there; the
  // 立绘 preset opens with the left and right figures on and its background unchecked.
  for (const id of ['left', 'right']) {
    assert.equal(resolveLayer(themeById('overlay'), layerById(id)).defaults.visible, false)
    assert.equal(resolveLayer(themeById('portrait'), layerById(id)).defaults.visible, true)
  }
  assert.equal(resolveLayer(themeById('portrait'), layerById('background')).defaults.visible, false)
  assert.notEqual(resolveLayer(themeById('overlay'), layerById('background')).defaults.visible, false)
})

test('the overlay theme sits the sidebar flush against the content area', () => {
  // The theme's point is the backdrop covering the page, so the column must not
  // paint a second fill over it. The sheet keys its rule off a flag the board
  // publishes, so the rule has to exist even while the flag is off.
  assert.equal(themeById('overlay').flushSidebar, true)
  assert.notEqual(themeById('portrait').flushSidebar, true)

  const css = buildSkinCss()
  assert.match(css, /html\[data-dsz-flush-sidebar\][^{]*\{[^}]*--dsw-specific-sidebar-fill: var\(--dsw-alias-bg-base\)/)
  assert.match(css, /html\[data-dsz-flush-sidebar\][^{]*\{[^}]*border-right: 1px solid/)
})

test('the redundant dark-figure size and position controls are gone', () => {
  // They duplicated the normal size/position pair and made the two presets' boards
  // differ. Each figure now has exactly one set of controls.
  for (const id of ['portrait', 'overlay']) {
    for (const layer of ['left', 'right']) {
      const figure = resolveLayer(themeById(id), layerById(layer))
      assert.equal(figure.darkDefaults, undefined, `${id}/${layer} must not declare dark-figure tuning`)
    }
  }
  const css = buildSkinCss()
  assert.doesNotMatch(css, /--dsz-(?:left|right|sidebar)-dark-scale/)
  assert.doesNotMatch(css, /--dsz-(?:left|right|sidebar)-dark-pos/)
})

test('left and right figures are independent free fixed elements with both axes', () => {
  // They used to be clipped to the sidebar column (left) or pinned to an edge (right).
  // Both are now fixed elements: X/Y are board variables, so each can be parked
  // anywhere, and opacity fades the art without touching any text.
  const css = buildSkinCss()
  const classes = { left: FIGURE_LEFT_CLASS, right: FIGURE_RIGHT_CLASS }

  for (const [id, className] of Object.entries(classes)) {
    const figure = resolveLayer(defaultTheme(), layerById(id))
    assert.match(css, new RegExp(`\\.${className} \\{[^}]*left: calc\\(var\\(--dsz-${id}-pos`))
    assert.match(css, new RegExp(`top: calc\\(var\\(--dsz-${id}-pos-y,`))
    assert.match(css, new RegExp(`height: calc\\(var\\(--dsz-${id}-size`))
    assert.match(css, new RegExp(`opacity: var\\(--dsz-${id}-opacity`))
    assert.match(css, new RegExp(`url\\("${ASSET_PREFIX}/${figure.file}"\\)`))
    assert.match(css, new RegExp(`--dsz-${id}-image-dark`))
    assert.equal(layerById(id).positionYLabel, '纵向位置')
  }

  // Default seats: left bottom-left, right bottom-right with the tuned right values.
  assert.equal(layerById('left').defaults.position, 12)
  assert.equal(layerById('left').defaults.positionY, 100)
  assert.equal(layerById('right').defaults.size, 98)
  assert.equal(layerById('right').defaults.position, 86)
  assert.equal(layerById('right').defaults.positionY, 100)
})

test('the group portrait is painted inside the composer card, behind its controls', () => {
  // The card is the only surface that should carry the art, and it has to sit behind the
  // text and buttons, hence the negative-z pseudo inside an isolated card.
  const css = buildSkinCss()
  assert.match(css, /\[data-composer-seat\] \[class\*="_card"\]\s*\{[^}]*isolation: isolate/)
  const rule = css.match(/\[data-composer-seat\] \[class\*="_card"\]::after \{[^}]*\}/)
  assert.ok(rule, 'the composer card needs its own art layer')
  assert.match(rule[0], /z-index: -1/)
  assert.match(rule[0], /pointer-events: none/)
  assert.match(rule[0], /five-subjects\.webp/)
  assert.match(rule[0], /opacity: 0\.32/)
})

test('the composer status strip has a gated ground with the bubble radius', () => {
  // The dock under the input card has no first-party fill, so its readings would sit
  // straight on the wallpaper. A board flag gates the ground, and the radius is shared
  // with the message bubbles so the two read as the same material.
  const css = buildSkinCss()
  const rule = css.match(/html\[data-dsz-dock-bg\] \[data-composer-dock\] \{[^}]*\}/)
  assert.ok(rule, 'the status strip rule must be gated by the dock flag')
  assert.match(rule[0], /background: color-mix\(in srgb, var\(--dsw-specific-input-major/)
  assert.match(rule[0], /background-clip: content-box/)
  assert.match(rule[0], /border-radius: calc\(var\(--dsz-msg-r,/)
})

test('the board sheet styles a theme picker', () => {
  // The picker is the only way to reach a theme other than the default, so a
  // missing style would leave the chips invisible instead of merely plain.
  const css = buildBoardCss()
  assert.match(css, new RegExp(`\\.${BOARD_CLASS}__themes`))
  assert.match(css, new RegExp(`\\.${BOARD_CLASS}__theme\\[data-active\\]`))
  // The fold control uses the faction logo asset; it still needs its own box.
  assert.match(css, new RegExp(`\\.${BOARD_CLASS}__logo\\s*\\{[^}]*object-fit: contain`))
  assert.match(css, new RegExp(`\\.${BOARD_CLASS}\\[data-collapsed\\] \\.${BOARD_CLASS}__logo`))
})

test('the backdrop strength is the slider value, with no hidden factor', () => {
  // Regression guard: the sheet used to multiply the slider by a per-mode factor,
  // so the top of the slider was worth about 20% and read as a broken control.
  const css = buildSkinCss()
  const rules = css.match(/body(?:\[data-ds-dark-theme\]|:not\(\[data-ds-dark-theme\]\))::after \{[^}]*\}/g) ?? []
  assert.equal(rules.length, 2, 'both modes must style the backdrop')
  for (const rule of rules) {
    assert.match(rule, /opacity: var\(--dsz-background-opacity, [\d.]+\)/)
    assert.doesNotMatch(rule, /\*/, `the backdrop opacity must not be scaled: ${rule}`)
  }
})

test('the settings dialog gets a visible border', () => {
  // The first-party panel only carries the hairline elevation stroke, which is
  // invisible on the recolored grounds. The hook is the portal panel's stable
  // attribute, not its hashed module class.
  const css = buildSkinCss()
  assert.match(css, /\[data-shortcut-modal="settings"\]\s*\{[^}]*border: 1px solid var\(--dsw-alias-border-l2/)
})

test('the pet is dragged into place instead of positioned by a slider', () => {
  // A symmetric margin cannot express "park it right here", so the pet publishes a
  // free position and is the one surface that takes pointer events. Giving that to
  // another layer would put a hit target over the interface.
  assert.equal(layerById('pet').draggable, true)
  for (const layer of LAYERS.filter((entry) => entry.id !== 'pet')) {
    assert.notEqual(layer.draggable, true, `${layer.id} must not swallow pointer events`)
  }

  const css = buildSkinCss()
  assert.match(css, /left: calc\(var\(--dsz-pet-x,/)
  assert.match(css, /top: calc\(var\(--dsz-pet-y,/)
  assert.match(css, /\.dsz-sunna-pet\s*\{[^}]*pointer-events: auto/)
})

test('a layer with variants offers art that exists and a default in range', async () => {
  // Variants come from either the layer (the pet's expressions, shared by every
  // theme) or the theme's own entry (a backdrop choice that only makes sense under
  // one look), so the check has to walk both: a missing file or an out-of-range
  // default draws nothing while the swatches still look perfectly fine.
  const offered = []
  for (const theme of THEMES) {
    for (const layer of LAYERS) {
      const art = resolveLayer(theme, layer)
      for (const variant of art.variants ?? []) {
        offered.push({ where: `${theme.id}/${layer.id}`, variant })
      }
    }
  }
  assert.ok(offered.length > 1, 'at least the pet should offer several expressions')

  for (const { where, variant } of offered) {
    assert.notEqual(variant.label.trim(), '', `${variant.file} has no label for its swatch`)
    for (const file of [variant.file, variant.fileDark ?? null, variant.swatch ?? null]) {
      if (file === null) continue
      try {
        await access(join(ASSETS_DIR, file))
      } catch {
        assert.fail(`${file} is offered by ${where} but missing from assets/`)
      }
    }
  }

  for (const theme of THEMES) {
    for (const layer of LAYERS) {
      const art = resolveLayer(theme, layer)
      if (art.variants === undefined) continue
      const index = art.defaults.variant ?? 0
      assert.ok(
        index >= 0 && index < art.variants.length,
        `${theme.id}/${layer.id} defaults to variant ${index}, outside its list of ${art.variants.length}`,
      )
    }
  }
})

test('both presets share the same figure and background libraries', () => {
  // The two presets are starting states, not separate asset sets: 立绘 opens the
  // figure and portrait art, 背景 hides the figure and opens the 09/08 pair, but both
  // expose every figure and every wallpaper so either can be switched freely.
  const portrait = themeById('portrait')
  const overlay = themeById('overlay')
  assert.equal(portrait.label, '立绘')
  assert.equal(overlay.label, '背景')

  for (const id of ['portrait', 'overlay']) {
    for (const layer of ['left', 'right']) {
      const figures = resolveLayer(themeById(id), layerById(layer)).variants ?? []
      assert.ok(figures.length >= 3, `${id}/${layer} should offer the shared figure library`)
    }
    const backgrounds = resolveLayer(themeById(id), layerById('background')).variants ?? []
    assert.ok(backgrounds.length >= 16, `${id} should offer the shared wallpaper library`)
  }

  const figureFiles = (id) => (resolveLayer(themeById(id), layerById('left')).variants ?? []).map(v => v.file)
  const backgroundFiles = (id) => (resolveLayer(themeById(id), layerById('background')).variants ?? []).map(v => v.file)
  assert.deepEqual(figureFiles('portrait'), figureFiles('overlay'))
  assert.deepEqual(backgroundFiles('portrait'), backgroundFiles('overlay'))
})

test('exactly the default backdrop entry follows the mode, and 背景 opens on it', () => {
  // The shipped default follows the mode: 09 on a light page, 08 on a dark one. It
  // has to be an entry of its own — were the default also the 亮 entry, then in dark
  // mode picking 亮 would land on the same picture the default already shows, and
  // the picker would read as dead there.
  const backdrop = resolveLayer(themeById('overlay'), layerById('background'))
  const list = backdrop.variants ?? []
  const index = backdrop.defaults.variant ?? 0

  const followers = list.filter(entry => entry.fileDark !== undefined)
  assert.equal(followers.length, 1, 'exactly one entry should vary by mode')
  assert.equal(list[index], followers[0], 'the mode-following entry has to be the default')
  assert.equal(followers[0]?.file, backdrop.file, 'its light cut is the theme light cut')
  assert.equal(followers[0]?.fileDark, backdrop.fileDark, 'and its dark cut the theme dark cut')

  // It must preview itself differently from the plain 亮 entry, or the two swatches
  // look like a duplicate and picking either seems to do the same thing.
  assert.notEqual(followers[0]?.swatch, backdrop.file)
})

test('every backdrop candidate is a distinct swatch and every cut is reachable', () => {
  // Two swatches showing the same picture make it unclear which one is selected, and
  // an entry reachable only in one mode makes the picker look broken in the other.
  const backdrop = resolveLayer(themeById('overlay'), layerById('background'))
  const list = backdrop.variants ?? []
  assert.ok(list.length > 1, 'the overlay backdrop should offer several candidates')

  // Compare what each swatch shows, not what each entry paints: a mode-following
  // entry deliberately previews a composite of its two colourways.
  const previews = list.map(entry => entry.swatch ?? entry.file)
  assert.equal(new Set(previews).size, previews.length, 'candidates must not repeat a swatch')

  // Both colourways the theme ships have to be pickable by hand, each through its own
  // entry — that is the only way dark mode can ever show 09.
  for (const cut of [backdrop.file, backdrop.fileDark]) {
    assert.ok(
      list.some(entry => entry.file === cut && entry.fileDark === undefined),
      `${String(cut)} should be pickable on its own, in either mode`,
    )
  }

  // And the dotted default has to be the entry that follows the mode.
  const index = backdrop.defaults.variant ?? 0
  assert.equal(list[index]?.file, backdrop.file)
})

test('the content blocks are thinned by the board rather than recoloured', () => {
  // Three silent failures live here. Naming the alias inside its own value makes
  // the custom property a cycle, and a cycle is guaranteed-invalid: every code
  // block and tool card would come back with no background at all. A value that
  // never reads the board's variable leaves the slider wired to nothing. And a
  // fallback other than the shipped default would fade a profile whose board
  // never mounted.
  const thinned = [
    '--dsw-alias-markdown-code-block',
    '--dsw-alias-markdown-code-block-banner',
    '--dsw-alias-markdown-inline-code',
  ]
  const expected = new RegExp(
    `^color-mix\\(in srgb, var\\(--dsw-static-[a-z0-9-]+\\) var\\(${CONTENT_BG_VARIABLE}, ${String(CONTENT_BG_DEFAULT)}%\\), transparent\\)$`,
  )
  for (const name of thinned) {
    for (const scheme of ['light', 'dark']) {
      const value = TOKENS[name]?.[scheme]
      assert.equal(typeof value, 'string', `${name}.${scheme} is not overridden at all`)
      assert.match(value, expected, `${name}.${scheme} is not a thinned static-palette colour: ${String(value)}`)
    }
  }
})

test('the content opacity ships fully opaque, and the variable name is one string', () => {
  // 100 on the slider has to be the first party's own appearance, so a fresh
  // profile is not already faded. The variable is shared by the board that writes
  // it and the tokens that read it: were the two sides to spell it differently,
  // the slider would drag while nothing moved, and no error would say so.
  assert.equal(CONTENT_BG_DEFAULT, 100)
  assert.equal(CONTENT_BG_VARIABLE, '--dsz-content-bg')
  for (const name of ['--dsw-alias-markdown-code-block', '--dsw-alias-markdown-inline-code']) {
    for (const scheme of ['light', 'dark']) {
      assert.match(TOKENS[name][scheme], new RegExp(`var\\(${CONTENT_BG_VARIABLE},`))
    }
  }
})

test('every light-mode panel label clears AA on the hair ground', () => {
  // The base palette's greys sit at 2.5-3.7:1 on the hair green and would
  // vanish, so the panel reparents its whole label ladder. This is the check
  // that keeps that reparenting readable.
  for (const [name, ink] of Object.entries(SKIN_PANEL_LIGHT)) {
    // bg is the ground itself. border-l4 is a decorative hairline between two
    // similar greens, not a boundary that carries information, so it stays out
    // of the text-contrast floor.
    if (name === 'bg' || name === 'border-l4') continue
    const contrast = ratio(ink, SKIN_PANEL_LIGHT.bg)
    assert.ok(
      contrast >= 4.5,
      `light panel ${name} on ${SKIN_PANEL_LIGHT.bg} is ${contrast.toFixed(2)}:1, below 4.5:1`,
    )
  }
  assert.equal(Object.keys(SKIN_PANEL_LIGHT).length, 6)
  assert.match(STYLE_ID, /^dsh-ui-zzz-sunna/)
})

/** Relative luminance per WCAG 2.1. */
function luminance(hex) {
  const digits = hex.replace('#', '')
  const channels = [0, 2, 4].map((offset) => Number.parseInt(digits.slice(offset, offset + 2), 16) / 255)
  return channels.reduce((sum, channel, index) => {
    const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    return sum + [0.2126, 0.7152, 0.0722][index] * linear
  }, 0)
}

/** Contrast ratio between two colors, 1..21. */
function ratio(first, second) {
  const [low, high] = [luminance(first), luminance(second)].sort((a, b) => a - b)
  return (high + 0.05) / (low + 0.05)
}

test('the message bubbles ship on, semi-transparent, and their shared names are single strings', () => {
  // On by default because the assistant transcript is bare text on the wallpaper while
  // user messages ship a bubble. The tint stays well below opaque so each bubble is
  // semi-transparent, not a hard slab. The flag, tint and radius names are shared by the
  // board that writes them and the sheet that reads them, so a typo wires nothing.
  assert.equal(MSG_BG_DEFAULT, true)
  assert.equal(MSG_BG_FLAG, 'data-dsz-msg-bg')
  assert.equal(MSG_TINT_VARIABLE, '--dsz-msg-tint')
  assert.equal(MSG_RADIUS_VARIABLE, '--dsz-msg-r')
  assert.ok(MSG_TINT_DEFAULT > 0 && MSG_TINT_DEFAULT <= 40, 'the shipped bubble must stay semi-transparent')
  assert.ok(MSG_RADIUS_DEFAULT > 0, 'the shipped bubble must be rounded')
})

test('the bubble rule tints each assistant flow item, not the whole column', () => {
  // Per message, never one slab over the list: the selector must target the flow items
  // themselves. It must spare the rows that already carry first-party chrome (user
  // bubbles, steering, turn triggers) and skip hidden/empty seats, plus the user's
  // answer card, which must not sit on an agent bubble. The colour must be
  // the theme label (opposite luminance per mode) mixed toward transparent, read through
  // the shared tint/radius variables, or the sliders drive nothing.
  const css = buildSkinCss()
  const rule = css.match(new RegExp(`html\\[${MSG_BG_FLAG}\\][^{]*\\{[^}]*\\}`))
  assert.ok(rule, 'the per-message rule must exist and be gated by the flag')
  assert.match(rule[0], /\[data-chat-flow-kind\]/)
  assert.match(rule[0], /\[data-chat-group-key\]/)
  assert.match(rule[0], /:not\(\[data-chat-flow-kind="user"\]\)/)
  assert.match(rule[0], /:not\(:has\(\[data-question-reply\]\)\)/)
  assert.match(rule[0], /:not\(\[hidden\]\):not\(:empty\)/)
  assert.match(rule[0], /color-mix\(in srgb, var\(--dsw-alias-label-primary/)
  assert.match(rule[0], new RegExp(`var\\(${MSG_TINT_VARIABLE},`))
  assert.match(rule[0], new RegExp(`border-radius: calc\\(var\\(${MSG_RADIUS_VARIABLE},`))
  // It must NOT be a mask over the blend nor a single column-wide background.
  assert.doesNotMatch(rule[0], /mask-image/)
})

test('the wallpaper is a ground, and only shell chrome opts out of its background', () => {
  // The ground sits below the app so menus, dialogs and global pages keep their own
  // first-party backgrounds. The shell chrome that should show the art opts out:
  // frame, sidebar column, centre column, right track, bottom row and conversation
  // root. This keeps transparency a decoration-only choice rather than a page-wide
  // tint, and it is why the sidebar and bottom row also show the wallpaper.
  const css = buildSkinCss()
  assert.match(css, /#root\s*\{[^}]*z-index: 2/)
  const blend = css.match(/body::after\s*\{[^}]*\}/)
  assert.ok(blend, 'the wallpaper ground must exist')
  assert.match(blend[0], /z-index: 0/)
  const allow = css.match(/html body \*:has\(\[data-shell-overlay\]\)[^{]*\{[^}]*background: transparent/s)
  assert.ok(allow, 'the shell-chrome transparency allowlist must exist')
  assert.match(allow[0], /div:has\(> \[data-shell-overlay\]\) > \*/)
  assert.match(allow[0], /\[data-shell-bottom\]/)
  assert.match(allow[0], /\[data-composer-seat\]/)
  assert.match(allow[0], /data-conversation-content/)
  assert.match(allow[0], /\[data-plugin-panel\]/)
  assert.match(allow[0], /\[data-testid="task-manager-page"\]/)
  assert.match(css, /\[data-plugin-panel\] \[data-natural\]::before\s*\{[^}]*background: transparent/)
  assert.match(css, /div:has\(> \[data-shell-overlay\]\) > div:first-of-type\s*\{[^}]*border-right: 1px solid/)
  assert.match(css, /\[class\*="scrollFade"\]\s*\{[^}]*display: none/)
  assert.doesNotMatch(css, /role="menu"|data-shortcut-modal.*z-index/, 'functional overlays must not need a denylist')
})

test('the board styles a switch row', () => {
  // The switch is a checkbox row, not a range; without its own grid template the
  // label would be squeezed into the slider's value column.
  const css = buildBoardCss()
  assert.match(css, new RegExp(`\\.${BOARD_CLASS}__row--toggle`))
})
