import { useEffect } from 'react'

// A mobile keyboard can shrink the visible viewport without changing dvh.
// Reserve the visible area only during editing. Leave pinch-to-zoom alone.
export function useMobileViewport() {
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const root = document.documentElement
    let tick = 0
    const refresh = () => {
      cancelAnimationFrame(tick)
      tick = requestAnimationFrame(() => {
        const input = document.activeElement
        const typing =
          input instanceof HTMLInputElement &&
          !input.readOnly &&
          ['search', 'text', 'number'].includes(input.type)
        const open = typing && viewport.scale <= 1.01 && window.innerHeight - viewport.height > 95
        root.classList.toggle('keyboard', open)
        if (!open) {
          root.style.removeProperty('--available')
          root.style.removeProperty('--offset')
          return
        }
        root.style.setProperty('--available', Math.round(viewport.height) + 'px')
        root.style.setProperty('--offset', Math.round(viewport.offsetTop) + 'px')
        if (!input.closest('dialog')) input.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      })
    }
    viewport.addEventListener('resize', refresh)
    viewport.addEventListener('scroll', refresh)
    document.addEventListener('focusin', refresh)
    document.addEventListener('focusout', refresh)
    return () => {
      cancelAnimationFrame(tick)
      viewport.removeEventListener('resize', refresh)
      viewport.removeEventListener('scroll', refresh)
      document.removeEventListener('focusin', refresh)
      document.removeEventListener('focusout', refresh)
    }
  }, [])
}
