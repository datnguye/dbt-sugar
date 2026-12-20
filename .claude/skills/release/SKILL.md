---
name: release
description: Cut a release of dbt-sugar - collapse the spec into one fresh contract, pick the semver from conventional commits, draft release notes, and verify. The GitHub release, made on the user's yes, creates the MAJOR.MINOR.PATCH tag (no v prefix) and publishes to npm; no version bump commit.
---

# Release

1. **Start clean.** The working tree is clean, you're on `main`, and `main` is up to date with `origin/main`. If not, stop and say why.
2. **Collapse the spec into a fresh contract.**
   - Every accepted proposal in `docs/proposals/` should already be in `docs/spec.md`. Check that it is, then delete the proposal. Keep `0000-template.md` and any proposal still in Draft.
   - Remove pointers from the spec to proposals, and wording that tells history ("now", "no longer", "since 0002").
   - Re-read the whole spec once from the top. Split overlong bullets, and make sure the engineering loop and out-of-scope lists match `CONTRIBUTING.md` and `CLAUDE.md`.
   - Run the `spec-reviewer` subagent on `docs/spec.md` alone and fix every finding.
3. **Pick the version.** Run `git fetch --tags` (release tags are made on GitHub), then list the commits since the last tag: `git log $(git describe --tags --abbrev=0 2>/dev/null || git rev-list --max-parents=0 HEAD)..HEAD --oneline`.
   - `!` or `BREAKING` → major (minor while on `0.x`)
   - any `feat` → minor
   - otherwise → patch
4. **Draft the release notes** in a scratchpad file, not in the repo (there is no CHANGELOG; GitHub releases are the history). Use Features, Fixes and Quality sections, with one line per user-visible change in the spec's words and no commit hashes. Write them for people.
5. **Verify.** Run `/verify`, `npm run spec-guard` and `npm pack --dry-run`. The tarball should list only `src/` (minus `src/scripts`), `LICENSE`, `README.md` and `package.json`.
   - Don't bump the version: `package.json` stays at `0.0.0`, and `publish.yml` takes the version from the tag.
6. **Land the docs.** If step 2 changed anything, commit it as `docs: collapse the spec for <version>` and get it onto `main` like any other change. Never squash or force-push `main`. Wait for CI on `main` to pass.
7. **Release.** The GitHub release creates the tag and publishes to npm, which can't be undone.
   - Show the user the version and the notes. Create the release only on a yes to that step: `gh release create <version> --target <sha of main> --title <version> --notes-file <notes>`, with a bare `MAJOR.MINOR.PATCH` tag, no `v`. Otherwise the user creates it on GitHub.
   - Never run `npm publish` yourself.
8. **Check.** Watch the `publish` workflow, then wait for `npm view dbt-sugar dist-tags.latest` to show the version: npm can take a few minutes after the workflow succeeds. Install it in a temp folder and run `sugar --version`.
