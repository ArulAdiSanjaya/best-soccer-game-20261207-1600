// KAMPUNG KICKOFF — rng.js
// One job: a small seeded random generator, so a screenshot preset can
// replay the exact same crowd, kickoff and bounce every time.

/** Mulberry32: a tiny deterministic generator. `seed` is any integer. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Roll a number in [min, max) from a generator. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of an array from a generator. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
