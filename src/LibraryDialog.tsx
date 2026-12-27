import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { estimate, finishLabels, metalLabel, money, type Design } from './catalog'
import { Dialog } from './Dialog'
import type { Saved } from './storage'

const currentId = 'current'
function Terms({ design }: { design: Design }) {
  const quote = estimate(design)
  return (
    <small>
      {quote.quote ? 'Quote required' : money(quote.subtotal)} ·{' '}
      {design.family === 'battle' ? metalLabel(design) : finishLabels[design.finish]}
      {design.gifts?.length || design.rings?.length ? ' · Accessories included' : ''}
    </small>
  )
}
export function LibraryDialog({
  current,
  compare,
  saved,
  unavailable,
  open,
  rename,
  duplicate,
  remove,
  close,
}: {
  current: Design
  compare: (withCurrent: boolean, ids: string[]) => void
  saved: Saved[]
  unavailable: boolean
  open: (s: Saved) => void
  rename: (s: Saved, name: string) => void
  duplicate: (s: Saved) => void
  remove: (s: Saved) => void
  close: () => void
}) {
  const [renaming, setRenaming] = useState<{ id: string; name: string }>()
  const [picked, setPicked] = useState([currentId])
  // Deleted designs drop out of the comparison.
  const chosen = picked.filter((id) => id === currentId || saved.some((s) => s.id === id))
  const full = chosen.length === 3
  const pick = (id: string, name: string) => (
    <label className="pick">
      <input
        type="checkbox"
        aria-label={'Compare ' + name}
        checked={chosen.includes(id)}
        disabled={full && !chosen.includes(id)}
        onChange={(e) => setPicked(e.target.checked ? [...chosen, id] : chosen.filter((c) => c !== id))}
      />
    </label>
  )
  return (
    <Dialog title="My designs" close={close}>
      <p>
        {unavailable
          ? 'Storage unavailable. Use Share to keep a link.'
          : saved.length
            ? 'Saved in this browser. Choose a ring to reopen it.'
            : 'Save a ring to see it here on this device.'}
      </p>
      {saved.length > 0 && (
        <div className="item pick-row">
          {pick(currentId, 'current design')}
          <div className="open">
            <div>
              <strong>Current design</strong>
              <Terms design={current} />
            </div>
          </div>
        </div>
      )}
      {saved.map((s) => {
        return (
          <div key={s.id} className="item saved">
            <div className="pick-row">
              {pick(s.id, s.name)}
              <button className="open" onClick={() => open(s)}>
                {s.image && <img src={s.image} alt="" />}
                <div>
                  <strong>{s.name}</strong>
                  <Terms design={s.design} />
                </div>
                <ChevronRight />
              </button>
            </div>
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
      {saved.length > 0 && (
        <div className="compare-bar">
          <span role="status">{full ? 'Compare up to three' : 'Check two or three to compare'}</span>
          <button
            className="primary"
            disabled={chosen.length < 2}
            onClick={() =>
              compare(
                chosen.includes(currentId),
                saved.filter((s) => chosen.includes(s.id)).map((s) => s.id),
              )
            }
          >
            Compare{chosen.length > 1 ? ' ' + chosen.length : ''}
          </button>
        </div>
      )}
    </Dialog>
  )
}
