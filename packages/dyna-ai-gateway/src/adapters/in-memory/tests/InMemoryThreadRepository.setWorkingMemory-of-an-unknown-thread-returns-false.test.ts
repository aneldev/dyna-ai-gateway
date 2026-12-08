import {InMemoryThreadRepository} from "../InMemoryThreadRepository";

import {threadKey} from "./utils/threadFixtures";

/** No thread, nothing to write: false, with or without the condition, and no thread is created. */
test("setWorkingMemory on an unknown thread returns false and creates nothing", async () => {
  const repository = new InMemoryThreadRepository();
  const state = {
    summary: "Summary",
    facts: {},
    updatedAtTurn: 1,
  };

  const asSummary = await repository.setWorkingMemory({
    ...threadKey,
    state,
    onlyIfNewer: true,
  });
  const asReset = await repository.setWorkingMemory({
    ...threadKey,
    state,
    onlyIfNewer: false,
  });

  expect([asSummary, asReset, await repository.loadThread(threadKey)]).toEqual([false, false, null]);
});
