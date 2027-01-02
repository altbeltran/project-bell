import { useEffect, useRef, useState } from "react";
import type { BattleView, Me } from "@bell/contracts";
import { ELEMENTS } from "@bell/engine";
import type { BattleEvent } from "@bell/engine";
import { RequestFailed, api } from "./api.ts";
import { sound } from "./audio/sound.ts";
import { line, useLine } from "./live.ts";
import { go, useRoute } from "./route.ts";
import { Chat } from "./ui/Chat.tsx";
import { Create, Looks } from "./ui/Create.tsx";
import { Gear } from "./ui/Gear.tsx";
import { Jutsu } from "./ui/Jutsu.tsx";
import { Loading, met, painted, stay } from "./ui/Loading.tsx";
import { Missions } from "./ui/Missions.tsx";
import { Ninja } from "./ui/Ninja.tsx";
import { Notices } from "./ui/Notices.tsx";
import type { Game } from "./ui/pieces.tsx";
import { Settings } from "./ui/Settings.tsx";
import { Seeking } from "./ui/Seeking.tsx";
import { ROOMS, Shell } from "./ui/Shell.tsx";
import type { Room } from "./ui/Shell.tsx";
import { TITLE_SCENES, Title } from "./ui/Title.tsx";
import { Arena } from "./ui/Arena.tsx";
import { Turn } from "./ui/Turn.tsx";
import { VILLAGE_SCENES, Village } from "./ui/Village.tsx";
import { WorldMap } from "./ui/WorldMap.tsx";

// Drawing fights takes more code than everything else together, so it is fetched while the player looks around
let Battle: typeof import("./ui/Battle.tsx").Battle | null = null;
const loadBattle = () => import("./ui/Battle.tsx").then((m) => { Battle = m.Battle; }, () => { throw new RequestFailed(null); });

interface Fight {
  battle: BattleView;
  /** What happened before the player's first choice. Empty when returning to a fight. */
  opening: BattleEvent[];
  resumed: boolean;
}

export function App() {
  const [me, setMe] = useState<Me | null>(null), [fight, setFight] = useState<Fight | null>(null), [error, setError] = useState<string | null>(null), [locked, setLocked] = useState(false);
  const [screen, detail] = useRoute(), settings = useRef<HTMLDialogElement>(null);

  /** Asks the server where things stand, including a fight that is still open. */
  const load = async (code?: string) => {
    setError(null);
    try {
      const scenes = painted(screen === "" ? TITLE_SCENES : screen === "village" || !(screen in ROOMS) ? VILLAGE_SCENES : []), start = met(), who = await api.session(code);
      const { battle } = await api.current();
      if (battle) await loadBattle();
      // A fight brings its own place
      await Promise.all([battle && screen !== "" ? null : scenes, start]);
      line.follow(battle);
      setFight(battle && { battle, opening: [], resumed: true });
      setMe(who);
    } catch (e) {
      setLocked(e instanceof RequestFailed && e.body?.error === "needs_code");
      setError((e as Error).message);
    }
  };
  useEffect(() => {
    void load();
    const unlock = () => sound.unlock(), tap = (e: MouseEvent) => sound.tap(e);
    // A mouse counts when it goes down, a finger only when it is lifted
    const touches = ["pointerdown", "touchend", "keydown"] as const;
    for (const t of touches) addEventListener(t, unlock);
    addEventListener("click", tap);
    return () => { for (const t of touches) removeEventListener(t, unlock); removeEventListener("click", tap); };
  }, []);

  useEffect(() => (me ? stay() : undefined), [me !== null]);
  // The music gets ready with the first screen, and begins by itself wherever no touch is needed for it
  useEffect(() => { if (me) sound.unlock(); }, [me !== null]);
  // A fight brings its own music
  const fighting = fight !== null && screen !== "";
  useEffect(() => { if (!fighting) sound.setMood(screen === "" ? "title" : "village"); }, [screen === "", fighting]);
  const inside = me?.character != null && screen !== "";
  useEffect(() => { if (inside) loadBattle().catch(() => {}); }, [inside]);
  // A rival can turn up in any room. Before the first picture nobody has asked for one yet
  const here = useRef(screen);
  here.current = screen;
  const { talking } = useLine(), sworn = me?.character != null;
  useEffect(() => {
    if (!sworn) return;
    line.onFight = (news) => void loadBattle().then(() => {
      setFight({ battle: news.battle, opening: news.events, resumed: news.events.length === 0 });
      if (here.current === "") go("training");
    }, () => {});
    return line.open();
  }, [sworn]);
  useEffect(() => {
    if (screen === "") document.title = "Shadowtoll";
    // Nobody can be in the village before they exist, or be created twice
    if (me && screen !== "" && !fight) { if (!me.character && screen !== "create") go("create"); else if (me.character && !(screen in ROOMS) && screen !== "looks") go("village"); }
  }, [me, screen, fight]);

  const start: Game["fight"] = async (begin) => {
    await loadBattle();
    try {
      const { battle, events } = await begin();
      line.follow(battle);
      setFight({ battle, opening: events, resumed: false });
    } catch (e) {
      // Another tab already has a fight open: go to it
      const open = e instanceof RequestFailed && e.body?.error === "already_fighting" ? e.body.battle : undefined;
      if (!open) throw e;
      line.follow(open);
      setFight({ battle: open, opening: [], resumed: true });
    }
  };
  const leave = async (to: string) => {
    setMe(await api.me());
    line.follow(null);
    setFight(null);
    go(to);
  };
  const resume = async () => { await load(); go("village"); };

  const view = () => {
    if (error || !me) return <Loading error={error} locked={locked} onRetry={load} />;
    if (screen === "") return <Title me={me} fighting={fight !== null && me.character != null} onResume={resume} onSettings={() => settings.current?.showModal()} />;
    if (!me.character) return <Create me={me} first={ELEMENTS.find((e) => e === detail)} onDone={(created) => { setMe(created); go("village"); }} />;
    const game: Game = { me, hero: me.character, act: async (change) => setMe(await change()), fight: start };
    // It is here before anybody has a fight, so nothing has to fill a gap
    if (fight && Battle) return <Battle key={fight.battle.id} game={game} start={fight.battle} opening={fight.opening} resumed={fight.resumed} onLeave={leave} />;
    if (screen === "looks") return <Looks game={game} />;
    const room = (screen in ROOMS ? screen : "village") as Room;
    if (room === "village") return <Village game={game} onSettings={() => settings.current?.showModal()} />;
    return (
      <Shell game={game} room={room} onSettings={() => settings.current?.showModal()}>
        {{
          map: () => <WorldMap game={game} />,
          missions: () => <Missions game={game} chosen={detail} />,
          ninja: () => <Ninja game={game} tab={detail} />,
          jutsu: () => <Jutsu game={game} />,
          gear: () => <Gear game={game} />,
          training: () => <Arena game={game} tab={detail} />,
        }[room]()}
      </Shell>
    );
  };
  const roaming = inside && !fight && !error;
  return <>{view()}{roaming && !(screen === "training" && (!detail || detail === "pvp")) && <Seeking />}{roaming && talking && <Chat name={me.name} />}<Settings dialog={settings} guest={me?.character != null} /><Notices /><Turn /></>;
}
