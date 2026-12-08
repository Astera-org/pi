# FORK.md

`Astera-org/pi` is a fork of [`earendil-works/pi`](https://github.com/earendil-works/pi). It carries a capability upstream doesn't have, and periodically merges upstream to stay current.

## Why this fork exists

This fork adds one capability that doesn't exist upstream:

- **Token-level logprobs in the `openai-completions` adapter** (`packages/ai/src/api/openai-completions.ts`, `packages/ai/src/api/simple-options.ts`, `packages/ai/src/types.ts`): `StreamOptions.logprobs`/`topLogprobs` and `TextContent.logprobs` let callers request and receive per-token logprobs from any provider routed through the shared `openai-completions` adapter (OpenAI, GLM/Z.AI, Kimi via Moonshot, Qwen, DeepSeek, and other OpenAI-compatible providers).

It was added in this fork's own commit history and is not present upstream.

## How this differs from upstream day-to-day

For a normal user, this is a drop-in replacement for upstream: same CLI, same config, same extension API, same everything else, plus the provider capability above. There is no other intentional behavioral divergence — the rest of this fork's own commits (on top of periodic upstream merges) are CI and repo-infrastructure changes (`.github/workflows/*`, `scripts/`) and a few test-only changes (adjustments in `packages/ai/test`, and `packages/coding-agent/test/context-rewriting-accounting.test.ts`, which pins upstream's context token estimate for extensions that rewrite context with the `context` event), not runtime changes.

## Install

This fork isn't published to npm under a different package name, so `npm install @earendil-works/pi-coding-agent` gets you upstream, not this fork. To get this fork:

**Prebuilt binary**: download a platform binary (`pi-<platform>.tar.gz`/`.zip`) from [Astera-org/pi releases](https://github.com/Astera-org/pi/releases). No Node.js required.

**Build from source** (this is a monorepo; the coding agent package depends on several sibling packages):

```bash
git clone https://github.com/Astera-org/pi
cd pi
npm install --ignore-scripts
npm run build
```

This builds `telemetry`, `schema`, `chord`, `tui`, `codemode`, `mcp`, `ai`, `durable`, `env`, `agent`, then `coding-agent` (the order of the root `build` script), producing the CLI entry point at `packages/coding-agent/dist/bundle/cli.js`. Run it directly with `node packages/coding-agent/dist/bundle/cli.js`, or `npm link` from `packages/coding-agent` to put `pi` on your `PATH`.

## Staying in sync

This fork periodically merges upstream `main` with a real `git merge` (never a rebase or squash) to keep the sync tractable; expect periodic syncs rather than a one-time fork.
