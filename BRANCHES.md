# Branches in this fork

This repository is a fork of https://github.com/cds-snc/platform-forms-client (remote
`upstream`). Work is split by where it belongs.

| Branch | Contains | Rule |
| --- | --- | --- |
| `main` | Upstream `main`, unmodified | Only ever fast-forwarded from `upstream/main`. |
| `feature/*` | One change suited to GC Forms itself | Branched from `main`, touches application code only, nothing fork-specific. Each can be offered upstream as a pull request as it stands. |
| `pcf` | `main` + the `feature/*` branches in use + `embed/` and this file | The branch other projects consume. Fork-only files live here and nowhere else. |

## Routine

Take a new upstream release:

```sh
git fetch upstream
git switch main && git merge --ff-only upstream/main
git switch feature/<name> && git rebase main      # for each feature branch still open
git switch pcf && git merge main feature/<name>   # then rebuild embed/ and retest
```

Start a change that GC Forms could use: branch `feature/<name>` from `main`, and merge it into
`pcf` when it is ready. Once upstream accepts it, it arrives through `main` and the feature
branch is deleted.

Start a change that only makes sense for an embedding host: commit it on `pcf`, under `embed/`.
If it needs to edit application files, that is a sign it belongs in a `feature/*` branch.

## Feature branches

- `feature/managed-data-sources`: pluggable data sources for managed choices
  (`lib/managedData`).
