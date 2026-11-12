import { better, type Scored } from './types.ts'

/**
 * A bounded min-heap that keeps the k best items seen so far (our own code).
 *
 * It is a binary heap in an array whose ROOT is the WORST of the kept items: a newcomer has to beat
 * the root to get in, and then replaces it. Offering one item costs O(log k); the heap holds at most
 * k items, so the extra space is O(k).
 */
export class BoundedMinHeap {
  readonly k: number
  private a: Scored[] = []

  constructor(k: number) {
    this.k = Math.max(0, Math.floor(k))
  }

  get size(): number {
    return this.a.length
  }

  /** The worst of the kept items (the one a newcomer must beat), or undefined if empty. */
  peekWorst(): Scored | undefined {
    return this.a[0]
  }

  /** Considers one item: kept if the heap is not full, or if it beats the worst kept item. O(log k). */
  offer(x: Scored): void {
    if (this.k === 0) return
    if (this.a.length < this.k) {
      this.a.push(x)
      this.up(this.a.length - 1)
    } else if (better(x, this.a[0])) {
      this.a[0] = x
      this.down(0)
    }
  }

  /** The kept items, best first. Empties the heap. O(k log k): the worst comes out first, so fill from the back. */
  drainBestFirst(): Scored[] {
    const out: Scored[] = new Array(this.a.length)
    for (let i = out.length - 1; i >= 0; i--) out[i] = this.popWorst()
    return out
  }

  private popWorst(): Scored {
    const top = this.a[0]
    const last = this.a.pop()!
    if (this.a.length > 0) {
      this.a[0] = last
      this.down(0)
    }
    return top
  }

  // Moves a[i] up while its parent is better than it (the worse item belongs nearer the root).
  private up(i: number): void {
    const x = this.a[i]
    while (i > 0) {
      const p = (i - 1) >>> 1
      if (!better(this.a[p], x)) break
      this.a[i] = this.a[p]
      i = p
    }
    this.a[i] = x
  }

  // Moves a[i] down while a child is worse than it.
  private down(i: number): void {
    const n = this.a.length
    const x = this.a[i]
    for (;;) {
      let c = 2 * i + 1
      if (c >= n) break
      // the worse of the two children
      if (c + 1 < n && better(this.a[c], this.a[c + 1])) c++
      if (!better(x, this.a[c])) break
      this.a[i] = this.a[c]
      i = c
    }
    this.a[i] = x
  }
}
