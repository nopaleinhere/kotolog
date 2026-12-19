# AGENTS.md

You are an expert in JavaScript, Rspeedy, and Lynx application development. You write maintainable, performant, and accessible code.

## Read in Advance

Read docs below in advance to help you understand the library or frameworks this project depends on.

- Lynx: [llms.txt](https://lynxjs.org/next/llms.txt), **REQUIRED**.
  While dealing with a Lynx task, an agent **MUST** read this doc because it is an entry point of all available docs about Lynx.

- KotoLog Workflow Skill: `.agents/skills/kotolog-workflow/SKILL.md`, **REQUIRED** for every feature/fix ticket (`KTL-XXX`), PR, and architecture decision in this repository.

## Project Rules (Always On)

- Follow the `KTL-XXX` workflow (`To Do` -> `In Progress` + `feat/KTL-XXX-*` branch from `staging` -> `In Review` + PR to `staging` + CI/Firebase App Distribution -> PR `staging` to `main`).
- Always run `npx tsc --noEmit`, `npm run test`, and `npm run build` before pushing.
- In ReactLynx JSX, `<input>` uses `default-value` (not `value`); support `dark`, `midnight`, and `light` themes in `src/App.css`.
- Keep secrets (`google-services.json`, `.env.development`, `.env.production`, `*.jks`, `keystore.properties`) untracked.

## Commands

- `npm run dev` - Start the dev server

- `npm run build` - Build the app for production

- `npm run preview` - Preview the production build locally

- `npm run test` - Run the tests with Rstest

## Debugging

- `agent-lynx` debugs a running Lynx page. Use it to inspect the UI, read logs, and interact with elements. The `lynx-devtool` skill lists the commands.

## Related Docs

- Rsbuild: <https://rsbuild.rs/llms.txt>

- Rspack: <https://rspack.rs/llms.txt>
