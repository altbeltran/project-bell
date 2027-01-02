import type { ApiErrorBody, ArenaNews, BattleView, ChangeLooks, ChatMessage, ChatNews, ChooseElement, CreateCharacter, FindRival, Me, SetAttributes, StartBattle, StartTeamBattle, TakeTurn, TurnResult, WearItem } from "@bell/contracts";

export class RequestFailed extends Error {
  readonly body: ApiErrorBody | null;
  constructor(body: ApiErrorBody | null) {
    super(body?.message ?? "No connection. Check your network and try again.");
    this.body = body;
  }
}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { method, ...(body !== undefined && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
  } catch {
    throw new RequestFailed(null);
  }
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new RequestFailed(data as ApiErrorBody | null);
  return data as T;
}

export const api = {
  session: (code?: string) => call<Me>("POST", "/api/session", code === undefined ? undefined : { code }),
  me: () => call<Me>("GET", "/api/me"),
  create: (body: CreateCharacter) => call<Me>("POST", "/api/character", body),
  looks: (body: ChangeLooks) => call<Me>("POST", "/api/character/appearance", body),
  attributes: (body: SetAttributes) => call<Me>("POST", "/api/character/attributes", body),
  element: (body: ChooseElement) => call<Me>("POST", "/api/character/element", body),
  wear: (body: WearItem) => call<Me>("POST", "/api/character/gear", body),
  enhance: (item: string, to: number) => call<Me>("POST", `/api/items/${item}/enhance`, { to }),
  accept: (mission: string) => call<Me>("POST", "/api/missions/accept", { mission }),
  abandon: () => call<Me>("POST", "/api/missions/abandon"),
  /** Starts the next fight of the mission that was accepted. */
  setOut: () => call<TurnResult>("POST", "/api/missions/fight"),
  current: () => call<{ battle: BattleView | null }>("GET", "/api/battles/current"),
  /** One fight of the player's own, also when it is over. */
  battle: (id: string) => call<BattleView>("GET", `/api/battles/${id}`),
  arena: () => call<ArenaNews>("GET", "/api/arena"),
  search: (body: FindRival) => call<{ fight: TurnResult | null }>("POST", "/api/arena/search", body),
  stopSearch: () => call<object>("POST", "/api/arena/cancel"),
  chat: () => call<ChatNews>("GET", "/api/chat"),
  say: (words: string) => call<ChatMessage>("POST", "/api/chat", { words }),
  report: (message: string) => call<object>("POST", `/api/chat/${message}/report`),
  block: (message: string) => call<ChatNews>("POST", `/api/chat/${message}/block`),
  unblock: (name: string) => call<ChatNews>("POST", "/api/chat/unblock", { name }),
  /** A practice fight. */
  start: (body: StartBattle) => call<TurnResult>("POST", "/api/battles", body),
  startTeam: (body: StartTeamBattle) => call<TurnResult>("POST", "/api/battles/team", body),
  turn: (battle: string, body: TakeTurn) => call<TurnResult>("POST", `/api/battles/${battle}/turns`, body),
  forfeit: (battle: string) => call<BattleView>("POST", `/api/battles/${battle}/forfeit`),
};
