// Where the time goes in ONE photo search of Xurmo (lib/visual-search.ts, findSimilar), at n ads:
//   1. decode   every ad's stored fingerprints (base64 text -> Int8Array), done on every search
//   2. score    each ad against the buyer's photo: its closest photo, a cosine of 384 numbers
//   3. select   the best 60 (the site asks for twice the 30 it shows):
//                 a) the language's own sort + slice (what the site does today)
//                 b) our merge sort + slice
//                 c) our bounded min-heap
// The functions of steps 1 and 2 are copies of lib/photo-core.ts (encodeVec, decodeVec, score, splitVecs, bestScore).
// The data is random unit vectors, 3 photos per ad (an assumption: real ads have between 1 and 10 photos).
// Every ad is kept in the selection (no similarity threshold): the worst case for the selection step.
import { mkdirSync, writeFileSync } from 'node:fs'
import { mulberry32 } from './generate.ts'
import { mergeSortBestFirst } from './mergeSort.ts'
import { topKByHeap } from './topk.ts'
import type { Scored } from './types.ts'

const DIMS = 384
const PHOTOS = 3
const KEEP = 60
const REPEATS = 5

// ── copies of lib/photo-core.ts ──
function encodeVec(v: Float32Array): string {
  let s = ''
  for (const x of v) s += String.fromCharCode(Math.max(-127, Math.min(127, Math.round(x * 127))) & 0xff)
  return btoa(s)
}
function decodeVec(s: string): Int8Array | null {
  if (!s) return null
  let bin: string
  try {
    bin = atob(s)
  } catch {
    return null
  }
  if (bin.length !== DIMS) return null
  const out = new Int8Array(DIMS)
  for (let i = 0; i < DIMS; i++) out[i] = (bin.charCodeAt(i) << 24) >> 24
  return out
}
const score = (q: Float32Array, stored: Int8Array): number => {
  let s = 0
  for (let i = 0; i < stored.length; i++) s += q[i] * stored[i]
  return s / 127
}
const splitVecs = (s: string): Int8Array[] => s.split(' ').map(decodeVec).filter((v): v is Int8Array => !!v)
const bestScore = (q: Float32Array, vecs: Int8Array[]) => vecs.reduce((best, v) => Math.max(best, score(q, v)), -1)

// ── data ──
const rng = mulberry32(7)
function unitVector(): Float32Array {
  const v = new Float32Array(DIMS)
  let n = 0
  for (let i = 0; i < DIMS; i++) {
    // Box-Muller: a normally distributed component
    v[i] = Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng())
    n += v[i] * v[i]
  }
  n = Math.sqrt(n)
  for (let i = 0; i < DIMS; i++) v[i] /= n
  return v
}
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1]
const time = <T>(fn: () => T): [number, T] => {
  const t0 = performance.now()
  const out = fn()
  return [performance.now() - t0, out]
}

type Out = { n: number; vectors: number; decode: number; score: number; nativeSort: number; ownSort: number; heap: number }
const results: Out[] = []
const q = unitVector()

for (const n of [1_000, 10_000, 100_000]) {
  // The store as the phone keeps it: one text per ad, the fingerprints joined by spaces.
  const stored: string[] = []
  for (let i = 0; i < n; i++) stored.push(Array.from({ length: PHOTOS }, () => encodeVec(unitVector())).join(' '))

  const dec: number[] = [], sco: number[] = [], nat: number[] = [], own: number[] = [], hep: number[] = []
  for (let r = 0; r < REPEATS; r++) {
    const [tDecode, ads] = time(() => stored.map((s) => splitVecs(s)))
    const [tScore, scored] = time(() => ads.map((vecs, id): Scored => ({ id, score: bestScore(q, vecs) })))
    const [tNative] = time(() => [...scored].sort((a, b) => b.score - a.score).slice(0, KEEP))
    const [tOwn] = time(() => mergeSortBestFirst(scored).slice(0, KEEP))
    const [tHeap] = time(() => topKByHeap(scored, KEEP))
    dec.push(tDecode), sco.push(tScore), nat.push(tNative), own.push(tOwn), hep.push(tHeap)
  }
  const row = { n, vectors: n * PHOTOS, decode: median(dec), score: median(sco), nativeSort: median(nat), ownSort: median(own), heap: median(hep) }
  results.push(row)
  const total = row.decode + row.score + row.nativeSort
  console.log(
    `n=${String(n).padStart(7)} ads (${String(row.vectors).padStart(7)} vectors)  decode ${row.decode.toFixed(1).padStart(8)} ms   score ${row.score.toFixed(1).padStart(7)} ms   ` +
      `select: native sort ${row.nativeSort.toFixed(2).padStart(7)} ms | own merge sort ${row.ownSort.toFixed(2).padStart(7)} ms | heap ${row.heap.toFixed(2).padStart(6)} ms   ` +
      `-> selection is ${((100 * row.nativeSort) / total).toFixed(1)}% of a search with the native sort`,
  )
}

mkdirSync(new URL('../results/', import.meta.url), { recursive: true })
const csv = ['n_ads,vectors,decode_ms,score_ms,native_sort_ms,own_merge_sort_ms,heap_ms', ...results.map((r) => [r.n, r.vectors, r.decode, r.score, r.nativeSort, r.ownSort, r.heap].map((x) => (typeof x === 'number' && !Number.isInteger(x) ? x.toFixed(3) : x)).join(','))].join('\n')
writeFileSync(new URL('../results/pipeline.csv', import.meta.url), csv + '\n')
console.log('\nwritten results/pipeline.csv')
