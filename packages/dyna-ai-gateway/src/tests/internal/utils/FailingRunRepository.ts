import {dynaError} from "dyna-error";

import {
  IRun,
  ERunStatus,
  InMemoryRunRepository,
} from "../../..";

/** Armed by a test: the next `save` or `setStatus` of the run store fails once, then the store works again. */
export const runStoreFailure = {armed: false};

/** The code of the failure `FailingRunRepository` throws. */
export const RUN_STORE_FAILURE_CODE = 5376412760092;

/**
 * A run store whose next write fails when armed: a resume breaks on the profile switch (`save`) or inside its settlement
 * (`setStatus`).
 */
export class FailingRunRepository extends InMemoryRunRepository {
  /** Fails once when armed, else the in-memory save. */
  public async save(args: {run: IRun}): Promise<void> {
    this.failIfArmed();
    return super.save(args);
  }

  /** Fails once when armed, else the in-memory status write. */
  public async setStatus(args: {
    tenantId: string;
    runId: string;
    status: ERunStatus;
    updatedAt: Date;
  }): Promise<void> {
    this.failIfArmed();
    return super.setStatus(args);
  }

  /** Disarms and throws the 503 when armed; one arming fails one write, whichever comes first. */
  private failIfArmed(): void {
    if (!runStoreFailure.armed) return;
    runStoreFailure.armed = false;
    throw dynaError({
      code: RUN_STORE_FAILURE_CODE,
      status: 503,
      message: "Test: the run store is unavailable",
    });
  }
}
