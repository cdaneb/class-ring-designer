import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Bookmark,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Maximize,
  Minimize,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Undo2,
  Redo2,
  Rotate3D,
  Share2,
  Sun,
  Trash2,
  X,
} from 'lucide-react'
import '@fontsource-variable/manrope'
import '@fontsource/cormorant-garamond/latin-600.css'
import './style.css'
import {
  choices,
  initial,
  estimate,
  styleName,
  measurements,
  metalLabel,
  money,
  normalize,
  parseDesign,
  price,
  serialize,
  stoneLabel,
  finishLabels,
  capital,
  type Design,
} from './catalog'
import { library, type Saved } from './storage'
import type { createViewer } from './model/viewer'
import { views, lighting, type Shot, type Light } from './viewOptions'
import { getStone } from './stones'
import { SettingControls } from './SettingControls'
import { TopControls } from './TopControls'
import { StonePicker } from './StonePicker'

type Panel = 'price' | 'save' | 'library' | 'share'
function IconButton({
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
function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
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
function App() {
  const [d, setDesign] = useState(() => parseDesign(location.hash) ?? initial)
  const [picking, setPicking] = useState(false)
  const quote = estimate(d)
  const stone = getStone(d.stone)
  const [shot, setShot] = useState<Shot | null>('Perspective')
  const [light, setLight] = useState<Light>('Studio')
  const [full, setFull] = useState(false)
  const [ready, setReady] = useState(false)
  const [failure, setFailure] = useState(false)
  const [images, setImages] = useState<string[]>([])
  const [panel, setPanel] = useState<Panel>()
  const [saved, setSaved] = useState<Saved[]>([])
  const [status, setStatus] = useState('')
  const [unavailable, setUnavailable] = useState(false)
  const [name, setName] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const api = useRef<ReturnType<typeof createViewer> | null>(null)
  const timer = useRef(0)
  const message = (s: string) => {
    setStatus(s)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setStatus(''), 3300)
  }
  const [includeInitials, setIncludeInitials] = useState(false)
  const personal = d.inlay?.initials || d.panel?.initials?.replaceAll('_', '')
  const link = location.href.split('#')[0] + serialize(d, includeInitials)
  const close = () => setPanel(undefined)
  function go(view: Shot) {
    api.current?.go(view)
    setShot(view)
  }
  const past = useRef<Design[]>([]),
    future = useRef<Design[]>([])
  function apply(next: Design, record = true) {
    if (record && serialize(d, true) !== serialize(next, true)) {
      past.current = [...past.current.slice(-49), d]
      future.current = []
    }
    setDesign(next)
    try {
      history.replaceState(null, '', serialize(next))
    } catch {
      /* Embedded previews may block history. */
    }
  }
  function step(redo: boolean) {
    const from = redo ? future : past
    const to = redo ? past : future
    const value = from.current.pop()
    if (!value) return
    to.current.push(d)
    if (value.cluster || value.panel || value.family !== d.family) setPicking(false)
    apply(value, false)
    setStatus('')
  }
  function change(patch: Partial<Design>) {
    const next = normalize({ ...d, ...patch })
    if (patch.metal === 'white' && d.finish !== next.finish)
      message('White gold uses Dark Antique or Natural. Switched to Dark Antique.')
    if (stone !== getStone(next.stone) && next.back === 'open' && d.back === 'closed')
      message('This stone requires an open back. Base price updated.')
    if (patch.family === 'battle' && d.stone !== next.stone)
      message('Battle rings offer onyx, composite granite or plain birthstones. Switched to onyx.')
    if (d.mount && !next.mount && patch.mount === undefined && !Object.hasOwn(patch, 'mount'))
      message('This option removes the center setting and its charges.')
    if (d.mount && next.mount && d.mount.weight !== next.mount.weight && patch.size)
      message('The inset size was adjusted to fit the new ring.')
    if (
      d.mount &&
      next.mount &&
      d.mount.inset !== next.mount.inset &&
      next.mount.style !== d.mount.style
    )
      message('Royal accepts diamonds or CZ. Switched to CZ.')
    if (d.cluster && next.cluster && patch.size)
      message('Cluster setting changed to ' + next.cluster.code + ' for this ring size.')
    if (d.inlay && !next.inlay && !Object.hasOwn(patch, 'inlay'))
      message('This option removes the gold inlay and its charge.')
    if (d.divider && !next.divider && !Object.hasOwn(patch, 'divider'))
      message('This style removes the divider stones and their charge.')
    apply(next)
  }
  function delta(patch: Partial<Design>) {
    const n = estimate({ ...d, ...patch }).subtotal - quote.subtotal
    return n === 0 ? '' : (n > 0 ? '+' : '−') + money(Math.abs(n))
  }
  function reset() {
    setPicking(false)
    apply(initial)
    go('Perspective')
    setLight('Studio')
    setStatus('')
  }
  useEffect(() => {
    let active = true
    import('./model/viewer')
      .then(async (mod) => {
        await mod.prepare()
        if (!active) return
        api.current = mod.createViewer(canvas.current!, () => setShot(null), setImages)
        setReady(true)
      })
      .catch((e) => {
        console.error(e)
        setFailure(true)
      })
    library()
      .then(setSaved)
      .catch(() => setUnavailable(true))
    const hash = () => {
      const value = parseDesign(location.hash)
      if (value) {
        past.current = []
        future.current = []
        setPicking(false)
        setDesign(value)
      } else if (location.hash) message('This design link is invalid.')
    }
    hash()
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!document.querySelector('dialog[open]') && !document.querySelector('.full'))
          setPicking(false)
        setFull(false)
      }
    }
    window.addEventListener('hashchange', hash)
    window.addEventListener('keydown', esc)
    return () => {
      active = false
      api.current?.destroy()
      window.removeEventListener('keydown', esc)
      window.removeEventListener('hashchange', hash)
    }
  }, [])
  useEffect(() => {
    if (ready) api.current?.update(d, light)
  }, [ready, d, light])
  async function save() {
    if (!name.trim()) return
    try {
      const add = {
        id: String(Date.now()),
        name: name.trim(),
        design: d,
        total: price(d),
        image: api.current?.overview() ?? '',
      }
      setSaved(await library({ add }))
      close()
      message('Design saved in this browser.')
    } catch {
      setUnavailable(true)
    }
  }
  function download() {
    const image = api.current?.snapshot()
    if (image) {
      const a = document.createElement('a')
      a.href = image
      a.download = 'West-Point-2028-' + (d.panel?.style ?? d.cluster?.code ?? d.stone) + '.png'
      a.click()
    }
  }
  function switcher<K extends 'metal' | 'karat' | 'back' | 'palm'>(
    key: K,
    label: string,
    render: (v: Design[K]) => ReactNode,
    disabled?: (v: Design[K]) => boolean,
  ) {
    return (
      <fieldset className={'field ' + key}>
        <legend>{label}</legend>
        <div className="options">
          {(choices[key] as unknown as readonly Design[K][]).map((v) => {
            const patch = { [key]: v }
            return (
              <button
                key={v}
                disabled={disabled?.(v)}
                aria-pressed={v === d[key]}
                onClick={() => change(patch)}
              >
                {render(v)}
                {key === 'metal' &&
                  (v === d[key] ? (
                    <span className="tick">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  ) : (
                    <small>{delta(patch)}</small>
                  ))}
              </button>
            )
          })}
        </div>
      </fieldset>
    )
  }

  return (
    <>
      <header inert={full}>
        <div className="brand">
          <img src="./crest.svg" alt="" />
          <strong>West Point</strong>
          <span>Class of 2028</span>
        </div>
        <nav>
          <button onClick={() => setPanel('library')}>
            <Bookmark />
            My designs{saved.length > 0 && <b>{saved.length}</b>}
          </button>
          <button
            className="outline"
            aria-label="Share"
            onClick={() => {
              setIncludeInitials(false)
              setPanel('share')
            }}
          >
            <Share2 />
            <span>Share</span>
          </button>
        </nav>
      </header>
      <main>
        <section aria-label="Interactive ring" className={'studio ' + (full ? 'full ' : '') + light}>
          <div className="tools between">
            <label className="light" hidden={failure}>
              <Sun />
              {light}
              <ChevronDown size={14} />
              <select
                aria-label="Lighting"
                value={light}
                onChange={(e) => setLight(e.target.value as Light)}
              >
                {lighting.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <div className="row">
              {(past.current.length > 0 || future.current.length > 0) && (
                <>
                  <button
                    className="icon-btn"
                    disabled={!past.current.length}
                    title="Undo design change"
                    aria-label="Undo design change"
                    onClick={() => step(false)}
                  >
                    <Undo2 />
                  </button>
                  <button
                    className="icon-btn"
                    disabled={!future.current.length}
                    title="Redo design change"
                    aria-label="Redo design change"
                    onClick={() => step(true)}
                  >
                    <Redo2 />
                  </button>
                </>
              )}
              {ready && (
                <IconButton label="Download ring image" click={download}>
                  <Camera />
                </IconButton>
              )}
              <IconButton label={full ? 'Exit full screen' : 'Full screen'} click={() => setFull(!full)}>
                {full ? <Minimize /> : <Maximize />}
              </IconButton>
            </div>
          </div>
          <div className="stage">
            <canvas
              ref={canvas}
              tabIndex={0}
              aria-label="3D ring. Drag or use arrow keys to rotate. Scroll, pinch or use plus and minus to zoom."
            />
            {!ready && (
              <div className="placeholder">
                {failure
                  ? '3D preview needs WebGL 2. Pricing is still available.'
                  : 'Preparing the ring…'}
              </div>
            )}
          </div>
          <div className="zoom" hidden={failure}>
            <IconButton label="Zoom in" click={() => api.current?.zoom(1.22)}>
              <Plus />
            </IconButton>
            <IconButton label="Zoom out" click={() => api.current?.zoom(1 / 1.22)}>
              <Minus />
            </IconButton>
            <IconButton label="Reset view" click={() => go('Perspective')}>
              <RotateCcw />
            </IconButton>
          </div>
          <div className="gallery" hidden={failure}>
            <div className="hint">
              <Rotate3D />
              Drag to rotate <i /> <span>Scroll</span>
              <span>Pinch</span> to zoom
            </div>
            <div className="thumbs">
              {views.map((v, i) => (
                <button key={v} aria-pressed={shot === v} disabled={!ready} onClick={() => go(v)}>
                  <span>{images[i] && <img alt="" src={images[i]} />}</span>
                  {i === 0 ? 'Overview' : v}
                </button>
              ))}
            </div>
          </div>
        </section>
        <aside inert={full}>
          {picking && <StonePicker d={d} change={change} close={() => setPicking(false)} />}
          <div className="config" hidden={picking}>
            <div className="between heading">
              <h1>{styleName(d)}</h1>
              <button className="reset" onClick={reset}>
                <RotateCcw size={14} />
                Reset
              </button>
            </div>
            <div className="meta">
              <label className="style-select">
                {d.family === 'gold' ? 'Gold' : 'Ultrium'}
                <ChevronDown size={14} />
                <select
                  aria-label="Ring family"
                  value={d.family}
                  onChange={(e) =>
                    change(
                      e.target.value === 'battle'
                        ? { family: 'battle' }
                        : { family: 'gold', metal: 'yellow' },
                    )
                  }
                >
                  <option value="gold">Gold · Class ring</option>
                  <option value="battle">Ultrium · Battle ring</option>
                </select>
              </label>
              <i />
              <label className="style-select">
                {capital(d.size)}
                <ChevronDown size={14} />
                <select
                  aria-label="Ring style size"
                  value={d.size}
                  onChange={(e) => change({ size: e.target.value as Design['size'] })}
                >
                  {choices.size.map((v) => (
                    <option key={v} value={v}>
                      {capital(v)}
                      {v === 'miniature' && d.family === 'gold' ? ' accessory' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <i />
              {measurements[d.size]} mm
            </div>
            <TopControls d={d} change={change} browse={() => setPicking(true)} />
            {d.family === 'gold' && (
              <>
                {switcher('metal', 'Metal', (v) => (
                  <>
                    <span className={'sample ' + v} />
                    {capital(v)} gold
                  </>
                ))}
                {switcher('karat', 'Gold purity', (v) => v + 'K')}
                <label className="field">
                  Finish
                  <span className="dropdown">
                    <span className={'sample finish ' + d.finish} />
                    {finishLabels[d.finish]}
                    <ChevronDown />
                    <select
                      aria-label="Finish"
                      value={d.finish}
                      onChange={(e) => change({ finish: e.target.value as Design['finish'] })}
                    >
                      {choices.finish.map((v) => {
                        const disabled = d.metal === 'white' && (v === 'medium' || v === 'brilliant')
                        return (
                          <option key={v} value={v} disabled={disabled}>
                            {finishLabels[v]}
                            {disabled
                              ? ' (yellow gold only)'
                              : v === 'natural'
                                ? d.size === 'miniature'
                                  ? ' (confirm price)'
                                  : ' (+$45)'
                                : v === 'brilliant'
                                  ? ' (+$50)'
                                  : ''}
                          </option>
                        )
                      })}
                    </select>
                  </span>
                </label>
                {d.size === 'miniature' && d.finish === 'natural' && (
                  <p className="divider-note">
                    Confirm the Natural finish price. The catalog lists $20 for accessories and $45 for
                    official rings, with no separate Miniature rate.
                  </p>
                )}
              </>
            )}
            <SettingControls d={d} change={change} />
            <details className="construction">
              <summary>
                Construction{' '}
                <span>
                  {capital(d.back)} back · {d.palm}
                </span>
                <ChevronDown />
              </summary>
              {switcher(
                'back',
                'Back',
                (v) => capital(v),
                (v) => (stone.transparent && v === 'closed') || (d.family === 'battle' && v === 'open'),
              )}
              {stone.transparent && <p>This stone requires an open back.</p>}
              {switcher('palm', 'Palmside', (v) => capital(v) + (v === 'sculptured' ? ' +$55' : ''))}
            </details>
          </div>
          <div className="total between">
            <button
              aria-label="View price breakdown"
              className="price"
              onClick={() => setPanel('price')}
            >
              <span>
                {quote.quote ? 'Known subtotal' : 'Estimated total'} <ChevronUp size={15} />
              </span>
              <strong aria-live="polite">{money(quote.subtotal)}</strong>
              {quote.quote && <span className="notice">Quote required</span>}
            </button>
            <button
              className="primary"
              onClick={() => {
                setName(capital(d.size) + ' ' + metalLabel(d) + ' · ' + stoneLabel(d))
                setPanel('save')
              }}
            >
              <Bookmark />
              Save design
            </button>
          </div>
        </aside>
      </main>
      {panel === 'price' && (
        <Dialog title="Price breakdown" close={close}>
          <p>
            {capital(d.size)} · {styleName(d)} · Class of 2028
          </p>
          {quote.lines.map((row) => (
            <div key={row.name} className="item between">
              <span>
                {row.name} <small>p. {row.page}</small>
              </span>
              <b>
                {row.amount === null ? 'Quote required' : row.amount ? money(row.amount) : 'Included'}
              </b>
            </div>
          ))}
          <div className="item between">
            <strong>{quote.quote ? 'Known subtotal' : 'Estimated total'}</strong>
            <strong>{money(quote.subtotal)}</strong>
          </div>
          <p>
            {quote.quote &&
              'An unconfirmed charge is excluded. Ask Herff Jones for a quote before relying on the total. '}
            Based on the Herff Jones Class of 2028 catalog. Gold prices may change. This independent
            preview estimates the ring only and excludes taxes and shipping.
          </p>
          <button className="outline" onClick={() => window.print()}>
            <Printer />
            Print estimate
          </button>
        </Dialog>
      )}
      {panel === 'save' && (
        <Dialog title="Save design" close={close}>
          {unavailable ? (
            <p>Browser storage is unavailable. Use Share to keep a link to this design.</p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                save()
              }}
            >
              <label className="field">
                Design name
                <input
                  autoFocus
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <p>
                Saved in this browser. Keep a share link to reopen it on another device.{' '}
                {personal && 'Initials stay on this device unless you include them when sharing.'}
              </p>
              <button className="primary" disabled={!name.trim()}>
                <Bookmark />
                Save design
              </button>
            </form>
          )}
        </Dialog>
      )}
      {panel === 'library' && (
        <Dialog title="My designs" close={close}>
          <p>
            {unavailable
              ? 'Storage unavailable. Use Share to keep a link.'
              : saved.length
                ? 'Saved in this browser. Choose a ring to reopen it.'
                : 'Save a ring to see it here on this device.'}
          </p>
          {saved.map((s) => (
            <div key={s.id} className="item between">
              <button
                className="open"
                onClick={() => {
                  setPicking(false)
                  apply(s.design)
                  go('Perspective')
                  close()
                }}
              >
                {s.image && <img src={s.image} alt="" />}
                <div>
                  {s.name}
                  <small>
                    {estimate(s.design).quote ? 'Quote required' : money(estimate(s.design).subtotal)} ·{' '}
                    {finishLabels[s.design.finish]}
                  </small>
                </div>
                <ChevronRight />
              </button>
              <IconButton
                label={'Delete ' + s.name}
                click={async () => {
                  if (confirm('Delete “' + s.name + '”?'))
                    setSaved(
                      await library({ remove: s.id }).catch(() => {
                        setUnavailable(true)
                        return saved
                      }),
                    )
                }}
              >
                <Trash2 />
              </IconButton>
            </div>
          ))}
        </Dialog>
      )}
      {panel === 'share' && (
        <Dialog title="Share design" close={close}>
          <p>
            This link opens your ring with the current options. Your saved design name stays private.
            {['localhost', '127.0.0.1'].includes(location.hostname) &&
              ' This local preview link works on this computer while the server is running.'}
          </p>
          {personal && (
            <label className="consent">
              <input
                type="checkbox"
                checked={includeInitials}
                onChange={(e) => setIncludeInitials(e.target.checked)}
              />
              Include my initials in the link
            </label>
          )}
          <input aria-label="Design link" readOnly value={link} onFocus={(e) => e.target.select()} />
          <button
            className="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link)
                close()
                message('Link copied.')
              } catch {
                ;(document.querySelector('dialog input[readonly]') as HTMLInputElement)?.select()
              }
            }}
          >
            <Copy />
            Copy link
          </button>
        </Dialog>
      )}
      <div role="status">{status}</div>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
