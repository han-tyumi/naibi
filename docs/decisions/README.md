# Decisions

Why this project is the way it is. One record per decision that would otherwise
have to be reconstructed from the code, kept here rather than in the README so
that "how do I use this" and "why is it like this" stop competing for the same
page.

Each record is written once and not restated elsewhere. If the README needs to
mention a decision it links here, because the failure this project keeps fighting
is two copies of something drifting apart.

A record is **Accepted** until it is **Superseded by** a later one, which it
links to. Records are not edited to reflect a change of mind — a new one is
written and the old one says so. What was believed at the time is the useful
part.

| # | Decision | Status |
| --- | --- | --- |
| [0001](0001-run-typescript-directly.md) | Run TypeScript directly, with no build step | Accepted |
| [0002](0002-data-is-the-source-everything-generates.md) | The data is a package; every output generates from it | Accepted |
| [0003](0003-licensing.md) | CC BY-SA 4.0 for the text, MIT for the code | Accepted |
| [0004](0004-generated-output-is-committed-and-gated.md) | Commit generated output, and gate it against going stale | Accepted; superseded in part by [0032](0032-one-games-change-touches-no-shared-line.md) |
| [0005](0005-hand-rolled-site.md) | A hand-rolled static site rather than a framework | Accepted |
| [0006](0006-cache-first-with-an-update-notice.md) | Cache first, and tell the reader when a new version lands | Accepted |
| [0007](0007-originality-is-checked-against-sources.md) | Check originality against source text, never by searching phrases | Accepted |
| [0008](0008-booklet-is-linked-not-copied.md) | Link the booklet from the site rather than copying it in | Accepted; superseded in part by [0032](0032-one-games-change-touches-no-shared-line.md) |
| [0009](0009-documentation-structure.md) | Split documentation by how it ages, and deviate from MADR's directory | Accepted |
| [0010](0010-figures-wrap-in-the-geometry.md) | Wrap figures in the geometry, not in the stylesheet | Superseded |
| [0011](0011-target-320-css-pixels.md) | Target 320 CSS pixels, and wrap orders but never combinations | Accepted |
| [0012](0012-the-booklet-cannot-be-byte-gated.md) | Make the booklet reproducible on one machine, but do not gate it | Superseded |
| [0013](0013-vendor-the-fonts-and-gate-the-booklet.md) | Vendor the fonts, and gate the booklet after all | Accepted; superseded in part by [0032](0032-one-games-change-touches-no-shared-line.md) |
| [0014](0014-type-check-the-browser-assets-in-place.md) | Type-check the browser assets in place rather than converting them | Accepted |
| [0015](0015-semantic-versions-cut-by-tag.md) | Semantic versions on the data package, cut by pushing a tag | Accepted |
| [0016](0016-releases-cut-themselves-from-commit-subjects.md) | Releases cut themselves, from conventional commit subjects | Accepted |
| [0017](0017-deploy-the-site-from-actions-after-the-tests.md) | Deploy the site from Actions, after the tests rather than beside them | Accepted; superseded in part by [0032](0032-one-games-change-touches-no-shared-line.md) |
| [0018](0018-branch-previews-at-a-subpath.md) | Branch previews at a Pages subpath, from a composed `site` branch | Accepted |
| [0019](0019-the-worker-declines-the-preview-subtree.md) | The site's service worker declines the preview subtree | Accepted |
| [0020](0020-the-bar-is-measured-from-a-bounded-sample.md) | Measure the originality bar from a bounded sample of pairs | Accepted |
| [0021](0021-two-payload-budgets-and-what-happens-at-them.md) | Two payload budgets, and what happens when one is reached | Accepted |
| [0022](0022-two-games-may-answer-to-one-name.md) | Two games may answer to one name | Accepted |
| [0023](0023-audit-records-are-a-third-kind-of-document.md) | Audit records are a third kind of document, and leave CONTRIBUTING | Accepted; superseded in part by [0032](0032-one-games-change-touches-no-shared-line.md) |
| [0024](0024-docs-holds-documentation.md) | `docs/` holds documentation; the generated site is `site/` | Accepted |
| [0025](0025-a-wording-fix-amends-the-check.md) | A wording-only rewrite amends the check rather than restamping it | Accepted |
| [0026](0026-a-second-fingerprint-for-the-nested-prose.md) | A second fingerprint, over the prose that hangs off the structured data | Accepted |
| [0027](0027-the-prevalence-gate-fires-on-frozen-claim-hashes.md) | The prevalence gate fires on frozen claim hashes | Accepted |
| [0028](0028-a-baseline-rewrite-is-scoped-and-never-silent.md) | A baseline rewrite is scoped and never silent | Accepted |
| [0029](0029-the-nested-set-is-defined-by-exclusion.md) | The nested set is defined by exclusion, not by shape | Accepted |
| [0030](0030-a-stamp-records-which-fields-it-covered.md) | A stamp records which fields it covered | Accepted |
| [0031](0031-a-variant-states-its-own-packs.md) | A variant states its own packs | Accepted |
| [0032](0032-one-games-change-touches-no-shared-line.md) | One game's change touches no line another game's would | Accepted |

## The format

A trimmed [MADR](https://adr.github.io/madr/): a `# NNNN. Title` heading, a
Status and Date, then **Context**, **Considered options**, **Decision**,
**Consequences**.

Status is one of `Proposed`, `Accepted`, `Rejected`, `Deprecated` or
`Superseded`. A rejected decision is worth a record — the next person to have the
idea deserves to find out it was already weighed.

MADR's YAML front matter (decision-makers, consulted, informed) is left out: it
serves organisations with stakeholders to track, and here it would be empty
ceremony. The directory is `docs/decisions/`, which is where MADR puts it. It sat at the
repository root until 2026-08-09, because `docs/` was the generated site and got
deleted on every build — see [0009](0009-documentation-structure.md) for that
reasoning and [0024](0024-docs-holds-documentation.md) for why it no longer
applies.

Two rules that matter more than the shape. **Considered options** must name what
was rejected and why, because "did you think about X?" is the question a record
exists to answer. **Consequences** must state what the decision costs; a record
with only upsides is advocacy, and the test rejects a stub there.

`npm test` checks numbering, headings, statuses, sections and this index, so a
record added and not listed fails the build.
