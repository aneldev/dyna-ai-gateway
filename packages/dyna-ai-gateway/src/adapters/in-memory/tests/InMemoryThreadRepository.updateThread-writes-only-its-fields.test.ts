import {EThreadStatus} from "../../../internal/thread-store";

import {
  makeRepositoryWithThread,
  makeThread,
  makeTurn,
  loadStoredThread,
  threadKey,
} from "./utils/threadFixtures";

/**
 * A writer that read the thread before a turn, a lease and a summary were written changes only its own field: the turn
 * count, the lease and the working memory written meanwhile stay.
 */
test("updateThread writes only the given fields and updatedAt, never turnCount, lease or workingMemory", async () => {
  const repository = await makeRepositoryWithThread();
  await repository.appendTurn({
    ...threadKey,
    turn: makeTurn("turn-1"),
    now: new Date(2_000),
  });
  await repository.acquireLease({
    ...threadKey,
    token: "token-1",
    expiresAt: new Date(10_000),
    now: new Date(2_000),
  });
  await repository.setWorkingMemory({
    ...threadKey,
    state: {
      summary: "The user asks about refunds",
      facts: {},
      updatedAtTurn: 1,
    },
    onlyIfNewer: true,
  });

  await repository.updateThread({
    ...threadKey,
    fields: {status: EThreadStatus.AWAITING_HUMAN},
    updatedAt: new Date(3_000),
  });

  expect(await loadStoredThread(repository)).toEqual({
    ...makeThread(),
    status: EThreadStatus.AWAITING_HUMAN,
    turnCount: 1,
    lease: {
      token: "token-1",
      expiresAt: new Date(10_000),
    },
    workingMemory: {
      summary: "The user asks about refunds",
      facts: {},
      updatedAtTurn: 1,
    },
    updatedAt: new Date(3_000),
  });
});
