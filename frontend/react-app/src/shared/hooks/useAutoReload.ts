import { useEffect } from 'react'

/**
 * Re-runs `reload` when the tab becomes visible or the window gains focus,
 * so pages stay fresh without a manual Refresh button.
 */
export function useAutoReload(reload: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return

    const run = () => {
      if (document.visibilityState === 'visible') {
        reload()
      }
    }

    const onFocus = () => reload()

    document.addEventListener('visibilitychange', run)
    window.addEventListener('focus', onFocus)
    return () => {
      document.removeEventListener('visibilitychange', run)
      window.removeEventListener('focus', onFocus)
    }
  }, [reload, enabled])
}
