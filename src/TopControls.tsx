import { type Design, choices, money, clusterCenters } from './catalog'
import { accentName } from './extras'
import { codesFor, clusterPrice, type Cluster } from './clusterPrices'
import { panelNames, panelAccents, plainPanel, panelLines, type Panel } from './panels'
import { StoneControls } from './StonePicker'
import { getStone } from './stones'

import { ArtworkField } from './PersonalizationControls'
import clusterAtlas from './cluster-swatches.webp'
import panelAtlas from './panel-swatches.webp'

const clusterCodes = choices.size.flatMap(codesFor)
export function Sample({ code, style }: { code?: string; style?: string }) {
  const i = code ? clusterCodes.indexOf(code) : Object.keys(panelNames).indexOf(style!)
  const n = code ? 4 : 2
  return (
    <span
      className="jewel"
      aria-hidden="true"
      style={{
        backgroundImage: 'url(' + (code ? clusterAtlas : panelAtlas) + ')',
        backgroundSize: n * 100 + '% ' + n * 100 + '%',
        backgroundPosition: ((i % n) / (n - 1)) * 100 + '% ' + (Math.floor(i / n) / (n - 1)) * 100 + '%',
      }}
    />
  )
}
type Props = { d: Design; change: (patch: Partial<Design>) => void }
export function Initials({ value, update }: { value: string; update: (v: string) => void }) {
  return (
    <label>
      Initials
      <input
        type="text"
        autoComplete="off"
        spellCheck={false}
        value={value.replaceAll('_', '')}
        maxLength={3}
        placeholder="A–Z"
        onChange={(e) =>
          update(
            e.target.value
              .toUpperCase()
              .replace(/[^A-Z]/g, '')
              .slice(0, 3),
          )
        }
      />
    </label>
  )
}
function MetalTop({ d, change }: Props) {
  const p = d.panel!
  const update = (patch: Partial<Panel>) => change({ panel: { ...p, ...patch } })
  return (
    <section className="accents stone-controls">
      <div className="cut-grid designs layouts">
        {Object.entries(panelNames).map(([style, name]) => (
          <button
            aria-pressed={style === p.style}
            key={style}
            onClick={() => update({ style: style as Panel['style'] })}
          >
            <Sample style={style} />
            <span>
              {name}
              <small>
                +
                {money(
                  panelLines(
                    plainPanel(style as Panel['style']),
                    choices.size.indexOf(d.size),
                    p.karat ?? d.karat,
                  )[0].amount!,
                )}
              </small>
            </span>
          </button>
        ))}
      </div>
      <label>
        Top gold purity
        <select
          aria-label="Top gold purity"
          value={p.karat ?? 'match'}
          onChange={(e) =>
            update({
              karat:
                e.target.value === 'match' ? undefined : (Number(e.target.value) as Design['karat']),
            })
          }
        >
          <option value="match">Match ring · {d.karat}K</option>
          {choices.karat.map((k) => (
            <option key={k} value={k}>
              {k}K
            </option>
          ))}
        </select>
      </label>
      {p.karat && p.karat !== d.karat && (
        <p>Confirm a different top and body purity with Herff Jones.</p>
      )}
      {p.style === 'domed' ? (
        <>
          <label>
            Engraving
            <select
              aria-label="Engraving"
              value={p.mark}
              onChange={(e) => update({ mark: e.target.value as Panel['mark'] })}
            >
              <option value="plain">Plain satin</option>
              <option value="english">Old English · $35 per letter</option>
              <option value="antique">Old English with antique finish</option>
              <option value="custom">Family crest or custom design</option>
            </select>
          </label>
          {p.mark === 'custom' ? (
            <>
              <ArtworkField
                label="Upload custom artwork"
                art={d.artwork}
                update={(artwork) => change({ artwork })}
              />
              <p>Custom tops need a quote. Confirm the artwork and engraving depth with Herff Jones.</p>
            </>
          ) : (
            p.mark !== 'plain' && (
              <>
                <Initials value={p.initials} update={(initials) => update({ initials })} />
                <p>
                  Up to three Old English letters at $35 each.{' '}
                  {p.initials.startsWith('_')
                    ? 'Shared design priced for ' +
                      p.initials.length +
                      ' letters. Enter your own to preview. '
                    : ''}
                  {p.mark === 'antique' && 'Confirm any antique finish charge.'}
                </p>
              </>
            )
          )}
        </>
      ) : (
        <>
          <div className="pair">
            <label>
              Panel color
              <select
                value={p.white ? 'white' : 'yellow'}
                onChange={(e) => update({ white: e.target.value === 'white' })}
              >
                <option value="yellow">Yellow gold</option>
                <option value="white">White gold · +$21</option>
              </select>
            </label>
            <label>
              Accent preview
              <select value={p.accent} onChange={(e) => update({ accent: e.target.value })}>
                {panelAccents.map((id) => (
                  <option key={id} value={id}>
                    {accentName(id)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p>
            The {p.karat ?? d.karat}K panel price is included below. Confirm the size, availability and
            cost of the accent with Herff Jones.
          </p>
        </>
      )}
    </section>
  )
}
function ClusterControls({ d, change }: Props) {
  const c = d.cluster!
  const set = (patch: Partial<Cluster>) => change({ cluster: { ...c, ...patch } })
  const s = getStone(c.center)
  return (
    <section className="accents stone-controls">
      <div className="between">
        <strong>Cluster setting</strong>
        <small>Sample colors</small>
      </div>
      <div className="cut-grid layouts">
        {codesFor(d.size).map((code) => (
          <button key={code} aria-pressed={code === c.code} onClick={() => set({ code })}>
            <Sample code={code} />
            <span>
              {code}
              <small>
                {s.family === 'Genuine' || (s.id === 'star-sapphire' && c.surround === 'diamond')
                  ? 'Quote'
                  : '+' + money(clusterPrice({ ...c, code }) + (s.id === 'star-sapphire' ? 221 : 0))}
              </small>
            </span>
          </button>
        ))}
      </div>
      <div className="pair">
        <label>
          Surround
          <select
            value={c.surround}
            onChange={(e) => set({ surround: e.target.value as Cluster['surround'] })}
          >
            <option value="diamond">Diamonds</option>
            <option value="cz">Cubic zirconia</option>
          </select>
        </label>
        <label>
          Setting metal
          <select
            value={c.karat}
            onChange={(e) => set({ karat: Number(e.target.value) as Cluster['karat'] })}
          >
            {choices.karat.map((k) => (
              <option key={k} value={k}>
                {k}K white gold
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Cluster center
        <select value={c.center} onChange={(e) => set({ center: e.target.value })}>
          {['Synthetic', 'Genuine'].map((f) => (
            <optgroup key={f} label={f}>
              {clusterCenters
                .filter((s) => s.family === f)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {f} · {s.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <p>
        {s.family === 'Genuine'
          ? 'Genuine-center clusters need a separate quote. The subtotal excludes the cluster.'
          : s.id === 'star-sapphire'
            ? c.surround === 'cz'
              ? 'Star sapphire adds $221 to the CZ cluster.'
              : 'Please confirm the star sapphire supplement with diamond surrounds.'
            : 'Prices include a synthetic center.'}{' '}
        Confirm stone and setting pairings. {s.transparent && 'This center requires an open back.'}
      </p>
    </section>
  )
}

export function TopControls({ d, change, browse }: Props & { browse: () => void }) {
  const c = d.cluster
  return (
    <>
      {d.family === 'gold' && (
        <div className="options top-type" role="group" aria-label="Ring top">
          <button
            aria-pressed={!c && !d.panel}
            onClick={() => change({ cluster: undefined, panel: undefined })}
          >
            Single stone
          </button>
          <button
            aria-pressed={!!c}
            onClick={() =>
              change({
                panel: undefined,
                cluster: c ?? {
                  code: codesFor(d.size)[0],
                  surround: 'diamond',
                  karat: d.karat,
                  center: getStone(d.stone).family === 'Synthetic' ? d.stone : 'sim-ruby',
                },
              })
            }
          >
            Cluster
          </button>
          <button
            aria-pressed={!!d.panel}
            onClick={() => change({ cluster: undefined, panel: d.panel ?? plainPanel() })}
          >
            Metal top
          </button>
        </div>
      )}
      {c ? (
        <ClusterControls d={d} change={change} />
      ) : d.panel ? (
        <MetalTop d={d} change={change} />
      ) : (
        <StoneControls d={d} change={change} browse={browse} />
      )}
    </>
  )
}
