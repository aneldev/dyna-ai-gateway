import {InMemoryThreadRepository} from "../InMemoryThreadRepository";

import {
  makeTurn,
  threadKey,
} from "./utils/threadFixtures";

/** A turn needs its thread: there is no count to raise, so nothing is stored. */
test("appendTurn on an unknown thread is a 404 and stores no turn", async () => {
  const repository = new InMemoryThreadRepository();

  await expect(repository.appendTurn({
    ...threadKey,
    turn: makeTurn("turn-1"),
    now: new Date(2_000),
  })).rejects.toMatchObject({
    code: 5381120840742,
    status: 404,
  });
  expect(await repository.loadTurns({
    ...threadKey,
    desc: false,
    skip: 0,
    limit: 10,
  })).toEqual([]);
});
