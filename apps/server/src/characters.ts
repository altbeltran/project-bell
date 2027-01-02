import { sql } from "kysely";
import type { Selectable } from "kysely";
import {
  MAX_ENHANCEMENT, NO_POINTS, SECOND_ELEMENT_LEVEL, canWear, completeAppearance, enhanceCost, itemById, pointsAt, refusal, spent, weaponOf,
} from "@bell/content";
import type { Appearance, Character, OwnedItem, Progress } from "@bell/content";
import type { ChangeLooks, ChooseElement, CreateCharacter, Enhance, SetAttributes, WearItem } from "@bell/contracts";
import type { Element } from "@bell/engine";
import type { Player } from "./accounts.ts";
import { isDuplicate } from "./db.ts";
import type { Database, Db, Tx } from "./db.ts";
import { ApiError } from "./errors.ts";
import { balanceOf, post } from "./ledger.ts";

/** Only the first loadout is used so far. More arrive with milestone 2. */
const LOADOUT = 1;

export type CharacterRow = Selectable<Database["characters"]>;

/** Locks the character, so that everything one player does happens one at a time. */
export const lockCharacter = (tx: Tx, player: Player): Promise<CharacterRow> =>
  tx.selectFrom("characters").selectAll().where("id", "=", player.characterId).forUpdate().executeTakeFirstOrThrow();

/** The same, for everything that needs a finished character. */
export async function lockSworn(tx: Tx, player: Player): Promise<CharacterRow> {
  const row = await lockCharacter(tx, player);
  if (!row.sworn_at) throw new ApiError(409, "not_allowed", "Create your ninja first.");
  return row;
}

export const itemsOf = (db: Db | Tx, characterId: string): Promise<OwnedItem[]> =>
  db.selectFrom("items").select(["id", "item_def as def", "enhancement"]).where("character_id", "=", characterId).where("destroyed_at", "is", null).orderBy("created_at").orderBy("id").execute();

export async function sheetOf(db: Db | Tx, row: CharacterRow): Promise<Character> {
  const loadout = await db.selectFrom("loadouts").select(["attributes", "gear"]).where("character_id", "=", row.id).where("slot", "=", LOADOUT).executeTakeFirst();
  return {
    discipline: row.discipline, elements: [row.element_1, ...(row.element_2 ? [row.element_2] : [])] as Element[],
    level: row.level, xp: row.xp, attributes: loadout?.attributes ?? NO_POINTS, gear: loadout?.gear ?? {}, appearance: completeAppearance(row.appearance),
  };
}

export const change = (db: Db, player: Player, work: (tx: Tx, row: CharacterRow) => Promise<void>): Promise<void> =>
  db.transaction().execute(async (tx) => work(tx, await lockSworn(tx, player)));

/** Pieces of the wardrobe that were given to the account. The looks themselves never say who owns what. */
export const cosmeticsOf = async (db: Db | Tx, accountId: string): Promise<string[]> =>
  (await db.selectFrom("cosmetics_owned").select("cosmetic_def").where("account_id", "=", accountId).orderBy("cosmetic_def").execute()).map((r) => r.cosmetic_def);

/** Judges looks by what is written down about this player, never by what the browser says. */
async function checkLooks(tx: Tx, player: Player, look: Appearance, at: Pick<Progress, "level" | "elements">): Promise<void> {
  const cleared = await tx.selectFrom("story_progress").select("mission_def").where("character_id", "=", player.characterId).where("completions", ">", 0).execute();
  const why = refusal(look, { ...at, owned: await cosmeticsOf(tx, player.accountId), done: (mission) => cleared.some((c) => c.mission_def === mission) });
  if (why) throw new ApiError(409, "not_allowed", why);
}

const saveLoadout = (tx: Tx, player: Player, set: { attributes: string } | { gear: string }) =>
  tx.updateTable("loadouts").set(set).where("character_id", "=", player.characterId).where("slot", "=", LOADOUT).execute();

// ───────────── What a player can do to their character ─────────────

export async function createCharacter(db: Db, player: Player, request: CreateCharacter): Promise<void> {
  const { name, discipline, element, appearance } = request;
  try {
    await db.transaction().execute(async (tx) => {
      const row = await lockCharacter(tx, player);
      if (row.sworn_at) throw new ApiError(409, "not_allowed", "You already have a ninja.");
      await checkLooks(tx, player, appearance, { level: row.level, elements: [element] });
      await tx.updateTable("characters")
        .set({ name, discipline, element_1: element, element_2: null, appearance: JSON.stringify(appearance), village: "kagaribi", sworn_at: sql<Date>`now()` as unknown as Date })
        .where("id", "=", row.id).execute();
      const weapon = await grantItem(tx, row.id, weaponOf(discipline, 1), `character:${row.id}:first-weapon`);
      await tx.insertInto("loadouts").values({
        character_id: row.id, slot: LOADOUT, name: "Main", attributes: JSON.stringify(NO_POINTS), gear: JSON.stringify(weapon ? { weapon } : {}),
      }).execute();
    });
  } catch (error) {
    if (isDuplicate(error, "characters_name_key")) throw new ApiError(409, "name_taken", "That name is taken. Choose another.");
    throw error;
  }
}

export const changeLooks = (db: Db, player: Player, { appearance }: ChangeLooks): Promise<void> => change(db, player, async (tx, row) => {
  await checkLooks(tx, player, appearance, { level: row.level, elements: [row.element_1, row.element_2].filter((e) => e !== null) as Element[] });
  await tx.updateTable("characters").set({ appearance: JSON.stringify(appearance) }).where("id", "=", row.id).execute();
});

export const setAttributes = (db: Db, player: Player, request: SetAttributes): Promise<void> => change(db, player, async (tx, row) => {
  if (spent(request) > pointsAt(row.level)) throw new ApiError(409, "not_allowed", "You do not have that many points.");
  await saveLoadout(tx, player, { attributes: JSON.stringify(request) });
});

export const chooseElement = (db: Db, player: Player, { element }: ChooseElement): Promise<void> => change(db, player, async (tx, row) => {
  if (row.level < SECOND_ELEMENT_LEVEL) throw new ApiError(409, "not_allowed", `You can choose a second element at level ${SECOND_ELEMENT_LEVEL}.`);
  if (row.element_2) throw new ApiError(409, "not_allowed", "You already have two elements.");
  if (row.element_1 === element) throw new ApiError(409, "not_allowed", "Choose an element you do not have yet.");
  await tx.updateTable("characters").set({ element_2: element }).where("id", "=", row.id).execute();
});

export const wearItem = (db: Db, player: Player, { slot, item }: WearItem): Promise<void> => change(db, player, async (tx, row) => {
  const { gear } = await sheetOf(tx, row), next = { ...gear };
  if (item === null) delete next[slot];
  else {
    const def = itemById((await ownItem(tx, player, item)).item_def);
    if (!def || def.slot !== slot) throw new ApiError(409, "not_allowed", "That does not go there.");
    if (!canWear(def, row.discipline)) throw new ApiError(409, "not_allowed", "Your discipline cannot use that weapon.");
    next[slot] = item;
  }
  await saveLoadout(tx, player, { gear: JSON.stringify(next) });
});

export const enhanceItem = (db: Db, player: Player, itemId: string, { to }: Enhance): Promise<void> => change(db, player, async (tx, row) => {
  const item = await ownItem(tx, player, itemId), def = itemById(item.item_def);
  if (!def || item.enhancement >= MAX_ENHANCEMENT) throw new ApiError(409, "not_allowed", "This cannot be strengthened further.");
  // A double click, or a retry after a lost reply: the step has already been bought
  if (item.enhancement !== to - 1) throw new ApiError(409, "not_allowed", `This is already at +${item.enhancement}.`);
  const cost = enhanceCost(def, item.enhancement);
  // The database would refuse as well. Asking first gives the player a useful answer
  if ((await balanceOf(tx, row.id)) < cost) throw new ApiError(409, "not_enough_gold", `You need ${cost} gold.`);
  await post(tx, {
    key: `item:${item.id}:enhance:${to}`, reason: "item_enhance", ref: { item: item.id, def: def.id, to }, currency: "mon",
    from: { kind: "character", id: row.id }, to: { kind: "system", key: "burn:enhance" }, amount: cost,
  });
  await tx.updateTable("items").set({ enhancement: to }).where("id", "=", item.id).execute();
});

// ───────────── Items ─────────────

/** `origin` names the event that grants the item. The same event can only ever grant it once. */
export async function grantItem(tx: Tx, characterId: string, def: string, origin: string): Promise<string | null> {
  const row = await tx.insertInto("items").values({ character_id: characterId, item_def: def, origin_key: origin }).onConflict((c) => c.column("origin_key").doNothing()).returning("id").executeTakeFirst();
  return row?.id ?? null;
}

/** Someone else's item looks the same as one that does not exist. */
async function ownItem(tx: Tx, player: Player, id: string) {
  const row = await tx.selectFrom("items").select(["id", "item_def", "enhancement"]).where("id", "=", id).where("character_id", "=", player.characterId).where("destroyed_at", "is", null).forUpdate().executeTakeFirst();
  if (!row) throw new ApiError(404, "not_found", "You do not have that item.");
  return row;
}
