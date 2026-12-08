import {InMemoryThreadRepository} from "../../../adapters/in-memory";
import {
  ITurn,
  EPartKind,
  ETurnRole,
} from "../../../contracts";

import {ThreadStore} from "../ThreadStore";
import {IThread} from "../types";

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
 * The lost write of a background summary: it reads the thread, the user's next turn is appended, then the memory is
 * written. The memory write carries only the memory, so the count of the turn appended in between stays.
 */
test("setWorkingMemory after a read that a turn overtook keeps the turnCount of that turn", async () => {
  const repository = new InMemoryThreadRepository();
  const store = new ThreadStore({repository});
  const thread = await store.createThread({
    tenantId: "tenant-a",
    userId: "user-a",
  });
  const threadKey = {
    tenantId: "tenant-a",
    threadId: thread.id,
  };
  await store.appendTurn({
    ...threadKey,
    turn: makeTurn("turn-1"),
  });
  const loadThread = repository.loadThread.bind(repository);
  // The memory write's read returns the thread of one turn, after the second turn was appended
  jest.spyOn(repository, "loadThread").mockImplementationOnce(async (args): Promise<IThread | null> => {
    const loaded = await loadThread(args);
    await store.appendTurn({
      ...threadKey,
      turn: makeTurn("turn-2"),
    });
    return loaded;
  });

  await store.setWorkingMemory({
    ...threadKey,
    state: {
      summary: "The user asks about refunds",
      facts: {},
      updatedAtTurn: 1,
    },
    onlyIfNewer: true,
  });

  const stored = await store.getThread(threadKey);
  expect([stored.turnCount, stored.workingMemory.updatedAtTurn]).toEqual([2, 1]);
});
