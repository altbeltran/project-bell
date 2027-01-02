// Who speaks. Everything ElevenLabs needs to know about a voice stands here and nowhere else: the game itself only knows
// the id on the left. All speakers are ready-made ones of ElevenLabs. Nobody's voice was copied, and no actor or
// character of another work is imitated.

export interface VoiceIdentity {
  /** What players and the code call this voice. Never changes, because it is saved with every character. */
  readonly name: string;
  /** The speaker at ElevenLabs. */
  readonly voiceId: string;
  readonly presentation: "female" | "male" | "neutral";
  readonly personality: string;
  /** How fast the recording is played back. Below 1 the voice is deeper and the body larger. */
  readonly pitch: number;
  readonly style: string;
  /** From 0 (hardly raises the voice) to 1 (holds nothing back). Chooses how the lines are directed. */
  readonly intensity: number;
  /** ISO 639-1 */
  readonly language: string;
  /** Directions for the speaker. They are not heard. */
  readonly directions: { readonly attack: string; readonly great: string; readonly guard: string; readonly react: string };
  readonly settings: { readonly stability: number; readonly similarity_boost: number; readonly speed?: number };
}

export const MODEL = "eleven_v4";
const LOOSE = { stability: 0, similarity_boost: 0.75 } as const;

export const IDENTITIES = {
  clear: { name: "Clear", voiceId: "TX3LPaxmHKxFdv7VOQHJ", presentation: "male", personality: "A young ninja, energetic and determined", pitch: 1, style: "Calls the name of the jutsu, loud and proud", intensity: 0.9, language: "en", directions: { attack: "[shouting]", great: "[battle cry]", guard: "[determined]", react: "[confident]" }, settings: LOOSE },
  bright: { name: "Bright", voiceId: "cgSgspJ2msm6clMCkdW9", presentation: "female", personality: "Quick, cheeky, enjoys every second of it", pitch: 1.05, style: "Jokes while she strikes", intensity: 0.9, language: "en", directions: { attack: "[shouting]", great: "[battle cry]", guard: "[cheeky]", react: "[cheeky]" }, settings: LOOSE },
  soft: { name: "Soft", voiceId: "EXAVITQu4vr4xnSDxMaL", presentation: "female", personality: "Gentle until it counts, then confident and powerful", pitch: 1, style: "Speaks to the elements and not to the foe", intensity: 0.7, language: "en", directions: { attack: "[shouting]", great: "[shouting]", guard: "[firm]", react: "[gentle]" }, settings: LOOSE },
  calm: { name: "Calm", voiceId: "SAz9YHcvj6GT2YYXdXww", presentation: "neutral", personality: "An assassin, quiet, cold and intimidating", pitch: 0.92, style: "As few words as possible", intensity: 0.4, language: "en", directions: { attack: "[cold, sharp]", great: "[shouting]", guard: "[coldly]", react: "[coldly]" }, settings: LOOSE },
  deep: { name: "Deep", voiceId: "nPczCjzI2devNBz1zQrb", presentation: "male", personality: "A veteran, deep, controlled and full of authority", pitch: 0.86, style: "Gives orders, also to mountains", intensity: 0.7, language: "en", directions: { attack: "[shouting]", great: "[battle cry]", guard: "[stern]", react: "[stern]" }, settings: LOOSE },
  rough: { name: "Rough", voiceId: "SOYHLrjzK2X1ezoPC6cr", presentation: "male", personality: "A street fighter who mocks everybody", pitch: 0.93, style: "Short, dirty and amused", intensity: 1, language: "en", directions: { attack: "[shouting]", great: "[battle cry]", guard: "[growling]", react: "[mocking]" }, settings: LOOSE },
  smith: { name: "Deserter Smith", voiceId: "pNInz6obpgDQGcFmaJgB", presentation: "male", personality: "A huge craftsman who swings a hammer for a living", pitch: 0.82, style: "Talks about his foes as if they were work", intensity: 0.8, language: "en", directions: { attack: "[shouting]", great: "[roaring]", guard: "[gruff]", react: "[laughing]" }, settings: LOOSE },
  kiln: { name: "The Kiln Mother", voiceId: "Xb7hH8MSUJpSbSDYk0k2", presentation: "female", personality: "A mountain that was woken: deep, commanding, without mercy", pitch: 0.55, style: "Every word costs her a breath of fire", intensity: 1, language: "en", directions: { attack: "[roaring]", great: "[roaring]", guard: "[growling]", react: "[growling]" }, settings: LOOSE },
} as const satisfies Record<string, VoiceIdentity>;
export type IdentityId = keyof typeof IDENTITIES;
