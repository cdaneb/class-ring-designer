import type { ReactNode } from 'react'
import { Check, ChevronDown, ChevronRight, Gift, RotateCcw } from 'lucide-react'
import {
  capital,
  choices,
  estimate,
  finishLabels,
  measurements,
  money,
  styleName,
  type Design,
} from './catalog'
import { Quantity, type RingEditor } from './GiftControls'
import { InsideControls } from './PersonalizationControls'
import { SettingControls } from './SettingControls'
import { getStone } from './stones'
import { TopControls } from './TopControls'

type Props = {
  d: Design
  change: (patch: Partial<Design>) => void
  // Set while editing an additional ring from Accessories.
  extra?: RingEditor
  setExtra: (next: RingEditor) => void
  hidden: boolean
  browse: () => void
  inspect: () => void
  reset: () => void
  itemCount: number
  openShop: () => void
  openPanel: (panel: 'guide' | 'summary') => void
  children?: ReactNode
}
export function OptionsPanel({
  d,
  change,
  extra,
  setExtra,
  hidden,
  browse,
  inspect,
  reset,
  itemCount,
  openShop,
  openPanel,
  children,
}: Props) {
  const stone = getStone(d.stone)
  function delta(patch: Partial<Design>) {
    const n = estimate({ ...d, ...patch }).subtotal - estimate(d).subtotal
    return n === 0 ? '' : (n > 0 ? '+' : '−') + money(Math.abs(n))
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
    <div className={'config' + (extra ? ' extra-ring' : '')} hidden={hidden}>
      {children}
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
        <span>Independent preview and price estimate. Order through Herff Jones.</span>{' '}
        <button onClick={() => openPanel('guide')}>Catalog guide</button>
        <button onClick={() => openPanel('summary')}>Order summary</button>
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
      <TopControls d={d} change={change} browse={browse} />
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
          Saved in this browser only. Confirm your fit with Herff Jones. This note leaves the model and
          estimate unchanged.
        </p>
      </details>
      <InsideControls d={d} change={change} inspect={inspect} />
      {!extra && (
        <button className="visit-gifts" onClick={openShop}>
          <Gift />
          <strong>Accessories</strong>
          <span>{itemCount ? itemCount + ' selected' : 'Gifts & keepsakes'}</span>
          <ChevronRight />
        </button>
      )}
    </div>
  )
}
