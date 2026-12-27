import { useEffect, useRef } from 'react'

// Give every open panel one history entry so the browser's Back button closes
// it instead of leaving the site. Closing a panel with its own button steps
// back through the entry it added.
export function useBackLayers(depth: number, closeTop: () => void, currentHash: () => string) {
  const latest = useRef({ depth, closeTop, currentHash })
  latest.current = { depth, closeTop, currentHash }
  // Layers recorded in the history entry this page is on.
  const at = useRef(0)
  // Set until the browser finishes a step that this hook requested.
  const moving = useRef(false)

  function sync() {
    const { depth, currentHash } = latest.current
    if (moving.current) return
    try {
      while (at.current < depth) history.pushState({ layers: ++at.current }, '', currentHash())
      if (at.current > depth) {
        moving.current = true
        history.go(depth - at.current)
      }
    } catch {
      /* Embedded previews may block history. */
      at.current = depth
      moving.current = false
    }
  }
  useEffect(sync, [depth])
  useEffect(() => {
    // A refreshed page starts with every panel closed.
    const settle = () => {
      try {
        history.replaceState({ layers: 0 }, '')
      } catch {
        /* Embedded previews may block history. */
      }
    }
    settle()
    const pop = (e: PopStateEvent) => {
      const layers = e.state?.layers
      const requested = moving.current
      moving.current = false
      if (typeof layers !== 'number') {
        // Another design link was opened. The hashchange listener loads it.
        at.current = 0
        settle()
        return
      }
      // This entry can hold an older design in its URL. Update it before the
      // hashchange event, which would otherwise reload that public version and
      // drop private text and undo history.
      history.replaceState(e.state, '', latest.current.currentHash())
      const before = at.current
      at.current = layers
      if (!requested && layers < before) latest.current.closeTop()
      else sync()
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])
}
