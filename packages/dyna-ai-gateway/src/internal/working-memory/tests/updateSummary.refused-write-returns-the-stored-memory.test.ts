import {
  InMemoryPromptTemplateRepository,
  InMemoryThreadRepository,
} from "../../../adapters/in-memory";
import {
  ITurn,
  EPartKind,
  ETurnRole,
} from "../../../contracts";

import {FakeLLMClient} from "../../../tests/internal/fakes/FakeLLMClient";

import {EFinishReason} from "../../llm-client";
import {PromptTemplateStore} from "../../prompt-template-store";
import {ThreadStore} from "../../thread-store";
import {ETraceKind} from "../../trace";
import {TurnBuilder} from "../../turn-builder";

import {IWorkingMemoryState} from "../types";
import {updateSummary} from "../utils/updateSummary";

const makeTurn = (turnId: string): ITurn => ({
  id: turnId,
  role: ETurnRole.USER,
  parts: [
    {
      kind: EPartKind.TEXT,
      text: `Text of ${turnId}`,
    },
  ],
  createdAt: new Date(1_000),
});

/**
 * A reset of the same turn was stored while the summary was being made: the summary's conditional write is refused, and
 * the memory that is stored (the reset) is what comes back, not the summary that was made.
 */
test("updateSummary returns the stored memory when its write is refused by a reset of the same turn", async () => {
  const threadStore = new ThreadStore({repository: new InMemoryThreadRepository()});
  const thread = await threadStore.createThread({
    tenantId: "tenant-a",
    userId: "user-a",
  });
  const threadKey = {
    tenantId: "tenant-a",
    threadId: thread.id,
  };
  const turns = [makeTurn("turn-1"), makeTurn("turn-2")];
  for (const turn of turns) {
    await threadStore.appendTurn({
      ...threadKey,
      turn,
    });
  }
  const reset: IWorkingMemoryState = {
    summary: "",
    facts: {},
    updatedAtTurn: 2,
  };
  await threadStore.setWorkingMemory({
    ...threadKey,
    state: reset,
    onlyIfNewer: false,
  });
  const llmClient = new FakeLLMClient();
  const structured = {
    summary: "The user asks about refunds",
    facts: [],
  };
  llmClient.enqueueComplete({
    modelId: "cheap-model",
    text: JSON.stringify(structured),
    structured,
    toolCalls: [],
    finishReason: EFinishReason.STOP,
    usage: {
      inputTokens: 10,
      outputTokens: 2,
    },
    latencyMs: 1,
    traceId: "trace-1",
  }, ETraceKind.MEMORY_WORKING);

  const returned = await updateSummary({
    deps: {
      llmClient,
      promptTemplateStore: new PromptTemplateStore({repository: new InMemoryPromptTemplateRepository()}),
      threadStore,
      turnBuilder: new TurnBuilder(),
    },
    options: {
      maxSummaryChars: 1_000,
      maxFacts: 10,
    },
    ...threadKey,
    current: {
      summary: "",
      facts: {},
      updatedAtTurn: 0,
    },
    newTurns: turns,
    upToTurn: 2,
    cheapModelId: "cheap-model",
    meta: {
      ...threadKey,
      userId: "user-a",
      kind: ETraceKind.MEMORY_WORKING,
    },
  });

  expect([returned, (await threadStore.getThread(threadKey)).workingMemory]).toEqual([reset, reset]);
});
