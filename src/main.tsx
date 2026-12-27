import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useMobileViewport } from './useMobileViewport'
import { useBackLayers } from './useBackLayers'
import poster from './starting-ring.webp'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  Bookmark,
  Gift,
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
  startRing,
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
import { clearDraft, forgetDraft, loadDrafts, saveDraft, setDraftAside, type Drafts } from './drafts'
import { emptyHistory, record, sameDesign, step, type Snapshot } from './history'
import type { createViewer } from './model/viewer'
import { views, lighting, type Shot, type Light } from './viewOptions'
import { getStone } from './stones'
import { SettingControls } from './SettingControls'
import { InsideControls } from './PersonalizationControls'
import { miniLimit } from './personalization'
import { TopControls } from './TopControls'
import { StonePicker } from './StonePicker'
import {
  GiftEditor,
  GiftsList,
  Quantity,
  previewRing,
  previewDesign,
  type Editor,
  type RingEditor,
} from './GiftControls'
import { giftNames } from './gifts'
import './mobile.css'
const giftViews = ['Overview', 'Front', 'Right', 'Left', 'Back', 'Detail']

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
function hasInitials(d: Design) {
  return !!(d.inlay?.initials || d.panel?.initials?.replaceAll('_', ''))
}
function App() {
  useMobileViewport()
  const [current, setCurrent] = useState<Snapshot>(() => ({
    design: parseDesign(location.hash) ?? initial,
  }))
  const master = current.design
  const [previous, setPrevious] = useState<Snapshot[]>([])
  // Set once this page holds work that isn't just an opened link.
  const working = useRef(false)
  const works = useRef(0)
  const latest = useRef(current)
  const [picking, setPicking] = useState(false)
  const [shopping, setShopping] = useState(false)
  const [edit, setEdit] = useState<Editor>()
  const [openBox, setBox] = useState(false)
  const [extra, setExtra] = useState<RingEditor>()
  const d = extra?.item ?? master
  const draft = extra ?? edit
  const preview = extra ? previewRing(master, extra) : edit ? previewDesign(master, edit) : master
  const quote = estimate(preview)
  const ring = estimate({ ...master, gifts: undefined, rings: undefined })
  const itemCount = [...(master.gifts ?? []), ...(master.rings ?? [])].reduce(
    (total, item) => total + item.quantity,
    0,
  )
  function selectGift(next?: Editor) {
    if (next?.gift.kind !== edit?.gift.kind) {
      setBox(false)
      setShot('Perspective')
    }
    setEdit(next)
  }
  function editRing(next?: RingEditor) {
    setPicking(false)
    setExtra(next)
    go('Perspective')
  }
  function shop(open: boolean) {
    if (extra) editRing()
    setPicking(false)
    selectGift()
    setShopping(open)
  }
  const stone = getStone(d.stone)
  const [shot, setShot] = useState<Shot | null>('Perspective')
  const [light, setLight] = useState<Light>('Studio')
  const [full, setFull] = useState(false)
  const [ready, setReady] = useState(false)
  const [failure, setFailure] = useState(false)
  const [painted, setPainted] = useState(false)
  const [lost, setLost] = useState(false)
  const [attempt, retry] = useState(0)
  const [loading, setLoading] = useState(false)
  const [images, setImages] = useState<string[]>([])
  const [panel, setPanel] = useState<Panel>()
  const [saved, setSaved] = useState<Saved[]>([])
  const savedDesigns = useRef(saved)
  savedDesigns.current = saved
  // Saved designs are already safe in the library.
  const unfinished = previous.filter((p) => !saved.some((s) => sameDesign(s.design, p.design)))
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
  const close = () => setPanel(undefined)
  // Close the panel in front. Shared by the Back button and Escape.
  function closeTop() {
    if (panel) close()
    else if (full) setFull(false)
    else if (picking) setPicking(false)
    else if (extra) editRing()
    else if (edit) selectGift()
    else if (shopping) shop(false)
  }
  const dismiss = useRef(closeTop)
  dismiss.current = closeTop
  useBackLayers([panel, full, picking, extra ?? edit, shopping].filter(Boolean).length, closeTop, () =>
    serialize(latest.current.design),
  )
  const personal = hasInitials(preview) || preview.rings?.some(({ item }) => hasInitials(item))
  const link = location.href.split('#')[0] + serialize(preview, includeInitials)
  function go(view: Shot, inscription?: boolean) {
    api.current?.go(view, inscription)
    setShot(view)
  }
  const edits = useRef(emptyHistory())
  function show(next: Snapshot) {
    setCurrent(next)
    latest.current = next
    try {
      history.replaceState(history.state, '', serialize(next.design))
    } catch {
      /* Embedded previews may block history. */
    }
  }
  // Drafts are a convenience. Editing continues if the browser blocks storage.
  const listPrevious = (change: Promise<Drafts>) =>
    change.then((drafts) => setPrevious(drafts.previous)).catch(() => {})
  const inLibrary = (design: Design) => savedDesigns.current.some((s) => sameDesign(s.design, design))
  // Keep unsaved work available when another design takes its place.
  function leave(work: Snapshot) {
    if (working.current && !inLibrary(work.design)) listPrevious(setDraftAside(work))
  }
  function commit(next: Snapshot) {
    const replacing = next.work !== current.work
    if (replacing) leave(current)
    show(next)
    working.current = true
    const saving = saveDraft(next)
    if (replacing) listPrevious(saving)
    else saving.catch(() => {})
  }
  function apply(design: Design) {
    const next = { ...current, design }
    edits.current = record(edits.current, current, next, Date.now())
    commit(next)
  }
  function open(design: Design, savedId?: string) {
    const next = { design, savedId, work: ++works.current }
    edits.current = record(edits.current, current, next, Date.now())
    commit(next)
  }
  function travel(redo: boolean) {
    const { history: edited, to } = step(edits.current, current, redo)
    if (!to) return
    edits.current = edited
    if (to.design.cluster || to.design.panel || to.design.family !== d.family) setPicking(false)
    commit(to)
    setStatus('')
  }
  function change(patch: Partial<Design>) {
    const next = normalize({ ...d, ...patch })
    if (
      d.engraving &&
      next.engraving &&
      !miniLimit(d) &&
      miniLimit(next) &&
      (d.engraving.line2 || d.engraving.line1 !== next.engraving.line1)
    ) {
      if (
        !confirm(
          'Miniature rings take 12 characters total. Change size and keep only the first 12 characters of line one?',
        )
      )
        return
    }
    if (d.artwork && !next.artwork && !Object.hasOwn(patch, 'artwork'))
      message('This option removes the artwork. Use Undo to restore it.')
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
    if (extra) setExtra({ ...extra, item: next })
    else apply(next)
    if (patch.artwork) go('Top')
  }
  function delta(patch: Partial<Design>) {
    const n = estimate({ ...d, ...patch }).subtotal - estimate(d).subtotal
    return n === 0 ? '' : (n > 0 ? '+' : '−') + money(Math.abs(n))
  }
  function reset() {
    if (extra) {
      editRing({ ...startRing(d.family), index: extra.index })
      return
    }
    shop(false)
    const next = { design: initial, work: ++works.current }
    edits.current = record(edits.current, current, next, Date.now())
    show(next)
    working.current = false
    clearDraft().catch(() => {})
    go('Perspective')
    setLight('Studio')
    setStatus('')
  }
  useEffect(() => {
    let active = true
    const surface = canvas.current!
    const pause = () => {
      if (active) setLost(true)
    }
    const resume = () => {
      if (active) setLost(false)
    }
    surface.addEventListener('webglcontextlost', pause)
    surface.addEventListener('webglcontextrestored', resume)
    import('./model/viewer')
      .then(async (mod) => {
        await mod.prepare()
        if (!active) return
        api.current = mod.createViewer(
          surface,
          () => setShot(null),
          setImages,
          () => {
            if (active) setPainted(true)
          },
        )
        setReady(true)
      })
      .catch((e) => {
        if (!active) return
        console.warn('3D preview unavailable', e)
        setFailure(true)
      })
    return () => {
      active = false
      surface.removeEventListener('webglcontextlost', pause)
      surface.removeEventListener('webglcontextrestored', resume)
      api.current?.destroy()
      api.current = null
    }
  }, [attempt])
  useEffect(() => {
    library()
      .then(setSaved)
      .catch(() => setUnavailable(true))
    let opened = location.hash
    const hash = () => {
      // Stepping through panels keeps the current design in the URL.
      if (location.hash === serialize(latest.current.design)) return
      const value = parseDesign(location.hash)
      if (value) {
        opened = location.hash
        leave(latest.current)
        if (working.current) clearDraft().catch(() => {})
        working.current = false
        edits.current = emptyHistory()
        setPicking(false)
        setEdit(undefined)
        setShopping(false)
        setExtra(undefined)
        setBox(false)
        setFull(false)
        setPanel(undefined)
        setShot('Perspective')
        api.current?.go('Perspective')
        latest.current = { design: value, work: ++works.current }
        setCurrent(latest.current)
      } else if (location.hash) message('This design link is invalid.')
    }
    hash()
    const start = opened
    loadDrafts(start)
      .then((drafts) => {
        setPrevious(drafts.previous)
        if (!drafts.open) return
        // An edit or link made while storage was loading wins. Keep the draft available.
        if (working.current || opened !== start) {
          listPrevious(setDraftAside(drafts.open))
          if (!working.current) clearDraft().catch(() => {})
        } else {
          working.current = true
          show({ ...drafts.open, work: ++works.current })
        }
      })
      .catch(() => {})
    const esc = (e: KeyboardEvent) => {
      // Dialogs handle their own Escape key.
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) dismiss.current()
    }
    window.addEventListener('hashchange', hash)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('keydown', esc)
      window.removeEventListener('hashchange', hash)
    }
  }, [])
  useEffect(() => {
    if (!ready || lost || !api.current) return
    let active = true
    const timer = window.setTimeout(() => {
      if (active) setLoading(true)
    }, 160)
    api.current
      .update(d, light, edit?.gift, openBox)
      .catch((e) => {
        if (!active) return
        console.warn('Preview could not be prepared', e)
        setReady(false)
        setFailure(true)
      })
      .finally(() => {
        clearTimeout(timer)
        if (active) setLoading(false)
      })
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [ready, d, light, edit, openBox, lost])
  function retryViewer() {
    setFailure(false)
    setLost(false)
    setReady(false)
    setPainted(false)
    setLoading(false)
    setImages([])
    setShot('Perspective')
    retry((v) => v + 1)
  }
  async function save() {
    if (!name.trim()) return
    try {
      const add = {
        id: String(Date.now()),
        name: name.trim(),
        design: d,
        total: price(d),
        image: ready && !lost && !loading ? (api.current?.overview() ?? '') : '',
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
      a.download =
        'West-Point-2028-' + (edit?.gift.kind ?? d.panel?.style ?? d.cluster?.code ?? d.stone) + '.png'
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
          <button
            className="shop"
            aria-label="Accessories"
            title="Accessories"
            aria-pressed={shopping}
            onClick={() => shop(!shopping)}
          >
            <Gift />
            <span>Accessories</span>
            <small>Gifts</small>
            {itemCount > 0 && <b>{itemCount}</b>}
          </button>
          <button className="my-designs" aria-label="My designs" onClick={() => setPanel('library')}>
            <Bookmark />
            <span>My designs</span>
            <small>Saved</small>
            {saved.length > 0 && <b>{saved.length}</b>}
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
      <main className={picking ? 'browsing' : undefined}>
        <section
          aria-label={edit ? 'Interactive accessory' : 'Interactive ring'}
          className={'studio ' + (full ? 'full ' : '') + light}
        >
          <div className="tools between">
            <label className="light" hidden={failure || lost}>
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
              {!draft && (edits.current.past.length > 0 || edits.current.future.length > 0) && (
                <div className="history">
                  <button
                    className="icon-btn"
                    disabled={!edits.current.past.length}
                    title="Undo design change"
                    aria-label="Undo design change"
                    onClick={() => travel(false)}
                  >
                    <Undo2 />
                  </button>
                  <button
                    className="icon-btn"
                    disabled={!edits.current.future.length}
                    title="Redo design change"
                    aria-label="Redo design change"
                    onClick={() => travel(true)}
                  >
                    <Redo2 />
                  </button>
                </div>
              )}
              {ready && !lost && !loading && (
                <IconButton
                  label={edit ? 'Download accessory image' : 'Download ring image'}
                  click={download}
                >
                  <Camera />
                </IconButton>
              )}
              <IconButton label={full ? 'Exit full screen' : 'Full screen'} click={() => setFull(!full)}>
                {full ? <Minimize /> : <Maximize />}
              </IconButton>
            </div>
          </div>
          <div className="message" role="status">
            {status}
          </div>
          <div className="stage" aria-busy={!failure && !lost && (!painted || loading)}>
            <canvas
              key={attempt}
              ref={canvas}
              hidden={failure || lost}
              tabIndex={ready && !lost ? 0 : -1}
              aria-label={
                '3D ' +
                (edit ? giftNames[edit.gift.kind] : 'ring') +
                '. Drag or use arrow keys to rotate. Scroll, pinch or use plus and minus to zoom.'
              }
            />
            {!painted && !failure && !lost && !location.hash && !edit && d === initial && (
              <img className="poster" src={poster} alt="" fetchPriority="high" />
            )}
            {(failure || lost) && (
              <div className="preview-error" role="alert">
                <span>
                  {lost
                    ? '3D paused. Waiting for graphics to recover.'
                    : '3D preview unavailable. You can still customize, price and save.'}
                </span>
                <button className="outline" onClick={retryViewer}>
                  Retry 3D
                </button>
              </div>
            )}
            {!failure && !lost && (!painted || loading) && (
              <div className="loading" aria-live="polite">
                {painted ? 'Updating preview…' : 'Preparing 3D…'}
              </div>
            )}
          </div>
          <div className="zoom" hidden={failure || lost}>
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
          <div className="gallery" hidden={failure || lost}>
            <div className="hint">
              <Rotate3D />
              Drag to rotate <i /> <span>Scroll</span>
              <span>Pinch</span> to zoom
            </div>
            <div className="thumbs">
              {views.map((v, i) => (
                <button key={v} aria-pressed={shot === v} disabled={!ready} onClick={() => go(v)}>
                  <span>{images[i] && <img alt="" src={images[i]} />}</span>
                  {edit ? giftViews[i] : i === 0 ? 'Overview' : v}
                </button>
              ))}
            </div>
          </div>
        </section>
        <aside inert={full}>
          {picking && <StonePicker d={d} change={change} close={() => setPicking(false)} />}
          {shopping &&
            !extra &&
            (edit ? (
              <GiftEditor
                edit={edit}
                setEdit={selectGift}
                open={openBox}
                toggle={() => setBox(!openBox)}
                turn={() => go('Inside')}
              />
            ) : (
              <GiftsList
                d={master}
                choose={selectGift}
                exit={() => shop(false)}
                remove={(i) => change({ gifts: master.gifts?.filter((_, j) => j !== i) })}
                addRing={editRing}
                removeRing={(i) => change({ rings: master.rings?.filter((_, j) => j !== i) })}
              />
            ))}
          <div
            key={extra ? 'extra' : 'primary'}
            className={'config' + (extra ? ' extra-ring' : '')}
            hidden={picking || (shopping && !extra)}
          >
            {extra && (
              <button className="back" onClick={() => editRing()}>
                <ArrowLeft />
                Accessories
              </button>
            )}
            {!extra && unfinished.length > 0 && (
              <div className="unfinished">
                <span>
                  {unfinished.length > 1
                    ? 'You have ' + unfinished.length + ' unfinished designs.'
                    : 'You have an unfinished design.'}
                </span>
                <button
                  className="outline"
                  onClick={() => {
                    open(unfinished[0].design, unfinished[0].savedId)
                    go('Perspective')
                  }}
                >
                  Reopen your last design
                </button>
                <button onClick={() => listPrevious(forgetDraft(unfinished[0].design))}>Dismiss</button>
              </div>
            )}
            <div className="between heading">
              <h1>{styleName(d)}</h1>
              <button className="reset" onClick={reset}>
                <RotateCcw size={14} />
                Reset
              </button>
            </div>
            <div className="meta">
              {extra ? (
                <span>{d.family === 'gold' ? 'Gold' : 'Ultrium'}</span>
              ) : (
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
              )}
              <i />
              {extra && d.family === 'gold' ? (
                <span>Miniature</span>
              ) : (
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
              )}
              <i />
              {measurements[d.size]} mm
            </div>
            <p className="independent">
              Independent preview and price estimate. Order through Herff Jones.
            </p>
            {extra && (
              <div className="gift-editor accents">
                <Quantity
                  value={extra.quantity}
                  update={(value) =>
                    setExtra({
                      ...extra,
                      quantity: Number.isSafeInteger(value) && value > 0 && value <= 9999 ? value : 1,
                    })
                  }
                />
                <div className="item between">
                  <span>{estimate(d).quote ? 'Known subtotal per ring' : 'Price per ring'}</span>
                  <b>
                    {money(estimate(d).subtotal)}
                    {estimate(d).quote ? ' + quote' : ''}
                  </b>
                </div>
              </div>
            )}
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
              <label className="field fit-note">
                Finger size note · Optional
                <input
                  type="text"
                  aria-label="Finger size note"
                  autoComplete="off"
                  maxLength={60}
                  value={d.fitNote ?? ''}
                  onChange={(e) => change({ fitNote: e.target.value })}
                  placeholder="Size and hand"
                />
              </label>
              <p>
                Saved in this browser only. Confirm your fit with Herff Jones. This note leaves the model
                and estimate unchanged.
              </p>
            </details>
            <InsideControls d={d} change={change} inspect={() => go('Inside', true)} />
            {!extra && (
              <button className="visit-gifts" onClick={() => shop(true)}>
                <Gift />
                <strong>Accessories</strong>
                <span>{itemCount ? itemCount + ' selected' : 'Gifts & keepsakes'}</span>
                <ChevronRight />
              </button>
            )}
          </div>
          <div className="total between">
            <button
              aria-label="View price breakdown"
              className="price"
              onClick={() => setPanel('price')}
            >
              <span>
                {draft ? 'With this item' : quote.quote ? 'Known subtotal' : 'Estimated total'}{' '}
                <ChevronUp size={15} />
              </span>
              <strong aria-live="polite">{money(quote.subtotal)}</strong>
              {quote.quote && <span className="notice">Quote required</span>}
            </button>
            {draft ? (
              <button
                className="primary add-gift"
                onClick={() => {
                  apply(normalize(preview))
                  if (extra) editRing()
                  else selectGift()
                  message(draft.index === undefined ? 'Added to estimate.' : 'Estimate updated.')
                }}
              >
                {draft.index === undefined ? (
                  <>
                    <Plus />
                    Add to estimate
                  </>
                ) : (
                  <>
                    <Check />
                    Update item
                  </>
                )}
              </button>
            ) : (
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
            )}
          </div>
        </aside>
      </main>
      {panel === 'price' && (
        <Dialog title="Price breakdown" close={close}>
          <p>
            {capital(master.size)} · {styleName(master)} · Class of 2028
          </p>
          {quote.lines.map((row, i) => (
            <div key={i + row.name}>
              {i === ring.lines.length && (
                <>
                  <div className="item between">
                    <strong>{ring.quote ? 'Known ring subtotal' : 'Ring subtotal'}</strong>
                    <strong>{money(ring.subtotal)}</strong>
                  </div>
                  <h3>Accessories{draft ? ' · including preview' : ''}</h3>
                </>
              )}
              <div className={'item between' + (row.section ? ' new-ring' : '')}>
                <span>
                  {row.name} <small>p. {row.page}</small>
                </span>
                <b>
                  {row.amount === null ? 'Quote required' : row.amount ? money(row.amount) : 'Included'}
                </b>
              </div>
            </div>
          ))}
          {quote.lines.length > ring.lines.length ? (
            <div className="item between">
              <strong>
                Accessory subtotal
                {quote.lines.slice(ring.lines.length).some((l) => l.amount === null)
                  ? ' before quotes'
                  : ''}
              </strong>
              <strong>{money(quote.subtotal - ring.subtotal)}</strong>
            </div>
          ) : null}
          <div className="item between">
            <strong>{quote.quote ? 'Known subtotal' : 'Estimated total'}</strong>
            <strong>{money(quote.subtotal)}</strong>
          </div>
          <p>
            {quote.quote &&
              'Charges marked “Quote required” are excluded. Ask Herff Jones for a quote before relying on the total. '}
            Based on the Herff Jones Class of 2028 catalog. Prices checked December 22, 2026. Gold prices
            may change. This independent estimate excludes taxes and shipping.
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
            <p>
              Browser storage is unavailable. Share links keep the options and omit private text and
              uploads.
            </p>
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
                Saved in this browser. Clearing site data deletes local designs. Links omit private notes
                and images.{' '}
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
                  shop(false)
                  open(s.design, s.id)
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
                    {s.design.gifts?.length || s.design.rings?.length ? ' · Accessories included' : ''}
                  </small>
                </div>
                <ChevronRight />
              </button>
              <IconButton
                label={'Delete ' + s.name}
                click={async () => {
                  if (!confirm('Delete “' + s.name + '”?')) return
                  listPrevious(forgetDraft(s.design))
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
            This link opens your ring
            {preview.gifts?.length || preview.rings?.length ? ' and accessories' : ''}
            {draft ? ', including the item in preview' : ''}. Names, sizing notes, inside and accessory
            engraving text, artwork and photos stay private. A downloaded image shows any visible
            personal details.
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
              Include my initials from all ring tops in the link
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
          {typeof navigator.share === 'function' && (
            <button
              className="outline share-device"
              onClick={async () => {
                try {
                  await navigator.share({ title: 'West Point · Class of 2028', url: link })
                  close()
                } catch (e) {
                  if (!(e instanceof Error && e.name === 'AbortError'))
                    document.querySelector<HTMLInputElement>('dialog input[readonly]')?.select()
                }
              }}
            >
              <Share2 />
              Share via device
            </button>
          )}
        </Dialog>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
