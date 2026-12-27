import { getStone } from './stones.ts'

// Summaries of the Herff Jones USMA Class of 2028 catalog. Page references are printed.
export type Hardness = { value: string; page: number }
const rated: Record<string, string> = {
  onyx: '6.5–7',
  amethyst: '7',
  citrine: '7',
  'blue-topaz': '8',
  aquamarine: '7.5–8',
  tanzanite: '6.5–7',
  garnet: '7–7.5',
  opal: '5–6.5',
  'pink-tourmaline': '7–7.5',
  'green-tourmaline': '7–7.5',
  'blue-sapphire': '9',
  peridot: '6.5–7',
  ruby: '9',
  'smokey-quartz': '7',
  'black-star-sapphire': '9',
  emerald: '7.5–8',
}
// Every shade in a series shares one printed value. Page 7 gives synthetics a general range.
export function hardness(stoneId: string): Hardness | null {
  const s = getStone(stoneId)
  if (s.family === 'Synthetic') return { value: '7–8', page: 7 }
  if (s.family !== 'Genuine') return null
  const value = rated[s.id] ?? rated[s.id.replace(/-[^-]+$/, '')]
  return value ? { value, page: 9 } : null
}
export function hardnessNote(stoneId: string) {
  const h = hardness(stoneId)
  if (!h) return 'Hardness not listed in the catalog'
  return (h.page === 7 ? 'Synthetics are generally ' : 'Mohs hardness ') + h.value + ' · p. ' + h.page
}
export const contact = {
  email: 'USMA2028@herffjones.com',
  phone: '401.213.9930',
  hours: 'Monday–Friday, 0800–1600 EST',
  site: 'USMA.herffjones.com',
}
export const guide: { title: string; page: string; items: string[] }[] = [
  {
    title: 'Before you order',
    page: 'pp. 3, 11',
    items: [
      'Order-taking is in Eisenhower Hall. Arrive ready to choose.',
      'The catalog places the last day of order-taking in February 2027. Confirm the exact dates.',
    ],
  },
  {
    title: 'Finger size',
    page: 'p. 4',
    items: [
      'Confirm your size with Herff Jones staff using their sizing samples.',
      'Decide which hand you will wear it on. Your hands can differ by up to half a size.',
      'Fingers are smallest in cold weather and early in the morning, and you will be fitted in winter.',
      'Between two close sizes, the catalog suggests the larger.',
    ],
  },
  {
    title: 'Choosing a stone',
    page: 'pp. 7–9',
    items: [
      'Compare the real stones at the session. Printed and screen colors vary.',
      'A higher Mohs number resists scratches better. Diamond is 10.',
      'Genuine transparent stones require an open back.',
    ],
  },
  {
    title: 'Using your own stone',
    page: 'p. 11',
    items: [
      'Setting it costs $150, which is nonrefundable.',
      'Send it unmounted by registered and insured mail, with the Authorization Form and a jeweler’s certification.',
      'It must arrive within 30 calendar days after the last day of order-taking.',
    ],
  },
  {
    title: 'Warranty',
    page: 'pp. 2, 7',
    items: [
      'Defects and resizing are covered for life.',
      'Herff Jones replaces its own standard stones if they break, for the original purchaser. Diamonds are covered up to 1/3 carat.',
      'Work by anyone other than Herff Jones voids the warranty.',
    ],
  },
  {
    title: 'If the ring is lost or stolen',
    page: 'p. 2',
    items: [
      'After a verified claim, you can get one replacement for $335 through December 31, 2043.',
      'The replacement comes with black onyx. Other stones and upgrades cost extra.',
    ],
  },
]
