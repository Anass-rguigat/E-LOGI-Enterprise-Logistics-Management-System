import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'

export type ThemeMode = 'light'

type ThemeContextValue = {
  mode: ThemeMode
  /** No-op: E-LOGI is light mode only. */
  toggle: () => void
  setMode: (mode: ThemeMode) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

/** Forces light color scheme globally. Dark mode is not supported. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'light')
    document.documentElement.style.colorScheme = 'light'
    try {
      localStorage.removeItem('ea.theme')
    } catch {
      /* ignore */
    }
  }, [])

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode: 'light',
      toggle: () => undefined,
      setMode: () => undefined,
    }),
    [],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider')
  }
  return ctx
}
