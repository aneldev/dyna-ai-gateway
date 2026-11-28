import {ETraceKind} from "../../../..";

import {makeAccountedFakeLLMClient} from "./utils/accountedFakeLLMClient";

/** A test that forgot to enqueue a result gets the setup error, and the approved check is still settled with zero usage. */
test("complete with nothing enqueued throws and reports zero usage for the approved check", async () => {
  const {
    llmClient, usageAdapter,
  } = makeAccountedFakeLLMClient();

  await expect(llmClient.complete({
    request: {
      modelId: "model-a",
      system: [{text: "You are a test"}],
      messages: [],
      maxOutputTokens: 500,
    },
    meta: {
      tenantId: "tenant-a",
      kind: ETraceKind.CHAT,
    },
  })).rejects.toThrow("no result is enqueued");

  expect([
    usageAdapter.checkCalls.length,
    usageAdapter.addUsageCalls.map(call => [call.traceId === usageAdapter.checkCalls[0]?.traceId, call.usage]),
  ]).toEqual([1, [[true, {
    inputTokens: 0,
    outputTokens: 0,
  }]]]);
});
