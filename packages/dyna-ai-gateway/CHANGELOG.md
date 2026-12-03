# Changelog

All notable changes to `dyna-ai-gateway` are listed here, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com); versions follow [semver](https://semver.org). A breaking change lists
what breaks, the migration, and an AI prompt that performs the migration in your codebase.

## [Unreleased]

## [0.0.13-beta.13] - 2026-12-03

### Changed

- **The log line of a trace entry that could not be saved carries a code.** When `ITraceRepository.save` throws during
  `Trace.record`, the line now starts with `Internal error 5387360651979: `; the call goes on as before. A log filter
  that matched the old text from its start needs the new prefix.

### Fixed

- **A model call without provider credentials no longer leaves an approved usage check without its `addUsage`.** The
  400 for a provider missing from `llmClient.providers` is now thrown before `IUsageAdapter.check`, in `complete` and in
  `embed`, so an adapter that reserves in `check` keeps no reservation for a call that could not run. Such a call is a
  400 even when the adapter would have denied it.

## [0.0.13-beta.12] - 2026-11-23

### Breaking changes

- **Only `dyna-ai-gateway` and `dyna-ai-gateway/vercel-ui` resolve; a deep import of a built file no longer does.** The
  `exports` map no longer carries `./dist/*`, so `dyna-ai-gateway/dist/…` fails with `ERR_PACKAGE_PATH_NOT_EXPORTED` in
  Node and finds no module in TypeScript (`moduleResolution` `node16`, `nodenext` or `bundler`). Affected: a host that
  imports a value or a type from a `dyna-ai-gateway/dist/…` path, often one an IDE's auto-import wrote. Such a path was
  never a supported entry.

  Migration: import from the package root, or from `dyna-ai-gateway/vercel-ui` for the Vercel UI module.

  ```ts
  // before
  import type {IAIGatewayConfig} from "dyna-ai-gateway/dist/types";

  // after
  import type {IAIGatewayConfig} from "dyna-ai-gateway";
  ```

  A name that the root does not export is not public; ask for it to be exported instead of reaching into `dist/`.

  AI prompt that performs the migration:

  ```text
  Migrate this codebase to the next dyna-ai-gateway release, whose package exports only two entries:
  "dyna-ai-gateway" and "dyna-ai-gateway/vercel-ui". Search the code for the string "dyna-ai-gateway/dist/".
  1. For each import or require from a "dyna-ai-gateway/dist/..." path, import the same names from "dyna-ai-gateway"
     instead; for a path under "dist/entries/vercel-ui" or "dist/vercel-ui", import them from
     "dyna-ai-gateway/vercel-ui". Keep `import type` as `import type`.
  2. If a name is not exported by either entry, do not keep the deep import: list the name and where it is used, and
     stop, so it can be reported to the library.
  Verify: `tsc` passes and the tests pass.
  ```

## [0.0.13-beta.10] - 2026-11-21

### Fixed

- **A `run()` with `outputSchema` no longer fails when the model calls a tool before it answers.** The step's tool calls
  were dropped and the run ended `FAILED` with `output_invalid_json`; they now run, and the next step gives the
  structured answer.
- **An empty tenant id (`tenantId: ""`) works with files.** `uploadFile`, `removeFilesByUser`, `deleteUserData` and
  `anonymizeUserData` were a 400 for it. Its files are stored at `/<path>/<userId>/<fileId>`; an `IBlobAdapter` of your
  own must keep that leading `/` in keys and in `removeByPrefix` prefixes.

## [0.0.13-beta.9] - 2026-11-10

### Breaking changes

- **The built-in tools are renamed `dyna_aigw_<name>`**: `dyna_aigw_ask_user_question`, `dyna_aigw_remember_user_fact`,
  `dyna_aigw_forget_user_fact`, `dyna_aigw_load_skill`. The prefix `dyna_aigw_` is reserved: an application tool whose
  name starts with it is a 400, in `toolRegistry.tools` when the gateway is constructed and in `additionalTools` when
  the call starts. Affected: a host that compares a tool name with an old literal (a renderer of tool parts, a reader of
  stored tool results or the trace, a test), and a host whose own tool name starts with `dyna_aigw_`. A run paused before
  the upgrade whose stored tools use an old name cannot be resumed: `resume` is a 400 (code `5387318840411`, the names in
  `data.legacyTools`) and the run stays paused; start a new run.

  Migration: compare with the exported `BUILT_IN_TOOL_NAMES`, never with a literal.

  ```ts
  // before
  if (part.toolName === "ask_user_question") renderQuestionForm(part.input);

  // after
  import {BUILT_IN_TOOL_NAMES} from "dyna-ai-gateway";

  if (part.toolName === BUILT_IN_TOOL_NAMES.ASK_USER_QUESTION) renderQuestionForm(part.input);
  ```

  An application tool named `ask_user_question` (or another old built-in name) is no longer a collision: it is the
  application's tool.

  AI prompt that performs the migration:

  ```text
  Migrate this codebase to the next dyna-ai-gateway release, which renames its built-in tools. Search for the string
  literals "ask_user_question", "remember_user_fact", "forget_user_fact" and "load_skill".
  1. Where a literal names the gateway's built-in tool (compared with a tool name, a toolName of a tool part or of a
     stored tool result, an expected value in a test), replace it with the constant exported by "dyna-ai-gateway":
     BUILT_IN_TOOL_NAMES.ASK_USER_QUESTION, .REMEMBER_USER_FACT, .FORGET_USER_FACT, .LOAD_SKILL
     (their values are "dyna_aigw_ask_user_question", "dyna_aigw_remember_user_fact", "dyna_aigw_forget_user_fact",
     "dyna_aigw_load_skill"). Leave a literal that names the application's own tool unchanged.
  2. Search for "dyna_aigw_" in the names of the application's own tools (defineTool({name}), toolRegistry.tools,
     additionalTools). Rename each one: the prefix is reserved and the gateway refuses it with a 400.
  3. Where the code calls resume(), handle a 400 with code 5387318840411: the run was paused before the upgrade and
     cannot continue; tell the user to start again.
  Verify: `tsc` passes and the tests pass.
  ```

## [0.0.13-beta.8] - 2026-11-09


### Fixed

- Fix readme links

## [0.0.1-beta.7] - 2026-11-09

### Added

- `ITurnBuilder` is exported from the package root, so a host that replaces the turn builder through
  `overrides.turnBuilder` can import the interface it implements.
- The documentation site: https://aneldev.github.io/dyna-ai-gateway/ (getting started, API reference, architecture),
  linked as the package `homepage` and from the README.

## [0.0.1-beta.6] - 2026-11-05

### Fixed

- `npm install dyna-ai-gateway` no longer fails with `ETARGET` on npm 11. `engines` no longer limits the npm version, and requires Node.js `>=24`.

## [0.0.1-beta.5] - 2026-11-05

### Breaking changes

- **Four members that the gateway never used are removed.** A host that only calls `ask()` / `run()` is not affected, and
  a host's own implementation of these interfaces keeps working. Affected, each only when it does this:

  - `IModelRegistry.getCaps`: a host that calls it, for example on `gateway.modelRegistry`.
  - `IHumanGate.getPending`: a host that calls it on an `IHumanGate`.
  - `IContextAssembler.estimateTokens`: a host that calls it on an `IContextAssembler`.
  - `IContextAssemblerDeps.turnBuilder`: a host whose `overrides.contextAssembler` factory reads it.

  Migration:

  ```ts
  // before
  const caps = await gateway.modelRegistry.getCaps({modelId});
  const pending = await humanGate.getPending({tenantId, runId});
  const tokens = contextAssembler.estimateTokens({request});

  // after
  const caps = (await gateway.modelRegistry.getModel({modelId})).caps;
  const run = await gateway.getPausedRun({tenantId, runId});
  const pending = run.status === ERunStatus.PAUSED ? run.pending ?? null : null;
  const tokens = (await contextAssembler.build({input})).estimatedInputTokens;
  ```

  `estimateTokens` has no direct replacement: the count comes with the assembled context. A factory that read
  `deps.turnBuilder` keeps its own `ITurnBuilder`.

  AI prompt that performs the migration:

  ```text
  Migrate this codebase to dyna-ai-gateway 0.0.1-beta.5, which removes four members. Search for `getCaps`,
  `getPending`, `estimateTokens` and `turnBuilder`, and change only the uses on objects of dyna-ai-gateway.
  1. `registry.getCaps({modelId})` on an `IModelRegistry` becomes `(await registry.getModel({modelId})).caps`.
  2. `humanGate.getPending({tenantId, runId})` on an `IHumanGate` becomes a read of the run:
     `const run = await gateway.getPausedRun({tenantId, runId});` then
     `run.status === ERunStatus.PAUSED ? run.pending ?? null : null`. `ERunStatus` is exported by the package.
  3. `assembler.estimateTokens({request})` on an `IContextAssembler` has no direct replacement. Where the request
     comes from `assembler.build({input})`, read `estimatedInputTokens` of the result. Otherwise stop and report the
     call, do not invent a count.
  4. In an `overrides.contextAssembler` factory, stop reading `deps.turnBuilder`: create the `ITurnBuilder` it needs
     itself. Keep the `overrides.turnBuilder` option of `AIGateway` and the `turnBuilder` of `IWorkingMemoryDeps`:
     they are unchanged.
  Verify: `tsc` passes and the tests pass.
  ```

### Added

- `AIGateway.getFileUrl({userContext, fileId, ttlSec?})`: a short-lived signed URL of the calling user's uploaded file
  (`ttlSec` defaults to 900), so a screen can show an image or open a PDF. Another user's file or an unknown id is a 404.
- `IGatewayAskInput.kbRetrieval` (`IKbRetrievalOptions`: `k?`, `minScore?`): how many knowledge-base chunks reach the
  prompt on this call and how close they must be; omitted, the retriever's config applies. It also works on `run()` and
  in the Vercel UI's call config, and is not read on a `resume()`.

### Changed

- The JSDoc of the whole public API is curated: every class, method, interface and config option says what it does, who
  needs it and its pitfalls, in the editor and in the `.d.ts`.

## [0.0.1-beta.4] - 2026-10-31

### Added

- **Skills** (D124): instructions the model loads on demand, `ISkill {name, description, body}`, on a profile
  (`IAIProfile.skills`) and on a call (`IGatewayAskInput.skills`). The seed `CHAT_MAIN` has a new `{skills}` slot after
  `{addendum}`, inside the cached block: a `run()` lists the skills by name and description and offers the built-in tool
  `load_skill` (`{name}` in, `{name, body}` out; `ILoadSkillInput` / `ILoadSkillResult`), an `ask()` gets the bodies whole.
  A name present in the profile and the call, or twice in one list, or empty, is a 400 before anything is stored, both
  at `upsertProfile` and at the call. `activeTools` cannot name `load_skill` (a 400, as for any tool the profile does
  not list). A stored `CHAT_MAIN` without `{skills}` drops the skills of a call with the WARNING issue `skills_slot_missing`.
  A paused run stores the skills its call brought (`IRun.skills`, emptied by `anonymizeByUser`); `resume()` offers them
  again with the skills of the profile it resumes on, the stored system prompt keeps the list of the start.
  `IAIGatewayConfig.skillRegistry` (optional) configures the `SkillRegistry`: `maxSkills` (default 50, the profile's and
  the call's together) and `maxBodyChars` (default 50 000), each a 400 at `upsertProfile` and at the call when exceeded;
  `IContextAssemblerDeps.skillRegistry` is a new dependency of a host's own `ContextAssembler`.

## [0.0.1-beta.3] - 2026-10-29

### Breaking changes

- **`IModelRequest.system` is `ISystemBlock[]`, not `string`.** Affects a host that overrides the `LLMClient` or the
  `ContextAssembler` (`overrides` of the `AIGateway` constructor), builds an `IModelRequest` itself, or reads
  `request.system` from a stored run or trace entry. A host that only calls `ask()` / `run()` is not affected:
  `IAnswerDebug.system` stays a string.

  The system prompt is now an ordered list of blocks, `{text: string; cache?: boolean}`, so a provider's prompt cache can
  be told where the stable part ends. `joinSystem({blocks})` (exported) gives the blocks as one text, the texts joined
  with a blank line.

  Migration — building a request:

  ```ts
  // before
  const request: IModelRequest = {modelId, system: "You are the assistant.", messages, maxOutputTokens};
  // after
  const request: IModelRequest = {modelId, system: [{text: "You are the assistant."}], messages, maxOutputTokens};
  ```

  Migration — reading a request:

  ```ts
  // before
  const text = request.system;
  // after
  import {joinSystem} from "dyna-ai-gateway";
  const text = joinSystem({blocks: request.system});
  ```

  AI prompt that performs the migration:

  ```text
  Migrate this codebase to dyna-ai-gateway 0.0.1-beta.3, where `IModelRequest.system` changed from `string` to
  `ISystemBlock[]` (`ISystemBlock` is `{text: string; cache?: boolean}`; both exported from "dyna-ai-gateway").
  1. Search for `system:` inside objects typed `IModelRequest`, and for `.system` reads on an `IModelRequest`
     (search terms: `IModelRequest`, `request.system`, `overrides: {llmClient`, `overrides: {contextAssembler`).
  2. Where a request is built with `system: <string>`, write `system: [{text: <string>}]`; an empty prompt becomes
     `system: []`.
  3. Where `request.system` is read as a string (passed to a provider, logged, counted, compared), replace it with
     `joinSystem({blocks: request.system})`, imported from "dyna-ai-gateway". A custom LLMClient for Anthropic may
     instead send one system block per entry and put `cacheControl: {type: "ephemeral"}` on the entry whose
     `cache` is true.
  4. Leave `IAnswerDebug.system` reads as they are: it is still a string.
  5. Verify: `tsc --noEmit` passes and the project's tests pass.
  ```

- **`IAIGatewayConfig.contextAssembler` is required, with two new required switches.** Affects every host: the gateway
  does not start (TypeScript error) until the config says whether the stable part of the system prompt is marked for the
  provider's prompt cache (`promptCaching`) and whether tenants may read each other's cache entries
  (`sharePromptCacheAcrossTenants`). Neither has a default: whoever configures the gateway decides.

  Migration — add the block (these values cache per tenant, with no sharing: the safe choice):

  ```ts
  // before
  const config: IAIGatewayConfig = {
    // …
    usageGuard: {adapter: new InMemoryUsageAdapter()},
    trace: {repository: new InMemoryTraceRepository()},
  };
  // after
  const config: IAIGatewayConfig = {
    // …
    usageGuard: {adapter: new InMemoryUsageAdapter()},
    contextAssembler: {promptCaching: true, sharePromptCacheAcrossTenants: false},
    trace: {repository: new InMemoryTraceRepository()},
  };
  ```

  A config that already has `contextAssembler: {reserveOutputTokens: …}` keeps it and adds the two switches next to it.
  The JSDoc of `IContextAssemblerConfig` says what each value means and costs.

  AI prompt that performs the migration:

  ```text
  Migrate this codebase to dyna-ai-gateway 0.0.1-beta.3, where `IAIGatewayConfig.contextAssembler` became required
  and `IContextAssemblerConfig` gained two required booleans, `promptCaching` and `sharePromptCacheAcrossTenants`.
  1. Find every object typed `IAIGatewayConfig` (search terms: `IAIGatewayConfig`, `new AIGateway(`).
  2. If it has no `contextAssembler`, add `contextAssembler: {promptCaching: true, sharePromptCacheAcrossTenants: false}`.
     If it has one (e.g. `{reserveOutputTokens: 2000}`), add the two keys inside it. A config built by spreading
     another config inherits the block from it: add it only to the base.
  3. Keep `sharePromptCacheAcrossTenants: false` unless the product runs one shipped profile text for every tenant
     and accepts that tenants share cache entries; read the JSDoc of `IContextAssemblerConfig` before setting `true`.
  4. Verify: `tsc --noEmit` passes and the project's tests pass.
  ```

### Added

- Prompt caching of the stable part of the system prompt. `CHAT_MAIN` has a `{cacheBreakpoint}` placeholder after
  `{addendum}`; with `contextAssembler.promptCaching: true` the prompt is sent as a stable block (marked for the provider's
  cache) and a per-call block. `sharePromptCacheAcrossTenants: false` scopes the stable block to the tenant with a
  `[cache scope <hash>]` line; `true` lets tenants share an entry and marks the tool definitions too
  (`IModelRequest.cacheTools`). A stored template with a per-call slot before the breakpoint is sent uncached with the new
  WARNING issue `prompt_cache_off`. See the FAQ, "Is the system prompt cached, and what does it cost?".
- Anthropic cache markers: on an Anthropic model the stable block is sent as its own system message with
  `cache_control: ephemeral` (the 5-minute cache), and with `cacheTools` the last tool definition too. Claude on Amazon
  Bedrock gets the same split with Bedrock's cache point on the stable block (no marker on the tools). The other providers
  receive the blocks joined as one string, as before.
- OpenAI `promptCacheKey`: on an OpenAI model a request with a stable block carries the provider option `promptCacheKey`,
  a hash of the stable block's text, so the calls that share the block are routed to the same cache. Without a stable
  block (caching off, a system job) the request is unchanged.
- `IUsage.cacheWriteInputTokens`: the prompt tokens a call wrote to the provider's cache, next to `cachedInputTokens` (the
  ones read) and `inputTokens` (the whole prompt). Reported to the usage adapter and the trace.
- `IModelCaps.costCacheReadPerMTokUsd` and `costCacheWritePerMTokUsd`: the cache prices of a model entry, both optional.
  Default on an Anthropic model: 0.1× and 1.25× `costInPerMTokUsd`; on any other provider: `costInPerMTokUsd`.

### Changed

- The cost estimate of a call (`ModelRegistry.estimateCostUsd`, the `costUsd` of the usage report and the trace entry)
  prices the cached tokens at the model's cache rates: the tokens read from the cache at `costCacheReadPerMTokUsd`, the
  ones written at `costCacheWritePerMTokUsd`, the rest of the prompt at `costInPerMTokUsd`. A call without cache tokens
  costs exactly what it did before.

- The shipped `CHAT_MAIN` template puts its stable layers first: the base text, the output format and the profile addendum,
  then the per-call "Today is … locale … timezone" line, the call's instructions and context, the memory and the knowledge
  base. The same layers, one of them moved: a prompt cache can now match the prefix across calls. A tenant's own stored
  `CHAT_MAIN` version is not touched. See `docs/architecture/System prompt production layers.md`.