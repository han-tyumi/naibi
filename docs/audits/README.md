# Audits

What has actually been read against a source, when, and what was wrong with it.
One record per pass, kept here rather than in `CONTRIBUTING.md` because a pass
record and a contributor guide age in opposite directions: the guide is edited
whenever it stops being true, and a pass record is a statement about a day that
has already happened.

`docs/decisions/` says why the **code** is shaped the way it is. This says what has
been verified about the **data**. Both are historical; neither is edited to
reflect a change of mind.

A record is written once and then left alone. The entry counts inside the older
ones are as they stood on 2026-12-26; until then they were corrected whenever an
entry moved to a later pass, and since then nothing maintains them.

**What a new pass adds is one file, and nothing here.** Name it
`YYYY-MM-DD-something.md` after the day in the entries' `checked.date`, say
`checked YYYY-MM-DD` in its text, and name every entry it read in backticks.
`npm test` fails on a game that no record of its date names. This page gets no
new row: a last line that every pass appends to is one that any two open pull
requests conflict over. See
[decision 0032](../decisions/0032-one-games-change-touches-no-shared-line.md).

**What is not here.** The standing state of the corpus — how many entries are
stamped, how many sources each check had, which entries should be assumed
unverified — lives in [`CONTRIBUTING.md`](../../CONTRIBUTING.md), because that is
what somebody about to change an entry needs. The lessons these passes taught,
which are guidance rather than record, live in
[the adding-games handoff](../specs/2026-08-06-adding-games-handoff.md). A
record here may say what a pass concluded on the day; that is history, not a
second copy of the rules.

## Passes up to 2026-12-26

Later ones are in this folder, which lists them by date.

| Date | Pass |
| --- | --- |
| [2026-08-01](2026-08-01-first-pass.md) | Wording compared against sources; facts not checked |
| [2026-08-03](2026-08-03-three-groups.md) | Three groups, re-read after the fingerprint changed |
| [2026-08-05](2026-08-05-background-joins-the-fingerprint.md) | Four entries whose `background` had never been compared |
| [2026-08-06](2026-08-06-omaha.md) | `omaha`, written for this collection rather than inherited |
| [2026-08-07](2026-08-07-three-trick-taking-entries.md) | Three trick-taking entries, written and checked in one sitting |
| [2026-08-08](2026-08-08-fifteen-audited.md) | The pass that separated wording from fact |
| [2026-08-09](2026-08-09-ten-audited.md) | Rules that point the wrong way |
| [2026-08-10](2026-08-10-ten-audited.md) | The last of the 2026-08-01 group, four re-reads, and two new entries |
| [2026-08-11](2026-08-11-alias-sweep.md) | Names and aliases swept against sources; no entry's rules read |
| [2026-08-11](2026-08-11-canfield-and-klondike.md) | `canfield` and `klondike`, read together for the name they share |
| [2026-08-11](2026-08-11-freecell-and-spider.md) | `freecell` and `spider`, on Solitaire Laboratory rather than a general-audience page |
| [2026-08-11](2026-08-11-golf-multiplayer.md) | `golf-multiplayer`; `golf` blocked by a source outage |
| [2026-08-11](2026-08-11-whist-and-pitch.md) | `whist` and `pitch`, the first of the 2026-08-03 group to be audited |
| [2026-08-11](2026-08-11-words-not-facts.md) | `conquian`, `dou-dizhu` and `piquet` |
| [2026-08-11](2026-08-11-zero-on-the-fifth.md) | `mau-mau`, emptying the 2026-08-05 pass |
| [2026-08-12](2026-08-12-golf-and-tripeaks.md) | `golf` and `tripeaks`, the same move in two games |
| [2026-08-12](2026-08-12-yukon-and-forty-thieves.md) | `yukon` and `forty-thieves`, and a mapped source that was the wrong game |
| [2026-08-12](2026-08-12-beggar-and-ratscrew.md) | `beggar-my-neighbour` and `egyptian-ratscrew`, one game and the same game with slapping |
| [2026-08-12](2026-08-12-tarneeb-and-twenty-nine.md) | `tarneeb` and `twenty-nine`, two auctions, and an entry that was mostly right |
| [2026-08-12](2026-08-12-rummy-pair.md) | `hand-and-foot` and `indian-rummy`, and a meld the entry did not have |
| [2026-08-12](2026-08-12-banking-pair.md) | `baccarat` and `red-dog`, two banked games and their rates |
| [2026-08-13](2026-08-13-pyramid-and-clock.md) | `pyramid` and `clock`, what counts as a win and a name that means four games |
| [2026-08-13](2026-08-13-speed-and-fan-tan.md) | `speed` and `fan-tan`, a deal that varies and a name that is not the bead game |
| [2026-08-13](2026-08-13-teen-patti.md) | `teen-patti`, a hedge that turned out right and a festival that was the wrong one |
| [2026-08-13](2026-08-13-tien-len.md) | `tien-len`, a base rule that came from the neighbour |
| [2026-08-14](2026-08-14-five-hundred-and-accordion.md) | `five-hundred` and `accordion`, a trump suit counted once and a reputation belonging to half a game |
| [2026-08-14](2026-08-14-koi-koi.md) | `koi-koi`, alone, and the end of the 2026-08-03 pass |
| [2026-08-15](2026-08-15-verbatim-resweep.md) | Every entry stamped before the 2026-08-14 fix, re-swept for verbatim reuse; no fact checked, so no stamp moved |
| [2026-08-16](2026-08-16-nested-prose-swept-and-stamped.md) | The 31% outside `PROSE_FIELDS` compared against sources for all 80 and stamped `checked.nested`; again no fact checked |
| [2026-09-16](2026-09-16-deal-notes-joined-the-nested-check.md) | `deal[].note` joined `nestedProse`; 30 sentences across 8 entries read against 17 source files, one verbatim run rewritten |
| [2026-09-16](2026-09-16-the-deck-line-joined-the-nested-check.md) | `decks` joined `nestedProse`; all 80 deck lines read against 160 source files, the one REUSE judged a rank list and left, and `rummy-500`'s deal notes corrected to the sourced range |
| [2026-12-26](2026-12-26-trump-game-findings.md) | 39 reported findings in seven trump games, each read against its cited source |
| [2026-12-26](2026-12-26-trick-taking-findings.md) | 21 reported rules findings in seven trick-taking entries, checked against their sources |
| [2026-12-26](2026-12-26-poker-casino-and-bluffing-findings.md) | Thirty-four reported findings in fifteen poker, casino and bluffing games, read against their sources; not a full audit |
| [2026-12-26](2026-12-26-rummy-and-matching-findings.md) | Eighteen reported findings across seven rummy and matching games, each checked against its cited source and fixed |
| [2026-12-26](2026-12-26-shedding-and-solitaire-findings.md) | Thirty-four reported findings in seventeen shedding, simple and solitaire games; not a full audit |
| [2026-12-26](2026-12-26-thirty-one-findings.md) | Thirty-one reported findings in ten games, read against their sources; not a full audit |

## The running tally

Counting only the deliberate audits — the passes that read an inherited entry
against its sources looking for **false statements** rather than for copied
wording. As of 2026-12-26:

**Audited 72, faulty 66, clean 6, errors 593.**

A later audit states its own line, in this form, in its own record. The total to
date is this one plus those.

The six clean ones are worth more than the number suggests. `skat`, `cribbage`,
`canasta`, `scopa`, `texas-holdem` and `gin-rummy` are six of the seven densest
scoring systems in the collection. The seventh is `contract-bridge`, which is
counted among the faulty on the strength of a single overtrick line — the honest
way to count it, but note where that error was: not in one of its numbers, all
of which are exact, but in a sentence describing a rate, in the entry with the
most arithmetic in the collection to get wrong. Across ten entries audited on
2026-08-09, not one arithmetic error was found at all.

**What survives is the arithmetic — the tables, the ladders, the thresholds,
everything somebody obviously sat down and checked. What fails is the prose
around it: who is allowed to do a thing, what happens on a tie, which of two
conventions is the common one, which direction the play goes, and — the
2026-08-10 batch's contribution — how the game ends.** Three of that batch's
five had the ending wrong, which is the part of a rule set nobody re-reads: you
learn a game from the top and stop paying attention once you can play a turn.
Look there first.
