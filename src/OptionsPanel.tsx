import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { Check, ChevronDown, RotateCcw } from 'lucide-react'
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
import { ReviewStep, steps, type Step } from './ReviewStep'
import { SettingControls } from './SettingControls'
import { getStone } from './stones'
import { TopControls } from './TopControls'

type Props = {
  d: Design
  change: (patch: Partial<Design>) => void
  // Set while editing an additional ring from Accessories.
  extra?: RingEditor
  setExtra: (next: RingEditor) => void
  step: Step
  setStep: (step: Step) => void
  hidden: boolean
  browse: () => void
  inspect: () => void
  reset: () => void
  itemCount: number
  openShop: () => void
  openPanel: (panel: 'guide' | 'summary' | 'library') => void
  children?: ReactNode
}
export function OptionsPanel({
  d,
  change,
  extra,
  setExtra,
  step,
  setStep,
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
  const panel = useRef<HTMLDivElement>(null)
  // An additional ring is ordered with the main one, so only the main ring has a review.
  const shown = (Object.keys(steps) as Step[]).filter((s) => !extra || s !== 'review')
  function open(next: Step, focus?: boolean) {
    setStep(next)
    panel.current?.scrollTo(0, 0)
    if (focus) panel.current?.querySelector<HTMLElement>('#tab-' + next)?.focus()
  }
  function keys(e: KeyboardEvent) {
    const at = shown.indexOf(step)
    const to = {
      ArrowRight: (at + 1) % shown.length,
      ArrowLeft: (at + shown.length - 1) % shown.length,
      Home: 0,
      End: shown.length - 1,
    }[e.key]
    if (to === undefined) return
    e.preventDefault()
    open(shown[to], true)
  }
  // Every step stays mounted, so an upload or an open section survives a change of step.
  const group = (name: Step, content: ReactNode) => (
    <div
      role="tabpanel"
      id={'step-' + name}
      aria-labelledby={'tab-' + name}
      className="step"
      hidden={step !== name}
    >
      {content}
    </div>
  )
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
      <fieldset className={'field' + (key === 'metal' ? ' metal' : '')}>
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
  const chosen = (
    label: string,
    options: { name: string; note: string; on: boolean; pick: () => void }[],
  ) => (
    <fieldset className="field picks" aria-label={label}>
      <legend>{label}</legend>
      <div className="options">
        {options.map((o) => (
          <button key={o.name} aria-pressed={o.on} onClick={() => !o.on && o.pick()}>
            {o.name}
            <small>{o.note}</small>
          </button>
        ))}
      </div>
    </fieldset>
  )
  return (
    <div className={'config' + (extra ? ' extra-ring' : '')} hidden={hidden} ref={panel}>
      {children}
      <div className="between heading">
        <h1>{styleName(d)}</h1>
        <button className="reset" onClick={reset}>
          <RotateCcw size={14} />
          Reset
        </button>
      </div>
      <p className="independent">Independent preview and price estimate. Order through Herff Jones.</p>
      <div className="steps" role="tablist" aria-label="Ring options" onKeyDown={keys}>
        {shown.map((s) => (
          <button
            key={s}
            role="tab"
            id={'tab-' + s}
            aria-controls={'step-' + s}
            aria-selected={s === step}
            tabIndex={s === step ? 0 : -1}
            onClick={() => open(s)}
          >
            {steps[s]}
          </button>
        ))}
      </div>
      {group(
        'ring',
        <>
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
          {!extra &&
            chosen('Ring family', [
              {
                name: 'Class ring',
                note: 'Gold',
                on: d.family === 'gold',
                pick: () => change({ family: 'gold', metal: 'yellow' }),
              },
              {
                name: 'Battle ring',
                note: 'Ultrium',
                on: d.family === 'battle',
                pick: () => change({ family: 'battle' }),
              },
            ])}
          {!(extra && d.family === 'gold') &&
            chosen(
              'Size',
              choices.size.map((size) => ({
                name: capital(size),
                note: measurements[size] + ' mm',
                on: d.size === size,
                pick: () => change({ size }),
              })),
            )}
          {d.family === 'battle' ? (
            <p className="divider-note">Ultrium has one finish.</p>
          ) : (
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
        </>,
      )}
      {group(
        'stone',
        <>
          <TopControls d={d} change={change} browse={browse} />
          <SettingControls d={d} change={change} />
        </>,
      )}
      {group(
        'details',
        <>
          {switcher(
            'back',
            'Back',
            (v) => capital(v),
            (v) => (stone.transparent && v === 'closed') || (d.family === 'battle' && v === 'open'),
          )}
          {stone.transparent && <p className="divider-note">This stone requires an open back.</p>}
          {switcher('palm', 'Palmside', (v) => capital(v) + (v === 'sculptured' ? ' +$55' : ''))}
          <InsideControls d={d} change={change} inspect={inspect} />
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
          <p className="divider-note">
            Saved in this browser only. Confirm your fit with Herff Jones. This note leaves the model and
            estimate unchanged.
          </p>
        </>,
      )}
      {!extra &&
        group(
          'review',
          <ReviewStep
            d={d}
            edit={(s) => open(s, true)}
            itemCount={itemCount}
            openShop={openShop}
            openPanel={openPanel}
          />,
        )}
    </div>
  )
}
