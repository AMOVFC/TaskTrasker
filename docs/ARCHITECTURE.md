# Architecture

How the repository is laid out, what each module owns, and which direction
dependencies are allowed to run. The goal of this structure is that two
people (or two branches) can work on different features at the same time
and merge without conflicts.

If you are about to add a feature, the fastest route is
[Where does my change go?](#where-does-my-change-go).

---

## Surfaces

Four independent deployables, each with its own dependencies and release
pipeline. They share a database, not code.

| Path | What it is | Ships via |
| --- | --- | --- |
| `apps/web` | Next.js app (App Router), deployed to Cloudflare Workers via OpenNext | `.github/workflows/ci-cd.yml` |
| `apps/chrome-extension` | MV3 popup extension, plain scripts, no bundler | `.github/workflows/release-extension.yml` |
| `apps/mobile` | Expo shell wrapping the web app; Android via Gradle | `.github/workflows/play-store-deploy.yml` |
| `supabase/migrations` | Ordered SQL migrations, applied by CI | `.github/workflows/ci-cd.yml` |

A change confined to one surface cannot break another at build time. The
contract between them is the `tasks` table plus the columns listed in
`TASK_SELECT_FIELDS`.

---

## apps/web

Layered, with dependencies pointing strictly inward. A module may import
from the layers below it and never from the layers above.

```
app/            routes, server components, server actions
  └── components/     markup and interaction
        └── hooks/          state, effects, orchestration
              └── lib/            pure logic and transport
```

### `lib/tasks/` — the task domain

Pure, framework-free, and unit tested. No React, no `fetch`, no Supabase.
Anything here can be called from a test, from a server component, or from
the browser.

| Module | Owns |
| --- | --- |
| `constants.mjs` | Status values, `TASK_SELECT_FIELDS`, status priority, labels |
| `types.ts` | `TaskRecord` and the index types built from it |
| `due-date.mjs` | Natural-language date parsing, date formatting |
| `ordering.mjs` | Tree indexes, ordering, completion rules, drag-and-drop move planning |
| `grouping.mjs` | The bucketing each view renders (keyword, due date, upcoming, month grid) |
| `client.ts` | The only module that knows the `/api/tasks` URLs |
| `fixtures.ts` | Sample tasks for the demo page and local no-Supabase mode |

`constants.mjs` is the single source of truth for the task vocabulary. The
API layer, the server-rendered page and the Chrome extension all describe a
task the same way because they all read from it.

### `lib/api/` — the API layer

| Module | Owns |
| --- | --- |
| `tasks-api.mjs` | Payload validation and Supabase reads/writes. No HTTP knowledge |
| `result.mjs` | Pure unwrapping of `{ ok, status, error, cause }` results, and production error sanitisation |
| `http.ts` | The Next-coupled pieces: `errorResponse`, `logCause`, and the `requireUser` auth gate |

Route handlers under `app/api/` contain routing and orchestration only. A
handler should read as a list of steps, with every decision delegated.

### `hooks/` — state

| Hook | Owns |
| --- | --- |
| `use-task-store.ts` | The task list, pending flags, the error banner, and every mutation |
| `use-task-realtime.ts` | The Supabase subscription that keeps the list current |
| `use-persisted-state.ts` | `useState` backed by localStorage, SSR-safe |
| `use-workspace-preferences.ts` | The five display preferences |
| `use-completed-task-cleanup.ts` | Retention-window deletion of finished tasks |
| `use-dismiss-dropdowns.ts` | Outside-click handling for the native `<details>` menus |

`use-task-store.ts` is the only place a task is mutated. Components call its
actions; they never call `fetch`.

### `components/plan/` — the workspace

| File | Owns |
| --- | --- |
| `plan-workspace.tsx` | The shell: composes the hooks, publishes context, renders the active view |
| `workspace-context.tsx` | What a view is allowed to read and call |
| `workspace-toolbar.tsx` | The view picker and the preference controls |
| `task-tree-node.tsx` | The one interactive task row |
| `task-summary-card.tsx` | The read-only card every non-manual view uses |
| `ui.tsx` | Shared primitives: the split-button dropdown, the toggle switch |
| `views/` | One file per view, plus `registry.ts` |

Views take **no props**. They read what they need from the workspace
context, which is why adding state for one view never changes another
view's signature — and why two new views can be built on two branches
without touching the same lines.

#### The view registry

`views/registry.ts` maps a persisted id to a label and a component. Adding a
view is:

1. Write `views/my-view.tsx`. It takes no props and calls `useWorkspace()`.
2. Add one entry to `WORKSPACE_VIEWS`.

Nothing else changes — not the toolbar, not the shell, not another view.
View ids are persisted in the user's browser, so treat them as stable and
do not rename one that has shipped.

---

## apps/chrome-extension

No bundler, so modules are classic scripts that attach to a
`self.TaskTrasker.*` namespace and are loaded in dependency order by
`popup.html`. Pure modules use a dual export so Node can import them for
tests.

```
lib.js                 pure helpers: tree building, status cycling, due-date text
groups.js              pure: group colours, extraction, tree filtering
supabase-client.js     auth and the Supabase client
tasks-api.js           task CRUD
icons.js               inline SVG factory
popup-dom.js           the only file that looks elements up by id
popup-group-filter.js  the filter pill bar
popup-task-list.js     the task tree renderer
popup-edit-modal.js    the edit dialog
popup.js               controller: state, data loading, wiring
background.js          service worker: badge count, context menus
```

Views take callbacks and never load data themselves, so a markup change
cannot alter behaviour. If you add a script, add it to `popup.html` in
dependency order.

---

## CI/CD

`ci-cd.yml` is an orchestrator: triggers, the duplicate-run gate, and the
job graph. Each stage is a reusable workflow, so a change to one stage
does not touch the others.

| Workflow | Stage |
| --- | --- |
| `reusable-web-quality.yml` | Lint, typecheck, unit tests, dependency audit |
| `reusable-db-migrations.yml` | Detect changed migrations and apply them |
| `reusable-web-build.yml` | Build the OpenNext bundle, upload it as an artifact |
| `reusable-web-deploy.yml` | Deploy that bundle to a named Worker |

Dev and production deploys are the same workflow called with a different
Worker name.

### Versioning

`major.minor` live in `apps/web/package.json` and are bumped by hand for a
real release. CI derives the patch number from the commit count and passes
`NEXT_PUBLIC_APP_VERSION` to the build; `lib/app-version.ts` prefers it and
falls back to package.json locally.

CI does **not** commit a version bump. It used to, and because that commit
landed on `main` after every merge, every open branch was guaranteed to
conflict on `package.json` and `package-lock.json` — files nobody had
touched. Please do not reintroduce a bot that commits to `main`.

---

## Dependency rules

1. **Inward only.** `lib/` never imports from `hooks/` or `components/`;
   `hooks/` never imports from `components/`. The one deliberate exception
   is `use-workspace-preferences.ts`, which reads view ids from the
   registry so the default view stays defined in one place.
2. **One owner per concept.** Status values live in `constants.mjs`. Date
   parsing lives in `due-date.mjs`. The API URLs live in `client.ts`. If
   you need one of these somewhere new, import it — do not re-declare it.
3. **Views own no data.** A view renders what the context gives it. If a
   view needs new data, derive it in `lib/tasks/grouping.mjs` and expose it
   through the store or the context.
4. **Pure logic goes in `lib/`.** If you can describe the behaviour without
   mentioning React or the network, it belongs in `lib/` where it can be
   tested. This is the main reason the workspace stayed maintainable after
   being split.
5. **Surfaces do not import from each other.** `apps/web` and
   `apps/chrome-extension` deliberately keep separate copies of their small
   shared vocabulary; the database schema is the contract, not a package.

---

## Where does my change go?

| You want to… | Edit | Also touches |
| --- | --- | --- |
| Add a workspace view | `components/plan/views/<name>.tsx` + one line in `registry.ts` | nothing |
| Add a display preference | `hooks/use-workspace-preferences.ts` + one control in `workspace-toolbar.tsx` | nothing |
| Change how dates are parsed | `lib/tasks/due-date.mjs` | its test |
| Change ordering or the completion rule | `lib/tasks/ordering.mjs` | its test |
| Add or change a task mutation | `hooks/use-task-store.ts` | `lib/tasks/client.ts` if the request shape changes |
| Add a task field | migration → `lib/tasks/constants.mjs` → `lib/tasks/types.ts` → `lib/api/tasks-api.mjs` validation | the extension's `TASK_SELECT_FIELDS` |
| Change an API error shape | `lib/api/result.mjs` | its test |
| Restyle a dropdown or toggle | `components/plan/ui.tsx` | nothing |
| Change a CI stage | the matching `reusable-*.yml` | nothing |
| Change the extension's task rendering | `popup-task-list.js` | nothing |
| Change extension group filtering | `groups.js` | its test |

---

## Testing

`apps/web`: `npm test` runs the Node test runner over `test/*.test.mjs`.
Tests import the `lib/` modules directly — no React renderer, no DOM.

`apps/chrome-extension`: `npm test` covers `lib.js` and `groups.js`, the
two dual-export pure modules.

CI also runs `npm run lint` and `tsc --noEmit` for the web app.

The rule of thumb: if a piece of logic is hard to test, it is usually
because it is in the wrong layer. Move it down to `lib/` rather than
reaching for a heavier test harness.
