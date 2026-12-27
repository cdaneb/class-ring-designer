import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { estimate, finishLabels, metalLabel, money } from './catalog'
import { Dialog } from './Dialog'
import type { Saved } from './storage'

export function LibraryDialog({
  saved,
  unavailable,
  open,
  rename,
  duplicate,
  remove,
  close,
}: {
  saved: Saved[]
  unavailable: boolean
  open: (s: Saved) => void
  rename: (s: Saved, name: string) => void
  duplicate: (s: Saved) => void
  remove: (s: Saved) => void
  close: () => void
}) {
  const [renaming, setRenaming] = useState<{ id: string; name: string }>()
  return (
    <Dialog title="My designs" close={close}>
      <p>
        {unavailable
          ? 'Storage unavailable. Use Share to keep a link.'
          : saved.length
            ? 'Saved in this browser. Choose a ring to reopen it.'
            : 'Save a ring to see it here on this device.'}
      </p>
      {saved.map((s) => {
        const quote = estimate(s.design)
        return (
          <div key={s.id} className="item saved">
            <button className="open" onClick={() => open(s)}>
              {s.image && <img src={s.image} alt="" />}
              <div>
                <strong>{s.name}</strong>
                <small>
                  {quote.quote ? 'Quote required' : money(quote.subtotal)} ·{' '}
                  {s.design.family === 'battle' ? metalLabel(s.design) : finishLabels[s.design.finish]}
                  {s.design.gifts?.length || s.design.rings?.length ? ' · Accessories included' : ''}
                </small>
              </div>
              <ChevronRight />
            </button>
            {renaming?.id === s.id ? (
              <form
                className="rename"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!renaming.name.trim()) return
                  rename(s, renaming.name.trim())
                  setRenaming(undefined)
                }}
              >
                <input
                  type="text"
                  autoFocus
                  aria-label={'New name for ' + s.name}
                  maxLength={80}
                  value={renaming.name}
                  onChange={(e) => setRenaming({ id: s.id, name: e.target.value })}
                />
                <button disabled={!renaming.name.trim()}>Rename</button>
                <button type="button" onClick={() => setRenaming(undefined)}>
                  Cancel
                </button>
              </form>
            ) : (
              <div className="saved-actions">
                <button
                  aria-label={'Rename ' + s.name}
                  onClick={() => setRenaming({ id: s.id, name: s.name })}
                >
                  Rename
                </button>
                <button aria-label={'Duplicate ' + s.name} onClick={() => duplicate(s)}>
                  Duplicate
                </button>
                <button aria-label={'Delete ' + s.name} onClick={() => remove(s)}>
                  Delete
                </button>
              </div>
            )}
          </div>
        )
      })}
    </Dialog>
  )
}
