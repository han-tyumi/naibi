# 0032. One game's change touches no line another game's would

- **Status:** Accepted
- **Date:** 2026-12-28
- **Supersedes, in part:**
  - [0004](0004-generated-output-is-committed-and-gated.md) — the site is no
    longer committed. The Markdown still is, for the reason given there.
  - [0008](0008-booklet-is-linked-not-copied.md) — there is no committed booklet
    to link. The link has gone to the release asset since 0015.
  - [0013](0013-vendor-the-fonts-and-gate-the-booklet.md) — the booklet is built
    by the gate rather than compared by it. The vendored fonts stay.
  - [0017](0017-deploy-the-site-from-actions-after-the-tests.md) — the deploy
    builds the site. It still waits for Validate and still takes the commit that
    passed.
  - [0023](0023-audit-records-are-a-third-kind-of-document.md) — the index stops
    listing every pass, and the counts stop being kept.

## Context

Every merge to `main` made every other open pull request conflict. In the week of
2026-12-20, eight merges caused eight updates to other branches, each with a
rebuild and another review, and none of those reviews found anything.

Five content pull requests from that week (#66, #72, #73, #74 and #75) were
test-merged in pairs, each as it stood before its first merge of `main`. **All
ten pairs conflicted, for two separate reasons:**

| File | Pairs, of 10 |
| --- | --- |
| `rendered/naibi.pdf`, `site/sw.js`, `site/search-index.json` | 10 |
| `docs/audits/README.md` | 10 |
| older records in `docs/audits/` | 10 |
| the variant player count census | 1 |
| `rendered/*.md`, `prevalence-baseline.json`, the changelog, the version | 0 |

The first reason is output that covers the whole collection in one file. The
second is the audit ledger. Its counts had to add up to the collection, so
re-reading a game meant correcting the count in the record it left, the count in
the record it joined, and the index. Fixing either reason alone would have left
all ten pairs in conflict.

## Considered options

- **Take the site and the booklet out of git, and build them where they are
  used** — chosen.
- **Let only the release commit write them.** Rejected: a release commit does
  not start Deploy, so readers would have been served search and print files from
  the release before. A stale `sw.js` also keeps its old cache name, so returning
  readers would have seen neither the new rules nor the notice that there are
  any. And it keeps a copy in the tree that is stale by design between releases,
  which is what 0004's gate exists to prevent.
- **Keep everything, and make the conflict cheap to fix.** Rejected: GitHub's own
  merge ignores custom merge drivers, so every pull request would still show the
  conflict and still need the update.
- **Keep the audit counts, and generate them.** Rejected: a generated total in a
  committed file is still one line that every pull request rewrites.

## Decision

No committed file holds a value that every game's pull request has to change.

**Generated output.** `rendered/*.md` and the diagrams stay committed and stay
compared by `npm run render -- --check`: they are one file per game. `site/` and
`rendered/naibi.pdf` are gitignored. The gate and Validate build both, so a
broken build still fails before a merge. Deploy builds the site from the commit
Validate passed, and Release builds the booklet it attaches.

**The audit ledger.** The rule is asked game by game: a record in `docs/audits/`
for the date of an entry's `checked` stamp must name that entry. A pass adds one
file. The index covers passes up to 2026-12-26 and is not extended, the tally in
it is as of that date, and counts inside older records are no longer corrected.

**Counts of games.** The README says "80+", and its families are listed without
numbers. An exact count is worse than a conflict: two pull requests that each add
a game write the same new number, merge cleanly, and leave `main` wrong.

## Consequences

**The booklet can no longer be opened from the repository's file list.** Readers
get the last release's copy, which the README and the site already linked, and a
pull request's copy is an artifact on its Validate run. It falls behind `main`
only by changes that earn no release.

**Deploy now runs a build.** 0017 avoided that so the published site could not
differ from the reviewed one. The inputs are the same commit and the same
lockfile, but nothing compares the two results. A build that fails there stops
before publishing, and the live site stays as it was.

**A pull request's diff no longer shows what it does to the site.** The preview
does.

**Nothing says how many entries each audit covers, or lists the passes with a
line of description each.** The first can be computed from the entries. The second
is now the file names in a folder.

**Two conflicts are left, both between neighbours.** `rendered/index.md` is one
table per family with one row per game, and `prevalence-baseline.json` is one
list with a block per game. Two pull requests still conflict there when they
change index facts (players, deck, time, difficulty) or claims of games that sit
next to each other, or add games at the same spot. Removing the first would mean
giving up the table people browse on GitHub; the second could become one file per
game if it starts to happen.

**Nothing enforces the rule in general.** Tests hold the cases above. A new
hand-kept total somewhere else would bring the problem back without failing
anything.
