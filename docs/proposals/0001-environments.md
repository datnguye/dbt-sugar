# 0001. Environments: UAT and PROD next to the project

- Status: Accepted
- Author: Dat Nguyen
- Spec sections touched: Data sources (Environments, OTel records), Snapshot, Run archive, History, CLI, Page, Library, Diff tab

## Problem

Sugar shows what dbt does on your laptop. The runs people worry about happen in UAT and PROD, and the question before a merge is "what does this branch break in PROD", not "what differs from `main`".

## Verified facts

- Fixture logs copied into `PROD/` and `UAT/` folders are read as ordinary projects: 53 nodes, counts and suggestions all there (`sugar -d PROD -d UAT --no-diff`).
- A longer `otel.jsonl` copied over a shorter one was read from the middle and the new run never appeared. Syncs do exactly that.
- `data-prober`, dbt 2.0.14 on DuckDB: `eval_args.target` and `num_threads` are on the Invocation SpanStart when `--target` or `DBT_TARGET` is given. With the profile's default they are only on SpanEnd, and nowhere for a killed run, a missing profile, `deps` or `docs generate`.
- Same probe: two manifests of the same code with targets `dev` and `prod` give 0 changes, unless code reads `target` in configs, `ref()` or `enabled`; then those nodes show as changed.

## Proposal

`--env NAME=<dir>` attaches a synced folder to the project. The header gets a button per environment with its worst state, the Diff tab accepts an environment as base, history compares runs of one target only, and reading survives what syncs do: replaced logs, files arriving one by one, fresh modification times, runs cut off before they end.

## Spec delta

Applied to `docs/spec.md` in the sections above; the boundary is [decision 0007](../decisions/0007-environments-are-synced-folders.md).

## Tests

- Unit: `cli/args`, `cli/start`, `dbt/archive`, `dbt/base`, `dbt/otel`, `dbt/logtail`, `dbt/source`, `core/builder`, `core/snapshot`, `history/store`, `web/lib/view`
- Playwright: switch to PROD and back, pick PROD as the Diff base
- Playground: `npm run playground -- --envs` shows jaffle with UAT and PROD

## Out of scope

- Fetching files from S3, CI artifacts or dbt platform
- Environments for more than one project at a time; an environment as the compare side
- Live remote runs; warehouse queries; the `data-ui` globe, which needs daily row counts and storage layout that dbt's files don't have

## Open questions

None.
