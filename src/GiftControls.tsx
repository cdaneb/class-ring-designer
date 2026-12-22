import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronRight, Minus, Plus, Trash2, ImageUp } from 'lucide-react'
import {
  capital,
  choices,
  metalLabel,
  money,
  stoneLabel,
  styleName,
  estimate,
  startRing,
  type AdditionalRing,
  type Design,
} from './catalog'
import { accentName, carats, defaultMount, insetOptions, weightLabel, type Mount } from './extras'
import { codesFor, type Cluster } from './clusterPrices'
import { categories, cutNames, getStone, type Cut } from './stones'
import { readFramePhoto } from './artwork'
import { Jewel } from './StonePicker'
import { Sample } from './TopControls'
import {
  sampleGift,
  baseGift,
  closedGifts,
  engravedGifts,
  giftCanMount,
  giftFinishes,
  giftKinds,
  giftLines,
  giftMetalChoices,
  giftMetals,
  giftNames,
  giftPage,
  giftSizeName,
  giftSizes,
  giftStones,
  giftSubtotal,
  giftTitle,
  makeGift,
  normalizeGift,
  ovalGifts,
  type Gift,
  type GiftKind,
} from './gifts'
import atlas from './gift-swatches.webp'
import './gifts.css'

export type RingEditor = AdditionalRing & { index?: number }
export function previewRing(d: Design, { item, quantity, index }: RingEditor) {
  const rings = [...(d.rings ?? [])]
  rings[index ?? rings.length] = { item, quantity }
  return { ...d, rings }
}
export type Editor = { gift: Gift; index?: number }
export function previewDesign(d: Design, edit: Editor) {
  const gifts = [...(d.gifts ?? [])]
  gifts[edit.index ?? gifts.length] = edit.gift
  return { ...d, gifts }
}
function GiftSwatch({ kind }: { kind: GiftKind | 'gold' | 'battle' }) {
  const i = kind === 'gold' ? 11 : kind === 'battle' ? 12 : giftKinds.indexOf(kind)
  return (
    <span
      className="gift-swatch"
      aria-hidden="true"
      style={{
        backgroundImage: 'url(' + atlas + ')',
        backgroundSize: '400% 400%',
        backgroundPosition: ((i % 4) * 100) / 3 + '% ' + (Math.floor(i / 4) * 100) / 3 + '%',
      }}
    />
  )
}
function minimum(kind: GiftKind) {
  return Math.min(
    ...giftSizes(kind).flatMap((size) =>
      giftMetalChoices(kind).map((metal) => baseGift({ ...makeGift(kind), size, metal })),
    ),
  )
}
type ListProps = {
  d: Design
  exit: () => void
  choose: (editor: Editor) => void
  remove: (i: number) => void
  addRing: (r: RingEditor) => void
  removeRing: (i: number) => void
}
export function GiftsList({ d, exit, choose, remove, addRing, removeRing }: ListProps) {
  return (
    <div className="config gifts-list">
      <button className="back" onClick={exit}>
        <ArrowLeft />
        Ring details
      </button>
      <h1>Accessories</h1>
      <p className="gift-copy">
        Add another ring or preview a gift. Accessory prices exclude the example stones.
      </p>
      {(!!d.gifts?.length || !!d.rings?.length) && (
        <div className="gift-order">
          <h3>In your estimate</h3>
          {d.rings?.map(({ item, quantity }, index) => {
            const subtotal = estimate(item)
            return (
              <div className="gift-row" key={'ring' + index}>
                <button onClick={() => addRing({ item, quantity, index })}>
                  <GiftSwatch kind={item.family} />
                  <span>
                    {quantity} × {styleName(item)}
                    <small>
                      {stoneLabel(item)} · {money(subtotal.subtotal * quantity)}
                      {subtotal.quote ? ' + quote' : ''}
                    </small>
                  </span>
                  <ChevronRight size={14} />
                </button>
                <button
                  className="icon-btn"
                  aria-label={'Remove ' + styleName(item)}
                  onClick={() => removeRing(index)}
                >
                  <Trash2 />
                </button>
              </div>
            )
          })}
          {d.gifts?.map((gift, index) => (
            <div className="gift-row" key={index}>
              <button onClick={() => choose({ gift, index })}>
                <GiftSwatch kind={gift.kind} />
                <span>
                  {gift.quantity} × {giftTitle(gift)}
                  <small>
                    {money(giftSubtotal(gift))}
                    {giftLines(gift).some((l) => l.amount === null) ? ' + quote' : ''}
                  </small>
                </span>
                <ChevronRight size={14} />
              </button>
              <button
                className="icon-btn"
                aria-label={'Remove ' + giftTitle(gift)}
                onClick={() => remove(index)}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="gift-grid more-rings">
        <button onClick={() => addRing(startRing('battle'))}>
          <GiftSwatch kind="battle" />
          <strong>Battle ring</strong>
          <span>From $240</span>
        </button>
        <button onClick={() => addRing(startRing('gold'))}>
          <GiftSwatch kind="gold" />
          <strong>Miniature ring</strong>
          <span>From $850</span>
        </button>
      </div>
      <div className="gift-grid other-gifts">
        {giftKinds.map((kind) => (
          <button key={kind} data-kind={kind} onClick={() => choose({ gift: sampleGift(kind) })}>
            <GiftSwatch kind={kind} />
            <strong>{giftNames[kind]}</strong>
            <span>
              {giftMetalChoices(kind).length > 1 && kind !== 'tie-clip' ? 'From ' : ''}
              {money(minimum(kind))}
            </span>
          </button>
        ))}
      </div>
      <p className="gift-copy">
        {capital(d.size)} {metalLabel(d)} · {stoneLabel(d)} is your current ring.
      </p>
    </div>
  )
}
type Modify = (patch: Partial<Gift>) => void
function GiftStone({ g, modify }: { g: Gift; modify: Modify }) {
  const c = g.cluster
  const id = c?.center ?? g.stone
  const s = id ? getStone(id) : undefined
  const updateCluster = (patch: Partial<Cluster>) => modify({ cluster: { ...c!, ...patch } })
  const m = g.mount
  const updateMount = (patch: Partial<Mount>) => modify({ mount: { ...m!, ...patch } })
  return (
    <>
      <strong className="gift-caption">Stone treatment</strong>
      <div className="options">
        <button
          aria-pressed={!s}
          onClick={() => modify({ stone: undefined, cluster: undefined, mount: undefined })}
        >
          Base only
        </button>
        <button
          aria-pressed={!!g.stone}
          onClick={() => modify({ stone: id ?? 'onyx', cluster: undefined })}
        >
          Single
        </button>
        <button
          aria-pressed={!!c}
          onClick={() =>
            modify({
              cluster: c ?? {
                code: codesFor(g.size)[0],
                karat: 10,
                surround: 'cz',
                center: giftStones(g.kind, true).find((v) => v.id === id)?.id ?? 'sim-ruby',
              },
            })
          }
        >
          Cluster
        </button>
      </div>
      {s && (
        <label className="gift-stone">
          Accessory stone
          <span>
            <Jewel stone={s} cut={g.cut ?? s.cuts[0]} />
            <select
              aria-label="Accessory stone"
              value={s.id}
              onChange={(e) =>
                c
                  ? updateCluster({ center: e.target.value })
                  : modify({ stone: e.target.value, cut: undefined, mount: undefined })
              }
            >
              {categories.map((f) => {
                const group = giftStones(g.kind, !!c).filter((t) => t.family === f)
                return group.length ? (
                  <optgroup key={f} label={f}>
                    {group.map((t) => (
                      <option key={t.id} value={t.id}>
                        {f} · {t.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null
              })}
            </select>
          </span>
        </label>
      )}
      {s && !c && (
        <>
          <div className="pair">
            {s.cuts.length > 1 && (
              <label>
                Cut
                <select
                  aria-label="Accessory cut"
                  value={g.cut}
                  onChange={(e) => modify({ cut: e.target.value as Cut })}
                >
                  {s.cuts.map((cut) => (
                    <option key={cut} value={cut}>
                      {cutNames[cut]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {giftCanMount(s.id) && (
              <label>
                Setting
                <select
                  aria-label="Accessory setting"
                  value={m?.style ?? 'plain'}
                  onChange={(e) =>
                    modify(
                      e.target.value === 'plain'
                        ? { mount: undefined }
                        : {
                            mount: {
                              ...(m ?? defaultMount(g.size)),
                              style: e.target.value as Mount['style'],
                            },
                            cut: 'smooth',
                          },
                    )
                  }
                >
                  <option value="plain">Plain</option>
                  <option value="crown">Crown</option>
                  <option value="royal">Royal</option>
                </select>
              </label>
            )}
          </div>
          {m && (
            <>
              <label>
                Accessory inset
                <select value={m.inset} onChange={(e) => updateMount({ inset: e.target.value })}>
                  {insetOptions(m.style).map((id) => (
                    <option key={id} value={id}>
                      {accentName(id)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="pair">
                <label>
                  Inset size
                  <select value={m.weight} onChange={(e) => updateMount({ weight: e.target.value })}>
                    {carats(g.size).map((w) => (
                      <option key={w} value={w}>
                        {weightLabel(w)}
                      </option>
                    ))}
                  </select>
                </label>
                {m.inset === 'diamond' && (
                  <label>
                    Clarity
                    <select
                      value={m.grade}
                      onChange={(e) => updateMount({ grade: e.target.value as Mount['grade'] })}
                    >
                      <option>VS1</option>
                      <option>SI1</option>
                    </select>
                  </label>
                )}
              </div>
              <p>Crown and Royal use a smooth top in this preview. A different cut removes the inset.</p>
            </>
          )}
        </>
      )}
      {c && (
        <>
          <div className="cut-grid layouts">
            {codesFor(g.size).map((code) => (
              <button key={code} aria-pressed={c.code === code} onClick={() => updateCluster({ code })}>
                <Sample code={code} />
                {code}
              </button>
            ))}
          </div>
          <div className="pair">
            <label>
              Surround
              <select
                value={c.surround}
                onChange={(e) => updateCluster({ surround: e.target.value as Cluster['surround'] })}
              >
                <option value="diamond">Diamonds</option>
                <option value="cz">Cubic zirconia</option>
              </select>
            </label>
            <label>
              Setting metal
              <select
                value={c.karat}
                onChange={(e) => updateCluster({ karat: Number(e.target.value) as Cluster['karat'] })}
              >
                {choices.karat.map((n) => (
                  <option key={n} value={n}>
                    {n}K white gold
                  </option>
                ))}
              </select>
            </label>
          </div>
        </>
      )}
      <p>
        {closedGifts.includes(g.kind) &&
          'Closed back only. Genuine transparent stones are unavailable. '}
        {s
          ? 'Stone and setting previews use ring styles as a guide. Confirm fit, availability and pricing with Herff Jones.'
          : 'Base price only. The placeholder shows where a separately priced stone would go.'}
      </p>
    </>
  )
}
function FramePhoto({ g, modify }: { g: Gift; modify: Modify }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const version = useRef(0)
  useEffect(
    () => () => {
      version.current++
    },
    [],
  )
  async function select(f: File) {
    const id = ++version.current
    setError('')
    setBusy(true)
    try {
      const photo = await readFramePhoto(f)
      if (id === version.current) modify({ photo })
    } catch {
      if (id === version.current) setError('Choose a valid PNG, JPEG or WebP up to 10 MB.')
    } finally {
      if (id === version.current) setBusy(false)
    }
  }
  return (
    <div className="art-field">
      <label className="art-upload">
        {g.photo ? <img src={g.photo} width="40" alt="Frame insert" /> : <ImageUp />}
        <span>
          {busy ? 'Preparing photo…' : g.photo ? 'Replace photo' : 'Preview your photo'}
          <small>5 × 7 in · center crop</small>
        </span>
        <input
          type="file"
          aria-label="Preview your photo"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void select(file)
            e.target.value = ''
          }}
        />
      </label>
      {g.photo && (
        <button
          className="browse"
          onClick={() => {
            version.current++
            setBusy(false)
            setError('')
            modify({ photo: undefined })
          }}
        >
          Remove photo
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      <p>The 12 × 14 in frame holds a 5 × 7 in photo. Your cropped preview stays in this browser.</p>
    </div>
  )
}
export function Quantity({
  pairs = false,
  value,
  update,
}: {
  pairs?: boolean
  value: number
  update: (n: number) => void
}) {
  return (
    <div className="quantity between">
      <strong>{pairs ? 'Pairs' : 'Quantity'}</strong>
      <div className="counter">
        <button aria-label="Decrease quantity" disabled={value <= 1} onClick={() => update(value - 1)}>
          <Minus size={15} />
        </button>
        <input
          type="number"
          aria-label="Quantity"
          min={1}
          max={9999}
          value={value}
          onFocus={(e) => e.target.select()}
          onChange={(e) => update(e.target.valueAsNumber)}
        />
        <button
          aria-label="Increase quantity"
          disabled={value >= 9999}
          onClick={() => update(value + 1)}
        >
          <Plus size={15} />
        </button>
      </div>
    </div>
  )
}
type EditorProps = {
  edit: Editor
  setEdit: (e?: Editor) => void
  open: boolean
  toggle: () => void
  turn: () => void
}
export function GiftEditor({ edit, setEdit, open, toggle, turn }: EditorProps) {
  const g = edit.gift,
    k = g.kind,
    metals = giftMetalChoices(k),
    sizes = giftSizes(k)
  const latest = useRef(edit)
  latest.current = edit
  const modify: Modify = (patch) =>
    setEdit({ ...latest.current, gift: normalizeGift({ ...latest.current.gift, ...patch }) })
  const details = giftLines(g)
  return (
    <div className="config gift-editor accents">
      <button className="back" onClick={() => setEdit()}>
        <ArrowLeft />
        Accessories
      </button>
      <h1>{giftNames[k]}</h1>
      <div className="gift-label between">
        <span>Catalog · p. {giftPage(k)}</span>
        <strong>
          {money(baseGift(g))} {k === 'cufflinks' ? 'per pair' : 'each'}
        </strong>
      </div>
      <div className="pair gift-spec">
        {sizes.length > 1 && (
          <label>
            Accessory size
            <select value={g.size} onChange={(e) => modify({ size: e.target.value as Gift['size'] })}>
              {sizes.map((size) => (
                <option key={size} value={size}>
                  {giftSizeName(k, size)}
                </option>
              ))}
            </select>
          </label>
        )}
        {metals.length > 1 && (
          <label>
            Material
            <select
              aria-label="Accessory material"
              value={g.metal}
              onChange={(e) => modify({ metal: e.target.value as Gift['metal'] })}
            >
              {metals.map((m) => (
                <option key={m} value={m}>
                  {giftMetals[m]} · {money(baseGift({ ...g, metal: m }))}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {k === 'money-clip' && <p>Sterling silver with the class crest.</p>}
      {k === 'box' && (
        <>
          <p>4 × 4 in · Hinged lid, engraved Academy seal and felt lining.</p>
          <button className="outline inspect" aria-pressed={open} onClick={toggle}>
            {open ? 'Close lid' : 'Open lid'}
          </button>
        </>
      )}
      {k === 'frame' && <FramePhoto g={g} modify={modify} />}
      {giftFinishes(k) && (
        <label>
          Accessory finish
          <select
            value={g.natural ? 'natural' : 'antique'}
            onChange={(e) => modify({ natural: e.target.value === 'natural' })}
          >
            <option value="antique">Standard · Included</option>
            <option value="natural">Natural · +$20</option>
          </select>
        </label>
      )}
      {ovalGifts.includes(k) && <GiftStone g={g} modify={modify} />}
      {engravedGifts.includes(k) && (
        <>
          <label className="check-line">
            <input
              type="checkbox"
              checked={g.initials !== undefined}
              onChange={(e) => {
                modify({ initials: e.target.checked ? '' : undefined })
                if (e.target.checked) turn()
              }}
            />
            Add engraving · Quote required
          </label>
          {g.initials !== undefined && (
            <>
              <label>
                Accessory engraving
                <input
                  aria-label="Accessory engraving"
                  type="text"
                  autoComplete="off"
                  maxLength={3}
                  value={g.initials}
                  placeholder="Up to 3 characters"
                  onChange={(e) => modify({ initials: e.target.value })}
                />
              </label>
              <p>Three characters including spaces. Engraving text is saved locally.</p>
            </>
          )}
        </>
      )}
      <Quantity
        pairs={k === 'cufflinks'}
        value={g.quantity}
        update={(quantity) => modify({ quantity })}
      />
      {details.map((l) => (
        <div className="item between" key={l.name}>
          <span>{l.name}</span>
          <b>{l.amount === null ? 'Quote required' : money(l.amount)}</b>
        </div>
      ))}
      <p>
        {k !== 'box' && k !== 'frame' ? 'Black gift box included. ' : ''}Use{' '}
        {edit.index === undefined ? 'Add to estimate' : 'Update item'} to keep this selection with your
        ring.
      </p>
    </div>
  )
}
