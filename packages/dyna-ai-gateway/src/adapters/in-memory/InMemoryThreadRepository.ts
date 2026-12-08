import {dynaError} from "dyna-error";

import {
  IPage,
  IPageArgs,
  ITurn,
  TThreadIds,
} from "../../contracts";
import {
  IThread,
  IThreadCounts,
  IThreadRepository,
  EThreadStatus,
} from "../../internal/thread-store";
import {IWorkingMemoryState} from "../../internal/working-memory";

import {makeTenantKey} from "./utils/makeTenantKey";

/**
 * InMemoryThreadRepository -- the thread repository in Maps, for tests and the sandbox
 *
 * # About
 *
 * > Behaves like a database without one: copies in and out, turns in insertion order.
 *
 * Implements `IThreadRepository` so the `ThreadStore` runs with no infrastructure. The threads and their turns are two
 * Maps keyed by tenant + id; the thread list is newest first by `createdAt`, then by id (D37). Every write after
 * `saveThread` (`updateThread`, `setWorkingMemory`, `appendTurn`, the lease) is atomic by construction: one synchronous
 * read and write with no await between them, touching only its own fields.
 *
 * # Who needs it
 *
 * The gateway tests (`gatewayConfigBase`), the dev sandbox and the cookbook's first run; an application uses its own
 * adapter. A test seeds a thread with `saveThread`, which only creates (a second save of the same id is a 409).
 *
 * # Pitfalls
 *
 * Production: nothing survives the process, nothing is shared between processes.
 */
export class InMemoryThreadRepository implements IThreadRepository {
  private readonly threads = new Map<string, IThread>();
  private readonly turns = new Map<string, ITurn[]>();

  /**
   * saveThread -- creates the thread
   *
   * # About
   *
   * > By `thread.id` within `thread.tenantId`; the turns are not part of it.
   *
   * Writes the new thread record whole: title, status, working memory, lease, dates. It only creates: every later change
   * of the thread goes through `updateThread`, `setWorkingMemory`, `appendTurn` and the lease methods, each writing only
   * its own fields, so a writer holding an old copy of the thread can never put old values back.
   *
   * # Who needs it
   *
   * `ThreadStore.createThread`, once per thread.
   *
   * # Pitfalls
   *
   * A thread id that exists in the tenant is a 409: the in-memory adapter throws it, a database refuses the duplicate key.
   */
  public async saveThread(
    {thread}: {thread: IThread},
  ): Promise<void> {
    const key = makeTenantKey(thread.tenantId, thread.id);
    if (this.threads.has(key)) {
      throw dynaError({
        code: 5381120840731,
        status: 409,
        message: `InMemoryThreadRepository: thread [${thread.id}] of tenant [${thread.tenantId}] exists already`,
        data: {
          tenantId: thread.tenantId,
          threadId: thread.id,
        },
      });
    }
    this.threads.set(key, structuredClone(thread));
  }

  /**
   * updateThread -- writes the title or the status of a thread
   *
   * # About
   *
   * > Only the fields given, and `updatedAt`.
   *
   * One database operation (MongoDB: `$set`; SQL: `UPDATE … SET`), never a load followed by a save. A field left out keeps
   * its stored value; `turnCount`, `lease` and the working memory are never written here. An unknown thread changes
   * nothing.
   *
   * # Who needs it
   *
   * `ThreadStore.updateThread`, for the status of a run and the user's rename.
   *
   * # Usage
   *
   * ## When shouldn't use it
   *
   * The working memory: `setWorkingMemory`. The turn count: `appendTurn` raises it.
   */
  public async updateThread(
    {
      tenantId,
      threadId,
      fields: {
        title,
        status,
      },
      updatedAt,
    }: {
      tenantId: string;
      threadId: string;
      fields: {
        /** The user's title for the list. */
        title?: string;
        /** OPEN, AWAITING_HUMAN or CLOSED. */
        status?: EThreadStatus;
      };
      /** The date of the change; always written. */
      updatedAt: Date;
    },
  ): Promise<void> {
    const key = makeTenantKey(tenantId, threadId);
    const thread = this.threads.get(key);
    if (!thread) return;
    this.threads.set(key, {
      ...thread,
      title: title ?? thread.title,
      status: status ?? thread.status,
      updatedAt: new Date(updatedAt),
    });
  }

  /**
   * setWorkingMemory -- writes the working memory of a thread
   *
   * # About
   *
   * > The memory and nothing else, not even `updatedAt`; returns whether it was written.
   *
   * One database operation. With `onlyIfNewer` true (a summary) it writes only when `state.updatedAtTurn` is higher than
   * the stored `workingMemory.updatedAtTurn`, as a condition of the same operation (MongoDB: in the filter of `updateOne`;
   * SQL: in the `WHERE`): of two summaries written at once the one of the later turn stays, the first of two of the same
   * turn stays, and a reset is never undone by a summary of the same or an older turn. With `onlyIfNewer` false (a reset)
   * it always writes. An unknown thread returns false.
   *
   * # Who needs it
   *
   * `ThreadStore.setWorkingMemory`, for the WorkingMemory's summary (true) and its reset (false).
   */
  public async setWorkingMemory(
    {
      tenantId,
      threadId,
      state,
      onlyIfNewer,
    }: {
      tenantId: string;
      threadId: string;
      state: IWorkingMemoryState;
      /** True for a summary: written only over an older `updatedAtTurn`. False for a reset: always written. */
      onlyIfNewer: boolean;
    },
  ): Promise<boolean> {
    const key = makeTenantKey(tenantId, threadId);
    const thread = this.threads.get(key);
    if (!thread) return false;
    if (onlyIfNewer && state.updatedAtTurn <= thread.workingMemory.updatedAtTurn) return false;
    this.threads.set(key, {
      ...thread,
      workingMemory: structuredClone(state),
    });
    return true;
  }

  /**
   * loadThread -- the thread of a tenant by id
   *
   * # About
   *
   * > As stored, `deletedAt` included; null when the tenant has no thread with this id.
   *
   * The thread record whole, without its turns.
   *
   * # Who needs it
   *
   * `ThreadStore.getThread` and `findThread`.
   */
  public async loadThread(
    {
      tenantId,
      threadId,
    }: {
      tenantId: string;
      threadId: string;
    },
  ): Promise<IThread | null> {
    const thread = this.threads.get(makeTenantKey(tenantId, threadId));
    return thread ? structuredClone(thread) : null;
  }

  /**
   * listThreads -- one page of a user's threads
   *
   * # About
   *
   * > Newest first by `createdAt`, the id as the tie-break (D37); the cursors are thread ids.
   *
   * A thread whose `deletedAt` is set is not listed. `endingBefore` reads the `limit` threads older than it, `startingAfter`
   * the `limit` threads right after it (the page next to the cursor, not the newest). A cursor that is not a listed thread of
   * this user is a 404. The store has validated `limit` and that only one cursor is set.
   *
   * # Who needs it
   *
   * `ThreadStore.listThreads`.
   */
  public async listThreads(
    {
      tenantId,
      userId,
      page: {
        limit,
        startingAfter,
        endingBefore,
      },
    }: {
      tenantId: string;
      userId: string;
      page: IPageArgs;
    },
  ): Promise<IPage<IThread>> {
    const listed = [...this.threads.values()]
      .filter(thread => thread.tenantId === tenantId && thread.userId === userId && thread.deletedAt === null)
      .sort(compareNewestFirst);
    const cursorId = startingAfter ?? endingBefore;
    const cursor = cursorId === null ? null : listed.find(thread => thread.id === cursorId);
    if (cursorId !== null && !cursor) {
      throw dynaError({
        code: 5379462948293,
        status: 404,
        message: `InMemoryThreadRepository: cursor thread [${cursorId}] is not a thread of user [${userId}]`,
        data: {
          tenantId,
          userId,
          threadId: cursorId,
        },
      });
    }
    const newestFirst = cursor
      ? listed.filter(thread => startingAfter !== null
        ? compareNewestFirst(thread, cursor) < 0
        : compareNewestFirst(thread, cursor) > 0)
      : listed;
    // Reading newer than a cursor walks up from it: the page is the `limit` items next to the cursor, not the newest ones
    const items = startingAfter === null
      ? newestFirst.slice(0, limit)
      : newestFirst.slice(-limit);
    return {
      items: structuredClone(items),
      hasMore: newestFirst.length > limit,
    };
  }

  /**
   * appendTurn -- stores one turn at the end of the thread and counts it
   *
   * # About
   *
   * > The order of appending is the order `loadTurns` returns.
   *
   * Stores the turn whole (role, parts, dates), raises the thread's `turnCount` by one and sets its `updatedAt` to `now`.
   * The count is an increment in the database (MongoDB: `$inc`; SQL: `turn_count = turn_count + 1`), never a number
   * computed from a loaded thread; the new count is the turn's position, which `loadTurns` orders by. One transaction
   * where the database has one; otherwise the count is raised first and the turn inserted second, so a crash between them
   * leaves a count one too high (a missing turn, nothing hidden) and never a turn the count does not reach.
   *
   * # Who needs it
   *
   * `ThreadStore.appendTurn`.
   *
   * # Pitfalls
   *
   * An unknown thread is a 404 and stores nothing.
   */
  public async appendTurn(
    {
      tenantId,
      threadId,
      turn,
      now,
    }: {
      tenantId: string;
      threadId: string;
      turn: ITurn;
      /** The thread's new `updatedAt`. */
      now: Date;
    },
  ): Promise<void> {
    const key = makeTenantKey(tenantId, threadId);
    const thread = this.threads.get(key);
    if (!thread) {
      throw dynaError({
        code: 5381120840742,
        status: 404,
        message: `InMemoryThreadRepository: unknown thread [${threadId}] for tenant [${tenantId}]`,
        data: {
          tenantId,
          threadId,
        },
      });
    }
    this.threads.set(key, {
      ...thread,
      turnCount: thread.turnCount + 1,
      updatedAt: new Date(now),
    });
    this.turns.set(key, [...this.turns.get(key) ?? [], structuredClone(turn)]);
  }

  /**
   * loadTurns -- a slice of the thread's turns
   *
   * # About
   *
   * > In the order they were appended, reversed when `desc`; `skip` and `limit` cut it.
   *
   * The turns whole, as stored.
   *
   * # Who needs it
   *
   * `ThreadStore.getTurns` and `getLastTurns`.
   */
  public async loadTurns(
    {
      tenantId,
      threadId,
      desc,
      skip,
      limit,
    }: {
      tenantId: string;
      threadId: string;
      /** Newest first when true. */
      desc: boolean;
      skip: number;
      limit: number;
    },
  ): Promise<ITurn[]> {
    const turns = [...this.turns.get(makeTenantKey(tenantId, threadId)) ?? []];
    if (desc) turns.reverse();
    return structuredClone(turns.slice(skip, skip + limit));
  }

  /**
   * listThreadIds -- the ids of the tenant's threads
   *
   * # About
   *
   * > Of one user when `userId` is given; deleted threads excluded.
   *
   * The ids only, in any order, for a bulk operation over every thread.
   *
   * # Who needs it
   *
   * `ThreadStore.listThreadIds`, for the gateway's `delete` with `"all"`.
   */
  public async listThreadIds(
    {
      tenantId,
      userId,
    }: {
      tenantId: string;
      userId?: string;
    },
  ): Promise<string[]> {
    return [...this.threads.values()]
      .filter(thread => thread.tenantId === tenantId && (userId === undefined || thread.userId === userId) && thread.deletedAt === null)
      .map(thread => thread.id);
  }

  /**
   * delete -- hard-deletes threads with their turns and working memory
   *
   * # About
   *
   * > The listed ids, or every thread of the tenant for `"all"`.
   *
   * Narrowed to one user when `userId` is given. An unknown id or one of another tenant or user is ignored. Returns the
   * counts of the threads and of the turns deleted.
   *
   * # Who needs it
   *
   * `ThreadStore.delete`, for the gateway's `delete` and `deleteUserData`.
   */
  public async delete(
    {
      tenantId,
      threadIds,
      userId,
    }: {
      tenantId: string;
      threadIds: TThreadIds;
      userId?: string;
    },
  ): Promise<IThreadCounts> {
    const keys = [...this.threads.entries()]
      .filter(([, thread]) =>
        thread.tenantId === tenantId
        && (userId === undefined || thread.userId === userId)
        && (threadIds === "all" || threadIds.includes(thread.id)))
      .map(([key]) => key);
    const counts = this.removeTurns(keys);
    for (const key of keys) this.threads.delete(key);
    return counts;
  }

  /**
   * anonymizeByUser -- keeps a user's threads as skeletons
   *
   * # About
   *
   * > GDPR pseudonymisation: the words go, the record stays.
   *
   * `userId` becomes the pseudonym, the title and the working memory are emptied, the status becomes CLOSED, the turns are
   * deleted; id, turnCount and dates stay. Returns how many of each.
   *
   * # Who needs it
   *
   * `ThreadStore.anonymizeByUser`, for the gateway's `anonymizeUserData`.
   */
  public async anonymizeByUser(
    {
      tenantId,
      userId,
      pseudonym,
    }: {
      tenantId: string;
      userId: string;
      pseudonym: string;
    },
  ): Promise<IThreadCounts> {
    const counts = this.removeTurns(this.getKeysOfUser(tenantId, userId));
    for (const key of this.getKeysOfUser(tenantId, userId)) {
      const thread = this.threads.get(key);
      if (!thread) continue;
      this.threads.set(key, {
        ...thread,
        userId: pseudonym,
        title: "",
        status: EThreadStatus.CLOSED,
        workingMemory: {
          summary: "",
          facts: {},
          updatedAtTurn: 0,
        },
      });
    }
    return counts;
  }

  /**
   * acquireLease -- takes the thread's lease atomically
   *
   * # About
   *
   * > Check-and-set (D77): one caller at a time on a thread.
   *
   * Sets the lease to `{token, expiresAt}` and returns true only when the thread has no lease or its lease has expired at
   * `now`; otherwise changes nothing and returns false. One database operation (Mongo: `findOneAndUpdate` with the condition
   * in the filter), never a load followed by a save.
   *
   * # Who needs it
   *
   * `ThreadStore.acquireLease`, before every call on a thread.
   */
  public async acquireLease(
    {
      tenantId,
      threadId,
      token,
      expiresAt,
      now,
    }: {
      tenantId: string;
      threadId: string;
      token: string;
      expiresAt: Date;
      now: Date;
    },
  ): Promise<boolean> {
    const key = makeTenantKey(tenantId, threadId);
    const thread = this.threads.get(key);
    if (!thread) return false;
    if (thread.lease && thread.lease.expiresAt > now) return false;
    this.threads.set(key, {
      ...thread,
      lease: {
        token,
        expiresAt,
      },
    });
    return true;
  }

  /**
   * releaseLease -- gives the thread's lease back
   *
   * # About
   *
   * > Only the holder's token clears it.
   *
   * Clears the lease when it carries this `token`; a lease another call took meanwhile stays.
   *
   * # Who needs it
   *
   * `ThreadStore.releaseLease`, when the call ends.
   */
  public async releaseLease(
    {
      tenantId,
      threadId,
      token,
    }: {
      tenantId: string;
      threadId: string;
      token: string;
    },
  ): Promise<void> {
    const key = makeTenantKey(tenantId, threadId);
    const thread = this.threads.get(key);
    if (!thread || thread.lease?.token !== token) return;
    this.threads.set(key, {
      ...thread,
      lease: null,
    });
  }

  /** The Map keys of the user's threads. */
  private getKeysOfUser(tenantId: string, userId: string): string[] {
    return [...this.threads.entries()]
      .filter(([, thread]) => thread.tenantId === tenantId && thread.userId === userId)
      .map(([key]) => key);
  }

  /** Deletes the turns of the threads under `keys`; returns the thread and turn counts. */
  private removeTurns(keys: string[]): IThreadCounts {
    const turns = keys.reduce((sum, key) => sum + (this.turns.get(key)?.length ?? 0), 0);
    for (const key of keys) this.turns.delete(key);
    return {
      threads: keys.length,
      turns,
    };
  }
}

/**
 * Newest `createdAt` first; the id breaks a tie.
 * A page border between two threads of the same millisecond is then stable.
 */
const compareNewestFirst = (a: IThread, b: IThread): number =>
  b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id);
