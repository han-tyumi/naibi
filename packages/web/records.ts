/**
 * What the search index is built from.
 *
 * A document is a game reduced to the fields search.js weights, and its identity
 * is its position in the array — the same order the index page renders, so a hit
 * is an array index and the index stores no ids at all.
 *
 * This is its own module so the tests can index the real corpus and assert on
 * what a query actually returns, rather than on a hand-built fixture that agrees
 * with the code by construction.
 */

import type { CardGame, Variant } from "naibi";
import { asPlayed, categoryLabel, decksNeeded, variantText } from "naibi";

import { PREP, PREP_OWN_PACK } from "./assets/facets.js";

/** Field keys match search.js's FIELDS; `titles` feeds the exact-title bonus. */
export type SearchRecord = {
  name: string;
  alias: string;
  tags: string;
  setup: string;
  play: string;
  goal_and_scoring: string;
  variants: string;
  /** What you play it with: the deck line, plus any named pack. */
  pack: string;
  titles: string[];
};

export function searchRecords(games: CardGame[]): SearchRecord[] {
  return games.map((game) => ({
    name: game.name,
    alias: game.aliases.join(" "),
    // Every string that names this game, primary name first. Used for the
    // exact-title bonus, so typing a name finds the game called that.
    titles: [game.name, ...game.aliases],
    // The category reads as a tag to a searcher: "trick-taking" should find
    // trick-taking games whether or not any of them carries it as a tag.
    tags: [...game.tags, categoryLabel(game.category)].join(" "),
    // Someone holding a 32-card pack has no way to find the games that use
    // one. `decks` is the sentence the card already prints; `special_deck`
    // names the pack itself, and is where "euchre deck" and "piquet pack"
    // actually live.
    pack: [game.decks, game.equipment.special_deck].filter(Boolean).join(" "),
    setup: game.setup,
    play: game.play,
    goal_and_scoring: game.goal_and_scoring,
    variants: game.variants.map((v) => `${v.name} ${variantText(v)}`).join(" "),
  }));
}

/**
 * The compact per-game facts the filter chips run on.
 *
 * Ships inside the index page, so it carries only what a filter reads and is
 * keyed by position like the search index. `s` is the searchable text used by
 * the fallback that runs before the search index has loaded.
 */
export type Facet = {
  s: string;
  /** Category id, so the family chips filter on the same value the schema uses. */
  c: string;
  lo: number;
  hi: number;
  /** The count the game is best with. Orders the list; never filters it. */
  i: number;
  d: number;
  /**
   * Decks needed at each seat from `lo` upward, or null when the requirement
   * never changes. Precomputed because the browser must not carry a second
   * copy of the rule that reads the step map.
   */
  dn: number[] | null;
  /**
   * What must be done to a deck before this can be played: PREP bits, or
   * PREP_OWN_PACK for a pack no standard deck becomes. Derived from
   * `equipment` so it cannot drift from what the entry actually says.
   */
  p: number;
  max: number | null;
  diff: string;
  /**
   * The variants that seat a different table or want different packs, in the
   * order the page lists them. Absent when the game has none, so most games pay
   * nothing for it.
   */
  v?: VariantFacet[];
};

/** Who can sit at a table and what packs it takes, in the filter's own fields. */
type TableFacet = Pick<Facet, "lo" | "hi" | "d" | "dn">;

/**
 * What one variant changes about its game's facet. Laid over the game's own, it
 * is the facet of the game played that way.
 */
export type VariantFacet = TableFacet & {
  /** The variant's name, as the page prints it. */
  n: string;
  /** Where on the game's page the variant is described. */
  a: string;
};

/**
 * The id a variant's paragraph carries, and the fragment a link to it uses.
 *
 * Led by the game's id because the print sheet holds every game on one page,
 * where two games' "Two-handed" would otherwise collide.
 */
export function variantAnchor(game: CardGame, variant: Variant): string {
  const slug = variant.name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${game.id}-${slug}`;
}

/**
 * The values each numeric chip row offers, taken from the corpus.
 *
 * The family chips have always been built from CATEGORY_ORDER, with a comment
 * saying it is done that way "so a category added to the schema gets a chip
 * instead of being quietly unfilterable". Players and decks were hand-typed
 * literals and drifted exactly as that comment predicted: the players row
 * skipped 7 while 22 games seat 7, and the decks row stopped at 2 while five
 * games need more. This is that same pattern applied to the rows that never
 * got it.
 *
 * Decks are the distinct non-zero counts that games and their variants state for
 * their smallest table. The filter is an "at most" ceiling, so a count nothing
 * asks for would return the list of the chip below it. Zero is excluded from
 * every deck count -- a purpose-built pack is not something a 52-card deck
 * stands in for.
 *
 * Players run from 1 to the largest table in the corpus. Correctness would
 * allow a much shorter row -- a game is unreachable only when its MINIMUM
 * exceeds the top, and the largest minimum here is 4 -- but the row runs to
 * the maximum so that twelve people can say twelve.
 */
export function chipValues(games: CardGame[]): { players: string[]; decks: string[] } {
  const seats = Math.max(...games.map((game) => game.players.max));
  const stated = games.flatMap((game) => [
    game.equipment.standard_decks,
    ...game.variants.flatMap((variant) => variant.decks?.standard_decks ?? []),
  ]);
  const decks = [...new Set(stated)]
    .filter((n) => n > 0)
    .sort((a, b) => a - b);
  return {
    players: Array.from({ length: seats }, (_, i) => String(i + 1)),
    decks: decks.map(String),
  };
}

/**
 * `special_deck` does two unrelated jobs and the field name tells them apart
 * for nobody. For piquet it is a setup instruction — strip a 52 down to 32.
 * For koi-koi it is an equipment barrier. `standard_decks: 0` is what actually
 * distinguishes them, so it is read first and answers alone: a hanafuda pack is
 * not "stripping plus jokers", it is a thing you either own or do not.
 */
function preparation(game: CardGame): number {
  if (game.equipment.standard_decks === 0) return PREP_OWN_PACK;
  return (
    (game.equipment.special_deck ? PREP.strip! : 0) | (game.equipment.jokers > 0 ? PREP.jokers! : 0)
  );
}

function tableFacet(game: CardGame): TableFacet {
  const { min, max } = game.players;
  return {
    lo: min,
    hi: max,
    d: game.equipment.standard_decks,
    dn: game.equipment.decks_by_players
      ? Array.from({ length: max - min + 1 }, (_, i) => decksNeeded(game, min + i))
      : null,
  };
}

function variantFacets(game: CardGame): VariantFacet[] {
  return game.variants
    .filter((variant) => variant.players || variant.decks)
    .map((variant) => ({
      n: variant.name,
      a: variantAnchor(game, variant),
      ...tableFacet(asPlayed(game, variant)),
    }));
}

export function facetsFor(games: CardGame[]): Facet[] {
  return games.map((game) => {
    const variants = variantFacets(game);
    const range = /^(\d{1,3})-(\d{1,3})$/.exec(game.duration_minutes);
    return {
      s: [game.name, ...game.aliases, categoryLabel(game.category), ...game.tags]
        .join(" ")
        .toLowerCase(),
      c: game.category,
      ...tableFacet(game),
      i: game.players.ideal,
      p: preparation(game),
      // Only a closed range promises an end; "60+" does not.
      max: range?.[2] ? Number(range[2]) : null,
      diff: game.difficulty,
      ...(variants.length > 0 ? { v: variants } : {}),
    };
  });
}
