import {
  makeRepositoryWithThread,
  loadStoredThread,
  threadKey,
} from "./utils/threadFixtures";

/** A summary of the same turn as a reset, or of an older turn, does not undo what is stored: false, nothing written. */
test("setWorkingMemory with onlyIfNewer refuses a state of the same or an older updatedAtTurn", async () => {
  const repository = await makeRepositoryWithThread();
  const reset = {
    summary: "",
    facts: {},
    updatedAtTurn: 4,
  };
  await repository.setWorkingMemory({
    ...threadKey,
    state: reset,
    onlyIfNewer: false,
  });

  const sameTurn = await repository.setWorkingMemory({
    ...threadKey,
    state: {
      summary: "Summary of turn 4",
      facts: {},
      updatedAtTurn: 4,
    },
    onlyIfNewer: true,
  });
  const olderTurn = await repository.setWorkingMemory({
    ...threadKey,
    state: {
      summary: "Summary of turn 3",
      facts: {},
      updatedAtTurn: 3,
    },
    onlyIfNewer: true,
  });

  expect([sameTurn, olderTurn, (await loadStoredThread(repository)).workingMemory]).toEqual([false, false, reset]);
});
