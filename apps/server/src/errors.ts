import type { BattleView, ErrorCode } from "@bell/contracts";

export class ApiError extends Error {
  override name = "ApiError";
  readonly status: number;
  readonly code: ErrorCode;
  readonly battle: BattleView | undefined;
  constructor(status: number, code: ErrorCode, message: string, battle?: BattleView) {
    super(message);
    this.status = status;
    this.code = code;
    this.battle = battle;
  }
}
