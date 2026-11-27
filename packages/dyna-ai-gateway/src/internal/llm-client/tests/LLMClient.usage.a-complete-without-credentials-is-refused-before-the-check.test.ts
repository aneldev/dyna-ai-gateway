import {InMemoryUsageAdapter} from "../../../adapters/in-memory";

import {EModelProvider} from "../../model-registry";
import {ETraceKind} from "../../trace";

import {
  makeLLMClientSetup,
  makeModel,
  makeRequest,
} from "./utils/llmClientFixtures";

/**
 * A model whose provider has no credentials is a 400 before the usage adapter is asked: an approved `check` is always
 * followed by an `addUsage`, so an adapter that reserves in `check` never keeps a reservation nobody settles.
 */
test("a complete on a provider without credentials rejects with a 400 and the usage adapter is not asked", async () => {
  const usageAdapter = new InMemoryUsageAdapter();
  const setup = await makeLLMClientSetup([makeModel("model-a", EModelProvider.GOOGLE)], {providers: {[EModelProvider.OPENAI]: {apiKey: "test-key"}}}, usageAdapter);

  const error: unknown = await setup.client.complete({
    request: makeRequest(),
    meta: {
      tenantId: "tenant-a",
      userId: "user-a",
      kind: ETraceKind.CHAT,
    },
  }).catch((caught: unknown) => caught);

  expect([
    (error as {status?: number}).status,
    usageAdapter.checkCalls.length,
    usageAdapter.addUsageCalls.length,
  ]).toEqual([400, 0, 0]);
});
