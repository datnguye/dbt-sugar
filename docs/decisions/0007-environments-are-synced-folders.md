# 0007. Upper environments are synced folders, not connections

- Status: Accepted
- Date: 2026-12-20

## Context

UAT and PROD run dbt on a scheduler or in CI, on machines sugar can't see. Their state matters most: what failed last night, and what a branch would break there. Checked with fixture logs copied into `PROD/` and `UAT/` folders: sugar reads them like any project, because everything it knows comes from files ([0001](0001-otel-log-as-live-source.md)). A remote view would need authentication, which [0002](0002-read-only-local-only.md) keeps out.

## Decision

- An environment is a local folder with the `logs/` and `target/` of its dbt jobs, named with `--env NAME=<dir>` and attached to the one project being watched.
- Getting the files there (an artifact download, a bucket sync) is the job of whoever runs dbt. Sugar never fetches them and knows no storage service.
- An environment is only read: sugar runs neither git nor dbt for it, and can't start a run in it.

## Consequences

- **Easier:** no warehouse or cloud credentials, no new dependency, and [0002](0002-read-only-local-only.md) holds unchanged.
- **Harder:** the page is as fresh as the last sync, and a run that is cut off by a sync looks unfinished until the next one.
- **Forbidden:** storage clients, remote URLs in `--env`, warehouse queries to fill in what dbt's files don't say.

## Revisit when

People need to watch a remote run second by second. That is a new decision with authentication designed in.
