# AGENTS.md

You are an expert in JavaScript, Rspeedy, and Lynx application development. You write maintainable, performant, and accessible code.

## Read in Advance

Read docs below in advance to help you understand the library or frameworks this project depends on.

- Lynx: [llms.txt](https://lynxjs.org/next/llms.txt), **REQUIRED**.
  While dealing with a Lynx task, an agent **MUST** read this doc because it is an entry point of all available docs about Lynx.

- KotoLog Workflow Skill: `.agents/skills/kotolog-workflow/SKILL.md`, **REQUIRED** for every feature/fix ticket (`KTL-XXX`), PR, and architecture decision in this repository.

## Project Rules (Always On)

- Follow the `KTL-XXX` workflow (`To Do` -> `In Progress` + `feat/KTL-XXX-*` branch from `staging` -> `In Review` + PR to `staging` -> PR `staging` to `main`).
- **Zero-Hardcode Copy:** Put new ReactLynx user-facing text in `src/shared/locales/id/<domain>.ts` (`STRINGS` + `formatString`) and Android native strings in `android/app/src/main/res/values/`.
- **Feature-First & Co-located CSS:** Organize each feature in `src/features/<feature>/` with subfolders `views/` (screens), `components/` (feature cards/sheets/modals), and `logic/` (pure domain logic & controller hooks), plus `<feature>.css` and `index.ts`. Keep global CSS in `src/styles/` (all imported in `src/App.css`). Support `dark`, `midnight`, and `light` themes with explicit `.AppShell--light .<Class>` overrides.
- **Reuse Global Components & Modular `shared/`:** Use `src/shared/components/` (`AppButton`, `IconButton`, `FormField`, `AppCard`, `ToggleSwitch`, `OptionChips`, `HorizontalIndicator`, `BottomSheet`, `ConfirmDialog`, `ToastBanner`, `SegmentedControl`, `EmptyStateCard`) and split `hooks`, `constants`, `types`, and `services` by domain.
- **Single Source of Truth Version:** Read version from `package.json` via `APP_VERSION` (`src/shared/constants/app.ts`) — never hardcode app version strings.
- In ReactLynx JSX, `<input>` uses `default-value` (not `value`); pass `hideCloseButton` to `BottomSheet` when footer already has `Tutup`/`Batal`.
- Always run `npx tsc --noEmit`, `npm run test`, and `npm run build` before pushing.
- Keep secrets (`google-services.json`, `.env.development`, `.env.production`, `*.jks`, `keystore.properties`, `android/app/src/main/assets/main.lynx.bundle`) untracked.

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
