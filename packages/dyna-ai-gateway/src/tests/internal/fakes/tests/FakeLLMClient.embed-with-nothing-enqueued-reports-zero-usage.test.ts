import {ETraceKind} from "../../../..";

import {makeAccountedFakeLLMClient} from "./utils/accountedFakeLLMClient";

/** An embed with no vectors enqueued gets the setup error, and the approved check is still settled with zero usage. */
test("embed with nothing enqueued throws and reports zero usage for the approved check", async () => {
  const {
    llmClient, usageAdapter,
  } = makeAccountedFakeLLMClient();

  await expect(llmClient.embed({
    modelId: "embedding-a",
    texts: ["abcd"],
    meta: {
      tenantId: "tenant-a",
      kind: ETraceKind.EMBED,
    },
  })).rejects.toThrow("no vectors are enqueued");

  expect([
    usageAdapter.checkCalls.length,
    usageAdapter.addUsageCalls.map(call => [call.traceId === usageAdapter.checkCalls[0]?.traceId, call.usage]),
  ]).toEqual([1, [[true, {
    inputTokens: 0,
    outputTokens: 0,
  }]]]);
});
