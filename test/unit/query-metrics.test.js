import { createQueryMetrics } from "../../infra/database/query-metrics.js";

class FakeMonotonicClock {
  current = 0;
  now = () => this.current;
}

test("an empty window has no invented average", () => {
  const clock = new FakeMonotonicClock();
  expect(createQueryMetrics(clock.now).snapshot()).toEqual({
    average_duration_ms: null,
    sample_size: 0,
    failed_queries: 0,
    window_size: 100,
  });
});

test("average covers only the last 100 completed attempts", () => {
  const clock = new FakeMonotonicClock();
  const metrics = createQueryMetrics(clock.now);
  metrics.record(1000, true);
  for (let index = 0; index < 100; index++) metrics.record(10, false);
  expect(metrics.snapshot()).toEqual({
    average_duration_ms: 10,
    sample_size: 100,
    failed_queries: 0,
    window_size: 100,
  });
});

test("failed attempts contribute to the observed mean", () => {
  const metrics = createQueryMetrics(new FakeMonotonicClock().now);
  metrics.record(10.123, false);
  metrics.record(20.123, true);
  expect(metrics.snapshot()).toMatchObject({
    average_duration_ms: 15.12,
    sample_size: 2,
    failed_queries: 1,
  });
});
