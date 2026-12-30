import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'
import { readStored, writeStored } from '../lib/storage'

interface ThemeContextType {
  isDark: boolean
  toggle: () => void
}

const ThemeContext = createContext<ThemeContextType>({
  isDark: true,
  toggle: () => {},
})

/** What the reader chose with the button, or null. Until then the device decides. */
const chosen = () => readStored('theme')
const deviceIsDark = () => window.matchMedia('(prefers-color-scheme: dark)')

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState(() => (typeof window === 'undefined' ? true : chosen() ? chosen() === 'dark' : deviceIsDark().matches))

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
  }, [isDark])

  // Many devices turn dark in the evening and light in the morning.
  useEffect(() => {
    const device = deviceIsDark()
    const follow = () => { if (!chosen()) setIsDark(device.matches) }
    device.addEventListener('change', follow)
    return () => device.removeEventListener('change', follow)
  }, [])

  const toggle = () => {
    writeStored('theme', isDark ? 'light' : 'dark')
    setIsDark(!isDark)
  }

  return <ThemeContext.Provider value={{ isDark, toggle }}>{children}</ThemeContext.Provider>
}

export const useTheme = () => useContext(ThemeContext)
