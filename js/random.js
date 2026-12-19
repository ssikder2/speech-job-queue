// A tiny seeded random number generator, so that each run can be replayed.
// The same seed always gives the same failures, which makes stepping through
// a run predictable. It is the classic "multiply and take the remainder" method.
window.Clipline = window.Clipline || {};

window.Clipline.createRandom = function createRandom(seed) {
  const MODULUS = 2147483647;
  let state = Math.abs(Math.floor(seed)) % MODULUS;
  if (state === 0) state = 1;

  // Returns a number from 0 (inclusive) up to 1 (exclusive).
  return function nextRandom() {
    state = (state * 16807) % MODULUS;
    return (state - 1) / (MODULUS - 1);
  };
};
