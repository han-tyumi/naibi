/**
 * The command-line picker and the site's filter, asked the same questions.
 *
 * They are two implementations of one rule: the picker reads the entries and
 * the page reads facets computed from them. A reader who gets a different
 * answer from each has no way to tell which one is wrong.
 *
 * The picker assumes no jokers and no special packs until told otherwise, and
 * the page assumes nothing, so it is asked here with both on hand.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import type { CardGame } from "naibi";
import { loadGames } from "naibi";
import { pick } from "../../build/pick.ts";
import { plan } from "../assets/facets.js";
import { facetsFor } from "../records.ts";

const games = loadGames();

const TABLES = [undefined, ...Array.from({ length: 12 }, (_, index) => index + 1)];
const PACKS = [undefined, 1, 2, 3, 4, 6];

type Question = { players: number | undefined; decks: number | undefined };

/** Each game listed, with the variant it is listed by or null for its own rules. */
type Answer = Record<string, string | null>;

function pickerAnswer(corpus: CardGame[], question: Question): Answer {
  const { base, viaVariant } = pick(corpus, { ...question, jokers: true, special: true });
  return Object.fromEntries([
    ...base.map((game) => [game.id, null]),
    ...viaVariant.map(({ game, variant }) => [game.id, variant.name]),
  ]);
}

function siteAnswer(corpus: CardGame[], { players, decks }: Question): Answer {
  const state = {
    ...(players === undefined ? {} : { players: String(players) }),
    ...(decks === undefined ? {} : { decks: String(decks) }),
  };
  const { order, variants } = plan(facetsFor(corpus), state, null);
  return Object.fromEntries(
    order.map((index) => [corpus[index]?.id, variants.get(index)?.name ?? null]),
  );
}

const QUESTIONS: Question[] = TABLES.flatMap((players) =>
  PACKS.map((decks) => ({ players, decks })),
);

const asked = ({ players, decks }: Question) =>
  `${players ?? "any number of"} players, ${decks ?? "any number of"} decks`;

test("the picker and the site list the same games, by the same variants", () => {
  let viaVariant = 0;
  for (const question of QUESTIONS) {
    const answer = pickerAnswer(games, question);
    assert.deepEqual(siteAnswer(games, question), answer, asked(question));
    viaVariant += Object.values(answer).filter((name) => name !== null).length;
  }
  assert.ok(viaVariant > 0, "no question was answered by a variant, so none was compared");
});

test("the comparison notices one variant losing its deck count", () => {
  const withoutSixHandedDecks = structuredClone(games);
  const sixHanded = withoutSixHandedDecks
    .find((game) => game.id === "five-hundred")
    ?.variants.find((variant) => variant.name === "Six-handed");
  assert.ok(sixHanded?.decks, "Six-handed states no decks to lose");
  delete sixHanded.decks;

  const differing = QUESTIONS.filter(
    (question) =>
      !isDeepStrictEqual(siteAnswer(withoutSixHandedDecks, question), pickerAnswer(games, question)),
  );
  assert.deepEqual(differing.map(asked), ["6 players, 1 decks"]);
});
