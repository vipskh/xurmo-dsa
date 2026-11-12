# xurmo-dsa: the best k of n scores, by sorting everything or with a heap

The comparison announced in the DSA final-project proposal (Xurmo: feed merging, photo search and the category tree).

**The task.** Xurmo's photo search gives every stored photo a similarity score to the buyer's photo and shows the best 30 listings.

1. **Sort everything** (what the site does today, `lib/visual-search.ts`, `findSimilar`): sort all n scores, keep the first k. Time O(n log n), extra space O(n). Here the sort is our own merge sort (`src/mergeSort.ts`).
2. **Bounded min-heap** (`src/minHeap.ts`): one pass, a heap of size k whose root is the worst of the k kept; an item gets in only by beating the root. Time O(n log k) in the worst case, extra space O(k).

Both are our own code, so the comparison measures the two algorithms (n log n against n log k) and not differences between libraries; the built-in sort that the site uses today is timed too, for reference (see "Where the time goes in a whole search"). Ties are broken by the lower id, so both always give the same answer.

## Run

Node 24 runs the TypeScript directly; nothing to install.

```
npm test         # 11 tests: hand-worked example, edge cases, 1,000 random inputs
npm run bench    # the timings, about 2 minutes, writes results/results.csv
node src/plot.ts # results/plot-n.svg and results/plot-k.svg
```

## Tests (`test/topk.test.ts`)

* 10 photos worked out by hand: the best 3 are ids 1, 5, 3 (ids 1 and 5 tie at 0.91).
* Edge cases: empty list, k = 0 and a negative k, k larger than n, k = n, all scores equal, the same listing twice, scores of 0, 1 and negative values, ascending and descending input.
* 1,000 random inputs (a third of them with many ties): heap, sort and the reference (the language's sort with the same order) agree.
* The merge sort alone on 200 random arrays of up to 5,000 items; it leaves its input alone.
* The heap never holds more than k items and its root is the worst of them.
* The benchmark also compares the two answers on the first repeat of every case.

## Results

Median of 20 repeats per case, same input for both. Node 24.14, one machine. Scores are random numbers, not real photo vectors: this times only the selection step (the cosine scoring, O(n·d), is the same in both and is not included).

**A. Time against n (k = 30, random scores)**

| n | merge sort + first 30 | bounded min-heap | sort / heap |
|---:|---:|---:|---:|
| 1,000 | 0.32 ms | 0.07 ms | 4.3x |
| 10,000 | 5.92 ms | 0.12 ms | 48.8x |
| 100,000 | 75.9 ms | 1.15 ms | 65.9x |
| 1,000,000 | 877.6 ms | 9.79 ms | 89.6x |

**B. Time against k (n = 100,000, random scores)**

| k | merge sort + first k | bounded min-heap | sort / heap |
|---:|---:|---:|---:|
| 1 | 61.5 ms | 0.88 ms | 70.1x |
| 10 | 64.1 ms | 1.15 ms | 55.7x |
| 30 | 108.1 ms | 1.19 ms | 91.3x |
| 100 | 63.1 ms | 1.17 ms | 54.0x |
| 1,000 | 50.1 ms | 1.74 ms | 28.7x |
| 10,000 | 46.8 ms | 12.5 ms | 3.7x |
| 100,000 (k = n) | 50.4 ms | 80.3 ms | **0.6x (the heap loses)** |

**C. Input order (k = 30)**

| n | order | merge sort + first 30 | bounded min-heap | sort / heap |
|---:|---|---:|---:|---:|
| 100,000 | ascending (the heap's worst case) | 19.9 ms | 7.89 ms | 2.5x |
| 100,000 | descending (its best case) | 27.4 ms | 1.09 ms | 25.2x |
| 1,000,000 | ascending | 286.0 ms | 63.9 ms | 4.5x |
| 1,000,000 | descending | 304.0 ms | 10.5 ms | 29.1x |

Charts: `results/plot-n.svg`, `results/plot-k.svg` (the data: `results/results.csv`).

## What the numbers say

* **The expected result came out.** For small k the heap is 50 to 90 times faster once n is 10,000 or more, and the gap grows with n: at 1,000,000 scores, 9.8 ms against 877.6 ms.
* **Sort: n log n.** Ten times more data costs about 12 times more time (5.9 -> 75.9 -> 877.6 ms), the shape of n log n.
* **Heap on random data: closer to linear than to n log k.** Time grows about 10 times for 10 times more data (1.15 -> 9.79 ms). The reason: on random data only about k·ln(n/k) items ever beat the root (about 310 of 1,000,000 are expected here; we did not count them), so almost every item costs one comparison with the root. The bound O(n log k) is the worst case, and sweep C shows it: when every item beats the root (ascending input), the same heap takes 63.9 ms instead of 9.8 ms on random data, 6.5 times longer.
* **The heap is not always better.** When k grows towards n the heap's advantage disappears: at k = 10,000 it is still 3.7 times faster, but at k = n = 100,000 it is slower than sorting (80.3 ms against 50.4 ms), because it does about n log n work with a larger constant. For the photo search (k = 30) this does not matter.
* **Sort is faster on ordered input** (19.9 ms ascending against 75.9 ms random at n = 100,000): all its comparisons go the same way, so the processor predicts them. The algorithm is O(n log n) in both; the constant is not.

## Caveats

* **Noise.** Timings vary from run to run: the sort at n = 100,000, k = 30 took 75.9 ms in sweep A and 108.1 ms in sweep B (different data and a different state of the memory collector); the k = 30 point of sweep B is visibly an outlier on `plot-k.svg`. Do not read small differences into these numbers. The conclusions above (a factor of 50 or more at small k, the heap losing at k = n) are far larger than this noise.
* One machine, one JavaScript engine (V8). Another language or a typed-array version would give other constants but the same shape.
* Random scores. Real photo similarities are not uniformly random, but the selection cost depends on the order of the scores, which sweep C covers at both extremes.

## Where the time goes in a whole search (`src/pipeline.ts`)

The comparison above times only the selection step. To see how much it matters for the real photo search (`lib/visual-search.ts`, `findSimilar`), `npm run pipeline` times all three steps of one search at n ads: decode the stored fingerprints (base64 text to Int8Array, done on **every** search), score each ad against the buyer's photo (a cosine of 384 numbers, the ad's closest photo), and select the best 60. The decode and score functions are copies of `lib/photo-core.ts`. Random unit vectors, 3 photos per ad (an assumption), no similarity threshold (every ad reaches the selection: its worst case). Median of 5 repeats.

| ads (vectors) | decode | score | select: built-in sort | select: our merge sort | select: our heap | selection's share of a search |
|---:|---:|---:|---:|---:|---:|---:|
| 1,000 (3,000) | 20.3 ms | 31.5 ms | 0.93 ms | 0.64 ms | 0.46 ms | 1.8 % |
| 10,000 (30,000) | 152.2 ms | 45.8 ms | 9.41 ms | 6.43 ms | 0.60 ms | 4.5 % |
| 100,000 (300,000) | 1,389.5 ms | 364.3 ms | 89.4 ms | 56.1 ms | 0.93 ms | 4.8 % |

What it says:

* **The heap fixes a small part of a search.** At 100,000 ads the selection is about 5 % of the time; the heap would save about 88 ms of about 1.84 s. At the site's size today (9 active ads) it saves nothing anyone could notice.
* **Decoding is the big cost** (about 75 %): every search turns every stored fingerprint from base64 back into numbers. Decoding once and keeping the result would remove it from every later search. That is a larger win than the heap, and it is also a data-structure topic (a cache: memory traded for time). It is not built.
* **The built-in sort is not faster than our merge sort here** (89.4 ms against 56.1 ms at 100,000): the built-in one calls a comparison function for every pair, and ours does not go through a callback. So "our own sort" is not a handicap in the comparison above.
* Caveats: random data, an assumed 3 photos per ad, Node on a PC. A phone is several times slower, and the model that turns the buyer's photo into numbers (not measured here) also takes time before any of this starts.
