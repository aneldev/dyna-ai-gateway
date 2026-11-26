# How it compares

## 1. About

`dyna-ai-gateway` next to the Vercel AI SDK, LangChain.js with LangGraph.js, Mastra, LiteLLM and Portkey: what each one
is, what it does that the gateway does not, and what the gateway does that it does not. Most gaps have a way around
them: another tool under the gateway, an interface of the gateway, or your own class in place of one of its classes. Not
needed to use the library.

The facts about the other tools come from their own documentation, checked on 2026-11-23 ([sources](#8-sources)). These
projects move fast. Check a fact again before a decision rests on it.

## 2. Description

Three kinds of tool sit around a model call, and this library is a fourth:

| Kind            | Tools                              | Where it runs                                                      | What it owns                                                                                                                                |
|-----------------|------------------------------------|--------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|
| Model toolkit   | Vercel AI SDK                      | inside your process                                                | one API over the providers: text, structured output, tools, an agent loop, UI hooks                                                         |
| Agent framework | LangChain.js, LangGraph.js, Mastra | inside your process, or as a server of their own                   | agents, workflows, memory, retrieval, integrations, a hosted platform for tracing and evals                                                 |
| LLM proxy       | LiteLLM, Portkey                   | a separate server, reached over HTTP with an OpenAI-compatible API | keys, routing, fallbacks, caching, budgets and logs, for many applications at once                                                          |
| This library    | `dyna-ai-gateway`                  | inside your server process (Node.js 24 or newer)                   | the conversation of a business application and its controls: threads, memory, knowledge base, tool policy, pauses, usage, guardrails, trace |

LiteLLM and Portkey call themselves "AI gateways". In their sense, a gateway is a network proxy. In this library, the
gateway is the [facade](../90-terminology.md) your code calls in-process. It is not a proxy, and it does not replace
one: a proxy can sit under it ([section 5.4](#54-litellm-and-portkey)).

```
 your server process                                          optional
┌────────────────────────────────────────────────────┐      ┌───────────┐      ┌───────────┐
│ application                                        │      │ LLM proxy │      │ providers │
│   ▼ ask() · run() · resume()                       │      │ LiteLLM   │      │           │
│ dyna-ai-gateway ──▶ Vercel AI SDK                  │ ───▶ │ Portkey   │ ───▶ │           │
│   threads · memory · KB · tools · pauses · usage   │      └───────────┘      └───────────┘
└────────────────────────────────────────────────────┘
```

## 3. For whom is this chapter

A developer who chooses between the gateway and another tool, who wants to combine the gateway with one, or who looks
for the way around a feature the gateway does not have.

## 4. At a glance

A dash: not found in the tool's documentation on that date. "n/a": outside what the kind of tool does.

| Feature                       | `dyna-ai-gateway`                                                            | Vercel AI SDK                                                                            | LangChain.js + LangGraph.js                                                              | Mastra                                                                                       | LiteLLM                                                                                                                             | Portkey                                                                                     |
|-------------------------------|------------------------------------------------------------------------------|------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------|
| Form                          | library, server-only                                                         | library                                                                                  | library; optional Agent Server                                                           | library, or a server of its own                                                              | proxy server; Python SDK                                                                                                            | proxy server; hosted platform                                                               |
| Written in                    | TypeScript                                                                   | TypeScript                                                                               | TypeScript                                                                               | TypeScript                                                                                   | Python; parts in a Rust core, mostly opt-in                                                                                         | TypeScript                                                                                  |
| License                       | MIT                                                                          | Apache-2.0                                                                               | MIT                                                                                      | Apache-2.0; `ee/` folders under an enterprise license                                        | MIT; `litellm/enterprise/` under a commercial license                                                                               | MIT (open-source gateway)                                                                   |
| Version                       | 0.x, beta                                                                    | 7                                                                                        | 1                                                                                        | 1                                                                                            | 1                                                                                                                                   | 1 (npm); 2 in pre-release on the open-source repo                                           |
| Providers                     | 5: OpenAI, Anthropic, Google, Mistral, Amazon Bedrock                        | 40+ official provider packages, 60+ community                                            | 28 popular integration packages (models, vector stores, tools), more listed              | 300+, through its model router and gateways                                                  | 100+                                                                                                                                | 45+                                                                                         |
| Agent loop with tools         | `run()`                                                                      | `ToolLoopAgent`                                                                          | `createAgent`, graphs                                                                    | `Agent`                                                                                      | `litellm.agent()` in the Python SDK (beta); the proxy runs MCP tool calls when `require_approval` is `"never"`                      | runs remote MCP tool calls on the gateway (`@portkey-mcp`, beta)                            |
| Pause on a tool, resume later | stored run, `resume()` with approve, edit, reject, answer                    | an approval request in the messages the application stores; durable with `WorkflowAgent` | `interrupt()` with a checkpointer                                                        | `requireApproval`, `suspend()`, snapshots in storage                                         | an approval callback (Tool Loop, Deep Agents; beta); a saved `State` resumes the harnesses that support it (not Tool Loop)          | —                                                                                           |
| Conversation history          | threads per tenant and user                                                  | — (written by the application)                                                           | checkpoints per `thread_id`                                                              | threads per `resourceId`                                                                     | optional session storage                                                                                                            | —                                                                                           |
| Long-term user memory         | user facts across threads                                                    | — (third-party providers)                                                                | stores with namespaces                                                                   | working memory, semantic recall, observational memory                                        | `/v1/memory` store per user and team (the application injects it)                                                                   | —                                                                                           |
| Knowledge base (RAG)          | Markdown chunked, embedded, searched per tenant, library and book; citations | embeddings and reranking; no built-in chunking or vector store                           | loaders, splitters, vector stores                                                        | chunking, embeddings, vector stores                                                          | vector-store endpoints; `/rag/ingest` chunks and embeds into a provider store, `/rag/query` searches and answers                    | vector-store endpoints                                                                      |
| Guardrails                    | built-in input and output rules, your rules, a judge call                    | — (middleware you write)                                                                 | PII middleware, your hooks                                                               | processors: prompt injection, PII, moderation, and more                                      | built-in content filter (regex, keywords, PII patterns); integrations (Presidio, Lakera, and more; some need an enterprise license) | on all plans; check tiers by plan                                                           |
| Spend control                 | your usage adapter, asked before every model call                            | usage reported; budgets in the hosted Vercel AI Gateway                                  | `modelCallLimitMiddleware` (call counts); spend caps in the LangSmith LLM Gateway (beta) | `TokenCostControl` processor (cumulative cost limit); spend cap in the hosted Mastra Gateway | budgets and rate limits per key, user, team                                                                                         | budgets on Enterprise and some Pro plans                                                    |
| Tenants                       | `tenantId` keys the tenant's data; models and templates are global           | —                                                                                        | namespaces; auth on the Agent Server                                                     | `resourceId` owns threads                                                                    | keys, users, teams; organizations (enterprise)                                                                                      | organizations, workspaces (enterprise)                                                      |
| Fallback model                | —                                                                            | in the hosted Vercel AI Gateway                                                          | `modelFallbackMiddleware`                                                                | a list of models; failover in the hosted Mastra Gateway                                      | yes, with load balancing                                                                                                            | yes, with load balancing                                                                    |
| Response cache                | — (the provider's prompt cache, when `promptCaching` is on)                  | a caching middleware you write; provider prompt caching                                  | cache integrations, semantic included; prompt caching middleware                         | `ResponseCache` processor (exact match, beta); provider prompt caching                       | simple and semantic                                                                                                                 | simple; semantic on some enterprise plans                                                   |
| Tracing                       | one trace entry per completed model call, in your repository                 | OpenTelemetry                                                                            | LangSmith; OpenTelemetry into LangSmith                                                  | OpenTelemetry and other exporters                                                            | many integrations, OpenTelemetry                                                                                                    | hosted logs and traces; OpenTelemetry in, OpenTelemetry export on Enterprise (experimental) |
| MCP                           | —                                                                            | client                                                                                   | client (adapters); `/mcp` on the Agent Server (server-side examples in Python)           | client and server                                                                            | MCP gateway                                                                                                                         | MCP gateway                                                                                 |
| Evals                         | —                                                                            | —                                                                                        | openevals, LangSmith                                                                     | `@mastra/evals`                                                                              | OpenAI `/evals` endpoint; `agent_eval()` announced, not yet released                                                                | —                                                                                           |
| Workflows                     | guarded workflows inside a run                                               | Workflow DevKit, with `WorkflowAgent`                                                    | `StateGraph`, durable execution                                                          | `createWorkflow`                                                                             | n/a (a proxy)                                                                                                                       | n/a (a proxy)                                                                               |
| Chat UI                       | `dyna-ai-gateway/vercel-ui` for `useChat`                                    | `useChat` and its kin                                                                    | `useStream`                                                                              | `@mastra/ai-sdk` for `useChat`                                                               | admin UI                                                                                                                            | hosted console                                                                              |
| Database storage today        | interfaces you implement; in-memory included                                 | —                                                                                        | Postgres, MongoDB, Redis, SQLite checkpointers                                           | 22 storage backends                                                                          | Postgres, Redis                                                                                                                     | Redis, log storage (hybrid deployment)                                                      |

## 5. Tool by tool

### 5.1 Vercel AI SDK

**What it is.** The toolkit the gateway is built on: every provider call of the gateway goes through it. It gives one
API over the providers, an agent loop (`ToolLoopAgent`), approval rules per tool call (`toolApproval`, OPA policies),
structured output, MCP tools, OpenTelemetry spans and the UI hooks (`useChat`). The library stores no conversation: the
history and the memory are the application's. A tool approval is a request in the messages, which the application stores
and sends back with the decision; a durable run that survives a restart needs `WorkflowAgent` on Vercel's Workflow
DevKit.

**Choose it alone when** the application needs a provider the gateway does not have, runs in a front-end framework the
SDK supports, or is a chat screen whose server stores the messages and needs no tenants, memory or knowledge base.

**Choose the gateway when** you would otherwise write, on top of the SDK: threads per tenant and user, the memory of a
thread and of a user, a knowledge base, approvals and tools tied to the tenant's profile (the SDK has the rules, not the
profile), an approval that edits the tool's input, a pause that is stored and resumed hours later by another person
(within `humanGate.timeoutMs`, a day by default), a check of your budget before every model call (the memory, rewrite,
judge and embedding calls included), guardrails and a trace entry per completed call.

**Together.** The SDK is inside the gateway; your server code needs no call of its own to it, unless it replaces the
gateway's `ILLMClient`. The browser keeps `useChat`: the module
[`dyna-ai-gateway/vercel-ui`](../10-getting-started/50-vercel-chat-client.md) speaks its protocol. Why the gateway runs
its own loop instead of `ToolLoopAgent`: [the agent loop is the gateway's
own](90-decisions.md#the-agent-loop-is-the-gateways-own).

### 5.2 LangChain.js and LangGraph.js

**What it is.** LangChain is a framework with a large catalog of integrations (models, document loaders, text splitters,
vector stores) and an agent (`createAgent`) shaped by middleware: human in the loop, PII, summarization, retries, model
fallback, prompt caching. LangGraph is the runtime under it: graphs of steps, a checkpointer that stores the state of a
thread (Postgres, MongoDB, Redis, SQLite), `interrupt()` to wait for a human. LangSmith, a hosted service, adds tracing,
evals, a prompt hub and deployment.

**Choose it when** the application is a graph of steps with branches and loops, needs a loader or a vector store from
its catalog, or wants evals and prompt versions in LangSmith.

**Choose the gateway when** the application is a conversation inside a business product, and you want its parts decided
and wired already: the tenant on every store of tenant data, the user who owns the thread, the policy that allows,
denies or holds each tool call on its parsed input, the review of the final answer, and your usage adapter asked before
every model call. One package, one configuration object, no graph to design.

**Mind the difference.** In a graph node you write, LangGraph runs the node again from its start when it resumes after
`interrupt()`, so a side effect before the interrupt must be safe to repeat. `createAgent`'s human-in-the-loop
middleware pauses before the tool, as the gateway does ([human in the
loop](../20-learn-the-gateway/040-human-in-the-loop.md)).

### 5.3 Mastra

**What it is.** The closest in scope: a TypeScript framework with agents, tools with approval and suspend and resume,
memory (message history, working memory, semantic recall, observational memory), retrieval, guardrail processors, evals,
workflows, MCP client and server, and Studio, a local UI for chat, traces and evals. It ships 22 storage backends. A
hosted platform (Studio, server, observability) has a free tier and paid plans; its model gateway runs on prepaid
credit.

**Choose it when** you want workflows next to the agents, evals, a local UI to inspect runs, an MCP server of your own,
or a database backend ready today.

**Choose the gateway when** you want the business controls as configuration rather than as framework code: profiles per
tenant that bundle the model, the tools, the approvals and the limits, changed while the service runs; a usage adapter
that decides every model call from the tenant, the user, the profile, the purpose and a token estimate; a knowledge base
scoped per tenant, library and book; and every part replaceable behind its interface.

### 5.4 LiteLLM and Portkey

**What they are.** LLM proxies: one server between all your applications and the providers. LiteLLM is written in
Python, with parts moving to a Rust core, mostly opt-in; its proxy has virtual keys, budgets and rate limits per key,
user and team, routing with fallbacks and load balancing, a simple and a semantic cache, a built-in content filter and
guardrail integrations, and an admin UI. Portkey's open-source gateway is written in TypeScript and routes with
fallbacks, retries and load balancing; budgets, a semantic cache, workspaces and the prompt studio are on its hosted and
enterprise plans. Palo Alto Networks acquired Portkey in May 2026; it is now sold as Prisma AIRS AI Gateway. Neither
proxy server runs your application's own functions in an agent loop or keeps threads per tenant and user. Both proxies
can run MCP tool calls themselves (LiteLLM when `require_approval` is `"never"`, Portkey with its `@portkey-mcp`
server-side execution, beta); LiteLLM also keeps Responses API session state and a memory store; its Python SDK has an
agent loop in beta.

**They are another layer.** The gateway owns the conversation; a proxy owns the traffic. Use one when several
applications share keys and budgets, when you need fallbacks across providers or regions, or when you want a response
cache.

**Together.** Point the provider's `baseUrl` (`IProviderCredentials`, in `IAIGatewayConfig.llmClient.providers`) at the
proxy. `baseUrl` is set per provider: every model of that provider then goes through the proxy. It is the API root the
SDK adds the path to (`…/v1` for OpenAI, Anthropic and Mistral); without it, the SDK reads `OPENAI_BASE_URL`,
`ANTHROPIC_BASE_URL`, or for Amazon Bedrock `AWS_ENDPOINT_URL_BEDROCK_RUNTIME` and then `AWS_ENDPOINT_URL` from the
environment; Google and Mistral use their default address. The gateway sends the provider's own API there: the OpenAI
Responses API (`/responses`) for `OPENAI`, the Anthropic Messages API (`/messages`) for `ANTHROPIC`, and for an
embedding model of the knowledge base that provider's embeddings endpoint (`/embeddings` for `OPENAI`; `ANTHROPIC` has
no embedding models, so the knowledge base needs a model of another provider). An endpoint that serves only the Chat
Completions API (`/chat/completions`) does not work as an `OPENAI` `baseUrl`. Both proxies document both endpoints;
check the proxy's documentation for the APIs of Google, Mistral and Amazon Bedrock. The gateway's own tests do not run
against a proxy.

```ts
import {EModelProvider, IAIGatewayConfig} from "dyna-ai-gateway";

declare const baseConfig: IAIGatewayConfig;

const config: IAIGatewayConfig = {
  ...baseConfig,
  llmClient: {
    ...baseConfig.llmClient,
    providers: {
      ...baseConfig.llmClient.providers,
      // the proxy's key and address in place of the provider's
      [EModelProvider.OPENAI]: {apiKey: process.env.PROXY_KEY ?? "", baseUrl: "https://llm-proxy.internal/v1"},
    },
  },
};
```

Four things to know:

- The `providerModelId` of a model in the registry is the name the proxy knows the model by.
- The key travels as `Authorization: Bearer` for `OPENAI` and as `x-api-key` for `ANTHROPIC`; the gateway adds no header
  of its own (the SDK sends its standard ones, such as `anthropic-version`) and has no option for one. A proxy that
  wants a header of its own (Portkey's Anthropic example uses `x-portkey-api-key`) needs your own `ILLMClient`: [Class
  replacement](30-class-replacement.md).
- The gateway prices a call from its own model registry and reports it to your usage adapter; the proxy keeps its own
  count. Keep one of them as the budget that refuses a call, or both on different limits.
- With `contextAssembler.promptCaching` on, the gateway prepares the stable part of the system prompt for the cache of
  the provider the registry names: a cache marker for Anthropic and Amazon Bedrock, a cache key (no marker) for OpenAI,
  nothing for Google and Mistral. A Claude model reached through the proxy as an `OPENAI` model gets OpenAI's cache key,
  not Anthropic's marker. Register it as `ANTHROPIC`, with the proxy as the `baseUrl` of the `ANTHROPIC` provider, so
  the request carries Anthropic's marker; both proxies document Anthropic's prompt caching.

## 6. What the gateway does not do, and what to do instead

| Not in the gateway                                          | What to do instead                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
|-------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Database adapters (MongoDB, PostgreSQL, S3, a vector index) | Planned ([Roadmap](../70-roadmap.md)). Today you implement the repository and adapter interfaces on your database: [Storage adapters](20-adapters.md). The in-memory ones keep nothing across a restart, paused runs included.                                                                                                                                                                                                                                                    |
| A provider beyond the five                                  | An endpoint that serves the OpenAI Responses API or the Anthropic Messages API, such as a proxy, as the `baseUrl` of that provider ([5.4](#54-litellm-and-portkey)); or your own `ILLMClient` in `overrides`: [Class replacement](30-class-replacement.md).                                                                                                                                                                                                                       |
| A fallback model and load balancing                         | A proxy under the gateway ([5.4](#54-litellm-and-portkey)). Or your own `ILLMClient` that tries the next model inside the call. Calling `ask()` again after its `response` rejected is not the same: the question was stored on the thread before the model call, so a retry on the same `threadId` stores it twice, and a retry without one leaves the first call's thread behind. The gateway retries a transient provider error by itself (`llmClient.maxRetries`, default 2). |
| A response cache or a semantic cache                        | A proxy's cache. With `contextAssembler.promptCaching` on, the gateway marks the stable part of the system prompt for Anthropic's and Amazon Bedrock's cache and sends OpenAI a cache key: [Is the system prompt cached](../10-getting-started/90-faq.md#is-the-system-prompt-cached-and-what-does-it-cost).                                                                                                                                                                      |
| MCP servers                                                 | One `defineTool` per MCP tool you offer, with its zod schema; its `execute` calls the tool through an MCP client in your code. The tool policy, approvals and timeouts then apply to it as to every tool.                                                                                                                                                                                                                                                                         |
| OpenTelemetry export                                        | Your `ITraceRepository` writes each trace entry to your observability stack as well: [Storage adapters](20-adapters.md).                                                                                                                                                                                                                                                                                                                                                          |
| Evals, a prompt playground, a dashboard                     | Not built in; the learning loop is planned ([Roadmap](../70-roadmap.md)). Today: run your evaluation tool on the trace entries, which carry the model and the usage of each call, and the template version and the chunk ids of each answer call.                                                                                                                                                                                                                                 |
| Graph workflows and durable steps                           | Inside one run: guarded workflows (`requires`), tools offered in some steps (`visibleWhen`), a tool that ends the run (`endsRun`). Across steps of a business process: your job runner calls `ask()` or `run()` per step. A run a crashed server left running is failed by `recoverStuckRuns`, not continued.                                                                                                                                                                     |
| Agents as tools (sub-agents)                                | Later on the [Roadmap](../70-roadmap.md).                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Documents other than Markdown in the knowledge base         | Convert them to Markdown before ingestion, or replace the `IMdChunker` for another text format. A reranker is planned; today, your own `IKbRetriever`.                                                                                                                                                                                                                                                                                                                            |
| A browser, an edge runtime, Python                          | The gateway runs in a Node.js server ([Installation](../10-getting-started/20-installation.md)). Other clients reach it through your server's HTTP API.                                                                                                                                                                                                                                                                                                                           |
| Pushing the events to a client                              | Your transport (SSE, WebSocket) sends the call's `events`; for `useChat`, [`dyna-ai-gateway/vercel-ui`](../10-getting-started/50-vercel-chat-client.md).                                                                                                                                                                                                                                                                                                                          |
| A long track record                                         | The library is in beta, at 0.x: a release may break, and every break is listed in the package's `CHANGELOG.md` with its migration. The five projects above are at version 1 or later and have more integrations.                                                                                                                                                                                                                                                                  |

## 7. Which one to pick

| Your need                                                                                                 | Pick                                                                |
|-----------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|
| One model call or a short agent, any provider, in a front-end framework the SDK supports                  | Vercel AI SDK                                                       |
| A graph of steps, a large catalog of integrations, evals and prompt versions in a hosted service          | LangChain.js with LangGraph.js                                      |
| Agents and workflows in one framework, evals, a local UI, many storage backends ready today               | Mastra                                                              |
| Shared keys, budgets, fallbacks and caching for many applications, in any language                        | LiteLLM or Portkey                                                  |
| A conversation inside a multi-tenant business application, with policies, pauses and your own spend rules | `dyna-ai-gateway`, with a proxy under it when the traffic needs one |

## 8. Sources

Checked on 2026-11-23.

| Tool                       | Pages                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
|----------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Vercel AI SDK              | [Introduction](https://ai-sdk.dev/docs/introduction), [Providers](https://ai-sdk.dev/providers/ai-sdk-providers), [Loop control](https://ai-sdk.dev/docs/agents/loop-control), [Tool approvals](https://ai-sdk.dev/docs/agents/tool-approvals), [Policy tool approvals](https://ai-sdk.dev/docs/agents/policy-tool-approvals), [Workflow agent](https://ai-sdk.dev/docs/agents/workflow-agent), [Memory](https://ai-sdk.dev/docs/agents/memory), [Embeddings](https://ai-sdk.dev/docs/ai-sdk-core/embeddings), [Middleware](https://ai-sdk.dev/docs/ai-sdk-core/middleware), [Telemetry](https://ai-sdk.dev/docs/ai-sdk-core/telemetry), [MCP tools](https://ai-sdk.dev/docs/ai-sdk-core/mcp-tools), [AI Gateway](https://ai-sdk.dev/providers/ai-sdk-providers/ai-gateway), [AI Gateway budgets](https://vercel.com/docs/ai-gateway/observability-and-spend/budgets), [Caching](https://ai-sdk.dev/docs/advanced/caching), [Model fallbacks](https://vercel.com/docs/ai-gateway/models-and-providers/model-fallbacks)                                                                                                                                                                                                                                                                                                                                                                           |
| LangChain.js, LangGraph.js | [LangChain overview](https://docs.langchain.com/oss/javascript/langchain/overview), [LangGraph overview](https://docs.langchain.com/oss/javascript/langgraph/overview), [Providers](https://docs.langchain.com/oss/javascript/integrations/providers/overview), [Human in the loop](https://docs.langchain.com/oss/javascript/langchain/human-in-the-loop), [Interrupts](https://docs.langchain.com/oss/javascript/langgraph/interrupts), [Checkpointers](https://docs.langchain.com/oss/javascript/langgraph/checkpointers), [Stores](https://docs.langchain.com/oss/javascript/langgraph/stores), [Built-in middleware](https://docs.langchain.com/oss/javascript/langchain/middleware/built-in), [Guardrails](https://docs.langchain.com/oss/javascript/langchain/guardrails), [MCP](https://docs.langchain.com/oss/javascript/langchain/mcp), [Agent Server MCP](https://docs.langchain.com/langsmith/server-mcp), [LLM caching](https://docs.langchain.com/oss/javascript/integrations/llm_caching), [Frontend streaming](https://docs.langchain.com/oss/javascript/langchain/frontend/overview), [LLM Gateway spend policies](https://docs.langchain.com/langsmith/llm-gateway-spend-policies), [Pricing](https://www.langchain.com/pricing)                                                                                                                                               |
| Mastra                     | [Repository](https://github.com/mastra-ai/mastra), [Models](https://mastra.ai/models), [Human in the loop](https://mastra.ai/docs/agents/human-in-the-loop), [Memory](https://mastra.ai/docs/memory/overview), [Storage](https://mastra.ai/docs/storage), [Guardrails](https://mastra.ai/docs/agents/guardrails), [Request context](https://mastra.ai/docs/server/request-context), [Tracing](https://mastra.ai/docs/observability/tracing/overview), [Evals](https://mastra.ai/docs/evals/overview), [Workflows](https://mastra.ai/docs/workflows/overview), [Response cache](https://mastra.ai/reference/processors/response-cache), [Gateway routing](https://mastra.ai/docs/mastra-platform/gateway/models-and-routing), [Platform](https://mastra.ai/docs/mastra-platform/overview), [Pricing](https://mastra.ai/pricing), [Gateway usage and limits](https://mastra.ai/docs/mastra-platform/gateway/usage-and-limits), [MCP](https://mastra.ai/docs/connections/mcp), [AI SDK UI](https://mastra.ai/integrations/agentic-ui/ai-sdk-ui)                                                                                                                                                                                                                                                                                                                                                     |
| LiteLLM                    | [Repository](https://github.com/BerriAI/litellm), [License](https://github.com/BerriAI/litellm/blob/main/LICENSE), [Providers](https://docs.litellm.ai/docs/providers), [Responses API](https://docs.litellm.ai/docs/response_api), [Anthropic `/v1/messages`](https://docs.litellm.ai/docs/anthropic_unified), [Prompt caching](https://docs.litellm.ai/docs/completion/prompt_caching), [RAG ingest](https://docs.litellm.ai/docs/rag_ingest), [Evals API](https://docs.litellm.ai/docs/evals_api), [Agent harness](https://docs.litellm.ai/docs/harness), [Harness permissions](https://docs.litellm.ai/docs/harness/permissions), [Harness sessions](https://docs.litellm.ai/docs/harness/sessions), [Agent evaluation](https://docs.litellm.ai/docs/harness/evaluation), [Memory](https://docs.litellm.ai/docs/proxy/memory), [Routing](https://docs.litellm.ai/docs/routing), [Caching](https://docs.litellm.ai/docs/proxy/caching), [Budgets and rate limits](https://docs.litellm.ai/docs/proxy/users), [Guardrails](https://docs.litellm.ai/docs/proxy/guardrails/quick_start), [Content filter](https://docs.litellm.ai/docs/proxy/guardrails/litellm_content_filter), [Rust migration](https://docs.litellm.ai/rust-migration), [MCP](https://docs.litellm.ai/docs/mcp), [Production](https://docs.litellm.ai/docs/proxy/prod), [Enterprise](https://docs.litellm.ai/docs/enterprise) |
| Portkey                    | [Gateway repository](https://github.com/Portkey-AI/gateway), [AI gateway (Prisma AIRS)](https://portkey.ai/docs/product/ai-gateway), [Universal API](https://portkey.ai/docs/product/ai-gateway/universal-api), [Responses API](https://portkey.ai/docs/product/ai-gateway/responses-api), [Anthropic](https://portkey.ai/docs/integrations/llms/anthropic), [OpenTelemetry](https://portkey.ai/docs/product/observability/opentelemetry), [MCP gateway](https://portkey.ai/docs/product/mcp-gateway), [Remote MCP](https://portkey.ai/docs/product/ai-gateway/remote-mcp), [Vector stores](https://portkey.ai/docs/aigw/api-reference/vector-stores/list-vector-stores), [Cache](https://portkey.ai/docs/product/ai-gateway/cache-simple-and-semantic), [Budget limits](https://portkey.ai/docs/product/ai-gateway/virtual-keys/budget-limits), [Guardrails](https://portkey.ai/docs/product/guardrails), [Feature comparison](https://portkey.ai/docs/product/product-feature-comparison), [Acquisition by Palo Alto Networks](https://www.paloaltonetworks.com/company/press/2026/palo-alto-networks-completes-acquisition-of-portkey-to-secure-ai-agents)                                                                                                                                                                                                                                    |

## 9. Summary

- The Vercel AI SDK is the layer under the gateway; LangChain with LangGraph and Mastra are frameworks that overlap it;
  LiteLLM and Portkey are proxies that can sit under it.
- The gateway owns the conversation of a multi-tenant business application: tenants, threads, memory, the knowledge
  base, the tool policy, the pauses for a human, the usage adapter, guardrails and the trace.
- What it does not do has a way around it in most cases: a proxy, an interface you implement, or a class you replace
  ([chapter 6](#6-what-the-gateway-does-not-do-and-what-to-do-instead)).

## 10. FAQ

**Is `dyna-ai-gateway` a proxy like LiteLLM?** No. It is a library your server imports. A proxy can sit under it through
the provider's `baseUrl`.

**Does it replace the Vercel AI SDK?** No. It is built on it, and keeps it inside: your server code calls `ask()`,
`run()` and `resume()`, not the SDK (unless it replaces the `ILLMClient`). The browser may keep the SDK's `useChat`.

**Can the gateway's data live in my database?** Yes. Every store is an interface you implement on your database:
[Storage adapters](20-adapters.md). Every class can be replaced as well: [Class replacement](30-class-replacement.md).

**What happens to a paused run when the server restarts?** It waits in your `IRunRepository` and resumes on any server
instance, until it is resumed, cancelled or its pause expires (`humanGate.timeoutMs`, a day by default). What `resume`
answers before and after your scheduled `expirePausedRuns` closes it:
[Resume](../20-learn-the-gateway/040-human-in-the-loop.md#26-resume). On the in-memory repository, a restart loses it.
