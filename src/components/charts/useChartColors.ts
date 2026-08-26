import { useMemo } from 'react'
import { useTheme } from '../../context/ThemeContext'
import { cssVar } from '../../lib/palette'

/**
 * Recharts needs concrete colour strings, so the themed tokens are resolved
 * here and recomputed whenever the theme flips.
 */
export function useChartColors() {
  const { resolved } = useTheme()

  return useMemo(
    () => ({
      income: cssVar('--c-income', '#1baf7a'),
      expense: cssVar('--c-expense', '#eb6834'),
      grid: cssVar('--c-grid', '#e9e9e3'),
      axis: cssVar('--c-axis', '#c3c2b7'),
      ink: cssVar('--c-ink', '#0b0b0b'),
      ink2: cssVar('--c-ink-2', '#52514e'),
      ink3: cssVar('--c-ink-3', '#767570'),
      surface: cssVar('--c-surface', '#ffffff'),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- values are read from the DOM, keyed by theme
    [resolved]
  )
}
