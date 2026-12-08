import {ERunStatus} from "../../../internal/run-store";

import {InMemoryRunRepository} from "../InMemoryRunRepository";

/** No run, nothing to write: the call resolves and no run is created. */
test("setStatus on an unknown run changes nothing and creates no run", async () => {
  const repository = new InMemoryRunRepository();

  await repository.setStatus({
    tenantId: "tenant-a",
    runId: "run-1",
    status: ERunStatus.DONE,
    updatedAt: new Date(3_000),
  });

  expect(await repository.listByStatus({
    tenantId: "tenant-a",
    status: ERunStatus.DONE,
  })).toEqual([]);
});
