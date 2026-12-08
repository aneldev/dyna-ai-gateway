import {
  InMemoryPromptTemplateRepository,
  InMemoryVectorIndexAdapter,
} from "../../../adapters/in-memory";

import {FakeLLMClient} from "../../../tests/internal/fakes/FakeLLMClient";

import {Embedder} from "../../embedder";
import {EFinishReason} from "../../llm-client";
import {PromptTemplateStore} from "../../prompt-template-store";
import {QueryRewriter} from "../../query-rewriter";
import {ETraceKind} from "../../trace";
import {VectorStore} from "../../vector-store";

import {KbRetriever} from "../KbRetriever";

/** A keyword search needs the words the vector was made from: the rewritten query, not the prompt the user typed. */
test("the search of the adapter receives the text that was embedded, next to its vector", async () => {
  const llmClient = new FakeLLMClient();
  llmClient.embedWith(() => [1, 0]);
  llmClient.enqueueComplete({
    modelId: "cheap-model",
    text: "refund time limit",
    toolCalls: [],
    finishReason: EFinishReason.STOP,
    usage: {
      inputTokens: 10,
      outputTokens: 2,
    },
    latencyMs: 1,
    traceId: "trace-1",
  }, ETraceKind.QUERY_REWRITE);
  const adapter = new InMemoryVectorIndexAdapter({
    embeddingModelId: "embedding-a",
    dimensions: 2,
  });
  const search = jest.spyOn(adapter, "search");
  const retriever = new KbRetriever({}, {
    queryRewriter: new QueryRewriter({enabled: true}, {
      llmClient,
      promptTemplateStore: new PromptTemplateStore({repository: new InMemoryPromptTemplateRepository()}),
    }),
    embedder: new Embedder({
      embeddingModelId: "embedding-a",
      dimensions: 2,
    }, {llmClient}),
    vectorStore: new VectorStore({adapter}),
  });

  await retriever.retrieve({
    tenantId: "tenant-a",
    prompt: "and for last year's?",
    facts: {},
    summary: "The user asks about refunds.",
    cheapModelId: "cheap-model",
    meta: {
      tenantId: "tenant-a",
      userId: "user-a",
      threadId: "thread-1",
    },
    filters: {
      libraryIds: "all",
      bookIds: [],
    },
  });

  expect([llmClient.embedCalls[0].texts, search.mock.calls[0][0].queryText, search.mock.calls[0][0].vector]).toEqual([
    ["refund time limit"],
    "refund time limit",
    [1, 0],
  ]);
});
