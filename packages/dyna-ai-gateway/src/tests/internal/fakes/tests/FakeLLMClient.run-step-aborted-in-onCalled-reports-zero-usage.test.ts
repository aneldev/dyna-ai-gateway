import {
  ERunOutcomeStatus,
  ETraceKind,
} from "../../../..";

import {makeAccountedFakeLLMClient} from "./utils/accountedFakeLLMClient";
import {
  makeProbe,
  request,
} from "./utils/runFixtures";

/** As the LLMClient: a step the caller aborted is never returned, even with no scripted delay; the loop ends ABORTED and the step's approved check is settled with zero usage. */
test("a run step aborted in onCalled without a delay ends the run ABORTED and reports zero usage", async () => {
  const {
    llmClient, usageAdapter,
  } = makeAccountedFakeLLMClient();
  const controller = new AbortController();
  llmClient.enqueueRunStep({
    text: "partial",
    usage: {
      inputTokens: 10,
      outputTokens: 2,
    },
    onCalled: () => controller.abort(new Error("stopped by the user")),
  });

  const outcome = await llmClient.run({
    request,
    meta: {
      tenantId: "tenant-a",
      kind: ETraceKind.RUN_STEP,
    },
    tools: [],
    hooks: makeProbe().hooks,
    limits: {maxSteps: 10},
    abortSignal: controller.signal,
  });

  expect([outcome.status, usageAdapter.addUsageCalls.map(call => call.usage)]).toEqual([ERunOutcomeStatus.ABORTED, [{
    inputTokens: 0,
    outputTokens: 0,
  }]]);
});
