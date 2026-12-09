const windowSize = 100;

/** Keep bounded, process-local query latency samples.
 * @example const metrics = createQueryMetrics(() => performance.now()); metrics.record(12, false);
 * @param {() => number} now
 * @returns {import('./types.js').QueryMetrics}
 */
export function createQueryMetrics(now) {
  const samples = [];
  let nextIndex = 0;
  let durationSum = 0;
  let failedCount = 0;
  return {
    now,
    record(durationMs, failed) {
      const sample = { durationMs: Math.max(0, durationMs), failed };
      const previous = samples[nextIndex];
      if (previous) {
        durationSum -= previous.durationMs;
        if (previous.failed) failedCount--;
      }
      samples[nextIndex] = sample;
      durationSum += sample.durationMs;
      if (failed) failedCount++;
      nextIndex = (nextIndex + 1) % windowSize;
    },
    snapshot() {
      return {
        average_duration_ms: samples.length
          ? Math.round((durationSum / samples.length) * 100) / 100
          : null,
        sample_size: samples.length,
        failed_queries: failedCount,
        window_size: windowSize,
      };
    },
  };
}
