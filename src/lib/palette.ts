/**
 * Categorical slots, assigned in fixed order and never cycled or generated.
 * This ordering clears the colour-vision gates on the adjacent pairlist
 * (worst adjacent CVD ΔE 9.1 light / 8.4 dark; normal-vision ΔE 19.6).
 *
 * Three light-mode slots sit below 3:1 against the surface, so anything painted
 * with them ships a visible label — never colour alone.
 */
export const CATEGORY_COLORS = [
  { hex: '#2a78d6', label: 'Azul' },
  { hex: '#eb6834', label: 'Laranja' },
  { hex: '#1baf7a', label: 'Verde-água' },
  { hex: '#eda100', label: 'Amarelo' },
  { hex: '#e87ba4', label: 'Magenta' },
  { hex: '#008300', label: 'Verde' },
  { hex: '#4a3aa7', label: 'Violeta' },
  { hex: '#e34948', label: 'Vermelho' },
] as const

export const DEFAULT_CATEGORY_COLOR = CATEGORY_COLORS[0].hex

/**
 * Reads a themed token off the document so charts follow the light/dark swap.
 * Recharts needs concrete colour strings, not CSS custom properties.
 */
export function cssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}
