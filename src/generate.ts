import type { Scored } from './types.ts'

/** A small seeded random generator (mulberry32): the same seed always gives the same data, so every run can be repeated. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** n random scores in [0, 1), ids 0..n-1: like the similarity of n photos to a buyer's photo. */
export function randomScores(n: number, seed = 1): Scored[] {
  const rng = mulberry32(seed)
  const out: Scored[] = []
  for (let i = 0; i < n; i++) out.push({ id: i, score: rng() })
  return out
}

/** Scores that only go up: every item beats the heap's root, the heap's worst case. */
export function ascendingScores(n: number): Scored[] {
  const out: Scored[] = []
  for (let i = 0; i < n; i++) out.push({ id: i, score: i / n })
  return out
}

/** Scores that only go down: after the first k, nothing beats the root, the heap's best case. */
export function descendingScores(n: number): Scored[] {
  const out: Scored[] = []
  for (let i = 0; i < n; i++) out.push({ id: i, score: 1 - i / n })
  return out
}

/** Scores drawn from only `distinct` different values, so many items tie. */
export function scoresWithTies(n: number, distinct: number, seed = 1): Scored[] {
  const rng = mulberry32(seed)
  const out: Scored[] = []
  for (let i = 0; i < n; i++) out.push({ id: i, score: Math.floor(rng() * distinct) / distinct })
  return out
}
