import {
  makeRepositoryWithThread,
  makeThread,
  loadStoredThread,
} from "./utils/threadFixtures";

/** `saveThread` only creates: a second save of the same id would put a whole old record back, so it is refused. */
test("saveThread of a thread id that exists is a 409 and keeps the stored thread", async () => {
  const repository = await makeRepositoryWithThread();

  await expect(repository.saveThread({
    thread: {
      ...makeThread(),
      title: "Renamed",
    },
  })).rejects.toMatchObject({
    code: 5381120840731,
    status: 409,
  });
  expect((await loadStoredThread(repository)).title).toBe("Thread 1");
});
