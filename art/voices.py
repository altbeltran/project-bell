# The voices of the characters: the screenplay, the recording and the cutting.
#   ELEVENLABS_API_KEY=… python art/voices.py record <folder for the recordings> [most credits to spend]
#   python art/voices.py cut <the same folder>
# The first asks ElevenLabs for whatever is not in the folder yet: 207 cries, about 4,000 credits. The key comes from the
# environment and is never written anywhere. The second needs no key. It trims every cry, makes them equally loud and
# writes one MP3 for each voice and a list of where every cry begins: apps/web/src/audio/voices.
# Needs Python with numpy, and ffmpeg. Nobody needs either of them to build or run the game.
import concurrent.futures, json, os, subprocess, sys, time, urllib.error, urllib.request
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "../apps/web/src/audio/voices")
MODEL, RATE = "eleven_v4", 32000

# ───────────── The screenplay ─────────────

# The speaker at ElevenLabs, and how much faster the recording runs: below 1 the voice is deeper and the body larger
CAST = {
    "bright": ("cgSgspJ2msm6clMCkdW9", 1.05), "soft": ("EXAVITQu4vr4xnSDxMaL", 1.0), "clear": ("TX3LPaxmHKxFdv7VOQHJ", 1.0),
    "calm": ("SAz9YHcvj6GT2YYXdXww", 0.92), "deep": ("nPczCjzI2devNBz1zQrb", 0.86), "rough": ("SOYHLrjzK2X1ezoPC6cr", 0.93),
    "smith": ("pNInz6obpgDQGcFmaJgB", 0.82), "kiln": ("Xb7hH8MSUJpSbSDYk0k2", 0.55),
}
# What everybody calls out. Words in brackets are for the speaker and are not heard
CRIES = {
    "strike": ["[shouting] Hah!", "[shouting] Seh!", "[shouting] Yah!", "[shouting] Teh!"],
    "mighty": ["[battle cry] HYAAAH!", "[shouting] RAAAGH!"],
    "cast": ["[shouting] HAAA!", "[shouting] SEYAH!"],
    "hurt": ["[in pain] Agh!", "[in pain] Ugh!", "[gasping] Kah!"],
    "agony": ["[screaming in pain] AAAGH!", "[in agony] GWAAH!"],
    "brace": ["[straining] Nngh!", "[grunting] Hngh!"],
    "hop": ["[quick effort] Hup!", "[exhales sharply] Hah!"],
    "gather": ["[straining, then shouting] Hnnngh... HAAAAH!"],
    "roar": ["[roaring] RRAAAAAH!"],
    "fall": ["[falling, crying out] Uwaaaah!"],
    "won": ["[laughing proudly] Ha ha ha!"],
    "scoff": ["[scoffs] Hmph."],
}
# And what only one of them says. It comes last in its list
LINES = {
    "bright": {"mighty": "[shouting] Take this!", "cast": "[shouting] Go!", "roar": "[shouting] I'm not finished!", "fall": "[weak] No way...", "won": "[excited] Yes! I did it!", "scoff": "[cheeky] Ready? Let's go!"},
    "soft": {"mighty": "[shouting] It ends here!", "cast": "[shouting] Now!", "roar": "[shouting] I won't give up!", "fall": "[weak] I'm sorry...", "won": "[relieved] It is over.", "scoff": "[gentle] Forgive me."},
    "clear": {"mighty": "[shouting] Here I come!", "cast": "[shouting] Take that!", "roar": "[shouting] Not yet!", "fall": "[weak] Not like this...", "won": "[excited] Yeah! That's it!", "scoff": "[confident] Come on!"},
    "calm": {"mighty": "[shouting] It's over!", "cast": "[shouting] Strike!", "roar": "[shouting] Enough!", "fall": "[weak] Well fought...", "won": "[calm] Too slow.", "scoff": "[calm] Show me."},
    "deep": {"mighty": "[shouting] Fall!", "cast": "[shouting] Burst!", "roar": "[shouting] I still stand!", "fall": "[weak] So be it...", "won": "[solemn] Rest now.", "scoff": "[stern] Stand aside."},
    "rough": {"mighty": "[shouting] Break!", "cast": "[shouting] Eat this!", "roar": "[shouting] Is that all?", "fall": "[weak] Not bad...", "won": "[laughing] Hah! Too easy!", "scoff": "[menacing] You're mine."},
    "smith": {"mighty": "[shouting] CRUSH!", "cast": "[shouting] Burn!", "roar": "[furious] Now I'm angry!", "fall": "[weak] My hammer...", "won": "[laughing] Good work!", "scoff": "[amused] Hm. Small one."},
}
# The Kiln Mother is played so slowly that a person becomes a mountain
KILN = {
    "strike": ["[shouting] HRAH!", "[shouting] GAAH!"], "mighty": ["[roaring] GRAAAAH!"], "cast": ["[roaring] HAAAAH!"], "hurt": ["[in pain] Uuagh!", "[in pain] Ngaah!"], "agony": ["[screaming in pain] AAAGH!"],
    "gather": ["[growling] Hrrrrmmmm..."], "roar": ["[roaring] RRRAAAAAAH!", "[roaring] WHO WAKES ME?"], "fall": ["[dying scream] Aaaaaaah..."],
}
def script(who):
    return KILN if who == "kiln" else {cry: [*texts, *([LINES[who][cry]] if cry in LINES[who] else [])] for cry, texts in CRIES.items()}
SCENES = [(who, cry, n, text) for who in CAST for cry, texts in script(who).items() for n, text in enumerate(texts)]
# Cries that did not turn out well the first time are asked for with another number
SEEDS = {}

# ───────────── Recording ─────────────

def record(folder, limit):
    key = os.environ.get("ELEVENLABS_API_KEY") or sys.exit("Set ELEVENLABS_API_KEY first.")
    spent = [0]
    def one(scene):
        who, cry, n, text = scene; path = os.path.join(folder, who, f"{cry}-{n}.mp3")
        if os.path.exists(path) or spent[0] + len(text) > limit: return
        body = json.dumps({"text": text, "model_id": MODEL, "voice_settings": {"stability": 0, "similarity_boost": 0.75}, "seed": SEEDS.get((who, cry, n), 7)}).encode()
        for tries in range(4):
            try:
                with urllib.request.urlopen(urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{CAST[who][0]}?output_format=mp3_44100_128", body, {"xi-api-key": key, "content-type": "application/json"}), timeout=60) as r:
                    data = r.read(); spent[0] += int(r.headers.get("character-cost") or len(text))
                os.makedirs(os.path.dirname(path), exist_ok=True); open(path, "wb").write(data); return
            except urllib.error.HTTPError as e:
                why = e.read().decode(errors="replace")[:200]
                if e.code != 429 or "quota" in why: return print(who, cry, n, e.code, why)
                time.sleep(2 * (tries + 1))
    # The smallest plan allows two at a time
    with concurrent.futures.ThreadPoolExecutor(2) as pool: list(pool.map(one, SCENES))
    print("credits spent:", spent[0])

# ───────────── Cutting ─────────────

# How loud the loudest tenth of a second becomes, and how long a cry may take in seconds. A blow does not wait
LOUD = {"strike": (0.30, 0.45), "mighty": (0.38, 1.3), "cast": (0.35, 0.8), "hurt": (0.30, 0.5), "agony": (0.38, 1.0), "brace": (0.22, 0.45), "hop": (0.22, 0.35), "gather": (0.32, 1.9), "roar": (0.38, 1.7), "fall": (0.36, 1.6), "won": (0.33, 1.8), "scoff": (0.22, 1.6)}
# One short sound. If the speaker did it twice, the first is enough
SHORT = ("strike", "hurt", "brace", "hop", "agony")
QUIET = 0.1                     # silence between two cries

def load(path, speed):
    # Played faster or slower, like a tape: pitch and size of the speaker change together
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-af", f"asetrate={round(44100 * speed)},aresample={RATE},highpass=f=70", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()
def levels(x, ms=10):
    n = RATE * ms // 1000; k = len(x) // n
    return np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1) + 1e-12)
def parts(x, gap=0.12, floor=0.06):
    """Where something is heard, in hundredths of a second."""
    e = levels(x); found, last = [], None
    for i in np.flatnonzero(e > e.max() * floor):
        if last is None or i - last > gap * 100: found.append([i, i + 1])
        found[-1][1] = last = i + 1
    return [p for p in found if e[p[0]:p[1]].max() > e.max() * 0.2]
def tenth(x):
    n = RATE // 10; x = np.pad(x, (0, max(0, n - len(x)))); q = np.cumsum(np.concatenate([[0], x.astype(np.float64) ** 2]))
    return float(np.sqrt((q[n:] - q[:-n]).max() / n))

def trim(path, cry, speed, words=False):
    x = load(path, speed); found = parts(x); loud, longest = LOUD[cry]; h = RATE // 100
    # Words are heard to their end, and a mountain needs longer for everything
    longest = 2.2 if words else longest * (2 if speed < 0.7 else 1)
    if cry in SHORT:
        # The breath before a blow would make the voice late
        (a, b), e = found[0], levels(x); found = [[max(a, a + int(np.argmax(e[a:b] > e[a:b].max() * 0.2)) - 2), b]]
    # Drawing in strength ends with a shout. Only the last moment before it belongs to a fight
    if cry == "gather" and len(found) > 1: found = [[max(found[-2][0], found[-2][1] - 45), found[-2][1]], found[-1]]
    # A pause inside a line is never longer than a sixth of a second
    pieces = []
    for i, (a, b) in enumerate(found):
        a, b = max(0, a * h - h), min(len(x), b * h + 6 * h); bit = x[a:b].copy(); f = min(len(bit) // 4, 3 * h)
        bit[:h // 4] *= np.linspace(0, 1, h // 4); bit[-f:] *= np.linspace(1, 0, f) ** 1.5; pieces.append(bit)
        if i < len(found) - 1: pieces.append(np.zeros(int(min((found[i + 1][0] - found[i][1]) / 100, 0.17) * RATE) - 7 * h if (found[i + 1][0] - found[i][1]) > 7 else 0, np.float32))
    x = np.concatenate(pieces)
    if len(x) > longest * RATE: x = x[:int(longest * RATE)]; f = int(0.25 * len(x)); x[-f:] *= np.linspace(1, 0, f) ** 1.3
    # Equally loud, with soft edges instead of a hard ceiling
    for _ in range(3):
        x *= loud / tenth(x); over = np.abs(x) > 0.6; x[over] = np.sign(x[over]) * (0.6 + 0.34 * np.tanh((np.abs(x[over]) - 0.6) / 0.34))
    return x

# As long as some recordings of a cry are missing, this many others are heard as well, or nobody would have a choice
STAND_IN = {"won": ("mighty", 2), "cast": ("mighty", 1)}
def cut(folder):
    os.makedirs(OUT, exist_ok=True); table = {}; file = lambda who, cry, n: os.path.join(folder, who, f"{cry}-{n}.mp3")
    for who, (_, speed) in CAST.items():
        tape, at, rows = [np.zeros(int(QUIET * RATE), np.float32)], int(QUIET * RATE), {}
        for cry, texts in script(who).items():
            rows[cry] = []; missing = [n for n in range(len(texts)) if not os.path.exists(file(who, cry, n))]
            if missing: print(f"  not recorded: {who} {cry} {missing}")
            for n in range(len(texts)):
                if n in missing: continue
                x = trim(file(who, cry, n), cry, speed, n > 0 and n == len(texts) - 1 and cry in LINES.get(who, {}) or "WHO" in texts[n]); rows[cry].append([round(at / RATE, 3), round(len(x) / RATE, 3)])
                rest = np.zeros(int(QUIET * RATE), np.float32); tape += [x, rest]; at += len(x) + len(rest)
        for cry, (other, n) in STAND_IN.items():
            if cry in rows and len(rows[cry]) < len(script(who)[cry]): rows[cry] = rows[other][:n] + rows[cry]
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-map_metadata", "-1", "-b:a", "48k", os.path.join(OUT, f"{who}.mp3")], input=np.concatenate(tape).astype(np.float32).tobytes(), check=True)
        table[who] = rows; print(f"{who}: {at / RATE:.1f} s, {os.path.getsize(os.path.join(OUT, f'{who}.mp3')) // 1024} KB")
    lines = ["// Written by art/voices.py. Where every cry begins in the recording of its voice, and how long it is, in seconds.", "export const TAPED = {"]
    for who, rows in table.items(): lines += [f"  {who}: {{"] + [f"    {cry}: {json.dumps(r)}," for cry, r in rows.items()] + ["  },"]
    open(os.path.join(OUT, "taped.ts"), "w", encoding="utf8", newline="\n").write("\n".join(lines + ["} as const;", ""]))

if __name__ == "__main__":
    what, folder = sys.argv[1:3]
    if what == "record": record(folder, int(sys.argv[3]) if len(sys.argv) > 3 else 5000)
    else: cut(folder)
