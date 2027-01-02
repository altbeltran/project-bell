import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { DISCIPLINE_INFO, ENCOUNTERS, FORMATS, PARTNERS, formatById } from "@bell/content";
import type { Character } from "@bell/content";
import type { ArenaNews } from "@bell/contracts";
import { ELEMENTS, RULES } from "@bell/engine";
import { api } from "../api.ts";
import { foeBody, partnerLook } from "../art/cast.ts";
import type { SignId } from "../art/icons.ts";
import type { PersonLook } from "../art/person.ts";
import { line, useLine } from "../live.ts";
import { disciplineOf } from "../playback.ts";
import { change, gateOf, mayStepBack, resize, shuffled } from "../team.ts";
import type { Gate, Plan } from "../team.ts";
import { ElementMark, tint } from "./bits.tsx";
import { others } from "./Chat.tsx";
import { Face, Failure, Foe, Person, Scroll, heroLook, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { spoken, useSeconds } from "./Seeking.tsx";
import { Sign } from "./Sign.tsx";
import { StyleWindow } from "./Style.tsx";
import type { FightStyle } from "./Style.tsx";

// The arena has three gates. Behind the first one, people fight each other: nobody there is played by the AI, and every
// number is the real one, also when nobody else is there.

const GATES = [
  { id: "pvp", href: "#/training", sign: "duel", name: "PvP", line: "Player against player" },
  { id: "ai", href: "#/training/ai", sign: "puppet", name: "vs AI", line: "Alone or with a team" },
  { id: "practice", href: "#/training/practice", sign: "training", name: "Practice", line: "Choose your foe" },
] as const satisfies readonly { id: Gate; href: string; sign: SignId; name: string; line: string }[];

export function Arena({ game, tab }: { game: Game; tab: string | undefined }) {
  const at = gateOf(tab);
  return (
    <div className="arena">
      <nav className="gates" aria-label="Arena">
        {GATES.map((g) => (
          <a key={g.id} className={g.id} href={g.href} aria-current={at === g.id ? "page" : undefined}>
            <Sign id={g.sign} /><span><b>{g.name}</b><small>{g.line}</small></span>
          </a>
        ))}
      </nav>
      {at === "pvp" ? <PlayerFights game={game} /> : at === "ai" ? <RivalFight game={game} /> : <PracticeFight game={game} />}
    </div>
  );
}

const Facts = ({ of }: { of: readonly (readonly [SignId, string, string])[] }) => <ul className="facts">{of.map(([sign, head, text]) => <li key={head}><Sign id={sign} /><span><b>{head}</b> {text}</span></li>)}</ul>;
/** The marks of a bell that was struck. */
const Toll = () => <svg className="toll" viewBox="-100 -100 200 200" aria-hidden="true">{[92, 72, 52, 32].map((r, i) => <circle key={r} r={r} style={{ strokeWidth: 13 - i * 2, strokeDasharray: `${r * (4.6 - i * 0.3)} ${r * 0.5}`, rotate: `${i * 70}deg` }} />)}</svg>;
/** As many small people as fight on one side. */
const Crowd = ({ n }: { n: number }) => <i className="heads">{Array.from({ length: n }, (_, i) => <Sign key={i} id="figure" />)}</i>;

// ───────────── Player against player ─────────────

/** Only the outline of somebody, until it is known who it is. */
const SHADOW = foeBody("rival", "edge", ["storm", "ember"]);
const ENDINGS = { won: "Won against", lost: "Lost to", drawn: "Level with" } as const;
/** After this many seconds it is time to suggest something else. */
const PATIENCE = 45;

function PlayerFights({ game: { me, hero } }: { game: Game }) {
  const { connected, crowd, wish, since } = useLine(), { error, run } = useTask(), kept = remembered(me.name), time = useSeconds(since);
  const [style, setStyle] = useState<FightStyle>(() => kept.style ?? styleOf(hero)), [styling, setStyling] = useState(false), [friend, setFriend] = useState(false), [word, setWord] = useState(""), [news, setNews] = useState<ArenaNews | null>(null);
  useEffect(() => { api.arena().then(setNews, () => {}); }, []);
  const seek = (w?: string) => run(() => line.search({ ...style, ...(w && { word: w }) })), waiting = crowd.waiting - (wish ? 1 : 0), { won, lost, drawn } = news?.record ?? { won: 0, lost: 0, drawn: 0 };
  return (
    <section className={`panel dark pvp-poster${wish ? " seeking-now" : ""}`} aria-labelledby="pvp">
      <div className="pvp-side yours"><Toll /><Person look={heroLook(me, hero, style)} />
        <button type="button" className="pvp-style" disabled={!!wish} onClick={() => setStyling(true)} aria-haspopup="dialog"><b>{DISCIPLINE_INFO[style.discipline].name}<i>{style.elements.map((e) => <ElementMark key={e} element={e} />)}</i></b><span><Sign id="brush" />Change style</span></button>
      </div>
      <div className="pvp-news">
        <div className="hung-sign"><small>{wish?.word ? `With the word “${wish.word}”` : "Player against player"}</small><h2 id="pvp">{wish ? <>Looking… {spoken(time)}</> : "1 against 1"}</h2></div>
        <p className="crowd" role="status"><i className={connected ? "on" : ""} />{!connected ? "Connecting…" : <>{others(crowd.online)}{crowd.online > 1 && (waiting > 0 ? <>, and <b>{waiting} {waiting === 1 ? "looks" : "look"} for a rival</b></> : `. Nobody${wish ? " else" : ""} is looking yet`)}</>}</p>
        {wish ? <>
          <p className="lead">{wish.word ? "Your friend has to type the same word. Then you meet at once." : time < PATIENCE ? "As soon as somebody else looks for a rival, your fight begins. Until then you can look around the village." : "Nobody has come yet. Ask in the chat who wants to fight, or stop and fight the AI."}</p>
          <p className="ways"><button className="button" onClick={() => line.stop()}>Stop</button>{time >= PATIENCE && !wish.word && <button className="button gold" onClick={() => line.talk(true)}><Sign id="talk" />Ask in the chat</button>}</p>
        </> : friend ? (
          <form className="friend" onSubmit={(e) => { e.preventDefault(); void seek(word); }}>
            <label htmlFor="word">Agree on a word with your friend, and both type it here.</label>
            <p><input id="word" value={word} onChange={(e) => setWord(e.target.value.replace(/[^\p{L}\p{N}]/gu, ""))} minLength={3} maxLength={16} required autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="Your word" /><button className="button gold" disabled={word.length < 3}>Meet</button><button type="button" className="button" onClick={() => setFriend(false)}>Back</button></p>
          </form>
        ) : <>
          <Facts of={[["strength", "Fair.", "Full strength for everybody, whatever their gear."], ["turn", "Quick.", "30 seconds a turn. Miss 3 in a row and you lose."], ["face", "Real.", "You always meet a person, never the AI."]]} />
          <p className="ways"><button className="button gold" onClick={() => void seek()}><Sign id="duel" />Find a rival</button><button className="button" onClick={() => setFriend(true)}><Sign id="figure" />Fight a friend</button></p>
        </>}
        <Failure>{error}</Failure>
        {!wish && !friend && news && (news.last.length > 0 ? <div className="past"><p><b>{won}</b> won, <b>{lost}</b> lost{drawn > 0 && <>, <b>{drawn}</b> drawn</>}</p><ul aria-label="Your last fights">{news.last.slice(0, 3).map((f) => <li key={f.at} className={f.outcome}>{ENDINGS[f.outcome]} <b>{f.rival}</b></li>)}</ul></div>
          : <p className="past">Your fights are counted. They do not pay yet.</p>)}
      </div>
      <div className="pvp-side theirs" aria-hidden="true"><Toll /><Foe of={SHADOW} /><b>?</b></div>
      {styling && <StyleWindow title="Your style" look={heroLook(me, hero, style)} style={style} onChange={(s) => { kept.style = s; setStyle(s); }} onClose={() => setStyling(false)} />}
    </section>
  );
}

// ───────────── What the two other gates share ─────────────

const styleOf = (hero: Character): FightStyle => ({ discipline: hero.discipline, elements: [hero.elements[0]!, hero.elements[1] ?? ELEMENTS.find((e) => e !== hero.elements[0])!] });
/** What was chosen last, until the page is closed. So nobody has to choose again after every fight. */
const last: { hero?: string; plan?: Plan; style?: FightStyle; encounter?: string } = {};
const remembered = (name: string) => { if (last.hero !== name) { delete last.plan; delete last.style; delete last.encounter; last.hero = name; } return last; };

/** Whoever is chosen, and a plate that opens their style. */
function Fighter({ look, name, ai = false, style, onChange }: { look: PersonLook; name: string; ai?: boolean; style: FightStyle; onChange: () => void }) {
  return (
    <section className="hero" aria-label={name}>
      <Person look={look} />
      <button type="button" className="panel dark plate" onClick={onChange} aria-haspopup="dialog">
        <b>{ai ? name : DISCIPLINE_INFO[style.discipline].name}{ai && <i className="ai">AI</i>}</b>
        <small>{ai && <span>{DISCIPLINE_INFO[style.discipline].name}</span>}{style.elements.map((e) => <ElementMark key={e} element={e} label={!ai} />)}</small>
        <span className="change"><Sign id="brush" />Change style</span>
      </button>
    </section>
  );
}
const Start = ({ busy, error, note, children }: { busy: boolean; error: string | null; note: ReactNode; children: ReactNode }) => (
  <footer>{error ? <Failure>{error}</Failure> : <p className="hint">{note}</p>}<button className="button gold" disabled={busy}><Sign id="duel" />{busy ? "Starting…" : children}</button></footer>
);

// ───────────── Against the AI ─────────────

/** By the rules of the arena, in every size. Everybody but the player is played by the AI, and the screen says so. */
function RivalFight({ game }: { game: Game }) {
  const { me, hero } = game, { busy, error, run } = useTask(), kept = remembered(me.name);
  const [plan, show] = useState<Plan>(() => kept.plan ?? resize({ ...styleOf(hero), allies: [] }, "3v3"));
  const [chosen, setChosen] = useState(0), [styling, setStyling] = useState(false);
  const set = (next: Plan) => { kept.plan = next; show(next); };
  const { size, id } = formatById(plan.format)!, team = [{ partner: null, ...plan }, ...plan.allies], who = Math.min(chosen, team.length - 1), one = team[who]!, name = one.partner ?? "You";
  const lookOf = (m: (typeof team)[number]) => (m.partner ? partnerLook(m.partner, m.discipline, m.elements) : heroLook(me, hero, m));
  const edit = (to: Parameters<typeof change>[2]) => set(change(plan, who, to));
  return (
    <>
      <form className="training-room" onSubmit={(e) => { e.preventDefault(); void run(() => game.fight(() => api.startTeam(plan))); }}>
        <Fighter look={lookOf(one)} name={name} ai={!!one.partner} style={one} onChange={() => setStyling(true)} />
        <div className="panel folder">
          <Scroll>
            <fieldset className="options">
              <legend>How many on each side?</legend>
              <div className="sizes">
                {FORMATS.map((f) => <label key={f.id} className="option"><input type="radio" name="format" checked={plan.format === f.id} onChange={() => set(resize(plan, f.id))} /><Crowd n={f.size} /><b>{f.id}</b><span>{f.name}</span></label>)}
              </div>
            </fieldset>
            {size > 1 ? <>
              <fieldset className="options">
                <legend>Your team <small>Press somebody to change them</small></legend>
                <div className="members">
                  {team.map((m, i) => (
                    <label key={i} className={`option ${m.row}`} style={tint(m.elements[0])}>
                      <input type="radio" name="member" checked={who === i} onChange={() => setChosen(i)} aria-label={`${m.partner ? `${m.partner}, played by AI` : "You"}, ${DISCIPLINE_INFO[m.discipline].name}, ${m.row} row`} />
                      <Face of={{ person: lookOf(m) }} /><b>{m.partner ?? "You"}{m.partner && <i className="ai">AI</i>}</b><small>{m.row === "front" ? "Front" : "Back"}</small>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="options standing">
                <legend>{one.partner ? `Where ${name} stands` : "Where you stand"}</legend>
                <div className="standings">
                  {(["front", "back"] as const).map((row) => (
                    <label key={row} className="option"><input type="radio" name="row" checked={one.row === row} disabled={row === "back" && !mayStepBack(plan, who)} onChange={() => edit({ row })} /><b>{row === "front" ? "Front row" : "Back row"}</b><small>{row === "front" ? "Covers two behind" : mayStepBack(plan, who) ? `Up to ${RULES.cover.percent}% less damage` : "Somebody has to be in front"}</small></label>
                  ))}
                  <button type="button" className="button shuffle" onClick={() => set(shuffled(plan, (n) => Math.floor(Math.random() * n)))}><Sign id="dice" />Other allies</button>
                </div>
              </fieldset>
            </> : (
              <div className="stranger"><Foe of={SHADOW} /><p><b>One rival</b> Who it is, and how they fight, you only see in the arena. You fight where they have trained.</p></div>
            )}
            <Facts of={[["strength", "Fair.", "Everybody has full strength, whatever their level and gear."], ["dice", "By chance.", "You never know who comes. They bring as many Taijutsu fighters as you."], ["gold", "Just for practice.", "It pays nothing, and your record stays as it is."]]} />
          </Scroll>
          <Start busy={busy} error={error} note={size === 1 ? "Your rival is played by the AI." : `${size} rivals. Everybody but you is played by the AI.`}>{`Fight ${id}`}</Start>
        </div>
      </form>
      {styling && (
        <StyleWindow title={one.partner ? `${name}'s style` : "Your style"} whose={one.partner ? `${name}'s` : "Your"} look={lookOf(one)} style={one} onChange={edit} onClose={() => setStyling(false)}>
          {one.partner && (
            <fieldset className="options">
              <legend>Who fights beside you</legend>
              <div className="members partners">
                {PARTNERS.map((p) => <label key={p} className="option"><input type="radio" name="partner" checked={one.partner === p} onChange={() => edit({ partner: p })} /><Face of={{ person: partnerLook(p, one.discipline, one.elements) }} /><b>{p}</b></label>)}
              </div>
            </fieldset>
          )}
        </StyleWindow>
      )}
    </>
  );
}

// ───────────── Practice ─────────────

/** Everybody who waits in a practice fight. A rival has no face before the fight, because the server chooses one. */
const WAITING = ENCOUNTERS.map((e) => { const foes = e.enemies({ discipline: "edge", elements: ["ember", "tide"] }, () => 0); return { ...e, foes: foes.map((f) => ({ id: f.id, body: e.away ? SHADOW : foeBody(f.id, disciplineOf(f), f.elements) })), boss: foes.some((f) => f.boss) }; });

/** Every style at full strength against a foe of your choice, for nothing but the practice. */
function PracticeFight({ game }: { game: Game }) {
  const { me, hero } = game, { busy, error, run } = useTask(), kept = remembered(me.name);
  const [style, setStyle] = useState<FightStyle>(() => kept.style ?? styleOf(hero)), [encounter, setEncounter] = useState(kept.encounter ?? WAITING[0]!.id), [styling, setStyling] = useState(false);
  const one = WAITING.find((e) => e.id === encounter)!, look = heroLook(me, hero, style);
  return (
    <>
      <form className="training-room" onSubmit={(e) => { e.preventDefault(); void run(() => game.fight(() => api.start({ encounter, ...style }))); }}>
        <Fighter look={look} name="You" style={style} onChange={() => setStyling(true)} />
        <div className="panel folder">
          <Scroll>
            <fieldset className="options">
              <legend>Who do you want to fight?</legend>
              <div className="foe-cards">
                {WAITING.map((e) => (
                  <label key={e.id} className={`option${e.away ? " unknown" : ""}`}>
                    <input type="radio" name="encounter" checked={encounter === e.id} onChange={() => { kept.encounter = e.id; setEncounter(e.id); }} />
                    <span className="foe-window"><img className="view" loading="lazy" src={`/art/scenes/${e.place}.svg`} alt="" /><span className="lineup">{e.foes.map((f) => <Foe key={f.id} of={f.body} />)}</span>{e.away && <i>?</i>}</span>
                    <b>{e.name}</b>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="foe-note" aria-live="polite">
              <h3>{one.name}{one.boss && <span className="tag boss"><Sign id="boss" />Boss</span>}{one.foes.length > 1 && <span className="tag">{one.foes.length} foes</span>}{one.mode === "ranked" && <span className="tag">Arena rules</span>}</h3>
              <p>{one.brief}{one.away && " You fight where your rival trained."}</p>
            </div>
          </Scroll>
          <Start busy={busy} error={error} note="Try any style at full strength. Practice pays nothing, and it does not change your ninja.">Fight</Start>
        </div>
      </form>
      {styling && <StyleWindow title="Your style" look={look} style={style} onChange={(s) => { kept.style = s; setStyle(s); }} onClose={() => setStyling(false)} />}
    </>
  );
}
