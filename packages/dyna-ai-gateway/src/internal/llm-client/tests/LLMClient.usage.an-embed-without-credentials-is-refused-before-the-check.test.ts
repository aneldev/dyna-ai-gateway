import {InMemoryUsageAdapter} from "../../../adapters/in-memory";

import {EModelProvider} from "../../model-registry";
import {ETraceKind} from "../../trace";

import {
  makeLLMClientSetup,
  makeModel,
} from "./utils/llmClientFixtures";

/**
 * An embedding model whose provider has no credentials is a 400 before the usage adapter is asked, as for `complete`:
 * no approved `check` is left without its `addUsage`.
 */
test("an embed on a provider without credentials rejects with a 400 and the usage adapter is not asked", async () => {
  const model = makeModel("embedding-a", EModelProvider.MISTRAL);
  const usageAdapter = new InMemoryUsageAdapter();
  const setup = await makeLLMClientSetup([{
    ...model,
    caps: {
      ...model.caps,
      embeddings: true,
    },
  }], {providers: {[EModelProvider.OPENAI]: {apiKey: "test-key"}}}, usageAdapter);

  const error: unknown = await setup.client.embed({
    modelId: "embedding-a",
    texts: ["abcd"],
    meta: {
      tenantId: "tenant-a",
      kind: ETraceKind.EMBED,
    },
  }).catch((caught: unknown) => caught);

  expect([
    (error as {status?: number}).status,
    usageAdapter.checkCalls.length,
    usageAdapter.addUsageCalls.length,
  ]).toEqual([400, 0, 0]);
});
