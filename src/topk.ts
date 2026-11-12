import { BoundedMinHeap } from './minHeap.ts'
import { mergeSortBestFirst } from './mergeSort.ts'
import type { Scored } from './types.ts'

const clampK = (k: number, n: number) => Math.min(Math.max(0, Math.floor(k)), n)

/**
 * Approach 1, what the photo search does today (lib/visual-search.ts, findSimilar): sort ALL n scores,
 * then keep the first k.   Time O(n log n), extra space O(n).
 */
export function topKBySorting(items: readonly Scored[], k: number): Scored[] {
  return mergeSortBestFirst(items).slice(0, clampK(k, items.length))
}

/**
 * Approach 2: one pass with a bounded min-heap of size k.
 * Time O(n log k) in the worst case (every item beats the root); typically far less, because on random
 * data only about k·ln(n/k) items ever replace the root. Extra space O(k).
 */
export function topKByHeap(items: readonly Scored[], k: number): Scored[] {
  const heap = new BoundedMinHeap(clampK(k, items.length))
  for (let i = 0; i < items.length; i++) heap.offer(items[i])
  return heap.drainBestFirst()
}
