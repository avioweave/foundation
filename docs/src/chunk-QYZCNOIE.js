import {
  UINT32_GOLDEN_RATIO,
  UINT32_RANGE
} from "./chunk-T74KNEHF.js";

// src/prng/core.ts
var SPLITMIX32_MIX_1 = 569420461;
var SPLITMIX32_MIX_2 = 1935289751;
function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = state + UINT32_GOLDEN_RATIO >>> 0;
    let value = state;
    value ^= value >>> 16;
    value = Math.imul(value, SPLITMIX32_MIX_1);
    value ^= value >>> 15;
    value = Math.imul(value, SPLITMIX32_MIX_2);
    value ^= value >>> 15;
    return (value >>> 0) / UINT32_RANGE;
  };
}

export {
  createRandom
};
