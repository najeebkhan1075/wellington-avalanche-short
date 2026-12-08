# Wellington Avalanche picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 58.565 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 2.803, 2: 7.138, 3: 10.041, 4: 12.768, 5: 16.425, 6: 19.353, 7: 22.156, 8: 24.707, 9: 28.113, 10: 31.192, 11: 32.562, 12: 34.611, 13: 37.791, 14: 40.568, 15: 43.723, 16: 46.626, 17: 49.755, 18: 52.834, 19: 55.863}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # setting: Wellington 1910
SETTING_END = SENT[2]                    # passenger + mail trains trapped
HOOP = SENT[4]
SLIP = SENT[4]                           # rotary plows fought drifts
BURST = SENT[6]                          # Luckily, seventeen years
BURST_SENT = SENT[7]                     # Unluckily, warm rain
BLAST = 14.436                           # slides blocked (word)
WALL = 34.767                            # threw both trains
GALLONS = SENT[3]                        # nine days snow
WAVE = SENT[13]                          # buried forty to seventy feet
TEA = 29.841                             # thunder
WAKE = SENT[16]                          # snowsheds / renamed Tye (music returns)
SNAP = 33.674                            # slab broke loose
DIED2 = SENT[17]
LUCKILY = SENT[6]
UNLUCKY = SENT[7]
VAT = SENT[8]                            # wet blanket analogy
HOOPS = SENT[8]
STRAIN = 26.986                          # slab waited to slip
BALLOON = SENT[18]                       # Iron Goat Trail today
POP = 1.75                               # mountain (hook)
AFTER = SENT[16]                         # snowsheds built
CENTURY = SENT[18]
THEATRE = SENT[19]                       # seventeen safe years / memorial path
STILL = SENT[19]
END = DUR

# music dropout: DEAD STOP as the slab breaks loose, silent through the
# gorge, the burial, the rescue and the plainly stated 96 dead,
# returning softly for the snowsheds. Respectful.
QUAKE = SNAP
DROPOUT_START = QUAKE
RETURN = SENT[16]                        # railroad built concrete snowsheds
CRASH = SNAP
BOWL_ANALOGY = SENT[8]
LAKE = SENT[18]

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, SENT[17]),
    ("consequence", SENT[17], LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
