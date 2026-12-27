/**
 * Answer "what can we play right now?" from the game data.
 *
 *   npm run pick -- --players 5
 *   npm run pick -- --players 2 --decks 1 --minutes 20
 *   npm run pick -- --players 4 --difficulty simple --tag family-friendly
 *
 * Options
 *   --players N     only games that seat exactly N
 *   --decks N       only games playable with N standard decks on hand
 *                   (excludes games needing a purpose-built pack)
 *   --special       include games needing their own pack, e.g. hanafuda
 *   --jokers        you have jokers available (default: assume not)
 *   --minutes N     only games that can finish within N minutes
 *   --difficulty X  simple | easy | medium | complex (or "up-to-X")
 *   --category X    trick-taking, shedding, rummy-type, solitaire, ...
 *   --tag X         require a tag; repeatable
 *
 * A game that fits only through one of its variants is listed after the rest,
 * with the variant named. The site's filter gives the same answers, apart from
 * one default: this assumes you have no jokers until you say --jokers, and the
 * site assumes nothing until you tick a box.
 *
 * This is a proof that the data supports the filtering an app will need, not
 * the companion picker described in tools/README.md.
 */

import { pathToFileURL } from "node:url";

import type { CardGame, Variant } from "naibi";
import {
  asPlayed,
  categoryLabel,
  decksNeeded,
  durationLine,
  loadGames,
  playableWith,
  playersLine,
} from "naibi";

const DIFFICULTY_ORDER = ["simple", "easy", "medium", "complex"] as const;

/** What the reader said they have. Anything left out rules nothing out. */
export type PickOptions = {
  players?: number;
  decks?: number;
  minutes?: number;
  /** A position in DIFFICULTY_ORDER, and whether anything simpler will do. */
  difficulty?: { rank: number; upTo: boolean };
  category?: string;
  tags?: string[];
  /** They have jokers. Without this, games needing jokers are left out. */
  jokers?: boolean;
  /** They have purpose-built packs. Without this, games needing one are left out. */
  special?: boolean;
};

/** A game that fits only when it is played as one of its variants. */
export type VariantPick = { game: CardGame; variant: Variant };

/**
 * Does this game, at this table and with these packs, work?
 *
 * Without a player count the smallest table is the only thing knowable, and
 * that is exactly what `standard_decks` already means, so judging a game at its
 * own `players.min` is correct by construction, not merely a shortcut for it.
 */
function fitsTable(game: CardGame, { players, decks }: PickOptions): boolean {
  const { min, max } = game.players;
  if (players !== undefined && (players < min || players > max)) return false;
  return decks === undefined || playableWith(game, players ?? min, decks);
}

/** Everything the reader asked for that a variant does not change. */
function fitsOtherwise(game: CardGame, options: PickOptions): boolean {
  const { minutes, difficulty, category, tags = [], jokers = false, special = false } = options;

  if (!jokers && game.equipment.jokers > 0) return false;

  // Games needing their own pack are out of reach unless you say you have one.
  if (!special && game.equipment.standard_decks === 0) return false;

  if (minutes !== undefined) {
    const longest = longestGame(game);
    if (longest === null || longest > minutes) return false;
  }

  if (difficulty) {
    const rank = DIFFICULTY_ORDER.indexOf(game.difficulty);
    if (difficulty.upTo ? rank > difficulty.rank : rank !== difficulty.rank) return false;
  }

  if (category !== undefined && game.category !== category) return false;
  return tags.every((tag) => (game.tags as string[]).includes(tag));
}

/**
 * What fits, split into games that fit by their own rules and games that fit
 * only through a variant.
 *
 * The two are kept apart because "the game this entry teaches" and "a variation
 * of it" are different answers to the reader's question, and a game is only ever
 * in one of them. The variant named is the first that fits, in the order the
 * entry lists them, which is the one the site names too.
 *
 * Extracted from `main` so it can be tested: `main` reads `process.argv`.
 */
export function pick(
  games: readonly CardGame[],
  options: PickOptions,
): { base: CardGame[]; viaVariant: VariantPick[] } {
  const base: CardGame[] = [];
  const viaVariant: VariantPick[] = [];

  for (const game of games) {
    if (!fitsOtherwise(game, options)) continue;
    if (fitsTable(game, options)) {
      base.push(game);
      continue;
    }
    const variant = game.variants.find((each) => fitsTable(asPlayed(game, each), options));
    if (variant) viaVariant.push({ game, variant });
  }

  return { base, viaVariant };
}

/**
 * The deck requirement as the picker prints it, at the table size asked for
 * (or the game's minimum, if none was given).
 *
 * Extracted for the same reason `pick` was: reading
 * `standard_decks` straight off the entry prints the requirement at the
 * SMALLEST table, which understates every other one -- 500 Rummy, BS,
 * Egyptian Ratscrew and President all want a second pack by eight players and
 * printed "1 deck" regardless, even after the filter itself was fixed to know
 * better. A `special_deck` that also scales (mau-mau, at six or more players)
 * needs both halves said, because `??` alone means the reader sees the pack
 * name and never learns the count doubles.
 */
export function deckLabel(game: CardGame, players?: number): string {
  const n = decksNeeded(game, players ?? game.players.min);
  const count = `${n} deck${n === 1 ? "" : "s"}`;
  if (!game.equipment.special_deck) return count;
  return game.equipment.decks_by_players
    ? `${game.equipment.special_deck}; ${count} at this table`
    : game.equipment.special_deck;
}

/**
 * The same for a variant. One wanting a different number of packs is not played
 * with the game's special pack -- six-handed 500 needs 63 cards, not 43 -- so
 * only the count is said. Any other keeps the game's pack and its label.
 */
export function variantDeckLabel({ game, variant }: VariantPick, players?: number): string {
  const played = asPlayed(game, variant);
  if (played.equipment.standard_decks === game.equipment.standard_decks) {
    return deckLabel(played, players);
  }
  return deckLabel(
    { ...played, equipment: { ...played.equipment, special_deck: null } },
    players,
  );
}

function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  return index === -1 ? undefined : process.argv[index + 1];
}

function argNumber(flag: string): number | undefined {
  const raw = argValue(flag);
  if (raw === undefined) return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    console.error(`${flag} needs a number, got "${raw}"`);
    process.exit(1);
  }
  return value;
}

function allTags(): string[] {
  const tags: string[] = [];
  for (let i = 0; i < process.argv.length; i += 1) {
    if (process.argv[i] === "--tag") {
      const value = process.argv[i + 1];
      if (value) tags.push(value);
    }
  }
  return tags;
}

/** Upper bound of a duration range; "60+" has none. */
function longestGame(game: CardGame): number | null {
  const match = /^(\d{1,3})-(\d{1,3})$/.exec(game.duration_minutes);
  return match?.[2] ? Number(match[2]) : null;
}

function main(): number {
  const players = argNumber("--players");
  const decks = argNumber("--decks");
  const minutes = argNumber("--minutes");
  const category = argValue("--category");
  const tags = allTags();

  const difficultyRaw = argValue("--difficulty");
  const upTo = difficultyRaw?.startsWith("up-to-") ?? false;
  const difficulty = upTo ? difficultyRaw!.slice("up-to-".length) : difficultyRaw;
  const difficultyCap = DIFFICULTY_ORDER.indexOf(
    difficulty as (typeof DIFFICULTY_ORDER)[number],
  );
  if (difficulty !== undefined && difficultyCap === -1) {
    console.error(
      `--difficulty must be one of ${DIFFICULTY_ORDER.join(", ")} ` +
        `(optionally prefixed "up-to-")`,
    );
    return 1;
  }

  const jokers = process.argv.includes("--jokers");
  const special = process.argv.includes("--special");

  const { base: games, viaVariant } = pick(loadGames(), {
    players,
    decks,
    minutes,
    difficulty: difficultyCap === -1 ? undefined : { rank: difficultyCap, upTo },
    category,
    tags,
    jokers,
    special,
  });

  const reasons: string[] = [];
  if (players !== undefined) reasons.push(`${players} players`);
  if (decks !== undefined) reasons.push(`${decks} deck${decks === 1 ? "" : "s"}`);
  if (jokers) reasons.push("jokers available");
  if (special) reasons.push("specialty decks included");
  if (minutes !== undefined) reasons.push(`under ${minutes} minutes`);
  if (difficultyCap !== -1) reasons.push(upTo ? `up to ${difficulty}` : `${difficulty} only`);
  if (category !== undefined) reasons.push(category);
  reasons.push(...tags);

  const filter = reasons.length > 0 ? reasons.join(", ") : "no filters";
  if (games.length === 0 && viaVariant.length === 0) {
    console.log(`Nothing matches (${filter}). Try loosening a constraint.`);
    return 0;
  }

  console.log(
    games.length === 0
      ? `No game fits by its own rules — ${filter}\n`
      : `${games.length} game${games.length === 1 ? "" : "s"} — ${filter}\n`,
  );

  const width = Math.max(...games.map((g) => g.name.length));
  for (const game of games) {
    const needs = deckLabel(game, players);
    console.log(
      `  ${game.name.padEnd(width)}  ${durationLine(game).padEnd(14)} ` +
        `${game.difficulty.padEnd(8)} ${needs}`,
    );
    console.log(
      `  ${" ".repeat(width)}  ${playersLine(game)} · ${categoryLabel(game.category)}`,
    );
  }

  // Printed after, and labelled, because a variation of a game is a different
  // answer from a game that fits outright.
  if (viaVariant.length > 0) {
    const wide = Math.max(...viaVariant.map((row) => row.game.name.length));
    const table = players === undefined ? "" : ` at ${players}`;
    const heading = games.length > 0 ? "\nAlso playable" : "Playable";
    console.log(`${heading}${table}, with a variant:`);
    for (const row of viaVariant) {
      console.log(
        `  ${row.game.name.padEnd(wide)}  ${row.variant.name} — ${variantDeckLabel(row, players)}`,
      );
    }
  }

  return 0;
}

// Only when run as a command. Imported -- by the tests -- this file is just
// the filter above.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exit(main());
}
