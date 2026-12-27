# Sprint AI

An interactive TypeScript CLI and SDK for creating agents, selecting an active agent and starting a chat.

## Run locally

Install dependencies with `pnpm install`, then run `pnpm start`. Use the terminal menu to create an agent or select one from the registry.

## Offline evaluation

```sh
pnpm run build
node dist/evals/run.js --mock
```

This uses an offline mock provider and writes results under `evals/reports/`. The live evaluation script is separate and requires provider credentials. Keep credentials outside Git.

The CLI is in `src/cli/`, agent implementation in `src/sdk/`, and benchmarks in `src/evals/`.
