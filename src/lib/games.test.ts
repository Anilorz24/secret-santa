import { describe, expect, it } from "vitest";
import { GameVoteError, tallyVotes, validatePicks } from "./games";

describe("validatePicks", () => {
  it("accepts 3 distinct known activities and returns them in list order", () => {
    expect(validatePicks(["high-rope", "quad-bikes", "paintball"])).toEqual(["quad-bikes", "paintball", "high-rope"]);
  });

  it.each([
    ["2 picks", ["quad-bikes", "ziplining"]],
    ["4 picks", ["quad-bikes", "ziplining", "paintball", "high-rope"]],
    ["duplicates", ["quad-bikes", "quad-bikes", "ziplining"]],
    ["an unknown activity", ["quad-bikes", "ziplining", "bowling"]],
    ["not an array", "quad-bikes"],
    ["non-strings", [1, 2, 3]],
    ["nothing", undefined],
  ])("rejects %s", (_label, input) => {
    expect(() => validatePicks(input)).toThrow(GameVoteError);
  });
});

describe("tallyVotes", () => {
  it("counts one vote per pick and orders by votes", () => {
    const { results, voters } = tallyVotes({
      a: ["quad-bikes", "ziplining", "paintball"],
      b: ["quad-bikes", "paintball", "high-rope"],
      c: ["quad-bikes", "target-shooting", "paintball"],
    });
    expect(voters).toBe(3);
    expect(results.map((r) => [r.id, r.votes])).toEqual([
      ["quad-bikes", 3],
      ["paintball", 3],
      ["ziplining", 1],
      ["target-shooting", 1],
      ["high-rope", 1],
    ]);
  });

  it("keeps list order for ties and flags a tie for third place", () => {
    const tally = tallyVotes({ a: ["quad-bikes", "ziplining", "paintball"], b: ["quad-bikes", "target-shooting", "high-rope"] });
    expect(tally.results.slice(0, 3).map((r) => r.id)).toEqual(["quad-bikes", "ziplining", "target-shooting"]);
    expect(tally.tiedForThird).toBe(true);
  });

  it("reports no tie when third place is clear", () => {
    const tally = tallyVotes({
      a: ["quad-bikes", "ziplining", "paintball"],
      b: ["quad-bikes", "ziplining", "paintball"],
      c: ["quad-bikes", "ziplining", "high-rope"],
    });
    expect(tally.results.slice(0, 3).map((r) => r.id)).toEqual(["quad-bikes", "ziplining", "paintball"]);
    expect(tally.tiedForThird).toBe(false);
  });

  it("handles no votes and ignores unknown ids", () => {
    expect(tallyVotes({}).voters).toBe(0);
    expect(tallyVotes({}).tiedForThird).toBe(false);
    const tally = tallyVotes({ a: ["quad-bikes", "bowling", "ziplining"] });
    expect(tally.results.find((r) => r.id === "quad-bikes")?.votes).toBe(1);
    expect(tally.results).toHaveLength(5);
  });
});
