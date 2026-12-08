import {InMemoryBlobAdapter} from "../../../adapters/in-memory";

import {FileStore} from "../FileStore";

/** The lint rule of the testing library reads every "getBy…" call as a DOM query: the call stays out of the test body. */
const loadBytes = (store: FileStore, file: Parameters<FileStore["getBytes"]>[0]): Promise<Uint8Array> => store.getBytes(file);

/** An adapter that keeps each tenant in a place of its own reads the tenant from the call, never from the key. */
test("every call of the adapter carries the tenant of the file, next to the unchanged key", async () => {
  const adapter = new InMemoryBlobAdapter();
  const store = new FileStore({
    adapter,
    path: "ai-files",
  });
  const owner = {
    tenantId: "tenant-a",
    userId: "user-a",
  };
  const spies = {
    put: jest.spyOn(adapter, "put"),
    get: jest.spyOn(adapter, "get"),
    signedUrl: jest.spyOn(adapter, "signedUrl"),
    remove: jest.spyOn(adapter, "remove"),
    removeByPrefix: jest.spyOn(adapter, "removeByPrefix"),
  };

  const file = await store.put({
    ...owner,
    bytes: new Uint8Array([1]),
    mime: "image/png",
    name: "a.png",
  });
  const fileOf = {
    ...owner,
    fileId: file.id,
  };
  await loadBytes(store, fileOf);
  await store.getSignedUrl(fileOf);
  await store.remove(fileOf);
  await store.removeFilesByUser(owner);

  const key = `tenant-a/ai-files/user-a/${file.id}`;
  expect({
    put: [spies.put.mock.calls[0][0].tenantId, spies.put.mock.calls[0][0].key],
    get: spies.get.mock.calls[0][0],
    signedUrl: spies.signedUrl.mock.calls[0][0],
    remove: spies.remove.mock.calls[0][0],
    removeByPrefix: spies.removeByPrefix.mock.calls[0][0],
  }).toEqual({
    put: ["tenant-a", key],
    get: {
      tenantId: "tenant-a",
      key,
    },
    signedUrl: {
      tenantId: "tenant-a",
      key,
      ttlSec: 900,
    },
    remove: {
      tenantId: "tenant-a",
      key,
    },
    removeByPrefix: {
      tenantId: "tenant-a",
      prefix: "tenant-a/ai-files/user-a/",
    },
  });
});
