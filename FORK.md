# FORK.md

`Astera-org/pi` is a fork of [`earendil-works/pi`](https://github.com/earendil-works/pi). It carries one capability upstream doesn't have, and periodically merges upstream to stay current.

## Why this fork exists

This fork adds one capability that doesn't exist upstream:

- **Token-level logprobs in the `openai-completions` adapter** (`packages/ai/src/api/openai-completions.ts`, `packages/ai/src/types.ts`): `StreamOptions.logprobs`/`topLogprobs` and `TextContent.logprobs` let callers request and receive per-token logprobs from any provider routed through the shared `openai-completions` adapter (OpenAI, GLM/Z.AI, Kimi via Moonshot, Qwen, DeepSeek, and other OpenAI-compatible providers).

It was added in this fork's own commit history, and `packages/ai` is the only package it changes.

## How this differs from upstream day-to-day

For a normal user, this is a drop-in replacement for upstream: same CLI, same config, same everything else, plus the provider capability above. There is no other intentional behavioral divergence — the rest of this fork's own commits (on top of periodic upstream merges) are CI and repo-infrastructure changes (`.github/workflows/*`), not runtime changes. The one exception is session files written by an older fork release; see [Upgrading](#upgrading).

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

This builds `telemetry`, `schema`, `chord`, `tui`, `codemode`, `mcp`, `ai`, `durable`, `env` and `agent`, then `coding-agent`, producing the CLI entry point at `packages/coding-agent/dist/bundle/cli.js`. Run it directly with `node packages/coding-agent/dist/bundle/cli.js`, or `npm link` from `packages/coding-agent` to put `pi` on your `PATH`.

## Upgrading

Every release this fork has published (v0.85.1, v0.86.1, v1.0.0) carried `pi.replaceTranscript(messages, options?)`, which let an extension write a durable boundary into a session: context construction stopped at that entry and used its messages instead of the history before it. That API is gone.

Session files written by those releases can still contain `type: "transcript"` entries. Pi still reads them, so resuming such a session sends the model the same context as before the upgrade rather than the replaced history; the entries stay in the session for history, forking and branch navigation.

No API creates such an entry any more. They survive only by being copied: forking a session, extracting a branch to its own file, or resuming and continuing one carries the entry into the new file, where it keeps bounding context the same way.

## Staying in sync

This fork periodically merges upstream `main` with a real `git merge` (never a rebase or squash) to keep the sync tractable; expect periodic syncs rather than a one-time fork.
