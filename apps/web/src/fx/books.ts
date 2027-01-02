import type { Element } from "@bell/engine";
import type { Book } from "./brush.ts";
import { ember } from "./ember.ts";
import { none } from "./none.ts";
import { signs } from "./signs.ts";
import { stone } from "./stone.ts";
import { storm } from "./storm.ts";
import { thorn } from "./thorn.ts";
import { tide } from "./tide.ts";

// Every effect of the game, by name. What an element does is drawn for each one. A sign is drawn once and takes its colours.

export type Tone = Element | "none";
export type BookName = keyof typeof ember | keyof typeof none | keyof typeof signs;
export type Key = `${Tone}/${BookName}`;

const SETS: Record<Tone, Partial<Record<BookName, Book>>> = { ember, tide, storm, stone, thorn, none };

/** Dust, steel and gathered strength are the same for everybody. */
export const keyOf = (name: BookName, tone: Tone): Key => (name in SETS[tone] || name in signs ? `${tone}/${name}` : `none/${name}`);
export function bookOf(key: Key): Book {
  const [tone, name] = key.split("/") as [Tone, BookName], book = SETS[tone][name] ?? (signs as Partial<Record<BookName, Book>>)[name];
  if (!book) throw new Error(`There is no effect "${key}"`);
  return book;
}
/** All that can be shown, for the gallery and the tests. */
export const ALL: readonly Key[] = [...(Object.keys(SETS) as Tone[]).flatMap((tone) => Object.keys(SETS[tone]).map((name) => `${tone}/${name}` as Key)), ...Object.keys(signs).map((name) => `ember/${name}` as Key)];
