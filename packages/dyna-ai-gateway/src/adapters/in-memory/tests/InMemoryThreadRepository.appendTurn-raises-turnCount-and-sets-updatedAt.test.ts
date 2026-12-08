import {
  makeRepositoryWithThread,
  makeTurn,
  loadStoredThread,
  threadKey,
} from "./utils/threadFixtures";

/** The repository counts the turn itself, so no caller computes a count from a copy it loaded earlier. */
test("appendTurn stores the turn, raises turnCount by one and sets updatedAt to now", async () => {
  const repository = await makeRepositoryWithThread();

  await repository.appendTurn({
    ...threadKey,
    turn: makeTurn("turn-1"),
    now: new Date(2_000),
  });
  await repository.appendTurn({
    ...threadKey,
    turn: makeTurn("turn-2"),
    now: new Date(3_000),
  });

  const thread = await loadStoredThread(repository);
  const turns = await repository.loadTurns({
    ...threadKey,
    desc: false,
    skip: 0,
    limit: 10,
  });
  expect([thread.turnCount, thread.updatedAt, turns.map(turn => turn.id)])
    .toEqual([2, new Date(3_000), ["turn-1", "turn-2"]]);
});
