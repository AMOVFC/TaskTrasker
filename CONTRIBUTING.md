# Contributing

This repository is set up so that several changes can be in flight on
separate branches at once and still merge cleanly. That property is easy to
lose, so this page covers how to keep it.

Read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) first — in particular
[Where does my change go?](docs/ARCHITECTURE.md#where-does-my-change-go),
which usually answers the question directly.

---

## Working on a branch

```bash
git checkout -b feature/short-description
```

Before pushing, from `apps/web`:

```bash
npm run lint
npx tsc --noEmit
npm test
```

And from `apps/chrome-extension`, if you touched it:

```bash
npm test
```

CI runs the same checks. It also builds the app, which is the only step
that catches server/client boundary mistakes, so if you changed anything
about how a component is rendered, run `npx next build` locally too.

---

## Keeping branches from colliding

Most merge conflicts here have been structural rather than genuine
disagreements about code. A few habits avoid nearly all of them.

**Add a file rather than extending one.** The registries exist for this.
A new view is a new file plus one registry line. A new CI stage is a new
reusable workflow plus one job. Two branches adding two views touch two
different files and one shared line each.

**Put logic at the lowest layer that can hold it.** A rule expressed as a
pure function in `lib/` is a small, isolated diff. The same rule inlined
into a component is a diff in the middle of a file everyone else is also
editing.

**Do not re-declare shared vocabulary.** Status values, the selected
column list, the API URLs and the date parser each have exactly one home.
Importing costs nothing; a second copy silently drifts and then two
branches "fix" it differently.

**Split unrelated work into separate branches.** A refactor and a feature
in one branch produce a diff nobody can review and a merge nobody can
resolve. They are two branches.

**Rebase on `main` before opening a PR**, and again if the PR sits for a
few days. Small, frequent merges conflict far less than large, rare ones.

### Files worth pausing over

These are shared by everything, so a careless change is felt everywhere:

- `apps/web/lib/tasks/constants.mjs` — the task vocabulary
- `apps/web/lib/tasks/types.ts` — `TaskRecord`
- `apps/web/components/plan/workspace-context.tsx` — what every view can read
- `supabase/migrations/` — append only; never edit an applied migration
- `.github/workflows/ci-cd.yml` — the job graph

Changing one of these is fine. Just expect it to touch other branches, and
say so in the PR.

### Things that reliably cause conflicts

- **A bot that commits to `main`.** CI used to bump the version in
  `apps/web/package.json` after every merge, which conflicted every open
  branch against files nobody had touched. The version now comes from the
  build. Please do not add anything that pushes commits to `main`.
- **Reformatting a file you are also changing.** The real change disappears
  into the noise and every other branch conflicts on it. Reformat in its
  own commit, or not at all.
- **Renaming a shipped view id.** Ids are persisted in users' browsers.
  Change the label; leave the id.

---

## Database changes

Migrations live in `supabase/migrations/` and are named
`YYYYMMDDNNNN_description.sql`. They are applied in filename order by CI
when a run touches that directory.

- Append a new migration; never edit one that has already been applied.
- Adding a column is not finished until `TASK_SELECT_FIELDS` in
  `apps/web/lib/tasks/constants.mjs`, the `TaskRecord` type, the validation
  in `lib/api/tasks-api.mjs` and the extension's copy of the field list all
  know about it. `group_name` was missed in one of those places and the
  same task loaded with two different shapes depending on the code path.
- If two branches both add a migration, filenames sort them. Check the
  order still makes sense after merging.

---

## Commits and pull requests

Commit messages use a `type(scope): summary` subject — `feat(web):`,
`fix(extension):`, `refactor(web):`, `ci:`, `docs:` — followed by a body
explaining *why*. The diff already shows what changed.

A pull request should say what changed, why, and how you verified it. If
it touches one of the shared files listed above, mention that too so
whoever merges next knows to rebase.

---

## Adding a new surface

If you add another client, keep it a sibling under `apps/`, with its own
dependencies, its own tests and its own workflow. Surfaces talk to the
database, not to each other. The small amount of duplicated vocabulary
that results is cheaper than a shared package that couples every client's
release to every other client's.
