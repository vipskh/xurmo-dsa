import { better, type Scored } from './types.ts'

/**
 * Merge sort, best first (our own code, so that both approaches of the comparison are written by us
 * and the timings compare the algorithms, not libraries).
 *
 * Divide and conquer: sort the two halves, then merge them. Stable.
 * Time O(n log n) in every case; extra space O(n) (the copy and the auxiliary array).
 * The input is left alone: the sort works on a copy.
 */
export function mergeSortBestFirst(items: readonly Scored[]): Scored[] {
  const a = items.slice()
  const aux = items.slice()
  sort(a, aux, 0, a.length)
  return a
}

// Sorts a[lo, hi). aux is scratch space of the same size.
function sort(a: Scored[], aux: Scored[], lo: number, hi: number): void {
  if (hi - lo < 2) return
  const mid = (lo + hi) >>> 1
  sort(a, aux, lo, mid)
  sort(a, aux, mid, hi)
  merge(a, aux, lo, mid, hi)
}

// Merges the sorted runs a[lo, mid) and a[mid, hi) into a[lo, hi).
function merge(a: Scored[], aux: Scored[], lo: number, mid: number, hi: number): void {
  for (let t = lo; t < hi; t++) aux[t] = a[t]
  let i = lo
  let j = mid
  for (let t = lo; t < hi; t++) {
    if (i >= mid) a[t] = aux[j++]
    else if (j >= hi) a[t] = aux[i++]
    // The right run goes first only when it is strictly better: equal items keep their order (stable).
    else if (better(aux[j], aux[i])) a[t] = aux[j++]
    else a[t] = aux[i++]
  }
}
