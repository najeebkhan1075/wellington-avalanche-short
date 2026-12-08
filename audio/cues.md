# Wellington Avalanche - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 2,811,116 samples = 58.565 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 3.3 LU, max momentary -8.2 LUFS, max short-term -11.8 LUFS
- Stems: voice -13.7 LUFS, music -23.9 LUFS, sfx -31.4 LUFS (voice gain +6.67 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 5.21 dB, active (>0.1 dB) on 18.16 % of samples, >0.5 dB on 8.89 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.1 LUFS
  Loudness range:
    LRA:         3.3 LU
    Threshold: -34.2 LUFS
    LRA low:   -15.9 LUFS
    LRA high:  -12.6 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-2.80 | -11.3 | -21.0 | -28.5 | -20.6 | 9.3 | 8.7 | 6.2 |
| setting | 2.80-7.14 | -13.0 | -23.5 | -30.9 | -22.8 | 9.8 | 9.1 | 3.9 |
| action | 7.14-24.71 | -13.3 | -23.3 | -31.7 | -22.9 | 9.6 | 8.6 | 3.0 |
| burst (dropout) | 33.67-46.63 | -15.2 | -48.2 | -30.1 | -30.1 | 14.9 | 14.7 | 11.3 |
| return | 46.63-49.76 | -12.9 | -24.9 | -33.8 | -24.4 | 11.5 | 9.5 | 5.9 |
| bowl | 24.71-33.67 | -14.1 | -25.6 | -37.9 | -25.4 | 11.3 | 10.5 | 5.1 |
| consequence | 49.76-52.83 | -13.8 | -24.3 | -43.7 | -24.2 | 10.4 | 9.8 | 4.9 |
| callback | 52.83-58.56 | -14.2 | -25.3 | -34.1 | -24.7 | 10.5 | 9.6 | 5.1 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, bowl -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -10.7, setting -9.9, action -8.8, bowl -10.4, return -8.0, consequence -8.7, callback -11.2, dropout -8.8.

Rides (music only, dB): 2.35-2.80 s -3.0, 44.35-44.95 s -4.0, 58.10-58.56 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; fill under 'swept them away' |
| 2.95 | 88 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 6.95 | 208 | full band: theme A3-A4 (cymbal) under the trapped passenger and mail trains |
| 10.95 | 328 | action march: nine days of snow, rotary plows, slides blocking the track (theme repeats) |
| 19.40 | 582 | soft pad: luckily seventeen years / unluckily warm rain, vibes |
| 24.85 | 746 | analogy: music-box theme A1 over the wet blanket |
| 28.25 | 848 | rain and thunder: soft march returns, 6 whistlers, theme A1-A2 |
| 32.75 | 982 | tension: snare roll crescendo into the dead stop as the slab breaks loose |
| 33.67 | 1010 | DEAD STOP at the slab - music silent through gorge, burial, rescue and the 96 dead, respectful |
| 46.68 | 1400 | warm pad returns for the concrete snowsheds and the new Cascade Tunnel |
| 52.95 | 1588 | callback: Iron Goat Trail, relaxed swung version, vibes, walking pizzicato bass, brushes |
| 58.02 | 1741 | final Bb chord on 'never a promise', rings out to the end |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.7 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed, integrated) | mountain storm air: wind, distant rail yard, birds (hook to slab) | -29 | -29.0 | -42.7 | +0.00 |
| 2 | 0.949 | 28.5 | bell_knock | blizzard gust rattling the depot sign (hook) | -8 | -14.0 | -27.7 | +0.00 |
| 3 | 1.750 | 52.5 | empty_pop | snow settling off the mountain face: soft pop | -5 | -11.0 | -24.7 | +0.00 |
| 4 | 2.803 | 84.1 | family_murmur | depot-platform murmur and birds, Wellington 1910 | -10 | -16.0 | -29.9 | +0.00 |
| 5 | 10.041 | 301.2 | doors_smash | nine days of snow settling on the roofs (no voices) | -5 | -11.0 | -24.7 | +0.00 |
| 6 | 12.768 | 383.0 | warning_clank | rotary plow blades in the drifts: clank + rattle | -7 | -13.0 | -26.7 | +0.00 |
| 7 | 14.436 | 433.1 | exploded_hit | slides block the track: soft snow thud + clink | -6 | -12.0 | -25.7 | +0.00 |
| 8 | 19.353 | 580.6 | release_clank | seventeen safe years: chain tap + brass clink on the siding | -10 | -16.0 | -29.7 | +0.00 |
| 9 | 24.707 | 741.2 | squeeze_creak | wet blanket creaking on the steep roof | -9 | -15.0 | -28.7 | +0.00 |
| 10 | 26.986 | 809.6 | hands_strain | slab waiting to slip: soft whoosh + creak | -10 | -16.0 | -29.7 | +0.00 |
| 11 | 29.841 | 895.2 | cat_bell | thunder crack over Windy Mountain (gentle, far) | -16 | -22.0 | -35.7 | +0.20 |
| 12 | 33.674 | 1010.2 | amb_blast (bed, integrated) | avalanche rumble and settling snow bed (respectful, no voices) | -18 | -18.0 | -31.7 | +0.00 |
| 13 | 33.674 | 1010.2 | impact_boom | slab breaks loose: deep boom, then quiet | -12 | -18.0 | -31.7 | +0.00 |
| 14 | 34.767 | 1043.0 | house_wreck | trains thrown into the gorge: strain whoosh + deep thud (distant) | -5 | -11.0 | -24.7 | +0.00 |
| 15 | 37.791 | 1133.7 | fall_whistle | snow and debris burying the gorge: long whoosh | -6 | -12.0 | -25.7 | +0.00 |
| 16 | 46.626 | 1398.8 | amb_farm2 (bed, integrated) | quiet mountain air returns (snowsheds, tunnel, Iron Goat Trail) | -30 | -30.0 | -43.7 | +0.00 |
| 17 | 46.626 | 1398.8 | chickens_gone | snowshed builders: quiet murmur, candles and flowers | -13 | -19.0 | -33.0 | +0.00 |
| 18 | 46.626 | 1398.8 | survived_clank | snowshed timbers set: quiet brass clanks | -11 | -17.0 | -30.7 | +0.00 |
| 19 | 52.834 | 1585.0 | empty_swell | Iron Goat Trail swell, memorial flowers | -10 | -16.0 | -29.7 | +0.00 |
| 20 | 55.863 | 1675.9 | crater_steps | quiet steps on the Iron Goat Trail | -16 | -22.0 | -35.7 | +0.00 |
| 21 | 56.663 | 1699.9 | theatre_step | quiet trail step 2/3 | -16 | -22.0 | -35.7 | +0.20 |
| 22 | 57.463 | 1723.9 | theatre_step | quiet trail step 3/3 | -16 | -22.0 | -35.7 | +0.00 |
| 23 | 57.665 | 1729.9 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.7 | +0.30 |
