import type { ApiErrorBody, BattleView, Me, StartBattle, TakeTurn, TurnResult } from "@bell/contracts";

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
  session: () => call<Me>("POST", "/api/session"),
  me: () => call<Me>("GET", "/api/me"),
  current: () => call<{ battle: BattleView | null }>("GET", "/api/battles/current"),
  start: (body: StartBattle) => call<TurnResult>("POST", "/api/battles", body),
  turn: (battle: string, body: TakeTurn) => call<TurnResult>("POST", `/api/battles/${battle}/turns`, body),
  forfeit: (battle: string) => call<BattleView>("POST", `/api/battles/${battle}/forfeit`),
};
