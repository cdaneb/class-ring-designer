import { useEffect, useRef } from 'react'

// Give every open panel one history entry so the browser's Back button closes
// it instead of leaving the site. Closing a panel with its own button steps
// back through the entry it added.
export function useBackLayers(depth: number, closeTop: () => void, currentHash: () => string) {
  const latest = useRef({ depth, closeTop, currentHash })
  latest.current = { depth, closeTop, currentHash }
  // Layers recorded in the history entry this page is on.
  const at = useRef(0)
  // Opening another link starts a new visit. Entries from an earlier visit keep their own design.
  const visit = useRef(0)
  // Set until the browser finishes a step that this hook requested.
  const moving = useRef(false)

  function sync() {
    const { depth, currentHash } = latest.current
    if (moving.current) return
    try {
      while (at.current < depth) {
        history.pushState({ layers: at.current + 1, visit: visit.current }, '', currentHash())
        at.current++
      }
      if (at.current > depth) {
        moving.current = true
        history.go(depth - at.current)
      }
    } catch {
      // Embedded previews may block history. Leave the count at the entries that
      // were really added, so closing a panel can't step out of the site.
      moving.current = false
    }
  }
  useEffect(sync, [depth])
  useEffect(() => {
    // Mark this entry as having no open panels, such as after a refresh.
    const settle = (id: number) => {
      visit.current = id
      at.current = 0
      try {
        history.replaceState({ layers: 0, visit: id }, '')
      } catch {
        /* Embedded previews may block history. */
      }
    }
    settle(history.state?.visit ?? Date.now())
    const pop = (e: PopStateEvent) => {
      const layers = e.state?.layers
      const requested = moving.current
      moving.current = false
      // A new design link, or one opened before it. The hashchange listener loads it.
      if (typeof layers !== 'number') return settle(Date.now())
      if (e.state.visit !== visit.current) return settle(e.state.visit)
      // This entry can hold an older design in its URL. Update it before the
      // hashchange event, which would otherwise reload that public version and
      // drop private text and undo history.
      try {
        history.replaceState(e.state, '', latest.current.currentHash())
      } catch {
        /* Embedded previews may block history. */
      }
      const before = at.current
      at.current = layers
      if (!requested && layers < before) latest.current.closeTop()
      else sync()
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])
}
