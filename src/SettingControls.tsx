import { ChevronDown } from 'lucide-react'
import { Initials } from './TopControls'
import { acceptsDivider, acceptsInlay, inlayStyles, money, type Inlay, type Design } from './catalog'
import {
  acceptsMount,
  accentName,
  carats,
  defaultMount,
  dividerOptions,
  dividerPrice,
  insetOptions,
  insetPrice,
  mountName,
  weightLabel,
  type Mount,
} from './extras'

type Props = { d: Design; change: (patch: Partial<Design>) => void }

export function SettingControls({ d, change }: Props) {
  if (d.family === 'battle') return null
  const m = d.mount,
    i = d.inlay
  const update = (patch: Partial<Mount>) =>
    change({ mount: { ...(m ?? defaultMount(d.size)), ...patch } })
  return (
    <>
      {acceptsMount(d) && (
        <details className="accents">
          <summary>
            Special setting <span>{m ? mountName(m) : i ? 'Gold inlay' : 'Plain'}</span>
            <ChevronDown />
          </summary>
          <div className="options">
            <button
              aria-pressed={!m && !i}
              onClick={() => change({ mount: undefined, inlay: undefined })}
            >
              Plain
            </button>
            {(['crown', 'royal'] as const).map((style) => (
              <button
                key={style}
                aria-pressed={m?.style === style}
                onClick={() =>
                  change({ mount: { ...(m ?? defaultMount(d.size)), style }, cut: 'smooth' })
                }
              >
                {style === 'crown' ? 'Crown' : 'Royal'}
              </button>
            ))}
            {acceptsInlay(d) && (
              <button
                aria-pressed={!!i}
                onClick={() =>
                  change({
                    mount: undefined,
                    cut: d.cut === 'smooth-sunburst' ? d.cut : 'smooth',
                    inlay: i ?? { initials: '', font: 'english' },
                  })
                }
              >
                Gold inlay
              </button>
            )}
          </div>
          {i ? (
            <>
              <div className="pair">
                <label>
                  Lettering
                  <select
                    value={i.font}
                    onChange={(e) => change({ inlay: { ...i, font: e.target.value as Inlay['font'] } })}
                  >
                    {Object.entries(inlayStyles).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <Initials
                  value={i.initials}
                  update={(initials) => change({ inlay: { ...i, initials } })}
                />
              </div>
              <p>
                Gold encrusting adds $40. Preview up to three letters on a smooth top.{' '}
                {i.initials ? '' : 'Showing a sample A.'}
              </p>
            </>
          ) : m ? (
            <>
              <p>
                {mountName(m)} setting +$52 · Inset +{money(insetPrice(m, d.size))}
              </p>
              <label>
                Inset stone
                <select value={m.inset} onChange={(e) => update({ inset: e.target.value })}>
                  {insetOptions(m.style).map((id) => (
                    <option key={id} value={id}>
                      {accentName(id)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="pair">
                <label>
                  Size
                  <select value={m.weight} onChange={(e) => update({ weight: e.target.value })}>
                    {carats(d.size).map((w) => (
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
                      onChange={(e) => update({ grade: e.target.value as Mount['grade'] })}
                    >
                      <option>VS1</option>
                      <option>SI1</option>
                    </select>
                  </label>
                )}
              </div>
              <p>Previewed on a smooth top. Changing the cut removes the setting.</p>
            </>
          ) : (
            <p>
              Choose Crown for a round mount or Royal for a decorative square. Both switch to a smooth
              top and add $52 plus the inset.
            </p>
          )}
        </details>
      )}
      {acceptsDivider(d) ? (
        <details className="accents">
          <summary>
            Base dividers <span>{d.divider ? accentName(d.divider) : 'Stars'}</span>
            <ChevronDown />
          </summary>
          <label>
            Matched pair
            <select
              value={d.divider ?? 'stars'}
              onChange={(e) =>
                change({ divider: e.target.value === 'stars' ? undefined : e.target.value })
              }
            >
              <option value="stars">Raised stars · Included</option>
              {dividerOptions.map((id) => (
                <option key={id} value={id}>
                  {accentName(id)} · +{money(dividerPrice(id, d.size))}
                </option>
              ))}
            </select>
          </label>
        </details>
      ) : (
        <p className="divider-note">This setting covers the dividers in the preview.</p>
      )}
    </>
  )
}
