# What is the AI gateway

A server-side TypeScript library between your application (or your agent) and the model providers. Your code calls it;
it calls the providers through the [Vercel AI SDK](https://ai-sdk.dev) and stores what a conversation needs behind
interfaces you implement or take in-memory.

```
 Application / Agent                 dyna-ai-gateway                              LLM providers
┌──────────────────┐   ask()    ┌───────────────────────────────────────┐        ┌─────────────┐
│  business logic  │   run()    │  prompt assembly · history · memory   │  AI    │  OpenAI     │
│  HTTP, UI, jobs  │ ────────▶  │  knowledge base · tools · policies    │  SDK   │  Anthropic  │
│                  │ ◀────────  │  human gate · usage · guardrails      │ ─────▶ │  Google     │
│  userContext     │  events    │  trace                                │        │  Mistral    │
│  (authenticated) │  response  └──────────────────┬────────────────────┘        │  Bedrock    │
└──────────────────┘                               │ repository / adapter        └─────────────┘
                                                   ▼ interfaces
                                    in-memory · your own (database adapters planned)
```

## What it does

| Part              | What the gateway does                                                                                         |
|-------------------|---------------------------------------------------------------------------------------------------------------|
| Calls             | `ask()` for one answer, `run()` for an agent loop, `resume()` after a pause; text or a typed object; streamed |
| Prompt            | the template, the profile's addendum, the call's instructions and context, the history, the cached block      |
| Tools             | your functions with a zod schema; a policy per call allows, denies or holds it for a human                    |
| Human in the loop | approval of a tool call, the model's questions as a form, review of the answer before the user sees it        |
| Memory            | the thread's history as a sliding window or a summary, the user's facts across threads                        |
| Knowledge base    | Markdown documents chunked, embedded and searched per tenant, library and book; citations                     |
| Usage and trace   | your adapter asked before every model call and told what it used; one trace entry per model call              |
| Guardrails        | built-in input and output rules, your own rules, a judge on the cheap model or the main one                   |

## What stays in your application

- **Authentication.** Every call carries the `userContext` your application authenticated: tenant, user, permissions, locale.
  The gateway knows no HTTP route, no session and no UI.
- **The transport.** A call returns its `events` and its `response`; how they reach a screen is your code. The
  [Vercel chat client](50-vercel-chat-client.md) is one ready-made transport.
- **The data.** Every store is an interface (`IAIGatewayConfig.<store>.repository` or `.adapter`). In-memory
  implementations ship with the package for tests, the sandbox and a first run: nothing they hold survives a restart.
- **The spend.** The gateway holds no budget, plan or quota; your usage adapter decides every call.

## How it is built

Every part of the gateway is a class with one job, held behind an interface. The second constructor argument takes a
factory per part, which returns your own class in its place; the rest of the gateway does not notice the swap.

```ts
const gateway = new AIGateway(config, {kbRetriever: (kbConfig, deps) => new MyKbRetriever(kbConfig, deps)});
```

Not needed to start. The details: [Class replacement](../60-architecture/30-class-replacement.md),
the reasons behind each behaviour: [Decisions](../60-architecture/90-decisions.md).

How it sits next to the Vercel AI SDK, LangChain, Mastra, LiteLLM and Portkey:
[How it compares](../60-architecture/15-how-it-compares.md).

Next: [Installation](20-installation.md).
