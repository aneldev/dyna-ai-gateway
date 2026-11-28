import {makeAccountedFakeLLMClient} from "./utils/accountedFakeLLMClient";
import {
  makeProbe,
  run,
} from "./utils/runFixtures";

/** A run that asks for a step nobody enqueued gets the setup error, and the approved check of that step is still settled with zero usage. */
test("run with no step enqueued throws and reports zero usage for the approved check", async () => {
  const {
    llmClient, usageAdapter,
  } = makeAccountedFakeLLMClient();

  await expect(run(llmClient, makeProbe())).rejects.toThrow("none is enqueued");

  expect([
    usageAdapter.checkCalls.length,
    usageAdapter.addUsageCalls.map(call => [call.traceId === usageAdapter.checkCalls[0]?.traceId, call.usage]),
  ]).toEqual([1, [[true, {
    inputTokens: 0,
    outputTokens: 0,
  }]]]);
});
