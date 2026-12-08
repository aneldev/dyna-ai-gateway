import {
  makeRepositoryWithThread,
  loadStoredThread,
  threadKey,
} from "./utils/threadFixtures";

/** A reset is written over a newer summary: the user's "forget" always wins. */
test("setWorkingMemory without onlyIfNewer writes over a newer updatedAtTurn and returns true", async () => {
  const repository = await makeRepositoryWithThread();
  await repository.setWorkingMemory({
    ...threadKey,
    state: {
      summary: "Summary of turn 6",
      facts: {},
      updatedAtTurn: 6,
    },
    onlyIfNewer: true,
  });
  const reset = {
    summary: "",
    facts: {},
    updatedAtTurn: 4,
  };

  const written = await repository.setWorkingMemory({
    ...threadKey,
    state: reset,
    onlyIfNewer: false,
  });

  expect([written, (await loadStoredThread(repository)).workingMemory]).toEqual([true, reset]);
});
