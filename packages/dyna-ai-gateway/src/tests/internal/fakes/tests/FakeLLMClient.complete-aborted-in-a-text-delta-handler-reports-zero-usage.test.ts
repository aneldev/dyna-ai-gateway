import {
  EFinishReason,
  ELLMClientEventKind,
  ETraceKind,
} from "../../../..";

import {makeAccountedFakeLLMClient} from "./utils/accountedFakeLLMClient";

/** As the LLMClient, which checks the signal after the stream ends: "stop" pressed on the first token is never returned, and the check is settled with zero usage. */
test("complete aborted by a TEXT_DELTA handler rejects with the reason and reports zero usage", async () => {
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
  });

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
    hooks: {
      onEvent: ({event}): void => {
        if (event.kind === ELLMClientEventKind.TEXT_DELTA) controller.abort(new Error("stopped by the user"));
      },
    },
    abortSignal: controller.signal,
  })).rejects.toThrow("stopped by the user");

  expect(usageAdapter.addUsageCalls.map(call => call.usage)).toEqual([{
    inputTokens: 0,
    outputTokens: 0,
  }]);
});
