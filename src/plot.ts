// Draws the benchmark results (results/results.csv) as two SVG charts, with no library:
//   results/plot-n.svg  time against n  (sweep A), log-log, with the expected growth drawn dashed
//   results/plot-k.svg  time against k  (sweep B), log-log
import { readFileSync, writeFileSync } from 'node:fs'

type Row = { sweep: string; n: number; k: number; order: string; algo: string; ms: number }

const csv = readFileSync(new URL('../results/results.csv', import.meta.url), 'utf8').trim().split('\n').slice(1)
const rows: Row[] = csv.map((line) => {
  const [sweep, n, k, order, algo, ms] = line.split(',')
  return { sweep, n: +n, k: +k, order, algo: algo.replace(/"/g, ''), ms: +ms }
})

const SORT = 'merge sort + first k'
const HEAP = 'bounded min-heap'
const COLOR = { [SORT]: '#d9480f', [HEAP]: '#1971c2', expected: '#868e96' }

type Series = { name: string; color: string; dash?: string; points: [number, number][] }

function chart(file: string, title: string, xLabel: string, series: Series[]) {
  const W = 760, H = 460, L = 78, R = 24, T = 52, B = 62
  const xs = series.flatMap((s) => s.points.map((p) => p[0]))
  const ys = series.flatMap((s) => s.points.map((p) => p[1]))
  const x0 = Math.floor(Math.log10(Math.min(...xs))), x1 = Math.ceil(Math.log10(Math.max(...xs)))
  const y0 = Math.floor(Math.log10(Math.min(...ys))), y1 = Math.ceil(Math.log10(Math.max(...ys)))
  const px = (x: number) => L + ((Math.log10(x) - x0) / (x1 - x0)) * (W - L - R)
  const py = (y: number) => H - B - ((Math.log10(y) - y0) / (y1 - y0)) * (H - T - B)
  const pow = (e: number) => (e < 0 ? `0.${'0'.repeat(-e - 1)}1` : String(10 ** e))
  const out: string[] = []
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif" font-size="12">`)
  out.push(`<rect width="${W}" height="${H}" fill="#fff"/>`)
  out.push(`<text x="${W / 2}" y="26" text-anchor="middle" font-size="15" font-weight="bold">${title}</text>`)
  for (let e = x0; e <= x1; e++) {
    out.push(`<line x1="${px(10 ** e)}" y1="${T}" x2="${px(10 ** e)}" y2="${H - B}" stroke="#e9ecef"/>`)
    out.push(`<text x="${px(10 ** e)}" y="${H - B + 18}" text-anchor="middle">${(10 ** e).toLocaleString('en-US')}</text>`)
  }
  for (let e = y0; e <= y1; e++) {
    out.push(`<line x1="${L}" y1="${py(10 ** e)}" x2="${W - R}" y2="${py(10 ** e)}" stroke="#e9ecef"/>`)
    out.push(`<text x="${L - 8}" y="${py(10 ** e) + 4}" text-anchor="end">${pow(e)}</text>`)
  }
  out.push(`<rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="none" stroke="#868e96"/>`)
  out.push(`<text x="${(L + W - R) / 2}" y="${H - 16}" text-anchor="middle">${xLabel}</text>`)
  out.push(`<text transform="translate(18 ${(T + H - B) / 2}) rotate(-90)" text-anchor="middle">median time, ms (log scale)</text>`)
  for (const s of series) {
    const d = s.points.map(([x, y], i) => `${i ? 'L' : 'M'}${px(x).toFixed(1)} ${py(y).toFixed(1)}`).join(' ')
    out.push(`<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''}/>`)
    if (!s.dash) for (const [x, y] of s.points) out.push(`<circle cx="${px(x).toFixed(1)}" cy="${py(y).toFixed(1)}" r="3.6" fill="${s.color}"/>`)
  }
  let ly = T + 18
  for (const s of series) {
    out.push(`<line x1="${L + 14}" y1="${ly - 4}" x2="${L + 44}" y2="${ly - 4}" stroke="${s.color}" stroke-width="2.2" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''}/>`)
    out.push(`<text x="${L + 52}" y="${ly}">${s.name}</text>`)
    ly += 18
  }
  out.push('</svg>')
  writeFileSync(new URL(`../results/${file}`, import.meta.url), out.join('\n'))
  console.log('written results/' + file)
}

// A: time against n at k = 30, random scores.
const A = rows.filter((r) => r.sweep === 'A')
const pts = (algo: string, rs: Row[], key: 'n' | 'k'): [number, number][] =>
  rs.filter((r) => r.algo === algo).map((r) => [r[key], r.ms] as [number, number]).sort((a, b) => a[0] - b[0])
const sortA = pts(SORT, A, 'n')
const heapA = pts(HEAP, A, 'n')
// The expected growth, scaled to the first measured point of each curve: n log n for the sort, n log k for the heap.
const growth = (first: [number, number], f: (n: number) => number): [number, number][] =>
  sortA.map(([n]) => [n, (first[1] * f(n)) / f(first[0])] as [number, number])
chart('plot-n.svg', 'Best 30 of n scores: time against n', 'n, number of scores', [
  { name: 'merge sort + first 30 (measured)', color: COLOR[SORT], points: sortA },
  { name: 'expected shape n log n', color: COLOR.expected, dash: '6 5', points: growth(sortA[0], (n) => n * Math.log2(n)) },
  { name: 'bounded min-heap (measured)', color: COLOR[HEAP], points: heapA },
  { name: 'expected shape n log k', color: COLOR.expected, dash: '2 4', points: growth(heapA[0], (n) => n * Math.log2(30)) },
])

// B: time against k at n = 100,000.
const B = rows.filter((r) => r.sweep === 'B')
chart('plot-k.svg', 'Best k of 100,000 scores: time against k', 'k, number of items kept', [
  { name: 'merge sort + first k', color: COLOR[SORT], points: pts(SORT, B, 'k') },
  { name: 'bounded min-heap', color: COLOR[HEAP], points: pts(HEAP, B, 'k') },
])
