// The comparison of the proposal (section 3): pick the best k of n scores by
//   (1) sorting ALL n scores with our merge sort and cutting the first k, and
//   (2) one pass with our bounded min-heap of size k.
// Every size is repeated REPEATS times on the same input; the MEDIAN time is kept (the minimum and maximum too).
// The two answers are compared on the first repeat of every case, so a wrong fast answer cannot pass.
//
// Sweep A: n = 1,000 .. 1,000,000 at k = 30, random scores        (how time grows with n)
// Sweep B: k = 1 .. 100,000 at n = 100,000, random scores         (when does the heap stop paying off?)
// Sweep C: ascending / descending scores at k = 30                (the heap's worst and best case)
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { ascendingScores, descendingScores, randomScores } from './generate.ts'
import { topKByHeap, topKBySorting } from './topk.ts'
import type { Scored } from './types.ts'

const REPEATS = 20

type Row = { sweep: string; n: number; k: number; order: string; algo: string; medianMs: number; minMs: number; maxMs: number; repeats: number }
const rows: Row[] = []

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

function time<T>(fn: () => T): [number, T] {
  const t0 = performance.now()
  const out = fn()
  return [performance.now() - t0, out]
}

function runCase(sweep: string, n: number, k: number, order: string, items: Scored[]) {
  const sortMs: number[] = []
  const heapMs: number[] = []
  for (let r = 0; r < REPEATS; r++) {
    // Alternate who goes first, so neither one always runs on a freshly collected or a freshly dirtied heap.
    const sortFirst = r % 2 === 0
    let a: Scored[] | undefined
    let b: Scored[] | undefined
    for (const which of sortFirst ? (['sort', 'heap'] as const) : (['heap', 'sort'] as const)) {
      if (which === 'sort') {
        const [ms, out] = time(() => topKBySorting(items, k))
        sortMs.push(ms)
        a = out
      } else {
        const [ms, out] = time(() => topKByHeap(items, k))
        heapMs.push(ms)
        b = out
      }
    }
    if (r === 0) assert.deepEqual(b, a, `the two answers differ (n=${n}, k=${k}, ${order})`)
  }
  for (const [algo, ms] of [['merge sort + first k', sortMs], ['bounded min-heap', heapMs]] as const) {
    rows.push({ sweep, n, k, order, algo, medianMs: median(ms), minMs: Math.min(...ms), maxMs: Math.max(...ms), repeats: REPEATS })
  }
  const s = median(sortMs)
  const h = median(heapMs)
  console.log(
    `${sweep} n=${String(n).padStart(7)} k=${String(k).padStart(6)} ${order.padEnd(10)} sort ${s.toFixed(3).padStart(10)} ms   heap ${h.toFixed(3).padStart(9)} ms   sort/heap = ${(s / h).toFixed(1)}x`,
  )
}

// Warm-up: let the engine compile both functions before anything is timed.
for (let i = 0; i < 8; i++) {
  const w = randomScores(20_000, 100 + i)
  topKBySorting(w, 30)
  topKByHeap(w, 30)
}

console.log(`median of ${REPEATS} repeats per case\n`)

console.log('Sweep A: time against n (k = 30, random scores)')
for (const n of [1_000, 10_000, 100_000, 1_000_000]) runCase('A', n, 30, 'random', randomScores(n, 1))

console.log('\nSweep B: time against k (n = 100,000, random scores)')
const base = randomScores(100_000, 2)
for (const k of [1, 10, 30, 100, 1_000, 10_000, 100_000]) runCase('B', 100_000, k, 'random', base)

console.log('\nSweep C: input order (k = 30)')
for (const n of [100_000, 1_000_000]) {
  runCase('C', n, 30, 'ascending', ascendingScores(n))
  runCase('C', n, 30, 'descending', descendingScores(n))
}

mkdirSync(new URL('../results/', import.meta.url), { recursive: true })
const header = 'sweep,n,k,order,algorithm,median_ms,min_ms,max_ms,repeats'
const csv = [header, ...rows.map((r) => [r.sweep, r.n, r.k, r.order, `"${r.algo}"`, r.medianMs.toFixed(4), r.minMs.toFixed(4), r.maxMs.toFixed(4), r.repeats].join(','))].join('\n')
writeFileSync(new URL('../results/results.csv', import.meta.url), csv + '\n')
console.log(`\nwritten results/results.csv (${rows.length} rows)`)
