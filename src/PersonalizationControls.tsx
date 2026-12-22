import { useEffect, useRef, useState } from 'react'
import { ChevronDown, FileImage, Upload, ScanEye, Plus, X } from 'lucide-react'
import { type Design } from './catalog'
import { readArtwork } from './artwork'
import {
  emptyEngraving,
  lettering,
  lineLimit,
  miniLimit,
  type Artwork,
  type Engraving,
} from './personalization'
import './personalization.css'

function Mark({ art }: { art: Artwork }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    const raw = atob(art.mask),
      img = ctx.createImageData(art.width, art.height)
    for (let i = 0; i < raw.length; i++) img.data[4 * i + 3] = raw.charCodeAt(i)
    ctx.putImageData(img, 0, 0)
  }, [art])
  return <canvas ref={ref} aria-label="Artwork preview" width={art.width} height={art.height} />
}
export function ArtworkField({
  art,
  label,
  update,
}: {
  art?: Artwork
  label: string
  update: (a?: Artwork) => void
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useRef(0)
  const onReady = useRef(update)
  onReady.current = update
  useEffect(
    () => () => {
      request.current++
    },
    [],
  )
  async function read(file: File) {
    const seq = ++request.current
    setBusy(true)
    setError('')
    try {
      const data = await readArtwork(file)
      if (seq === request.current) onReady.current(data)
    } catch (e) {
      if (seq === request.current)
        setError(e instanceof Error ? e.message : 'Image could not be processed.')
    } finally {
      if (seq === request.current) setBusy(false)
    }
  }
  return (
    <div className="art-field">
      <label className="art-upload">
        {art ? <Mark art={art} /> : <FileImage />}
        <span>
          {busy ? 'Preparing preview…' : art ? 'Replace image' : label}
          <small>PNG, JPEG or WebP · 10 MB max</small>
        </span>
        <Upload />
        <input
          aria-label={label}
          type="file"
          disabled={busy}
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void read(file)
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {art && (
        <button
          className="browse"
          onClick={() => {
            request.current++
            setBusy(false)
            setError('')
            update()
          }}
        >
          <X size={14} />
          Remove image
        </button>
      )}
      <p>
        Use a clear mark on white or a transparent background. The preview stays on this device. Share
        links omit images.
      </p>
    </div>
  )
}
type Props = { d: Design; change: (p: Partial<Design>) => void; inspect: () => void }
export function InsideControls({ d, change, inspect }: Props) {
  const e = d.engraving
  const limit = lineLimit(d)
  const facsimile = e?.style === 'facsimile'
  const update = (patch: Partial<Engraving>) =>
    change({ engraving: { ...(e ?? emptyEngraving()), ...patch } })
  function choose(style: Engraving['style']) {
    if (!e || facsimile || style === 'facsimile') {
      if (style !== e?.style) change({ engraving: emptyEngraving(style) })
    } else update({ style })
    inspect()
  }
  function field(key: 'line1' | 'line2') {
    const text = e?.[key] ?? ''
    const title = key === 'line1' ? 'First line' : 'Second line'
    return (
      <label>
        <span className="between">
          {title}
          <small>
            {Array.from(text).length} / {limit}
          </small>
        </span>
        <input
          type="text"
          aria-label={title}
          autoComplete="off"
          maxLength={limit}
          spellCheck={false}
          value={text}
          placeholder={key === 'line1' ? 'Your inscription' : 'Another line'}
          onChange={(ev) => update({ [key]: ev.target.value })}
        />
      </label>
    )
  }
  return (
    <details className="accents inside-controls">
      <summary>
        Inside engraving <span>{e ? lettering[e.style] + (e.second ? ' · 2 lines' : '') : 'None'}</span>
        <ChevronDown />
      </summary>
      <div className="options">
        <button aria-pressed={!e} onClick={() => change({ engraving: undefined })}>
          None
        </button>
        {Object.entries(lettering).map(([style, name]) => (
          <button
            key={style}
            aria-pressed={style === e?.style}
            onClick={() => choose(style as Engraving['style'])}
          >
            {name}
          </button>
        ))}
      </div>
      {e && (
        <div className="engraving-editor">
          {facsimile ? (
            <ArtworkField
              art={e.image}
              label="Upload handwriting"
              update={(image) => update({ image })}
            />
          ) : (
            <>
              {field('line1')}
              {e.second && field('line2')}
              {!miniLimit(d) && (
                <button className="browse" onClick={() => update({ second: !e.second, line2: '' })}>
                  {e.second ? (
                    <>
                      <X size={14} />
                      Remove second line
                    </>
                  ) : (
                    <>
                      <Plus size={14} />
                      Add second line · Quote required
                    </>
                  )}
                </button>
              )}
            </>
          )}
          <button className="outline inspect" onClick={inspect}>
            <ScanEye />
            Inspect engraving
          </button>
        </div>
      )}
      <p>
        {miniLimit(d)
          ? '12 characters total, including spaces.'
          : 'Up to 17 characters per line, including spaces.'}{' '}
        {facsimile
          ? 'Confirm the lettering, fit and facsimile fee with Herff Jones.'
          : d.family === 'battle'
            ? 'Confirm Battle ring eligibility and pricing with Herff Jones.'
            : miniLimit(d)
              ? 'Confirm the Miniature engraving price with Herff Jones.'
              : 'One line is included. Confirm the charge for a second line.'}
      </p>
      {e && !facsimile && (
        <p>Save this design to keep your text in this browser. Share links omit the inscription.</p>
      )}
    </details>
  )
}
