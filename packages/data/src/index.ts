/**
 * The card game data, plus the helpers every consumer needs to describe it.
 *
 * This is the package the Markdown renderer, the PDF builder, the picker, and
 * eventually the website and apps all read from, so a game is loaded and
 * described the same way everywhere. Nothing here writes output.
 */

import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import type { CardGame } from "../schema/game.types.ts";

export type { CardGame } from "../schema/game.types.ts";

export { CARD, buildDiagram } from "./layout.ts";
export type { Diagram, Layout, Pile, Zone, ZoneKind } from "./layout.ts";

export { MAX_FIGURE_WIDTH, buildFigure, isRedSuit, mayWrap, wrapCards } from "./figure.ts";
export type { Figure, FigureCard, FigureLayout, FigureRow } from "./figure.ts";

export {
  INK,
  MIN_LEGIBLE_SCALE,
  naturalWidth,
  renderDiagramSvg,
  renderFigureSvg,
  wrapText,
} from "./svg.ts";
export type { SvgOptions } from "./svg.ts";

export { blocks } from "./prose.ts";

export type { Table } from "./tables.ts";
export { dealTable, scoringTable } from "./tables.ts";
export type { Block } from "./prose.ts";

export type Category = CardGame["category"];

const PACKAGE_ROOT = fileURLToPath(new URL("..", import.meta.url));

/**
 * The released version of the corpus, from this package's own manifest.
 *
 * One place, because it goes on the booklet's cover and into the release, and
 * two numbers that could disagree would eventually disagree. Read at import
 * rather than written out, so bumping the manifest is the whole of a bump.
 */
export const VERSION: string = JSON.parse(
  readFileSync(join(PACKAGE_ROOT, "package.json"), "utf8"),
).version;

export const GAMES_DIR = join(PACKAGE_ROOT, "games");
export const SCHEMA_PATH = join(PACKAGE_ROOT, "schema", "game.schema.json");

/** Display labels, in the order categories appear in generated output. */
export const CATEGORY_LABELS = {
  solitaire: "Solitaire (1 player)",
  "trick-taking": "Trick-taking",
  "rummy-type": "Rummy family",
  shedding: "Shedding",
  "matching-collecting": "Matching & collecting",
  bluffing: "Bluffing",
  casino: "Casino",
} as const satisfies Record<Category, string>;

export const CATEGORY_ORDER = Object.keys(CATEGORY_LABELS) as Category[];

/** The prose sections, in the order they are presented. */
export const SECTIONS = [
  { key: "setup", heading: "Setup" },
  { key: "play", heading: "Play" },
  { key: "goal_and_scoring", heading: "Goal & scoring" },
] as const satisfies readonly { key: keyof CardGame; heading: string }[];

/**
 * Background is deliberately NOT in SECTIONS.
 *
 * Everything in SECTIONS is required and comes before the variants, because it
 * is what someone with a deck in hand needs. Background is optional and comes
 * after them, so a reader reaches the deal without wading through where the
 * game was invented. Keeping it out of the list is what stops a generator
 * looping over the sections and quietly putting it back at the front.
 */
export const BACKGROUND_HEADING = "Background";

/**
 * The prose fields a source could be copied into.
 *
 * This is what gets compared against sources, what the coincidence baseline is
 * measured over, what a `checked` fingerprint covers, and what the corpus tests
 * sweep. It was four hand-kept copies of the same three strings, which is three
 * chances to add a prose field and leave one behind.
 *
 * Deliberately NOT derived from SECTIONS, and not the same question. SECTIONS
 * is a render order, and background is kept out of it on purpose so a generator
 * cannot put the eighteenth century before the deal. Whether prose renders
 * early and whether prose can be plagiarised are unrelated, so a field must be
 * able to join this list without moving up the page.
 */
export const PROSE_FIELDS = [
  "setup",
  "play",
  "goal_and_scoring",
  "background",
] as const satisfies readonly (keyof CardGame)[];

/** One of the prose fields. */
export type ProseField = (typeof PROSE_FIELDS)[number];

export function gameFiles(): string[] {
  return readdirSync(GAMES_DIR)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => join(GAMES_DIR, name));
}

export const SHARED_FIGURES_PATH = join(PACKAGE_ROOT, "shared", "figures.json");

type SharedFigures = Record<string, NonNullable<CardGame["figures"]>[number]>;

/** Figures shared by several games, keyed by id. */
export function loadSharedFigures(): SharedFigures {
  return JSON.parse(readFileSync(SHARED_FIGURES_PATH, "utf8")) as SharedFigures;
}

/**
 * Splice an entry's shared figures into its own, in place.
 *
 * Here rather than inside `loadGames` because the validator needs the same
 * entry `loadGames` hands everybody else, and reads its files itself. When it
 * did the splice differently -- that is, not at all -- the four entries with
 * `figure_refs` fingerprinted their nested prose without the shared captions
 * while `--stamp-nested` fingerprinted it with them, so every one of the four
 * reported itself edited the moment it was stamped. The check reads the
 * resolved captions, so the fingerprint has to cover them.
 *
 * Unknown ids are dropped here and reported by the validator.
 */
export function resolveFigures(game: CardGame, shared: SharedFigures): CardGame {
  if (game.figure_refs && game.figure_refs.length > 0) {
    const resolved = game.figure_refs
      .map((id) => shared[id])
      .filter((figure) => figure !== undefined);
    game.figures = [...(game.figures ?? []), ...resolved] as CardGame["figures"];
  }
  return game;
}

/**
 * Every game entry, sorted by display name, with shared figures resolved.
 *
 * A game referencing a shared figure gets the real thing spliced in, so no
 * consumer has to know the indirection exists: the source is shared, the output
 * is not.
 */
export function loadGames(): CardGame[] {
  const shared = loadSharedFigures();

  const games = gameFiles().map((path) =>
    resolveFigures(JSON.parse(readFileSync(path, "utf8")) as CardGame, shared),
  );

  return games.sort((a, b) =>
    a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  );
}

/**
 * Fingerprint of the prose an originality check actually reads.
 *
 * A date on its own rots: it goes on claiming a check that stopped covering the
 * text the moment somebody edited a sentence. Pairing the date with a
 * fingerprint of what was read turns "checked on the 1st" into a statement the
 * validator can test, and lets it say "edited since" instead of nothing.
 *
 * PROSE_FIELDS and nothing else, because those are the only ones a source could
 * be copied into. Retagging a game or fixing its deal table does not invalidate
 * a reading of its rules. Reading that list rather than repeating it here is
 * what stops the fingerprint covering less than the check actually reads.
 *
 * An absent optional field contributes nothing rather than an empty slot. That
 * matters when one joins the list: only the entries that actually carry it see
 * their fingerprint move, so re-reading is scoped to the prose that gained
 * cover instead of the whole corpus.
 */
export function proseFingerprint(game: CardGame, only?: readonly string[]): string {
  const fields = only ? PROSE_FIELDS.filter((field) => only.includes(field)) : PROSE_FIELDS;
  const text = fields
    .map((field) => game[field] ?? "")
    .filter((prose) => prose.length > 0)
    .join("\u0000");
  return createHash("sha256").update(text, "utf8").digest("hex").slice(0, 16);
}

/**
 * Every prose string in an entry that `PROSE_FIELDS` does not hold: what a
 * variant is, what a diagram shows, what a row of either table means, and what
 * pack the game is played with.
 *
 * The set is defined by **exclusion**, not by shape. Most of it is nested —
 * inside `variants`, `layout`, `figures`, `deal` and `scoring_table` — and the
 * name is from those. `decks` is the first member that is a plain top-level
 * field, and the name is kept anyway: `checked.nested` is in the schema and in
 * every entry, so renaming the concept costs a major version to buy nothing. Do
 * not read the name as the rule. **The rule is: a string the schema allows,
 * outside `PROSE_FIELDS`, that is not in `NOT_PROSE`.**
 *
 * It is here once because the list had already been written out twice: in
 * `checks.ts` to count its characters, and by hand in every sitting that swept
 * it. Two copies of which fields count is two chances to add a field and leave
 * one behind, which is the reason `PROSE_FIELDS` exists as a constant above.
 *
 * Each passage is returned separately, with where it lives, because a caller
 * comparing against a source needs to say which caption it found something in.
 *
 * See docs/decisions/0026-a-second-fingerprint-for-the-nested-prose.md.
 */
export function nestedProse(game: CardGame): { where: string; text: string }[] {
  const out: { where: string; text: string }[] = [];
  const add = (where: string, text: string | undefined) => {
    if (text && text.length > 0) out.push({ where, text });
  };

  // `decks` reads like a spec line and is not one. "6 to 8 standard decks
  // shuffled together; eight is the casino norm and six is usual online" is a
  // sentence carrying a prevalence judgement, and 42 of the corpus's 44 distinct
  // values run to seven words or more. The counts a program reads live in
  // `equipment` — standard_decks, jokers, decks_by_players — and stay out of
  // both fingerprints; this is the prose written beside them.
  add("decks", game.decks);

  game.variants?.forEach((variant, i) => {
    add(`variants[${i}].name`, variant.name);
    add(`variants[${i}].description`, variant.description);
    add(`variants[${i}].changes`, variant.changes);
  });
  add("layout.caption", game.layout?.caption);
  game.figures?.forEach((figure, i) => {
    add(`figures[${i}].caption`, figure.caption);
    figure.rows?.forEach((row, j) => {
      add(`figures[${i}].rows[${j}].label`, row.label);
      row.cards?.forEach((card, k) => add(`figures[${i}].rows[${j}].cards[${k}].note`, card.note));
    });
  });
  // Both tables' notes, not one of them. `scoring_table[].note` was here from
  // the start and `deal[].note` was not, which let the validator report that
  // "table notes" had been compared against a source for every entry while half
  // of them had never been compared against anything.
  //
  // `deal[].removed` stays out, and that is a judgement rather than an
  // oversight: its five values are "any one 2" and "2♦" -- the names of cards,
  // which this project does not paraphrase and a checker cannot learn anything
  // from.
  game.deal?.forEach((row, i) => add(`deal[${i}].note`, row.note));
  game.scoring_table?.forEach((row, i) => {
    add(`scoring_table[${i}].item`, row.item);
    add(`scoring_table[${i}].note`, row.note);
  });

  return out;
}

/** An index-free form of a field path, so `variants[3].name` counts with `variants[0].name`. */
export const fieldKind = (path: string): string => path.replace(/\[\d+\]/g, "[]");

/**
 * Every field the nested walk visits, index-free, in the order it visits them.
 *
 * Derived, not written down. `PROSE_FIELDS` can be a constant because it is four
 * top-level names; `nestedProse` is a walk with loops in it, so its field list
 * cannot be read off the same way. It can be *run*, though -- over an entry
 * carrying every string the schema allows -- and that is what this does. A
 * hand-written copy would be the defect this module already refuses twice over:
 * two lists of which fields count are two chances to add a field to one of them.
 *
 * This is what a stamp records alongside its fingerprint, so a record made
 * before a field joined the walk can still say what it covered, and the
 * validator can tell a widened walk from an edited entry instead of calling
 * both of them an edit. See
 * docs/decisions/0030-a-stamp-records-which-fields-it-covered.md.
 */
export const NESTED_FIELDS: readonly string[] = (() => {
  const schema = JSON.parse(readFileSync(SCHEMA_PATH, "utf8")) as Record<string, unknown>;
  const fill = (node: Record<string, unknown> | undefined): unknown => {
    if (!node || typeof node !== "object") return null;
    const type = node["type"];
    if (type === "string" || (Array.isArray(type) && type.includes("string"))) return "text";
    if (node["items"]) return [fill(node["items"] as Record<string, unknown>)];
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(
      (node["properties"] ?? {}) as Record<string, unknown>,
    )) {
      out[key] = fill(value as Record<string, unknown>);
    }
    return out;
  };
  return [...new Set(nestedProse(fill(schema) as CardGame).map(({ where }) => fieldKind(where)))];
})();

/**
 * What each field the nested walk reads is called in a sentence.
 *
 * Three printers describe this set to a reader -- the coverage line, the
 * prevalence gate's boundary, and the same gate's note about what `--outside`
 * still does not scan -- and until 2026-09-16 each kept its own copy. All three
 * said "both tables' notes", which names `deal[].note` and
 * `scoring_table[].note` and quietly leaves out `scoring_table[].item`: 9,174
 * characters, the fourth largest field in the walk, described nowhere. The list
 * had already been a field short twice for `deal[].note` and `decks`.
 *
 * So there is one copy, and the test that every field has a name and every name
 * a field is what stops it going short again. A phrase for a new field is a
 * line of work; a silent omission was three documents wrong for a month.
 */
export const NESTED_FIELD_NAMES: Readonly<Record<string, string>> = {
  decks: "the deck line",
  "variants[].name": "variant names",
  "variants[].description": "variant descriptions",
  "variants[].changes": "what variants change",
  "layout.caption": "the layout caption",
  "figures[].caption": "figure captions",
  "figures[].rows[].label": "figure labels",
  "figures[].rows[].cards[].note": "card notes",
  "deal[].note": "deal notes",
  "scoring_table[].item": "scoring-table rows",
  "scoring_table[].note": "scoring-table notes",
};

/**
 * The fields the nested walk reads, as English, in walk order.
 *
 * Built rather than written, so a printer cannot fall behind the walk. Takes a
 * list so a caller can name a subset -- what one stamp missed, say -- with the
 * same words the full line uses.
 */
export function nestedFieldsInWords(fields: readonly string[] = NESTED_FIELDS): string {
  const names = fields.map((field) => NESTED_FIELD_NAMES[field] ?? field);
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * Fingerprint of the nested prose, so a check over it can go stale the same way.
 *
 * The field path goes into the hash alongside the text. Moving a caption from
 * one figure to another changes nothing about the words, and it does change
 * which drawing they describe — so it is an edit, and a stamp should notice.
 */
export function nestedProseFingerprint(game: CardGame, only?: readonly string[]): string {
  const text = nestedProse(game)
    .filter(({ where }) => !only || only.includes(fieldKind(where)))
    .map(({ where, text: prose }) => `${where}\u0001${prose}`)
    .join("\u0000");
  return createHash("sha256").update(text, "utf8").digest("hex").slice(0, 16);
}

/** Games grouped into [category, entries] pairs in display order. */
export function gamesByCategory(games: CardGame[]): [string, CardGame[]][] {
  const grouped: [string, CardGame[]][] = [];

  for (const category of CATEGORY_ORDER) {
    const entries = games.filter((game) => game.category === category);
    if (entries.length > 0) grouped.push([category, entries]);
  }

  // Anything with an unexpected category still gets rendered rather than dropped.
  const known = new Set<string>(CATEGORY_ORDER);
  const leftovers = games.filter((game) => !known.has(game.category));
  if (leftovers.length > 0) grouped.push(["other", leftovers]);

  return grouped;
}

export function categoryLabel(category: string): string {
  const known = CATEGORY_LABELS as Record<string, string>;
  return (
    known[category] ??
    category
      .split("-")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ")
  );
}

/** e.g. "3-7 players (best with 4)" or "1 player". */
export function playersLine(game: CardGame): string {
  const { min, max, ideal } = game.players;
  if (min === max) return min === 1 ? "1 player" : `${min} players`;
  return `${min}-${max} players (best with ${ideal})`;
}

export function durationLine(game: CardGame): string {
  const value = game.duration_minutes;
  return value.endsWith("+")
    ? `${value.slice(0, -1)}+ minutes`
    : `${value} minutes`;
}

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** The part of an entry, or of a variant's `decks`, that says how many packs a table needs. */
export type DeckRequirement = {
  standard_decks: number;
  decks_by_players?: Record<string, number>;
};

/**
 * How many standard decks a game needs at a given table size.
 *
 * `standard_decks` is the requirement at the *minimum* player count, which is
 * what the schema has always said it was — so on its own it understates every
 * game that wants another pack as the table grows. `decks_by_players` supplies
 * the counts it cannot, and this is the only place that reading exists: the
 * site and the picker both ask here, because two copies of it drifted once
 * already.
 *
 * Keys are sorted rather than trusted in insertion order, so a hand-edited
 * entry cannot change the answer by listing its steps out of order.
 */
export function decksNeeded(game: { equipment: DeckRequirement }, players: number): number {
  const steps = game.equipment.decks_by_players;
  if (!steps) return game.equipment.standard_decks;

  let needed = game.equipment.standard_decks;
  for (const key of Object.keys(steps).sort((a, b) => Number(a) - Number(b))) {
    if (players >= Number(key)) needed = steps[key]!;
  }
  return needed;
}

/**
 * Can a reader holding this many decks play this game at this table size?
 *
 * A purpose-built pack (`standard_decks: 0`) is never yes, however many decks
 * are held — hanafuda is not something a 52-card deck stands in for. The way
 * this function fails badly is by saying yes when the answer is no, which
 * looks like a working filter until someone reaches for a deck they do not own.
 */
export function playableWith(game: CardGame, players: number, decksHeld: number): boolean {
  if (game.equipment.standard_decks === 0) return false;
  return decksNeeded(game, players) <= decksHeld;
}

/** One of a game's variants. */
export type Variant = CardGame["variants"][number];

/** What an entry says about a variant, as every output format prints it. */
export function variantText(variant: Variant): string {
  return variant.changes ? `${variant.description} ${variant.changes}` : variant.description;
}

/**
 * The game as one of its variants plays it: the variant's players and decks laid
 * over the base game's, and everything it leaves out inherited.
 *
 * Returned as a game so `decksNeeded` and `playableWith` answer for a variant
 * without a second copy of either. A variant that states its decks replaces the
 * base count and the base step map together, because a step map written for the
 * base game says nothing about another pack.
 *
 * A variant has no ideal count of its own. The game's is moved to the nearest
 * count the variant seats, so the range stays a valid one.
 */
export function asPlayed(game: CardGame, variant: Variant): CardGame {
  const { min, max } = variant.players ?? game.players;
  const ideal = Math.min(Math.max(game.players.ideal, min), max);
  const played: CardGame = { ...game, players: { min, max, ideal } };
  if (variant.decks) {
    const { decks_by_players: _baseSteps, ...equipment } = game.equipment;
    played.equipment = { ...equipment, ...variant.decks };
  }
  return played;
}

/** The at-a-glance rows shown above the rules in every output format. */
export function facts(game: CardGame): [string, string][] {
  const rows: [string, string][] = [
    ["Players", playersLine(game)],
    ["Deck", game.decks],
    ["Time", durationLine(game)],
    ["Difficulty", titleCase(game.difficulty)],
    ["Category", categoryLabel(game.category)],
  ];
  if (game.aliases.length > 0) {
    rows.unshift(["Also known as", game.aliases.join(", ")]);
  }
  return rows;
}
