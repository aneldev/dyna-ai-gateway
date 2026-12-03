import {
  InMemoryTraceRepository,
  InMemoryUsageAdapter,
} from "../../../../../adapters/in-memory";

import {
  Trace,
  UsageGuard,
} from "../../../../../internal";

import {FakeLLMClient} from "../../FakeLLMClient";

export interface IAccountedFakeLLMClient {
  llmClient: FakeLLMClient;
  /** What the fake asked and reported: an approved check must be followed by its addUsage. */
  usageAdapter: InMemoryUsageAdapter;
}

/** A FakeLLMClient that checks with and reports to an in-memory usage adapter, and traces in memory. */
export const makeAccountedFakeLLMClient = (): IAccountedFakeLLMClient => {
  const usageAdapter = new InMemoryUsageAdapter();
  const llmClient = new FakeLLMClient();
  llmClient.accountTo({
    usageGuard: new UsageGuard({adapter: usageAdapter}),
    trace: new Trace({repository: new InMemoryTraceRepository()}),
  });
  return {
    llmClient,
    usageAdapter,
  };
};
