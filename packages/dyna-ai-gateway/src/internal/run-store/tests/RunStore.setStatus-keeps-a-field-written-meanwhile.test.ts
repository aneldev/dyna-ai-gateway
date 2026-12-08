import {InMemoryRunRepository} from "../../../adapters/in-memory";

import {RunStore} from "../RunStore";
import {
  IRun,
  ERunStatus,
} from "../types";
import {makeRun} from "./utils/runFixtures";

/**
 * The lost write of a status change: it reads the run for its 404, another writer stores the run with one more step,
 * then the status is written. The status write carries only the status and the date, so that step stays.
 */
test("setStatus after a read that another write overtook keeps the field of that write", async () => {
  const repository = new InMemoryRunRepository();
  const store = new RunStore({repository});
  await store.save({run: makeRun("run-1")});
  const load = repository.load.bind(repository);
  // The status write's read returns the run of one step, after the run of two steps was stored
  jest.spyOn(repository, "load").mockImplementationOnce(async (args): Promise<IRun | null> => {
    const loaded = await load(args);
    await store.save({run: makeRun("run-1", {steps: 2})});
    return loaded;
  });

  await store.setStatus({
    tenantId: "tenant-a",
    runId: "run-1",
    status: ERunStatus.DONE,
  });

  const stored = await store.load({
    tenantId: "tenant-a",
    runId: "run-1",
  });
  expect([stored.status, stored.steps]).toEqual([ERunStatus.DONE, 2]);
});
