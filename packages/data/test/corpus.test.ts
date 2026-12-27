/**
 * Properties that must hold across every entry in the corpus.
 *
 * The validator checks that entries are well formed. This checks that they can
 * actually be *drawn* and *read*: that every layout produces finite geometry,
 * every figure fits on a page, every shared figure reference resolves. A number
 * that comes out NaN here becomes an invisible card in the PDF, which is the
 * kind of thing nobody notices until it is printed.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import type { CardGame } from "naibi";
import {
  NESTED_FIELDS,
  NESTED_FIELD_NAMES,
  blocks,
  buildDiagram,
  buildFigure,
  decksNeeded,
  fieldKind,
  gameFiles,
  loadGames,
  loadSharedFigures,
  nestedProse,
  nestedProseFingerprint,
  playableWith,
  proseFingerprint,
  resolveFigures,
} from "naibi";

const games = loadGames();

test("there are games to check", () => {
  assert.ok(games.length >= 30, `only ${games.length} games loaded`);
});

test("games arrive sorted by display name", () => {
  const sorted = [...games].sort((a, b) =>
    a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  );
  assert.deepEqual(games.map((g) => g.name), sorted.map((g) => g.name));
});

test("every layout produces finite, positive geometry", () => {
  for (const game of games) {
    if (!game.layout) continue;
    const diagram = buildDiagram(game.layout);

    assert.ok(Number.isFinite(diagram.width) && diagram.width > 0, `${game.id}: width`);
    assert.ok(Number.isFinite(diagram.height) && diagram.height > 0, `${game.id}: height`);
    assert.ok(diagram.piles.length > 0, `${game.id}: drew no piles`);

    for (const pile of diagram.piles) {
      for (const card of pile.cards) {
        assert.ok(Number.isFinite(card.x) && card.x >= 0, `${game.id}: card x`);
        assert.ok(Number.isFinite(card.y) && card.y >= 0, `${game.id}: card y`);
      }
    }
    for (const label of diagram.labels) {
      assert.ok(Number.isFinite(label.y), `${game.id}: label y`);
      // A caption whose baseline falls past the bottom of the diagram is drawn
      // over whatever comes next.
      assert.ok(label.y <= diagram.height, `${game.id}: label below the diagram`);
    }
  }
});

test("every figure produces finite geometry and fits the page", () => {
  // Wider than this and the PDF has to shrink it below readable size. Fourteen
  // cards is the schema's limit; this is the practical one.
  const MAX_WIDTH = 14 * 36 + 74;

  for (const game of games) {
    for (const [index, figure] of (game.figures ?? []).entries()) {
      const where = `${game.id} figure ${index + 1}`;
      const built = buildFigure(figure);

      assert.ok(Number.isFinite(built.width) && built.width > 0, `${where}: width`);
      assert.ok(Number.isFinite(built.height) && built.height > 0, `${where}: height`);
      assert.ok(built.cards.length > 0, `${where}: drew no cards`);
      assert.ok(built.width <= MAX_WIDTH, `${where}: ${built.width} units wide`);
    }
  }
});

test("every figure_refs id resolves, and resolves into the game", () => {
  const shared = loadSharedFigures();
  const ids = new Set(Object.keys(shared));
  assert.ok(ids.size > 0, "no shared figures defined");

  for (const game of games) {
    for (const ref of game.figure_refs ?? []) {
      assert.ok(ids.has(ref), `${game.id} references unknown figure "${ref}"`);
      assert.ok(
        game.figures?.some((f) => f.caption === shared[ref]?.caption),
        `${game.id} references "${ref}" but it was not spliced in`,
      );
    }
  }
});

test("every prose section parses into at least one block", () => {
  for (const game of games) {
    for (const key of ["setup", "play", "goal_and_scoring"] as const) {
      assert.ok(blocks(game[key]).length > 0, `${game.id}: ${key} parsed to nothing`);
    }
  }
});

test("no prose section ends mid-list", () => {
  // A section whose last block is a one-item list is usually a bullet that lost
  // its siblings to a bad paste.
  for (const game of games) {
    for (const key of ["setup", "play", "goal_and_scoring"] as const) {
      const last = blocks(game[key]).at(-1);
      if (last?.kind === "list") {
        assert.ok(last.items.length > 1, `${game.id}: ${key} ends in a one-item list`);
      }
    }
  }
});

test("a game whose prose calls for another deck says so as data", () => {
  // The boolean this replaces was never read by anything, so it could say
  // "yes, sometimes" for years without a filter noticing. This asserts the
  // other direction: prose promising a second pack must be backed by a map,
  // or the filter goes on offering the game to someone who cannot play it.
  // "More decks than the baseline, tied to a number of players." Both halves
  // are needed. Without the player count, contract-bridge's convenience second
  // pack and red-dog's casino house style match; without the floor of two, the
  // baseline "1 standard deck" in every entry matches. Durak and Hearts change
  // the PACK with the count rather than the number of decks, and are correctly
  // not caught. Verified against all 72 entries: exactly the 14 with a map.
  const MORE = "[2-9]|1[0-2]|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|second|third|another|more";
  const ANY = "\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve";
  const promisesMoreDecks = new RegExp(
    `\\b(?:${MORE})\\s+(?:52-card |standard )?(?:packs?|decks?)\\b|\\b(?:packs?|decks?) per player\\b`,
    "i",
  );
  const tiedToPlayerCount = new RegExp(
    `\\b(?:${ANY})[- ](?:or more )?players?\\b|\\bper player\\b|\\bthan there are players\\b|\\b\\d+-player\\b`,
    "i",
  );
  const missing = games
    .filter((g) => promisesMoreDecks.test(g.decks) && tiedToPlayerCount.test(g.decks) && !g.equipment.decks_by_players)
    .map((g) => g.id);
  assert.deepEqual(missing, [], "prose promises more decks at a player count, with no decks_by_players");
});

test("every step map is keyed inside the game's player range", () => {
  const strays: string[] = [];
  for (const game of games) {
    for (const key of Object.keys(game.equipment.decks_by_players ?? {})) {
      const n = Number(key);
      if (!Number.isInteger(n) || n < game.players.min || n > game.players.max) {
        strays.push(`${game.id}:${key}`);
      }
    }
  }
  assert.deepEqual(strays, [], "step map keyed outside the game's player range");
});

test("a step map raises the requirement from its key upward", () => {
  // The numbers here used to say six, because bs's map said six while both of
  // its own prose statements said five. The map was the wrong one of the three
  // and was corrected; the test below this one is what would have caught it.
  const bs = games.find((g) => g.id === "bs")!;
  assert.equal(decksNeeded(bs, 4), 1, "four players still fit one pack");
  assert.equal(decksNeeded(bs, 5), 2, "five is where the second pack starts");
  assert.equal(decksNeeded(bs, 10), 2, "and it stays at two above that");
});

test("the deck prose and the deck map name the same threshold", () => {
  // `decks` and `equipment` say the same thing twice on purpose -- one for the
  // reader, one for the filters -- so they can disagree, and twice they did.
  // bs promised a second pack "for five or more players" while its map started
  // at six; president promised one "at about nine players" while its map said
  // eight, on a game seating at most eight. A reader and a filter gave
  // different answers, and nothing failed.
  //
  // Only prose that states a threshold in a form this can read is judged. The
  // rest is counted and named rather than passed over in silence, because a
  // check that quietly skips most of its subject reads exactly like a clean one.
  const WORDS: Record<string, number> = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
    eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  };
  const digits = (s: string) =>
    Object.entries(WORDS).reduce((t, [w, n]) => t.replace(new RegExp(`\\b${w}\\b`, "gi"), String(n)), s);
  // "5 or more" / "from 5 players" / "5+ players" / "at (about) 9 players" all mean N.
  const AT = /\b(\d+)\s+or\s+more\b|\bfrom\s+(\d+)\s+(?:players?|up)\b|\b(\d+)\+\s*players?\b|\bat\s+(?:about\s+)?(\d+)\s+players?\b/gi;
  // "more than 6" / "above 6" mean the step starts at 7.
  const ABOVE = /\b(?:more\s+than|above|over|past|beyond)\s+(\d+)\b/gi;

  const mismatched: string[] = [];
  let judged = 0;
  const unjudged: string[] = [];
  for (const game of games) {
    const map = game.equipment.decks_by_players;
    if (!map) continue;
    const prose = digits(game.decks);
    const stated = new Set<number>();
    for (const m of prose.matchAll(AT)) for (const g of m.slice(1)) if (g) stated.add(Number(g));
    for (const m of prose.matchAll(ABOVE)) stated.add(Number(m[1]) + 1);
    if (stated.size === 0) {
      unjudged.push(game.id);
      continue;
    }
    judged++;
    const lowestKey = Math.min(...Object.keys(map).map(Number));
    const lowestSaid = Math.min(...stated);
    if (lowestKey !== lowestSaid) {
      mismatched.push(`${game.id}: prose says ${lowestSaid}, map starts at ${lowestKey}`);
    }
  }

  assert.deepEqual(mismatched, [], "`decks` prose and `decks_by_players` disagree on when the next pack is needed");
  assert.ok(judged >= 6, `only ${judged} deck thresholds were readable; the patterns have stopped matching`);
  // Named, not hidden: these state their requirement in prose this cannot parse
  // (per-player games, and tables written as "1 deck for 2-5; 2 decks for 6-7").
  assert.deepEqual(
    unjudged.sort(),
    ["contract-rummy", "crazy-eights", "dou-dizhu", "golf-multiplayer", "hand-and-foot", "nertz"],
    "the set of entries whose deck threshold this cannot read has changed -- check the new one by hand",
  );
});

test("a per-player game climbs with every seat", () => {
  const nertz = games.find((g) => g.id === "nertz")!;
  assert.equal(decksNeeded(nertz, 2), 2);
  assert.equal(decksNeeded(nertz, 8), 8, "everyone plays their own deck");
});

test("a game with no map needs the same packs at every count", () => {
  const hearts = games.find((g) => g.id === "hearts")!;
  assert.equal(decksNeeded(hearts, 3), 1);
  assert.equal(decksNeeded(hearts, 6), 1);
});

test("standard_decks is the requirement decksNeeded gives at the minimum table, for every entry", () => {
  // The schema defines standard_decks as the requirement at a game's minimum
  // player count -- decksNeeded's own doc comment repeats the claim, and
  // pick.ts repeats it again, but nothing before this checked it. A step map
  // that keyed its own minimum to something other than standard_decks would
  // make the field's definition false for that entry, and stay silent until
  // someone read the two side by side.
  for (const game of games) {
    assert.equal(decksNeeded(game, game.players.min), game.equipment.standard_decks, game.id);
  }
});

test("a purpose-built pack is never playable from standard decks", () => {
  // standard_decks 0 means a pack ordinary cards cannot stand in for, so no
  // number of decks held may answer yes. This was a real defect in the picker
  // before it was one on the site.
  const koiKoi = games.find((g) => g.id === "koi-koi")!;
  assert.equal(playableWith(koiKoi, 2, 8), false);
});

test("the decks a table needs are the decks it is asked for", () => {
  const mauMau = games.find((g) => g.id === "mau-mau")!;
  assert.equal(playableWith(mauMau, 2, 1), true, "two players, one pack");
  assert.equal(playableWith(mauMau, 8, 1), false, "eight players want two");
  assert.equal(playableWith(mauMau, 8, 2), true);
});

/**
 * The walk that decides what the second fingerprint covers.
 *
 * `nestedProse` is the one definition of which fields sit outside
 * `PROSE_FIELDS` -- it replaced two copies, and the reason a constant exists for
 * the first list is that two copies is two chances to add a field and leave one
 * behind. Both directions, because a walk that quietly returned nothing would
 * make the fingerprint constant and the coverage count a lie.
 */
test("nestedProse finds every field outside PROSE_FIELDS and none inside it", () => {
  const game = {
    setup: "a".repeat(40),
    play: "b".repeat(40),
    goal_and_scoring: "c".repeat(40),
    background: "d".repeat(40),
    decks: "tuv",
    variants: [{ name: "Ab", description: "cdef" }],
    layout: { caption: "ghi" },
    figures: [{ caption: "jk", rows: [{ label: "l", cards: [{ note: "mn" }] }] }],
    deal: [{ players: 2, hand: 7, note: "rs" }],
    scoring_table: [{ item: "op", note: "q" }],
  } as unknown as CardGame;

  assert.deepEqual(
    nestedProse(game).map((p) => p.where),
    [
      "decks",
      "variants[0].name",
      "variants[0].description",
      "layout.caption",
      "figures[0].caption",
      "figures[0].rows[0].label",
      "figures[0].rows[0].cards[0].note",
      "deal[0].note",
      "scoring_table[0].item",
      "scoring_table[0].note",
    ],
  );
  // 3 + 2 + 4 + 3 + 2 + 1 + 2 + 2 + 2 + 1, and none of the four 40-character fields.
  assert.equal(nestedProse(game).reduce((n, p) => n + p.text.length, 0), 22);
});

test("the deck line is nested prose, though it is not nested", () => {
  // The set is defined by exclusion -- a string the schema allows, outside
  // PROSE_FIELDS, not in NOT_PROSE -- and `decks` is the first member that is a
  // plain top-level field rather than something hanging off a list. Read the
  // name as history, not as the rule.
  //
  // It is prose and it is published: 5,262 characters over 80 entries, printed
  // as "Deck:" on every page of the booklet, in the index table, on every game
  // page of the site and in each page's meta description. 42 of its 44 distinct
  // values run to seven words or more, and seven of them judge how people
  // actually play -- "eight is the casino norm and six is usual online".
  const game = { decks: "6 to 8 standard decks shuffled together" } as unknown as CardGame;
  assert.deepEqual(nestedProse(game), [
    { where: "decks", text: "6 to 8 standard decks shuffled together" },
  ]);

  // And an entry without one emits nothing rather than an empty passage.
  assert.deepEqual(nestedProse({} as unknown as CardGame), []);
});

test("editing the deck line is an edit the stamp notices", () => {
  // The property the sweep was for. Until 2026-09-16 this text could be
  // rewritten with no fingerprint moving and no stamp going stale.
  const one = { decks: "1 standard deck (52 cards)" } as unknown as CardGame;
  const two = { decks: "1 standard deck (52 cards), jokers removed" } as unknown as CardGame;
  assert.notEqual(nestedProseFingerprint(one), nestedProseFingerprint(two));
});

test("a deal note is nested prose, because it is prose and it is printed", () => {
  // It was the one text-bearing field outside PROSE_FIELDS that this walk did
  // not reach, and `scoring_table[].note` -- its twin, one table over -- was
  // reached all along. So validate could say "variant descriptions, captions
  // and table notes" were compared against a source for 80 of 80 entries while
  // half the table notes had never been compared against anything, and could
  // report the gap as zero by leaving those characters out of the total it
  // measured the gap against.
  //
  // 30 sentences across 8 entries, 1,350 characters. They are not labels:
  // rummy-500's say how many packs to shuffle together, and since v0.14.0 they
  // are printed in the booklet.
  const game = {
    deal: [
      { players: 2, hand: 7, note: "One 52-card pack." },
      { players: 6, hand: 7, removed: "the twos", note: "Two packs, 104 cards." },
      { players: 3, hand: 5 },
    ],
  } as unknown as CardGame;

  assert.deepEqual(nestedProse(game), [
    { where: "deal[0].note", text: "One 52-card pack." },
    { where: "deal[1].note", text: "Two packs, 104 cards." },
  ]);
});

test("a deal note moving between rows is an edit the stamp notices", () => {
  // Same rule as a caption moving between figures: the row is which player
  // count the note is about, so the same words against a different count is a
  // different claim.
  const one = { deal: [{ players: 2, hand: 7, note: "x" }, { players: 3, hand: 7, note: "y" }] };
  const two = { deal: [{ players: 2, hand: 7, note: "y" }, { players: 3, hand: 7, note: "x" }] };
  assert.notEqual(
    nestedProseFingerprint(one as unknown as CardGame),
    nestedProseFingerprint(two as unknown as CardGame),
  );
});

test("the nested fingerprint moves when a caption moves between figures", () => {
  // The field path is hashed with the text. The same words describing a
  // different drawing is an edit, and a stamp should notice -- which it cannot
  // if only the concatenated text is hashed.
  const one = { figures: [{ caption: "x" }, { caption: "y" }] } as unknown as CardGame;
  const two = { figures: [{ caption: "y" }, { caption: "x" }] } as unknown as CardGame;
  assert.notEqual(nestedProseFingerprint(one), nestedProseFingerprint(two));
});

test("a shared figure's caption is inside the nested fingerprint", () => {
  // The entries with `figure_refs` carry captions that live in
  // shared/figures.json, and `loadGames` splices them in before anything reads
  // them -- the originality check included. So the fingerprint of such an entry
  // depends on the splice, and a consumer that reads the file itself and skips
  // it fingerprints a different entry.
  //
  // That is not hypothetical. The validator read the files directly and did not
  // splice, which nothing noticed while `checked.nested` was unset everywhere.
  // The instant the corpus was stamped on 2026-08-16, all four entries with
  // `figure_refs` reported themselves edited since a check made minutes
  // earlier, because the stamp covered captions the validator could not see.
  // Both sides go through `resolveFigures` now, and this pins the reason.
  const shared = loadSharedFigures();
  const referencing = gameFiles()
    .map((path) => JSON.parse(readFileSync(path, "utf8")) as CardGame)
    .filter((game) => (game.figure_refs?.length ?? 0) > 0);
  assert.ok(referencing.length > 0, "no entry uses figure_refs, so this proves nothing");

  const loaded = new Map(games.map((game) => [game.id, game]));
  for (const raw of referencing) {
    const unresolved = nestedProseFingerprint(raw);
    const resolved = nestedProseFingerprint(resolveFigures({ ...raw }, shared));
    assert.notEqual(
      unresolved,
      resolved,
      `${raw.id}: resolving its shared figures changes its nested prose not at all, ` +
        "so this test cannot tell the two paths apart",
    );
    assert.equal(
      resolved,
      nestedProseFingerprint(loaded.get(raw.id)!),
      `${raw.id}: resolving the file by hand disagrees with loadGames`,
    );
  }
});

test("every entry's nested prose is found, and it is most of them", () => {
  // Against the real corpus rather than a fixture: a walk that missed a whole
  // container would pass the fixture above and quietly cover nothing here.
  const games = loadGames();
  const carrying = games.filter((game) => nestedProse(game).length > 0);
  assert.equal(carrying.length, games.length, "an entry has no nested prose at all");
  assert.ok(
    new Set(games.map((game) => nestedProseFingerprint(game))).size === games.length,
    "two entries share a nested fingerprint, so the walk is not reading them",
  );
});

/**
 * The walk's order is part of its fingerprint, and nothing else here pins it.
 *
 * `nestedProseFingerprint` hashes the passages in the order `nestedProse`
 * emits them, so moving one `add` call above another changes every fingerprint
 * in the corpus without changing a word of any entry. Every stamp would report
 * itself edited, on 80 entries at once, and the field set a record now carries
 * could not tell that from a real edit -- the set is identical, only the order
 * moved. There is no clever check for it; there is a frozen number.
 *
 * Over a fixture rather than a real entry, so editing a caption in the corpus
 * does not churn it. Change these only if the hash function itself changes, and
 * expect to re-stamp the corpus when you do.
 */
const EVERY_KIND = {
  setup: "one",
  play: "two",
  goal_and_scoring: "three",
  background: "four",
  decks: "a",
  variants: [{ name: "b", description: "c", changes: "k" }],
  layout: { caption: "d" },
  figures: [{ caption: "e", rows: [{ label: "f", cards: [{ note: "g" }] }] }],
  deal: [{ note: "h" }],
  scoring_table: [{ item: "i", note: "j" }],
} as unknown as CardGame;

test("the order the walk reads fields in is pinned, because the fingerprint depends on it", () => {
  assert.equal(
    nestedProseFingerprint(EVERY_KIND),
    "39d15e8c7f03000f",
    "the nested walk emits its fields in a different order or shape than it did; every stamp in " +
      "the corpus has just gone stale, and not because any entry was edited",
  );
  assert.equal(
    proseFingerprint(EVERY_KIND),
    "f582fef7466fe068",
    "PROSE_FIELDS is a different list or a different order than it was",
  );
});

test("NESTED_FIELDS is what the walk emits, not a list written beside it", () => {
  // Derived from a schema-maximal entry, so this is really asking whether the
  // schema still describes everything the walk can reach. A field the walk
  // visits that the schema does not allow would be missing here, and a stamp
  // would then record less than it covered.
  assert.deepEqual(
    [...NESTED_FIELDS],
    [...new Set(nestedProse(EVERY_KIND).map(({ where }) => fieldKind(where)))],
    "NESTED_FIELDS and the walk disagree about which fields are read",
  );

  // And every one of them is in use, so the list is not quietly carrying a
  // field no entry has and no stamp covers.
  const inCorpus = new Set<string>();
  for (const game of loadGames()) {
    for (const passage of nestedProse(game)) inCorpus.add(fieldKind(passage.where));
  }
  assert.deepEqual(
    NESTED_FIELDS.filter((field) => !inCorpus.has(field)),
    [],
    "a field is in NESTED_FIELDS that no entry in the corpus carries",
  );
});

test("every field the walk reads has a name, and every name a field", () => {
  // Three printers describe this set in English -- the coverage line, the
  // prevalence gate's boundary and its note about what --outside still misses --
  // and all three used to keep their own copy. All three said "both tables'
  // notes", which named `scoring_table[].note` and quietly left out
  // `scoring_table[].item`: 9,174 characters, the fourth largest field in the
  // walk, described in none of them. There is one copy now, and this is what
  // stops it going short again.
  assert.deepEqual(
    NESTED_FIELDS.filter((field) => !(field in NESTED_FIELD_NAMES)),
    [],
    "a field the walk reads has no English name, so every line that lists the set is short",
  );
  assert.deepEqual(
    Object.keys(NESTED_FIELD_NAMES).filter((field) => !NESTED_FIELDS.includes(field)),
    [],
    "a name is left over from a field the walk no longer reads",
  );
});
