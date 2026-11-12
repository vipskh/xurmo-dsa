// One scored listing: the photo search gives every stored photo a similarity score to the buyer's photo.
export type Scored = { id: number; score: number }

/**
 * The order both algorithms use: a higher score is better; equal scores are told apart by the lower
 * id, so the result is the same whichever algorithm made it (ties included). Scores must not be NaN.
 */
export const better = (a: Scored, b: Scored): boolean => a.score > b.score || (a.score === b.score && a.id < b.id)
