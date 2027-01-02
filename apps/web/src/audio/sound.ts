import { AudioManager } from "./manager.ts";

/** The one that the whole page shares. */
export const sound = new AudioManager();
// While somebody works on the game, an old one would go on playing behind the new one
import.meta.hot?.dispose(() => sound.dispose());
