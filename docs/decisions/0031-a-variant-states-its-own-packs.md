# 0031. A variant states its own packs

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

A variant could say it seated a different table, but only a smaller one. A larger
table can need more packs, the filters answer "what can we play with what we
have", and there was nowhere to write the packs down:
`equipment.decks_by_players` is keyed inside the game's own player range, by rule
and by test. So `five-hundred` could describe its six-handed game in prose and no
filter could offer it to six people, and
[the census](../specs/2026-08-17-the-variant-player-count-census.md) lists the
other variants stuck behind the same rule.

The same gap hid variants that change nothing but the packs. Spiderette is Spider
with one deck, and somebody holding one deck was told there was no Spider for
them.

[The design](../specs/2026-08-14-variants-that-change-the-player-count-design.md)
set out three ways forward and shipped the third, smaller tables only, leaving the
choice between the other two to a person.

## Considered options

- **Put the deck requirement on the variant**, as an optional `decks` holding
  `standard_decks` and `decks_by_players` with the meanings they have on the
  entry. The design had turned this down as a second copy of `decks_by_players`.
  It is not one: the entry's map is about the entry's tables only. **Chosen.**
- **Widen the entry's step map** to take keys inside any variant's range. Fewer
  fields. Rejected: a step would no longer say whose it was, and two variants
  seating six from different numbers of packs could not both be written. It also
  has nothing to offer a variant like Spiderette, which changes the packs at a
  table the entry already covers.
- **Keep to smaller tables.** Rejected: it leaves out every case the request was
  about.
- **Assume the entry's packs when a larger variant says nothing.** Right for
  Knock-Out Whist and wrong for six-handed 500. Rejected, because the wrong answer
  looks exactly like the right one until somebody has dealt.

## Decision

A variant may carry `players`, `decks`, `changes` and `sources`. Whatever it
leaves out is the entry's. `asPlayed` in `packages/data` lays a variant over its
game and returns an ordinary entry, so the site's filter and `npm run pick` judge
a variant with the code that judges a game, and there is no second deck rule.

Both try the game by its own rules first. Only when that fails do they look at the
variants, in the order the entry lists them, and they name the first that fits.

The validator requires `decks` on any variant seating more players than its game,
even when one pack is still enough, and requires `sources`, drawn from
`sources_consulted`, on any variant stating players or decks. A variant seating no
more than its game may not restate the game's own packs.

## Consequences

**A stated count is now a claim with a name on it**, and somebody has to have read
that source. Where sources disagree, or give a family of games with no one answer,
the fields stay off and that variant is not found. No report lists those gaps.

**The validator checks that a source is named, not that it says so.** A wrong
count with a real source beside it passes.

**A range is still contiguous.** `mus` states 3 to 6 for a variant played by
three, five or six. It is harmless there because the game itself seats four and is
tried first. A variant played only by even numbers cannot be written.

**Everything else is inherited, and for some variants that is a little wrong.**
Six-handed 500 is filtered by the four-handed game's time and difficulty. Adding
fields for those would mean sourcing them too.

**Only one variant is named.** A game with two that fit shows the first, and the
reader meets the other on the page.
