import {ETraceKind} from "../../../..";

import {makeAccountedFakeLLMClient} from "./utils/accountedFakeLLMClient";

/** As the LLMClient: no texts, no model call, so the usage adapter is neither asked nor told. */
test("embed with no texts returns no vectors and asks the usage adapter nothing", async () => {
  const {
    llmClient, usageAdapter,
  } = makeAccountedFakeLLMClient();

  const vectors = await llmClient.embed({
    modelId: "embedding-a",
    texts: [],
    meta: {
      tenantId: "tenant-a",
      kind: ETraceKind.EMBED,
    },
  });

  expect([vectors, usageAdapter.checkCalls.length, usageAdapter.addUsageCalls.length]).toEqual([[], 0, 0]);
});
