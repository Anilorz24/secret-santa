import { describe, expect, it } from "vitest";
import { DrawError, pickReceiver, type Pairs } from "./draw";
import { COUPLES, FIXED_RECEIVERS, PARTICIPANT_IDS } from "./participants";

const mathRandomInt = (max: number) => Math.floor(Math.random() * max);

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Plain checks (not expect) so 10,000 runs stay fast; throws on the first violation. */
function assertValid(ids: readonly string[], pairs: Pairs) {
  const givers = Object.keys(pairs);
  const receivers = Object.values(pairs);
  if (givers.length !== ids.length || !ids.every((id) => id in pairs)) {
    throw new Error(`Not everyone drew: ${JSON.stringify(pairs)}`);
  }
  if (new Set(receivers).size !== ids.length || !receivers.every((r) => ids.includes(r))) {
    throw new Error(`Someone receives twice or not at all: ${JSON.stringify(pairs)}`);
  }
  for (const [giver, receiver] of Object.entries(pairs)) {
    if (giver === receiver) throw new Error(`${giver} drew themselves`);
  }
}

/** Every fixed giver got their fixed receiver, and nobody else drew a fixed receiver. */
function assertFixed(pairs: Pairs, fixed: Readonly<Record<string, string>>) {
  for (const [giver, receiver] of Object.entries(pairs)) {
    if (giver in fixed) {
      if (receiver !== fixed[giver]) throw new Error(`${giver} should gift ${fixed[giver]}, got ${receiver}`);
    } else if (receiver in fixed) {
      throw new Error(`${giver} drew ${receiver}, who is in a couple`);
    }
  }
}

describe("participant list", () => {
  it("has couples made of real, distinct participants who appear in only one couple", () => {
    const seen = new Set<string>();
    for (const [a, b] of COUPLES) {
      expect(PARTICIPANT_IDS).toContain(a);
      expect(PARTICIPANT_IDS).toContain(b);
      expect(a).not.toBe(b);
      expect(seen.has(a) || seen.has(b)).toBe(false);
      seen.add(a).add(b);
    }
  });

  it("pairs Agatha and Manzi with each other", () => {
    expect(FIXED_RECEIVERS).toEqual({ agatha: "manzi", manzi: "agatha" });
  });

  it("has symmetric fixed matches", () => {
    for (const [giver, receiver] of Object.entries(FIXED_RECEIVERS)) {
      expect(FIXED_RECEIVERS[receiver]).toBe(giver);
    }
  });
});

describe("pickReceiver", () => {
  it("always completes a valid event for the real participant list (10,000 random draw orders)", () => {
    for (let run = 0; run < 10_000; run++) {
      const pairs: Pairs = {};
      for (const giver of shuffle(PARTICIPANT_IDS)) {
        pairs[giver] = pickReceiver(giver, PARTICIPANT_IDS, pairs, mathRandomInt, FIXED_RECEIVERS);
      }
      assertValid(PARTICIPANT_IDS, pairs);
      assertFixed(pairs, FIXED_RECEIVERS);
    }
  }, 60_000); // generous: 10,000 full events can be slow on a busy machine

  it("pairs couples with each other and draws everyone else among themselves", () => {
    const fixed = { a: "b", b: "a" };
    for (let size = 4; size <= 7; size++) {
      const ids = Array.from({ length: size - 2 }, (_, i) => `p${i}`).concat("a", "b");
      for (let run = 0; run < 2_000; run++) {
        const pairs: Pairs = {};
        for (const giver of shuffle(ids)) {
          pairs[giver] = pickReceiver(giver, ids, pairs, mathRandomInt, fixed);
        }
        assertValid(ids, pairs);
        assertFixed(pairs, fixed);
      }
    }
  });

  it("never offers a couple member to someone outside the couple", () => {
    const ids = ["a", "b", "c", "d", "e"];
    const fixed = { a: "b", b: "a" };
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) seen.add(pickReceiver("c", ids, {}, mathRandomInt, fixed));
    expect([...seen].sort()).toEqual(["d", "e"]);
  });

  it("works for small groups too", () => {
    for (let size = 2; size <= 6; size++) {
      const ids = Array.from({ length: size }, (_, i) => `p${i}`);
      for (let run = 0; run < 2_000; run++) {
        const pairs: Pairs = {};
        for (const giver of shuffle(ids)) {
          pairs[giver] = pickReceiver(giver, ids, pairs, mathRandomInt);
        }
        assertValid(ids, pairs);
      }
    }
  });

  it("forces the draw that avoids leaving the last person with themselves", () => {
    // a, b, c remain as givers' targets; x has drawn already.
    // Givers left: a and b. Receivers left: b and c.
    // If a drew c, b would be left with only b. So a must draw b.
    const ids = ["a", "b", "c", "x"];
    const pairs: Pairs = { x: "a", c: "x" };
    for (let i = 0; i < 100; i++) {
      // A random source that always prefers the last option ("c") must still be overridden.
      expect(pickReceiver("a", ids, pairs, (max) => max - 1)).toBe("b");
      expect(pickReceiver("a", ids, pairs, () => 0)).toBe("b");
    }
  });

  it("returns the existing match instead of drawing twice", () => {
    const pairs: Pairs = { a: "b" };
    expect(pickReceiver("a", ["a", "b", "c"], pairs, () => 0)).toBe("b");
  });

  it("never offers self or someone already drawn", () => {
    const ids = ["a", "b", "c", "d", "e"];
    const pairs: Pairs = { b: "c", d: "e" };
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) seen.add(pickReceiver("a", ids, pairs, mathRandomInt));
    expect([...seen].sort()).toEqual(["b", "d"]);
  });

  it("rejects unknown participants", () => {
    expect(() => pickReceiver("zz", ["a", "b"], {}, () => 0)).toThrow(DrawError);
  });
});
