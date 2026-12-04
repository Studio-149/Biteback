#!/usr/bin/env python3
"""Build original, deterministic 44.1 kHz 16-bit mono Biteback sounds."""
from pathlib import Path
from math import exp, sin, tau
from struct import pack

RATE = 44100
OUT = Path(__file__).resolve().parents[1] / 'src/resources/sounds'
OUT.mkdir(exist_ok=True)


def write(name, duration, signal):
    (OUT / (name + '.snd')).write_bytes(b''.join(
        pack('<h', int(max(-1, min(1, signal(n / RATE))) * 32767))
        for n in range(round(duration * RATE))))


def env(t, duration, attack=.006, release=.020):
    return min(1, t / attack, max(0, duration - t) / release)


def voice(phase):
    return .81 * sin(tau * phase) + .13 * sin(3 * tau * phase) + .06 * sin(5 * tau * phase)


def pitched(t, duration, notes, volume):
    beat = duration / len(notes)
    i = min(len(notes) - 1, int(t / beat))
    q = t - i * beat
    return volume * env(q, beat) * voice(notes[i] * q)


write('shoot', .105, lambda t:
      .28 * env(t, .105) * exp(-t / .047) * voice(930 * t - 2440 * t * t))
write('hit', .130, lambda t:
      env(t, .130) * exp(-t / .038) *
      (.25 * voice(167 * t) + .11 * sin(tau * 1177 * t)))
write('food', .180, lambda t: pitched(t, .180, [523.25, 659.25, 880], .22))
write('crash', .300, lambda t: pitched(t, .300, [349.23, 261.63, 130.81], .25))

write('milestone', .260, lambda t: pitched(t, .260, [523.25, 783.99, 1046.50, 1318.51], .23))

# Four 4/4 phrases, 200 BPM felt in half time, with an original syncopated lead.
# Keep the music quieter than the cues; phone / Bar system volume is unchanged.
melody = [
    ([72, 0, 76, 79, 0, 76, 74, 0], [48, 0, 55, 0, 48, 0, 55, 0]),
    ([69, 0, 72, 76, 0, 72, 76, 0], [45, 0, 52, 0, 45, 0, 52, 0]),
    ([72, 0, 77, 81, 0, 77, 76, 0], [41, 0, 48, 0, 41, 0, 48, 0]),
    ([74, 0, 79, 83, 81, 79, 74, 0], [43, 0, 50, 0, 43, 0, 50, 0]),
]


def freq(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def song(t, lead, bass):
    pos = min(7, int(t / .15))
    q = t - pos * .15
    a = .075 * env(q, .118) * voice(freq(lead[pos]) * q) if lead[pos] else 0
    b = .050 * env(q, .135) * sin(tau * freq(bass[pos]) * q) if bass[pos] else 0
    return a + b


for i, (lead, bass) in enumerate(melody):
    write('music-' + str(i), 1.2, lambda t: song(t, lead, bass))
