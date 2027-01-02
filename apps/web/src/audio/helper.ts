import { tape } from "./tapes.ts";
import type { TapeId } from "./tapes.ts";

// Runs beside the page: it is sent a list of sounds and sends each one back as soon as it is ready.
addEventListener("message", ({ data }: MessageEvent<TapeId[]>) => { for (const id of data) { const made = tape(id).slice(); (postMessage as (message: unknown, transfer: Transferable[]) => void)([id, made], [made.buffer]); } });
