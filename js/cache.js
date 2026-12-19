// Dedupe cache: if someone asks for the same text in the same voice again,
// we can hand back the audio we already made instead of running the model.
window.Clipline = window.Clipline || {};

window.Clipline.createCache = function createCache() {
  const entries = new Map(); // cache key -> { jobId }
  const stats = { hits: 0, misses: 0, creditsSaved: 0 };

  // The key is the voice plus the text, cleaned up so that small differences
  // in spacing or capital letters still count as the same request.
  function keyFor(voiceId, text) {
    const cleanText = text.trim().toLowerCase().split(/\s+/).join(" ");
    return voiceId + "|" + cleanText;
  }

  // Looks up a key and updates the hit/miss counters.
  // Returns the cached entry, or null when there is nothing stored.
  function lookup(key, chars) {
    const entry = entries.get(key);
    if (entry) {
      stats.hits += 1;
      stats.creditsSaved += chars;
      return entry;
    }
    stats.misses += 1;
    return null;
  }

  // Called after a job finishes successfully.
  function store(key, jobId) {
    if (!entries.has(key)) entries.set(key, { jobId: jobId });
  }

  function hitRatePercent() {
    const total = stats.hits + stats.misses;
    return total === 0 ? 0 : Math.round((stats.hits / total) * 100);
  }

  return { keyFor, lookup, store, hitRatePercent, stats, size: () => entries.size };
};
