import { UINT32_GOLDEN_RATIO, UINT32_RANGE } from '../constants.ts';

const SPLITMIX32_MIX_1 = 0x21f0aaad;
const SPLITMIX32_MIX_2 = 0x735a2d97;

// SplitMix32-style PRNG adapted from Tommy Ettinger's public-domain example.
// This variant keeps the same mixing constants and applies a JavaScript
// unsigned-state correction discussed by GitHub user oisyn in the same thread.
// Intended for deterministic procedural generation; not cryptographically secure.
// Prefer this inside tight loops after deriving a stable starting seed from
// hashing or another random-access source.
export function createRandom(seed: number) {
  let state = seed >>> 0;

  return (): number => {
    state = (state + UINT32_GOLDEN_RATIO) >>> 0;
    let value = state;
    value ^= value >>> 16;
    value = Math.imul(value, SPLITMIX32_MIX_1);
    value ^= value >>> 15;
    value = Math.imul(value, SPLITMIX32_MIX_2);
    value ^= value >>> 15;
    return (value >>> 0) / UINT32_RANGE;
  };
}
