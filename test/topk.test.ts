// Correctness of the two ways to pick the best k of n scores, as in the proposal (section 4):
// a hand-worked example, the edge cases, 1,000 random inputs (ties included) and the merge sort alone.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ascendingScores, descendingScores, mulberry32, randomScores, scoresWithTies } from '../src/generate.ts'
import { BoundedMinHeap } from '../src/minHeap.ts'
import { mergeSortBestFirst } from '../src/mergeSort.ts'
import { topKByHeap, topKBySorting } from '../src/topk.ts'
import { better, type Scored } from '../src/types.ts'

/** The reference answer: the language's own sort with the same order, then the first k. */
const reference = (items: Scored[], k: number): Scored[] =>
  items
    .slice()
    .sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0))
    .slice(0, Math.max(0, Math.min(k, items.length)))

const ids = (xs: Scored[]) => xs.map((x) => x.id)
const bothMatch = (items: Scored[], k: number, label: string) => {
  const want = reference(items, k)
  assert.deepEqual(topKBySorting(items, k), want, `sorting: ${label}`)
  assert.deepEqual(topKByHeap(items, k), want, `heap: ${label}`)
}

test('10 photos worked out by hand: the best 3 are ids 1, 5, 3', () => {
  // scores: id0 0.42, id1 0.91, id2 0.13, id3 0.77, id4 0.56, id5 0.91, id6 0.08, id7 0.65, id8 0.33, id9 0.70
  // by hand: highest is 0.91 (twice: ids 1 and 5; the lower id comes first), then 0.77 (id 3).
  const scores = [0.42, 0.91, 0.13, 0.77, 0.56, 0.91, 0.08, 0.65, 0.33, 0.7]
  const items = scores.map((score, id) => ({ id, score }))
  assert.deepEqual(ids(topKBySorting(items, 3)), [1, 5, 3])
  assert.deepEqual(ids(topKByHeap(items, 3)), [1, 5, 3])
})

test('edge: an empty list gives an empty answer', () => {
  assert.deepEqual(topKBySorting([], 5), [])
  assert.deepEqual(topKByHeap([], 5), [])
})

test('edge: k = 0 (and a negative k) gives an empty answer', () => {
  const items = randomScores(20)
  for (const k of [0, -3]) {
    assert.deepEqual(topKBySorting(items, k), [])
    assert.deepEqual(topKByHeap(items, k), [])
  }
})

test('edge: k larger than n, and k equal to n, return everything, best first', () => {
  const items = randomScores(12, 7)
  bothMatch(items, 50, 'k > n')
  bothMatch(items, 12, 'k = n')
  assert.equal(topKByHeap(items, 50).length, 12)
})

test('edge: all scores equal -> the lowest ids, in order', () => {
  const items: Scored[] = Array.from({ length: 40 }, (_, id) => ({ id: 39 - id, score: 0.5 })) // ids arrive backwards
  assert.deepEqual(ids(topKBySorting(items, 5)), [0, 1, 2, 3, 4])
  assert.deepEqual(ids(topKByHeap(items, 5)), [0, 1, 2, 3, 4])
})

test('edge: the same listing twice (equal id and score) is kept as given, in both', () => {
  const items: Scored[] = [
    { id: 4, score: 0.9 },
    { id: 4, score: 0.9 },
    { id: 2, score: 0.1 },
  ]
  bothMatch(items, 2, 'duplicate item')
  assert.deepEqual(ids(topKByHeap(items, 2)), [4, 4])
})

test('edge: scores of 0, 1 and negative values order correctly', () => {
  const items: Scored[] = [-1, 0, 1, 0.5, -0.5, 1, 0].map((score, id) => ({ id, score }))
  bothMatch(items, 4, 'range')
})

test('ordered inputs: ascending and descending, the heap\'s worst and best case', () => {
  bothMatch(ascendingScores(500), 30, 'ascending')
  bothMatch(descendingScores(500), 30, 'descending')
})

test('1,000 random inputs: the heap, the sort and the reference agree (ties included)', () => {
  const rng = mulberry32(2026)
  for (let round = 0; round < 1000; round++) {
    const n = Math.floor(rng() * 200)
    const k = Math.floor(rng() * 250)
    // every third round has many ties
    const items = round % 3 === 0 ? scoresWithTies(n, 1 + Math.floor(rng() * 8), round + 1) : randomScores(n, round + 1)
    bothMatch(items, k, `round ${round} (n=${n}, k=${k})`)
  }
})

test('merge sort alone: equals the reference sort on 200 random arrays up to 5,000 items, and leaves its input alone', () => {
  const rng = mulberry32(99)
  for (let round = 0; round < 200; round++) {
    const n = Math.floor(rng() * 5000)
    const items = round % 2 ? scoresWithTies(n, 20, round + 5) : randomScores(n, round + 5)
    const copy = items.slice()
    assert.deepEqual(mergeSortBestFirst(items), reference(items, n), `round ${round}`)
    assert.deepEqual(items, copy, 'the input was changed')
  }
})

test('the heap never holds more than k items and its root is the worst of them', () => {
  const heap = new BoundedMinHeap(5)
  const items = randomScores(1000, 3)
  for (const x of items) {
    heap.offer(x)
    assert.ok(heap.size <= 5)
  }
  const kept = reference(items, 5)
  assert.deepEqual(heap.peekWorst(), kept[kept.length - 1])
  assert.deepEqual(heap.drainBestFirst(), kept)
  assert.equal(heap.size, 0)
})
