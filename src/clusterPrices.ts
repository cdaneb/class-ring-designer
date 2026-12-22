export type Cluster = {
  code: string
  surround: 'diamond' | 'cz'
  karat: 10 | 14 | 18
  center: string
}

type Size = 'large' | 'medium' | 'miniature'
type WhiteGoldPrices = [kw10: number, kw14: number, kw18: number]
type Row = { size: Size; code: string; diamond: WhiteGoldPrices; cz: WhiteGoldPrices }

// Page 12, in printed order. Each price includes the setting and a synthetic center.
// The $221 star sapphire footnote is separate from these prices.
const settings: Row[] = [
  { size: 'large', code: 'A120D', diamond: [1742, 1779, 1828], cz: [1191, 1228, 1276] },
  { size: 'large', code: 'A122D', diamond: [1311, 1346, 1394], cz: [945, 980, 1027] },
  { size: 'large', code: 'A125D', diamond: [1345, 1382, 1434], cz: [979, 1016, 1066] },
  { size: 'large', code: 'A128D', diamond: [1131, 1170, 1218], cz: [949, 986, 1036] },
  { size: 'large', code: 'C493', diamond: [1084, 1109, 1146], cz: [809, 835, 872] },
  { size: 'large', code: 'C485', diamond: [1087, 1115, 1156], cz: [812, 840, 881] },
  { size: 'medium', code: 'A220D', diamond: [1572, 1598, 1633], cz: [1097, 1123, 1158] },
  { size: 'medium', code: 'A222D', diamond: [1191, 1215, 1248], cz: [874, 899, 932] },
  { size: 'medium', code: 'A225D', diamond: [1197, 1218, 1249], cz: [891, 914, 945] },
  { size: 'medium', code: 'C484', diamond: [1075, 1099, 1130], cz: [801, 824, 855] },
  { size: 'medium', code: 'C758D', diamond: [1076, 1100, 1132], cz: [812, 825, 857] },
  { size: 'miniature', code: 'A300', diamond: [1024, 1034, 1050], cz: [505, 516, 530] },
  { size: 'miniature', code: 'A308', diamond: [1336, 1350, 1371], cz: [571, 586, 606] },
  { size: 'miniature', code: 'A420D', diamond: [874, 887, 904], cz: [479, 491, 508] },
  { size: 'miniature', code: 'A620D', diamond: [870, 881, 894], cz: [474, 485, 499] },
  { size: 'miniature', code: 'A621D', diamond: [718, 729, 744], cz: [446, 456, 467] },
]

export function codesFor(size: Size): string[] {
  return settings.filter((row) => row.size === size).map((row) => row.code)
}

export function clusterPrice({ code, surround, karat }: Cluster): number {
  const row = settings.find((row) => row.code === code)
  const column = [10, 14, 18].indexOf(karat)
  if (!row || column < 0 || (surround !== 'diamond' && surround !== 'cz')) {
    throw new RangeError('Unknown cluster setting, karat or surround')
  }
  return row[surround][column]
}
