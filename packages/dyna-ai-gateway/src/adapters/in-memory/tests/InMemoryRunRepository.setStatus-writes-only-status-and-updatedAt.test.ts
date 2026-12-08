import {EPartKind} from "../../../contracts";
import {EPauseKind} from "../../../internal/human-gate";
import {EMessageRole} from "../../../internal/llm-client";
import {
  IRun,
  ERunStatus,
} from "../../../internal/run-store";

import {InMemoryRunRepository} from "../InMemoryRunRepository";

const pausedRun: IRun = {
  id: "run-1",
  tenantId: "tenant-a",
  threadId: "thread-1",
  userId: "user-a",
  profileId: "profile-1",
  status: ERunStatus.PAUSED,
  request: {
    modelId: "model-a",
    system: [{text: "You are a test"}],
    maxOutputTokens: 500,
  },
  toolNames: ["refund"],
  startTurnCount: 0,
  chunkIds: [],
  templateVersion: 1,
  messages: [],
  pending: [{
    kind: EPauseKind.TOOL_APPROVAL,
    runId: "run-1",
    pauseId: "pause-1",
    callId: "call-1",
    toolCall: {
      kind: EPartKind.TOOL_CALL,
      callId: "call-1",
      toolName: "refund",
      input: {},
    },
    allowed: [],
    expiresAt: new Date(2_000),
  }],
  steps: 1,
  createdAt: new Date(1_000),
  updatedAt: new Date(1_000),
};

/**
 * A status write carries the status and the date only: the messages, the steps and the pending pause another writer
 * stored before it stay as that writer left them.
 */
test("setStatus writes only the status and updatedAt, every other field keeps its stored value", async () => {
  const repository = new InMemoryRunRepository();
  await repository.save({run: pausedRun});
  const written: IRun = {
    ...pausedRun,
    messages: [{
      role: EMessageRole.USER,
      parts: [{
        kind: EPartKind.TEXT,
        text: "Refund 500",
      }],
    }],
    pending: pausedRun.pending?.map(envelope => ({
      ...envelope,
      pauseId: "pause-2",
    })),
    steps: 2,
    updatedAt: new Date(2_000),
  };
  await repository.save({run: written});

  await repository.setStatus({
    tenantId: "tenant-a",
    runId: "run-1",
    status: ERunStatus.FAILED,
    updatedAt: new Date(3_000),
  });

  expect(await repository.load({
    tenantId: "tenant-a",
    runId: "run-1",
  })).toEqual({
    ...written,
    status: ERunStatus.FAILED,
    updatedAt: new Date(3_000),
  });
});
