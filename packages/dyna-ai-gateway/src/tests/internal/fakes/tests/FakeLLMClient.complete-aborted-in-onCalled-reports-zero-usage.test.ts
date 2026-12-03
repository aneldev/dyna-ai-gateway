import {
  EFinishReason,
  ETraceKind,
} from "../../../..";

import {makeAccountedFakeLLMClient} from "./utils/accountedFakeLLMClient";

/** As the LLMClient: a call the caller aborted is never returned, even with no scripted delay, and its approved check is settled with zero usage. */
test("complete aborted in onCalled without a delay rejects with the reason and reports zero usage", async () => {
  const {
    llmClient, usageAdapter,
  } = makeAccountedFakeLLMClient();
  const controller = new AbortController();
  llmClient.enqueueComplete({
    modelId: "model-a",
    text: "partial",
    toolCalls: [],
    finishReason: EFinishReason.STOP,
    usage: {
      inputTokens: 10,
      outputTokens: 2,
    },
    latencyMs: 5,
    traceId: "trace-1",
  }, ETraceKind.CHAT, {onCalled: () => controller.abort(new Error("stopped by the user"))});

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
    abortSignal: controller.signal,
  })).rejects.toThrow("stopped by the user");

  expect(usageAdapter.addUsageCalls.map(call => call.usage)).toEqual([{
    inputTokens: 0,
    outputTokens: 0,
  }]);
});
