// ============================================================
// The palette. One design language, one set of tokens: near-black
// canvas, warm orange accent, coloured card tints, rounded cards.
// This is the only file that names a colour, a typeface, a radius
// or a shadow. Components use var(--x) and nothing else.
//
// There used to be eleven themes here. There is now one, so there
// is no theme id, no picker and nothing that switches palettes.
// ============================================================

const tokens = {
  /* surfaces */
  'bg': '#08080A',
  'case': '#0E0E11',
  'panel': '#141417',
  'panel-2': '#1B1B20',
  'panel-3': '#26262C',
  'app-bg': 'radial-gradient(1100px 620px at 6% -16%, rgba(244, 81, 44, 0.10) 0%, transparent 60%), radial-gradient(820px 520px at 98% 0%, rgba(91, 124, 250, 0.07) 0%, transparent 58%), #08080A',
  'rail-bg': 'linear-gradient(180deg, #0C0C0F 0%, #08080A 100%)',
  'topbar-bg': 'rgba(8, 8, 10, 0.92)',
  'card-bg': '#131316',
  'hover': '#1A1A1F',
  'active': '#232329',
  'scrim': 'rgba(3, 3, 5, 0.76)',
  'scroll': '#2C2C33',
  'scroll-hover': '#3E3E48',

  /* lines */
  'line': '#1E1E23',
  'line-2': '#2A2A31',
  'line-3': '#3A3A44',
  'divider': '1px solid var(--line)',

  /* ink ramp */
  'ink-0': '#FAF7F3',
  'ink': '#E6E2DC',
  'ink-2': '#A7A39C',
  'ink-3': '#7B7770',
  'ink-4': '#575450',

  /* one accent: warm orange, the timer and the active state */
  'accent': '#F4512C',
  'accent-2': '#FF7C4F',
  'accent-dim': 'rgba(244, 81, 44, 0.14)',
  'accent-line': 'rgba(244, 81, 44, 0.42)',
  'accent-ink': '#FFFFFF',
  'accent-glow': 'rgba(244, 81, 44, 0.34)',
  'marker': '#F4512C',

  /* state colours: overdue and high, medium, low */
  'warn': '#FF5F57',
  'warn-dim': 'rgba(255, 95, 87, 0.14)',
  'warn-line': 'rgba(255, 95, 87, 0.38)',
  'warn-ink': '#FFB3AE',
  'ok': '#37D399',
  'ok-dim': 'rgba(55, 211, 153, 0.14)',
  'ok-line': 'rgba(55, 211, 153, 0.36)',
  'med': '#F5B22B',
  'med-dim': 'rgba(245, 178, 43, 0.15)',
  'med-line': 'rgba(245, 178, 43, 0.36)',

  /* priority pills, the reference's green / amber / red */
  'pill-high-bg': 'rgba(255, 95, 87, 0.16)',
  'pill-high-ink': '#FF8B84',
  'pill-med-bg': 'rgba(245, 178, 43, 0.16)',
  'pill-med-ink': '#F7C05B',
  'pill-low-bg': 'rgba(55, 211, 153, 0.14)',
  'pill-low-ink': '#5EDDAF',

  /* priority tints: the coloured card backgrounds */
  'tint-high': 'rgba(255, 95, 87, 0.13)',
  'tint-med': 'rgba(245, 178, 43, 0.11)',
  'tint-low': 'rgba(55, 211, 153, 0.10)',

  'select-bg': '#F4512C',
  'select-ink': '#FFFFFF',
  'focus-ring': '#F4512C',

  /* the key: face, edge, wall, press */
  'key-face': '#16161A',
  'key-edge': '#23232A',
  'key-edge-2': '#2C2C34',
  'key-inset': 'inset 0 1px 0 rgba(255, 255, 255, 0.04)',
  'key-wall': '0 1px 0 rgba(0, 0, 0, 0.5)',
  'key-press': 'translateY(1px)',

  /* depth */
  'shadow-card': 'inset 0 1px 0 rgba(255, 255, 255, 0.03)',
  'shadow-pop': '0 18px 44px rgba(0, 0, 0, 0.62)',
  'shadow-drawer': '-20px 0 60px rgba(0, 0, 0, 0.58)',
  'shadow-toast': '0 14px 34px rgba(0, 0, 0, 0.62)',
  'glow': 'none',

  /* shape */
  'r': '14px',
  'r-sm': '10px',
  'r-lg': '18px',
  'r-pill': '999px',
  'icon-btn-r': '10px',
  'btn-r': '9px',
  'card-r': 'var(--r)',
  'panel-r': 'var(--r)',
  'rule': '1px',

  /* type */
  // Faces are the machine's own: Segoe on Windows, the system UI elsewhere,
  // Cascadia or Consolas for figures. Nothing is downloaded at runtime; the
  // bundled Inter and JetBrains files stay as the last fallback.
  'font-sans': "'Segoe UI Variable Text', 'Segoe UI Variable', 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, 'Inter', 'Helvetica Neue', Arial, sans-serif",
  'font-mono': "'Cascadia Mono', 'Cascadia Code', Consolas, ui-monospace, 'SF Mono', Menlo, 'JetBrains Mono', monospace",
  'font-display': "'Segoe UI Variable Display', 'Segoe UI Variable', 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, 'Inter', 'Helvetica Neue', Arial, sans-serif",
  'display-weight': '600',
  'display-ls': '-0.03em',
  'display-tt': 'none',
  'label-tt': 'uppercase',
  'label-ls': '0.14em',
  'label-fs': '9px',
  'label-weight': '500',
  'title-weight': '600',
  'body-size': '13.5px',
  'body-lh': '1.5',

  /* the four dashboard tiles */
  'tile-1': 'var(--card-bg)',
  'tile-2': 'var(--card-bg)',
  'tile-3': 'var(--card-bg)',
  'tile-4': 'var(--card-bg)',

  /* density */
  'main-pad': '26px 30px 44px',
  'rail-w': '78px',
  'row-pad': '9px 10px',
  'row-gap': '6px',
  'day-num': '76px',
  'page-title': '40px',
  'card-pad': '13px 14px',
  'chip-pad': '5px 7px'
}

export const THEME = { id: 'studio', name: 'Studio', scheme: 'dark', tokens }

// Every token as a CSS custom property, ready for setProperty or a style object.
export function themeVars() {
  const out = {}
  for (const k of Object.keys(tokens)) out['--' + k] = tokens[k]
  return out
}

export function applyTheme(el) {
  const root = el || (typeof document !== 'undefined' ? document.documentElement : null)
  if (!root) return
  const vars = themeVars()
  for (const k of Object.keys(vars)) root.style.setProperty(k, vars[k])
  root.setAttribute('data-theme', THEME.id)
  root.style.colorScheme = THEME.scheme
}

export default tokens
