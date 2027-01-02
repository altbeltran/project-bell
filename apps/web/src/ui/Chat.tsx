import "../live.css";
import { useEffect, useRef, useState } from "react";
import { MAX_MESSAGE } from "@bell/contracts";
import type { ChatMessage } from "@bell/contracts";
import { line, useLine } from "../live.ts";
import { Failure, useTask } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";

const clock = (at: string) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
/** In words, because a number alone could be anything. The player is one of them. */
export const others = (online: number) => (online < 2 ? "Only you are here" : online === 2 ? "1 other ninja is here" : `${online - 1} other ninja are here`);

/** Opens the chat from any room, and says how much is new. */
export function ChatTool() {
  const { unread, talking } = useLine();
  return <button className="tool talk-tool" aria-expanded={talking} onClick={() => line.talk(!talking)}><Sign id="talk" />{unread > 0 && <span className="tally new">{unread > 9 ? "9+" : unread}</span>}<span className="sr-only">Chat{unread > 0 && `, ${unread} new`}</span></button>;
}
/** The same in the village, with the last thing that somebody said. */
export function ChatLine() {
  const { unread, talking, messages, crowd, connected } = useLine(), last = messages.at(-1);
  return (
    <button className="chat-line" aria-expanded={talking} onClick={() => line.talk(!talking)}>
      <Sign id="talk" />
      <span key={last?.id}>{last ? <><span className="sr-only">Chat. </span><b>{last.name}</b> {last.words}</> : connected ? <><b>Chat</b> {others(crowd.online)}</> : <b>Chat</b>}</span>
      {unread > 0 && <i className="tally new">{unread > 9 ? "9+" : unread}<span className="sr-only"> new</span></i>}
    </button>
  );
}

/** Everybody in the game can read this. Names and times come from the server, and words are only ever shown as words. */
export function Chat({ name }: { name: string }) {
  const { messages, blocked, crowd, connected } = useLine(), { busy, error, run } = useTask();
  const [words, setWords] = useState(""), [chosen, setChosen] = useState<string | null>(null);
  const box = useRef<HTMLElement>(null), list = useRef<HTMLOListElement>(null), field = useRef<HTMLInputElement>(null), low = useRef(true);
  useEffect(() => {
    // On a phone this would bring up the keyboard before anybody wants to write
    if (matchMedia("(hover: hover)").matches) field.current?.focus();
    const close = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) line.talk(false); };
    // The keyboard of a phone covers the page without making it smaller, and the field would lie behind it
    const seen = visualViewport, fit = () => { if (seen) { box.current?.style.setProperty("--seen", `${seen.height}px`); box.current?.style.setProperty("--above", `${seen.offsetTop}px`); } };
    fit();
    addEventListener("keydown", close);
    seen?.addEventListener("resize", fit);
    seen?.addEventListener("scroll", fit);
    return () => { removeEventListener("keydown", close); seen?.removeEventListener("resize", fit); seen?.removeEventListener("scroll", fit); };
  }, []);
  // Whoever reads further up is not pulled down by every new message
  useEffect(() => { if (low.current && list.current) list.current.scrollTop = list.current.scrollHeight; }, [messages]);
  const send = () => { const text = words.trim(); if (!text || busy) return; low.current = true; void run(async () => { await line.say(text); setWords(""); }); };
  const today = new Date().toDateString();
  return (
    <aside className="chat" aria-label="Chat" ref={box}>
      <header><Sign id="talk" /><h2>Chat</h2><small>{connected ? others(crowd.online) : "Connecting…"}</small><button className="tool" onClick={() => line.talk(false)}><Sign id="close" /><span className="sr-only">Close</span></button></header>
      <ol ref={list} className="scroll" role="log" tabIndex={0} aria-label="Messages" onScroll={(e) => { const l = e.currentTarget; low.current = l.scrollHeight - l.scrollTop - l.clientHeight < 40; }}>
        {messages.length === 0 && <li className="nothing">{connected ? "Nobody has said anything lately. Say hello!" : "Looking for the others…"}</li>}
        {messages.map((m) => <Message key={m.id} of={m} mine={m.name === name} today={today} open={chosen === m.id} onOpen={() => setChosen(chosen === m.id ? null : m.id)}
          onReport={() => run(async () => { await line.report(m.id); setChosen(null); })} onBlock={() => run(async () => { await line.block(m.id); setChosen(null); })} />)}
      </ol>
      {blocked.length > 0 && <p className="silenced">Blocked: {blocked.map((b) => <button key={b} className="link" disabled={busy} onClick={() => run(() => line.unblock(b))} aria-label={`Unblock ${b}`}>{b}</button>)}</p>}
      <Failure>{error}</Failure>
      <form onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input ref={field} value={words} onChange={(e) => setWords(e.target.value)} maxLength={MAX_MESSAGE} placeholder="Say something to everybody" aria-label="Your message" autoComplete="off" enterKeyHint="send" />
        <button className="button gold" disabled={busy || !words.trim()}>Send</button>
      </form>
      <p className="care">Everybody reads this. Keep your real name and passwords to yourself.</p>
    </aside>
  );
}

function Message({ of: { name, level, words, at }, mine, today, open, onOpen, onReport, onBlock }: { of: ChatMessage; mine: boolean; today: string; open: boolean; onOpen: () => void; onReport: () => void; onBlock: () => void }) {
  const when = new Date(at).toDateString() === today ? clock(at) : new Date(at).toLocaleDateString([], { day: "numeric", month: "short" });
  return (
    <li className={mine ? "own" : ""}>
      <p className="from">{mine ? <b>You</b> : <button onClick={onOpen} aria-expanded={open} title={`Report or block ${name}`}>{name}</button>}<small>Lv. {level}</small><time dateTime={at}>{when}</time></p>
      <p>{words}</p>
      {open && <p className="against"><button className="button small" onClick={onReport}>Report this</button><button className="button small" onClick={onBlock}>Block {name}</button></p>}
    </li>
  );
}
