import { describe, expect, it } from "vitest";
import { APPEARANCE, APPEARANCE_KEYS, CANVAS, DEFAULT_APPEARANCE, DISCIPLINES, EVERYTHING, LAYERS, clashesOf, partOf, pieceOf, randomAppearance } from "@bell/content";
import type { Appearance } from "@bell/content";
import { ELEMENTS } from "@bell/engine";
import { seededRng } from "@bell/engine/testing";
import { AURAS } from "../src/art/auras.ts";
import { VILLAGERS, foeBody } from "../src/art/cast.ts";
import { EXTRAS } from "../src/art/extras.ts";
import { HEADWEAR } from "../src/art/headwear.ts";
import { LOWER } from "../src/art/lower.ts";
import { OUTFITS } from "../src/art/outfits.ts";
import { GRID, svg } from "../src/art/pen.ts";
import { LAYERS as DRAWN, PIVOT, castsFromAfar, drawPerson, playerLook } from "../src/art/person.ts";
import { STANCES } from "../src/art/rig.ts";
import { SHOES } from "../src/art/shoes.ts";
import { pictureOf } from "../src/art/showcase.ts";

const BARE: Appearance = { ...DEFAULT_APPEARANCE, headwear: "none", neck: "none" };
const drawn = (look: Partial<Record<keyof Appearance, string>>, discipline: (typeof DISCIPLINES)[number] = "edge", more = {}) => drawPerson({ ...playerLook({ ...BARE, ...look } as Appearance, discipline, ["ember", "tide"]), ...more });
const whole = (l: ReturnType<typeof drawPerson>) => LAYERS.map((k) => l[k]).join("");

describe("the layered character", () => {
  it("has the layers of the manifest in their order, on its canvas, each with a joint", () => {
    expect(DRAWN).toEqual(LAYERS);
    expect(GRID).toMatchObject({ width: CANVAS.width, height: CANVAS.height });
    expect(Object.keys(drawn({}))).toEqual([...LAYERS]);
    for (const layer of LAYERS) { const [x, y] = PIVOT[layer]; expect(x > 0 && x < CANVAS.width && y > 0 && y <= CANVAS.height, layer).toBe(true); }
  });
  it("keeps every joint where it is, whatever is worn, so that pieces fit and animations hold", () => {
    // Hands follow the tool and nothing else
    for (const tool of APPEARANCE.weapon) if (tool !== "own") expect(STANCES[tool], tool).toBeDefined();
    const foot = (look: object) => drawn(look).nearLeg.match(/rotate\([^)]*\)/)?.[0];
    expect(new Set([...APPEARANCE.outfit.map((outfit) => foot({ outfit })), ...APPEARANCE.lower.map((lower) => foot({ lower })), ...APPEARANCE.shoes.map((shoes) => foot({ shoes }))]).size).toBe(1);
  });
  // One test for each kind of piece, because all together take longer than one test may
  it.each(APPEARANCE_KEYS)("draws each %s in exactly the layers that the manifest names", (key) => {
    const ids = APPEARANCE[key] as readonly string[], zero = ids.includes("none") ? "none" : ids[0]!, all = new Set<string>();
    const settings = (["edge", "weaver"] as const).flatMap((d) => (key === "outfit" ? ["pathfinder"] : APPEARANCE.outfit).map((outfit) => ({ d, outfit, plain: drawn({ outfit, [key]: zero }, d) })));
    for (const id of ids.filter((i) => i !== zero)) {
      const touched = new Set(settings.flatMap(({ d, outfit, plain }) => { const now = drawn({ outfit, [key]: id }, d); return LAYERS.filter((l) => now[l] !== plain[l]); }));
      for (const l of touched) all.add(l);
      if (zero === "none") expect([...touched].sort(), `${key} ${id}`).toEqual([...(pieceOf(key, id)!.layers ?? partOf(key).layers)].sort());
    }
    if (zero !== "none") expect([...all].sort(), key).toEqual([...partOf(key).layers].sort());
  }, 20_000);
  it("draws every piece on both builds, cleanly, and no two alike", () => {
    for (const frame of APPEARANCE.frame) for (const key of APPEARANCE_KEYS) {
      const drawings = APPEARANCE[key].map((id) => whole(drawn({ frame, [key]: id })));
      for (const [i, art] of drawings.entries()) expect(art, `${key} ${APPEARANCE[key][i]}`).not.toMatch(/undefined|NaN|\[object/);
      // A voice is heard and not seen
      expect(new Set(drawings).size === 1, key).toBe(key === "voice");
      if (key !== "voice") expect(new Set(drawings).size, `${key}, ${frame}`).toBe(drawings.length);
    }
  });
  it("draws anybody at all, in every mood", () => {
    for (let seed = 0; seed < 150; seed++) {
      const rng = seededRng(seed); let i = 0;
      const look = playerLook(randomAppearance(EVERYTHING, (n) => rng.ai(i++) % n), DISCIPLINES[seed % 4]!, [ELEMENTS[seed % 5]!], (seed % 3) + 1);
      for (const mood of [undefined, "hurt", "shout", "joy"] as const) expect(whole(drawPerson({ ...look, ...(mood && { mood }) }))).not.toMatch(/undefined|NaN/);
    }
  });
  it("shows a mood on the head only, so that faces can change in the middle of a move", () => {
    const calm = drawn({}), hurt = drawn({}, "edge", { mood: "hurt" });
    expect(LAYERS.filter((l) => calm[l] !== hurt[l])).toEqual(["head"]);
  });
  it("shows an expression through hair, beards, masks and patches", () => {
    const head = (look: Parameters<typeof drawn>[0], more = {}) => drawn(look, "edge", more).head, count = (art: string, part: string) => art.split(part).length - 1;
    // Brows lie on top of the hair: what two hairstyles have in common at the end contains them
    const [a, b] = [head({ hair: "windswept" }), head({ hair: "cropped" })]; let same = 0;
    while (a.at(-1 - same) === b.at(-1 - same)) same++;
    expect(count(a.slice(-same), 'stroke-width="2.2"')).toBe(2);
    // One eye under a patch, not two
    expect(count(head({}), "#fffdf9")).toBe(2); expect(count(head({ mask: "eye-patch" }), "#fffdf9")).toBe(1);
    // Closed lids fill the dark holes of the mask
    expect(count(head({ mask: "bone" }), "#3a2a44")).toBe(2);
    for (const [mood, holes] of [["hurt", 1], ["joy", 0], ["blink", 0]] as const) expect(count(head({ mask: "bone" }, { mood }), "#3a2a44"), mood).toBe(holes);
    // A beard has one mouth, and it lies on the beard
    for (const who of ["doju", "homare"] as const) {
      const art = drawPerson({ ...VILLAGERS[who], mood: "shout" }).head;
      expect(count(art, "#6f1626"), who).toBe(1); const beard = art.search(/M20[67](\.500)? 180C/);
      expect(beard, who).toBeGreaterThan(0); expect(art.indexOf("#6f1626"), who).toBeGreaterThan(beard);
    }
  });
  it("leaves out what it does not know, instead of breaking", () => {
    const known = drawn({});
    for (const key of APPEARANCE_KEYS) {
      const odd = drawn({ [key]: "from-the-future" });
      expect(whole(odd), key).not.toMatch(/undefined|NaN/);
      expect(LAYERS.filter((l) => known[l] && !odd[l]), key).toEqual([]);
    }
  });
  it("has a drawing in its lists for every piece of the manifest, and no drawing without one", () => {
    const listed = (key: keyof Appearance) => (APPEARANCE[key] as readonly string[]).filter((id) => id !== "none").sort();
    expect(Object.keys(OUTFITS).sort()).toEqual(listed("outfit"));
    expect(Object.keys(LOWER).sort()).toEqual(listed("lower"));
    expect(Object.keys(SHOES).sort()).toEqual(listed("shoes"));
    expect(Object.keys(HEADWEAR).sort()).toEqual(listed("headwear"));
    expect(Object.keys(AURAS).sort()).toEqual(listed("aura"));
    for (const [place, pieces] of Object.entries(EXTRAS)) expect(Object.keys(pieces).sort(), place).toEqual(listed(place as keyof Appearance));
  });
  it("makes a picture for every button in the creator", () => {
    const look = playerLook(DEFAULT_APPEARANCE, "veil", ["storm"]);
    for (const key of APPEARANCE_KEYS) {
      if (partOf(key).colour || key === "voice") continue;
      const pictures = APPEARANCE[key].map((id) => pictureOf(look, key, id as never, key === "weapon" && id !== "own" ? (id as never) : "veil"));
      expect(new Set(pictures).size, key).toBe(pictures.length);
      for (const p of pictures) expect(p).toMatch(/^data:image\/svg\+xml/);
    }
  });
  it("never puts armour over the armour of an outfit", () => {
    const allowed = (look: Partial<Appearance>) => clashesOf({ ...BARE, ...look }).length === 0;
    for (const [id, { greaves, forearm }] of Object.entries(OUTFITS)) {
      const outfit = id as Appearance["outfit"];
      for (const more of [{ shoes: "boots" }, { legs: "guards" }] as const) {
        expect(allowed({ outfit, ...more }), `${id} with ${Object.values(more)}`).toBe(!greaves);
        // The armour goes when the skirt goes
        for (const lower of APPEARANCE.lower) if (lower !== "own" && lower !== "wide") expect(allowed({ outfit, lower, ...more }), `${id} with ${lower} and ${Object.values(more)}`).toBe(true);
      }
      expect(allowed({ outfit, arms: "guards" }), `${id} with arm guards`).toBe(forearm !== "plate");
    }
  });

  it("draws every lower half under every upper one, in its own colour or in another", () => {
    for (const frame of APPEARANCE.frame) for (const outfit of APPEARANCE.outfit) {
      const seen = new Set<string>();
      for (const lower of APPEARANCE.lower) for (const lowerCloth of ["own", "rose"] as const) {
        const art = drawn({ frame, outfit, lower, lowerCloth }), below = art.farLeg + art.nearLeg + art.torso;
        expect(below, `${outfit}, ${lower}`).not.toMatch(/undefined|NaN/);
        seen.add(below);
        // The sleeves belong to the upper half
        expect([art.arm, art.farArm], `${outfit}, ${lower}`).toEqual([drawn({ frame, outfit }).arm, drawn({ frame, outfit }).farArm]);
      }
      expect(seen.size, outfit).toBe(APPEARANCE.lower.length * 2);
    }
  });
  it("dresses a rival like their element, and lets them hold what they fight with", () => {
    const looks = ELEMENTS.map((e) => { const b = foeBody("rival", "veil", [e]); return "person" in b ? b.person : null; });
    expect(new Set(looks.map((l) => `${l?.outfit} ${l?.lower} ${l?.shoes} ${l?.cloth}`)).size).toBe(5);
    for (const l of looks) expect([l?.tool, l?.weapon, l?.hair]).toEqual(["veil", "own", "bob"]);
    // The people of the story keep their clothes, whatever they are told
    expect(foeBody("rei", "edge", ["stone"])).toEqual(foeBody("rei"));
  });

  it("lets the look of a weapon decide nothing about the fight", () => {
    for (const weapon of APPEARANCE.weapon) for (const d of DISCIPLINES) expect(castsFromAfar(playerLook({ ...BARE, weapon }, d, ["ember"])), `${d} with ${weapon}`).toBe(d === "weaver" || d === "veil");
  });
  it("stays small enough to draw at once", () => {
    for (const outfit of APPEARANCE.outfit) expect(svg(whole(drawn({ outfit, hair: "mane", aura: "echoes", back: "cape", neck: "scarf" }))).length).toBeLessThan(160_000);
  });
});
