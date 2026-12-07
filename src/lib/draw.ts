/** giverId -> receiverId */
export type Pairs = Record<string, string>;

/** Returns an integer in [0, max). */
export type RandomInt = (max: number) => number;

export class DrawError extends Error {}

/**
 * Picks who `selfId` will gift, given the pairs already drawn.
 *
 * Guarantees, as long as every draw goes through this function:
 *  - nobody draws themselves
 *  - nobody is drawn twice (receives two gifts)
 *  - nobody draws twice (gives two gifts) — an existing pair is returned unchanged
 *  - the event can always be completed: the last person is never left with only themselves
 *
 * Deadlock guard: a stuck state only happens when one giver is left and the one
 * receiver left is that same person. So when exactly two givers remain (self and
 * `other`) and `other` has not been drawn yet, self must draw `other`. In every
 * other state each remaining giver excludes at most one receiver, so a valid
 * completion always exists (Hall's theorem).
 */
export function pickReceiver(
  selfId: string,
  allIds: readonly string[],
  pairs: Pairs,
  randomInt: RandomInt,
): string {
  if (!allIds.includes(selfId)) {
    throw new DrawError(`Unknown participant: ${selfId}`);
  }

  const existing = pairs[selfId];
  if (existing) return existing;

  const received = new Set(Object.values(pairs));
  const remainingGivers = allIds.filter((id) => !(id in pairs));
  const available = allIds.filter((id) => id !== selfId && !received.has(id));

  if (available.length === 0) {
    throw new DrawError("No one is left to draw.");
  }

  if (remainingGivers.length === 2) {
    const other = remainingGivers.find((id) => id !== selfId)!;
    if (available.includes(other)) return other;
  }

  return available[randomInt(available.length)];
}
