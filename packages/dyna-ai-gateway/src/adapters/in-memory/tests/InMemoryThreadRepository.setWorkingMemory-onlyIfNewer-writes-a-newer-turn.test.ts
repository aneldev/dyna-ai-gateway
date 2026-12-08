import {
  makeRepositoryWithThread,
  loadStoredThread,
  threadKey,
} from "./utils/threadFixtures";

/** A summary of a later turn than the stored memory replaces it, and only the memory: `updatedAt` stays. */
test("setWorkingMemory with onlyIfNewer writes a state of a newer updatedAtTurn and returns true", async () => {
  const repository = await makeRepositoryWithThread();
  const summary = {
    summary: "The user asks about refunds",
    facts: {topic: "refunds"},
    updatedAtTurn: 2,
  };

  const written = await repository.setWorkingMemory({
    ...threadKey,
    state: summary,
    onlyIfNewer: true,
  });

  const thread = await loadStoredThread(repository);
  expect([written, thread.workingMemory, thread.updatedAt]).toEqual([true, summary, new Date(1_000)]);
});
