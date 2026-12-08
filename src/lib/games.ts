export type Game = { id: string; name: string };

/** Team-building activities people can vote for. */
export const GAMES: readonly Game[] = [
  { id: "quad-bikes", name: "Quad bikes" },
  { id: "ziplining", name: "Ziplining" },
  { id: "target-shooting", name: "Target shooting" },
  { id: "paintball", name: "Paintball shooting" },
  { id: "high-rope", name: "High rope course" },
];

/** Everyone ticks exactly this many activities (unranked: one vote each). */
export const PICKS_REQUIRED = 3;

const GAME_IDS = GAMES.map((g) => g.id);

export class GameVoteError extends Error {}

/** Accepts exactly PICKS_REQUIRED distinct, known activity ids; returns them in list order. */
export function validatePicks(input: unknown): string[] {
  if (!Array.isArray(input) || !input.every((x) => typeof x === "string")) {
    throw new GameVoteError(`Please pick ${PICKS_REQUIRED} activities.`);
  }
  const picks = new Set(input as string[]);
  if (picks.size !== input.length) throw new GameVoteError("Each activity can only be picked once.");
  if (![...picks].every((id) => GAME_IDS.includes(id))) throw new GameVoteError("Unknown activity.");
  if (picks.size !== PICKS_REQUIRED) throw new GameVoteError(`Please pick exactly ${PICKS_REQUIRED} activities.`);
  return GAME_IDS.filter((id) => picks.has(id));
}

export type GameResult = Game & { votes: number };

export type Tally = {
  /** All activities, most votes first; ties keep the GAMES order. */
  results: GameResult[];
  /** How many people have voted. */
  voters: number;
  /** True when 3rd and 4th place have the same (non-zero) count, so "top 3" is a tie. */
  tiedForThird: boolean;
};

/** Counts votes per activity. Ignores anything that isn't a known activity id. */
export function tallyVotes(votes: Record<string, readonly string[]>): Tally {
  const counts = new Map(GAME_IDS.map((id) => [id, 0]));
  let voters = 0;
  for (const picks of Object.values(votes)) {
    if (!picks?.length) continue;
    voters++;
    for (const id of new Set(picks)) if (counts.has(id)) counts.set(id, counts.get(id)! + 1);
  }
  const results = GAMES.map((g) => ({ ...g, votes: counts.get(g.id)! })).sort(
    (a, b) => b.votes - a.votes || GAME_IDS.indexOf(a.id) - GAME_IDS.indexOf(b.id),
  );
  const third = results[PICKS_REQUIRED - 1];
  const fourth = results[PICKS_REQUIRED];
  return { results, voters, tiedForThird: !!fourth && third.votes > 0 && third.votes === fourth.votes };
}
