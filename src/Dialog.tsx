import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function IconButton({
  label,
  children,
  click,
}: {
  label: string
  children: ReactNode
  click: () => void
}) {
  return (
    <button title={label} aria-label={label} className="icon-btn" onClick={click}>
      {children}
    </button>
  )
}
export function Dialog({
  title,
  close,
  children,
  className,
}: {
  title: string
  close: () => void
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const opener = document.activeElement
    ref.current?.showModal()
    // Return keyboard users to where they were.
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={className}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section>
        <div className="between">
          <h2>{title}</h2>
          <IconButton label="Close" click={close}>
            <X />
          </IconButton>
        </div>
        {children}
      </section>
    </dialog>
  )
}
