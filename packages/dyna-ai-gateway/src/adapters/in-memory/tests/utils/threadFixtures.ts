import {
  ITurn,
  EPartKind,
  ETurnRole,
} from "../../../../contracts";
import {
  IThread,
  EThreadStatus,
} from "../../../../internal/thread-store";

import {InMemoryThreadRepository} from "../../InMemoryThreadRepository";

/** Tenant and id of the thread `makeRepositoryWithThread` creates. */
export const threadKey = {
  tenantId: "tenant-a",
  threadId: "thread-1",
};

/** A new, open thread of `threadKey`: no turns, empty memory, no lease, every date at 1 000 ms. */
export const makeThread = (): IThread => ({
  id: threadKey.threadId,
  tenantId: threadKey.tenantId,
  userId: "user-a",
  title: "Thread 1",
  status: EThreadStatus.OPEN,
  workingMemory: {
    summary: "",
    facts: {},
    updatedAtTurn: 0,
  },
  turnCount: 0,
  lease: null,
  createdAt: new Date(1_000),
  updatedAt: new Date(1_000),
  deletedAt: null,
});

/** A user turn with one text part. */
export const makeTurn = (turnId: string): ITurn => ({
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

/** A repository holding the thread of `makeThread`, created with `saveThread`. */
export const makeRepositoryWithThread = async (): Promise<InMemoryThreadRepository> => {
  const repository = new InMemoryThreadRepository();
  await repository.saveThread({thread: makeThread()});
  return repository;
};

/** The stored thread of `threadKey`; throws when the repository has none. */
export const loadStoredThread = async (repository: InMemoryThreadRepository): Promise<IThread> => {
  const thread = await repository.loadThread(threadKey);
  if (!thread) throw new Error(`threadFixtures: thread [${threadKey.threadId}] is not stored`);
  return thread;
};
