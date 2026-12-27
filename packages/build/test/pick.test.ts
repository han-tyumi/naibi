/**
 * The picker's filter and its deck labels, run without touching process.argv.
 *
 * Asserted against the real corpus rather than fixtures, because the answers
 * under test are ones a reader would get.
 */

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import assert from "node:assert/strict";
import type { CardGame } from "naibi";
import { asPlayed, decksNeeded, loadGames } from "naibi";
import type { PickOptions, VariantPick } from "../pick.ts";
import { deckLabel, pick, variantDeckLabel } from "../pick.ts";

const games = loadGames();

/** Everything on the shelf, so only the table and the pack count decide. */
const pickAnyPack = (options: PickOptions) =>
  pick(games, { jokers: true, special: true, ...options });

const has = (list: CardGame[], id: string) => list.some((game) => game.id === id);

const variantOf = (rows: VariantPick[], id: string) => rows.find((row) => row.game.id === id);

const variantName = (options: PickOptions, id: string) =>
  variantOf(pickAnyPack(options).viaVariant, id)?.variant.name;

test("one deck and eight players does not offer a game that wants two packs", () => {
  // standard_decks alone is the requirement at the SMALLEST table. At eight
  // players mau-mau wants a second pack.
  assert.equal(has(pickAnyPack({ decks: 1, players: 8 }).base, "mau-mau"), false);
});

test("the same game is still offered at a table it fits", () => {
  assert.equal(has(pickAnyPack({ decks: 1, players: 3 }).base, "mau-mau"), true);
});

test("with no player count, the smallest table is judged", () => {
  // Nothing else is knowable: the reader has not said how many they are.
  assert.equal(has(pickAnyPack({ decks: 1 }).base, "mau-mau"), true);
});

test("a purpose-built pack is never offered for a count of standard decks", () => {
  assert.equal(has(pickAnyPack({ decks: 8, players: 2 }).base, "koi-koi"), false);
});

// --- the printed deck count ------------------------------------------------

test("the deck count printed is the one needed at the table asked for", () => {
  // The filter went through decksNeeded; the printed column still read
  // standard_decks directly, so the display kept saying "1 deck" for a table
  // the filter itself now knew needed two.
  const bs = games.find((g) => g.id === "bs")!;
  assert.equal(deckLabel(bs, 4), "1 deck", "four still fits one pack");
  assert.equal(deckLabel(bs, 8), "2 decks", "eight is past bs's own five-player step");
});

test("with no player count given, the minimum table is printed", () => {
  const bs = games.find((g) => g.id === "bs")!;
  assert.equal(deckLabel(bs), "1 deck");
});

test("a special deck that also scales says both, not just the pack name", () => {
  // special_deck ?? count short-circuited before the count was ever computed,
  // so mau-mau printed its pack name and never told the reader the count
  // doubles at six or more.
  const mauMau = games.find((g) => g.id === "mau-mau")!;
  assert.match(deckLabel(mauMau, 8), /German pack/);
  assert.match(deckLabel(mauMau, 8), /2 decks/);
  assert.doesNotMatch(deckLabel(mauMau, 3), /2 decks/);
});

test("a special deck with no scaling still prints just the pack name", () => {
  const koiKoi = games.find((g) => g.id === "koi-koi")!;
  assert.equal(deckLabel(koiKoi, 2), koiKoi.equipment.special_deck);
});

// --- variants --------------------------------------------------------------

test("a game seating N only through a variant is offered separately, not hidden", () => {
  const { base, viaVariant } = pickAnyPack({ players: 2 });
  assert.equal(variantOf(viaVariant, "skat")?.variant.name, "Officers' Skat");
  assert.equal(has(base, "skat"), false);

  // Anything seating two outright belongs in the first group, never here.
  for (const { game } of viaVariant) {
    assert.ok(
      game.players.max < 2 || game.players.min > 2,
      `${game.id} seats 2 outright and should not be in the variant group`,
    );
  }
});

test("a game that fits by its own rules names no variant, even when one fits too", () => {
  // Four is inside both Five Hundred's own three to five and Menagerie's four
  // to eight inside Snap's two to six.
  const { base, viaVariant } = pickAnyPack({ players: 4 });
  for (const id of ["five-hundred", "snap"]) {
    assert.equal(has(base, id), true, `${id} seats four by its own rules`);
    assert.equal(variantOf(viaVariant, id), undefined, `${id} is listed twice`);
  }
});

test("six players find Five Hundred through its six-handed form", () => {
  assert.equal(variantName({ players: 6 }, "five-hundred"), "Six-handed");
  assert.equal(variantName({ players: 6, decks: 2 }, "five-hundred"), "Six-handed");
});

test("one deck finds no form that needs two", () => {
  assert.equal(variantName({ players: 6, decks: 1 }, "five-hundred"), undefined);
  for (const players of [undefined, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    for (const { game, variant } of pickAnyPack({ players, decks: 1 }).viaVariant) {
      const played = asPlayed(game, variant);
      assert.ok(
        decksNeeded(played, players ?? played.players.min) <= 1,
        `${game.id}: "${variant.name}" was offered to somebody holding one deck`,
      );
    }
  }
});

test("a variant that only changes the packs is found by packs alone", () => {
  assert.equal(has(pickAnyPack({ decks: 1 }).base, "spider"), false, "Spider wants two packs");
  assert.equal(variantName({ decks: 1 }, "spider"), "Spiderette");
});

test("what a variant does not change still rules it out", () => {
  // Five Hundred needs a joker however many are playing.
  const { viaVariant } = pick(games, { players: 6, special: true });
  assert.equal(variantOf(viaVariant, "five-hundred"), undefined);
});

test("a variant's own pack count is printed, not the base game's special pack", () => {
  const sixHanded = variantOf(pickAnyPack({ players: 6 }).viaVariant, "five-hundred");
  assert.ok(sixHanded);
  assert.equal(variantDeckLabel(sixHanded, 6), "2 decks");

  // The same pack at a different table is still the game's pack.
  const italiana = variantOf(pickAnyPack({ players: 5 }).viaVariant, "sueca");
  assert.ok(italiana);
  assert.equal(variantDeckLabel(italiana, 5), italiana.game.equipment.special_deck);
});

test("the heading over the variants fits whether or not a game came before it", () => {
  const picker = fileURLToPath(new URL("../pick.ts", import.meta.url));
  const printed = (...filters: string[]) =>
    spawnSync(process.execPath, [picker, ...filters], { encoding: "utf8" }).stdout;

  const onlyVariants = printed("--players", "9", "--decks", "2", "--category", "trick-taking");
  assert.match(onlyVariants, /^No game fits by its own rules — 9 players, 2 decks, trick-taking$/m);
  assert.match(onlyVariants, /^Playable at 9, with a variant:$/m);
  assert.doesNotMatch(onlyVariants, /0 games|Also playable/);

  const both = printed("--players", "6", "--decks", "2");
  assert.match(both, /^\d+ games — 6 players, 2 decks$/m);
  assert.match(both, /^Also playable at 6, with a variant:$/m);
});
