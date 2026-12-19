"""Render the four original match signals offline. Only NumPy and Python are required."""
import hashlib
import json
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1] / 'assets' / 'audio'
SR = 44100
TAU = 2 * np.pi
GENERATOR = 'tools/make-match-audio.py'


def clock(duration):
    return np.arange(round(duration * SR), dtype=float) / SR


def freq(note):
    return 440 * 2 ** ((note - 69) / 12)


def arc(t, reach):
    return np.sin(np.minimum(1, np.maximum(0, t / reach)) * np.pi * .5) ** 2


class Signal:
    def __init__(self, duration, seed):
        self.track = np.zeros(round(duration * SR))
        self.rng = np.random.default_rng(seed)
        self.seed = seed

    def add(self, start, sample):
        i = round(SR * start)
        n = min(len(self.track) - i, len(sample))
        self.track[i:i + n] += sample[:n]

    def noise(self, t, lo, hi):
        f = np.fft.rfftfreq(len(t), 1 / SR)
        shape = (1 - np.exp(-(f / lo) ** 4)) * np.exp(-(f / hi) ** 2)
        y = np.fft.irfft(np.fft.rfft(self.rng.standard_normal(len(t))) * shape, n=len(t))
        return y / max(1.e-6, np.std(y))

    def horn(self, at, note, length, vel=1., dark=False):
        # Three players. Small valve bends, independent attacks, breath and vibrato
        # keep the sustained intervals from sounding like a single static oscillator.
        f = freq(note)
        release = .28 if dark else .175
        t = clock(length + release)
        rise = min(length * .37, .094 if dark else .044)
        onset = arc(t, rise)
        amp = onset * arc(t[-1] - t, release)
        amp *= (.78 + .24 * np.exp(-t * 6.) + .078 * np.sin(4.5 * t))
        energy = (.50 if dark else .95) * (1 + .25 * np.exp(-t * 7.)) * (.38 + .62 * onset)
        tone = np.zeros(t.shape)
        for cents, gain in [(-5, .48), (.6, .76), (6, .43)]:
            drift = self.rng.uniform(0, TAU)
            v = 1 + .0028 * np.sin(TAU * (4.9 + cents / 30) * t + drift) * arc(t, .43)
            v -= (.015 + self.rng.random() * .023) * np.exp(-t * 47)
            v += .0015 * np.sin(9.2 * t + drift) - .005 * arc(t - length, release)
            phase = TAU * f / SR * 2 ** (cents / 1200) * np.cumsum(v) + self.rng.uniform(-.31, .31)
            # Bell formants become brighter with attack, high notes have fewer partials.
            for h, level in enumerate([.82, .53, .38, .27, .20, .155, .115, .073, .045, .031, .024, .017], 1):
                hz = h * f
                tilt = np.exp(-(hz / (1650 if dark else 3100)) ** 2)
                formant = 1 + .45 * np.exp(-((hz - 680) / 310) ** 2)
                if tilt * level < .001:
                    continue
                tone += gain * level * tilt * formant * (energy ** (.46 * (h - 1))) * np.sin(phase * h + .1 * h)
        air = self.noise(t, 620, 3900) * (.011 + .032 * np.exp(-t * 23.))
        self.add(at, (tone * .52 + air) * vel * amp)

    def chord(self, at, notes, length, vel=1, dark=False):
        for i, (note, level) in enumerate(notes):
            self.horn(at + .005 * i, note, length, vel * level, dark)

    def strings(self, at, notes, length, vel):
        t = clock(length + .37)
        env = arc(t, min(.34, .26 * length)) * arc(t[-1] - t, .43)
        y = self.noise(t, 500, 3600) * .026
        for note in notes:
            f = freq(note)
            for cents in [-10, -3, 3, 11]:
                pitch = f * 2 ** (cents / 1200)
                phase = TAU * pitch * t + self.rng.uniform(0, TAU)
                phase += .17 * np.sin(31.2 * t + self.rng.uniform(0, TAU))
                for h in range(1, 9):
                    y += np.sin(h * phase + self.rng.uniform(-.2, .2)) / h ** 1.42 * .26
        self.add(at, y * env * vel)

    def drum(self, at, vel, fundamental=56):
        t = clock(1.08)
        # A field drum with two non-harmonic shell modes and a skin transient.
        wavelet = np.sin(TAU * (fundamental*t + 1.63 * (1 - np.exp(-42 * t)))) * np.exp(-5.6 * t)
        for hz, amp, decay in [(1.57, .52, 9.), (2.17, .38, 14.), (3.74, .18, 21.)]:
            wavelet += amp * np.sin(TAU * (hz * fundamental * t + .51 * (1 - np.exp(-82 * t)))) * np.exp(-decay * t)
        wavelet += self.noise(t, 130, 410) * .45 * np.exp(-18 * t) + self.noise(t, 790, 5200) * .22 * np.exp(-110 * t)
        self.add(at, vel * wavelet * arc(t, .0028))

    def snare(self, at, vel, pitch=192.):
        t = clock(.37)
        y = self.noise(t, 1300, 7800) * .65 * np.exp(-24 * t)
        y += self.noise(t, 370, 1800) * .45 * np.exp(-32 * t)
        y += np.sin(TAU * (pitch * t + .31 * (1 - np.exp(-82 * t)))) * np.exp(-35 * t)
        y += np.sin(TAU * pitch * 1.57 * t) * .36 * np.exp(-54 * t)
        self.add(at, y * vel * arc(t, .0016))

    def roll(self, at, step, levels):
        for i, level in enumerate(levels):
            self.snare(at + i * step + self.rng.uniform(-.003, .003), level, 203 + self.rng.uniform(-10, 10))

    def wash(self, at, length, vel, reverse=False):
        t = clock(length)
        y = self.noise(t, 900, 5500) * .58 + self.noise(t, 3500, 10300) * .35
        for f in [1221, 1692, 3574, 4684, 8301]:
            y += .095 * np.sin(TAU * f * t)
        y *= arc(t, .009) * np.exp(-5.3 * t / length) * arc(t[-1] - t, .08)
        self.add(at, (y[::-1] if reverse else y) * vel)

    def signal(self, at, note, duration, vel):
        t = clock(duration)
        hz = freq(note)
        tone = np.sin(TAU * hz * t) + .23 * np.sin(TAU * hz * 2 * t)
        self.add(at, tone * vel * arc(t, .004) * arc(t[-1] - t, .012))

    def radio(self, at, vel):
        t = clock(.28)
        y = self.noise(t, 560, 2300) * (.065 + .89*np.exp(-t*118))
        y += .42 * np.sin(TAU * t * 1360) * np.exp(-t*90)
        y += .26 * np.sin(TAU * t * 2273) * np.exp(-t*111)
        self.add(at, y * vel * arc(t, .0015) * arc(t[-1] - t, .032))

    def bell(self, at, note, vel, soft=False):
        t = clock(2.11)
        y = np.zeros(t.shape)
        for ratio, amp, decay in [(1, .87, 2.7), (2.01, .39, 3.8), (3.04, .19, 4.3),
                                  (4.17, .21, 5.6), (5.44, .1, 7), (7.02, .06, 11)]:
            y += np.sin(TAU * freq(note) * ratio * t) * amp * np.exp(-t * decay)
        self.add(at, y * vel * arc(t, .023 if soft else .003))

    def render(self, key, character, room, rms, peak):
        dry = self.track
        # Tapped early reflections, then diffuse, frequency-dependent room decay.
        t = clock(room * 1.25)
        ir = np.zeros(t.shape)
        for lo, hi, tail, strength in [(110, 1250, 1., .19), (1100, 5800, .64, .13)]:
            part = self.noise(t, lo, hi) * arc(t - .024, .068) * np.exp(-6.91 * t / room / tail)
            ir += part / np.linalg.norm(part) * strength
        for delay, level in [(.0, 1.), (.0281, .18), (.0429, .105), (.073, -.082), (.1135, .062)]:
            ir[round(delay * SR)] += level
        n = 1 << (len(dry) + len(ir) - 1).bit_length()
        signal = np.fft.irfft(np.fft.rfft(dry, n) * np.fft.rfft(ir, n), n)[:len(dry)]
        t = clock(len(signal) / SR)
        signal *= arc(t, .004) * arc(t[-1]-t, .17)
        # Gentle saturation gives the drum some weight even at small speaker sizes.
        signal = np.tanh(signal * (.245 / np.std(signal)))
        signal *= min(peak / np.max(np.abs(signal)), rms / np.std(signal))
        data = np.rint(np.clip(signal, -.88, .88) * 32767).astype('<i2')
        path = ROOT / (key + '.wav')
        with wave.open(str(path), 'wb') as out:
            out.setparams((1, 2, SR, len(signal), 'NONE', 'not compressed'))
            out.writeframes(data.tobytes())
        desc = {'file':path.name, 'character':character,
                'source':{'kind':'original-synthesis','generator':GENERATOR,'seed':self.seed,
                          'method':'Original motif, additive horn section, tuned percussion and seeded room impulse'}}
        effects[key] = desc
        pcm = data.astype(float) / 32768
        assets[key] = {**desc, 'duration':len(data)/SR, 'peak':round(float(np.max(np.abs(pcm))),4),
                       'rms':round(float(np.sqrt(np.mean(pcm*pcm))),4), 'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
        print(key, assets[key]['duration'], assets[key]['peak'], assets[key]['rms'])


def opening():
    s = Signal(2.34, 29301)
    s.radio(.009, .41)
    s.signal(.034, 86, .059, .21)
    s.signal(.122, 93, .096, .22)
    s.wash(.044, .435, .18, True)
    s.roll(.221, .061, [.22, .12, .36, .20])
    s.drum(.454, .95, 68)
    s.horn(.447, 57, .132, .6)
    s.horn(.606, 62, .126, .68)
    s.snare(.779, .48)
    s.chord(.769, [(38,.54),(50,.53),(57,.52),(64,.8)], .158)
    s.roll(.907, .056, [.16,.26])
    s.drum(1.02, 1., 55)
    s.snare(1.027, .36)
    s.wash(1.012, 1.09, .21)
    s.chord(1.008, [(38,.49),(50,.56),(57,.5),(69,.68)], .45)
    s.bell(1.039, 81, .155)
    s.render('menu', 'Deploy / radio double ping, snare pickup and rising open brass', 1.02, .185, .81)


def victory():
    s = Signal(4.36, 29302)
    s.drum(.005, 1., 62)
    s.snare(.018, .47)
    s.wash(.009, 1.3, .18)
    s.strings(.018, [38,50,57,66], 1.12, .29)
    s.chord(.015, [(38,.56),(50,.34),(57,.72)], .286)
    s.horn(.344,62,.145,.72)
    s.horn(.543,66,.165,.72)
    s.roll(.402,.061,[.11,.18,.23,.14,.25])
    s.drum(.748,.78,74)
    s.chord(.74,[(43,.55),(55,.43),(62,.4),(71,.68)],.42)
    s.strings(.757,[43,55,62,71],.56,.25)
    s.bell(.76,83,.12)
    s.roll(.991,.069,[.14,.10,.18,.31])
    s.chord(1.257,[(45,.61),(57,.46),(64,.46),(69,.75)],.254)
    s.drum(1.257,.78,56)
    s.chord(1.576,[(45,.49),(57,.34),(61,.61),(64,.72)],.123)
    s.chord(1.771,[(45,.53),(57,.32),(64,.57),(69,.72)],.148)
    s.wash(1.316,.735,.22,True)
    s.roll(1.52,.058,[.15,.08,.11,.23,.16,.2,.25,.23,.37])
    s.snare(2.05,.61)
    s.drum(2.033,1.21,64)
    s.wash(2.036,1.94,.39)
    s.strings(2.025,[38,50,54,57,66,74],1.23,.34)
    s.chord(2.035,[(38,.63),(50,.54),(57,.5),(66,.53),(69,.39),(74,.74)],1.04)
    s.bell(2.052,86,.26)
    s.bell(2.341,81,.098)
    s.bell(2.578,90,.083)
    s.render('victory','Victory / bright D-major brass response, snare march and bell release',1.68,.192,.845)


def defeat():
    s = Signal(4.84, 29303)
    s.drum(.009, 1.29, 48)
    s.wash(.04, 1.8, .125)
    s.radio(.095,.12)
    s.strings(.059,[38,50,57,65],1.66,.55)
    s.chord(.124,[(38,.56),(50,.45),(57,.69)],.79,1.,True)
    s.bell(.078,65,.20,True)
    s.horn(1.029,53,.52,.75,True)
    s.strings(1.532,[34,46,53,55,62],.83,.41)
    s.drum(1.641,.69,55)
    s.chord(1.648,[(34,.58),(46,.47),(52,.68)],.667,1.,True)
    s.wash(1.769,.736,.075,True)
    s.drum(2.537,.97,44)
    s.chord(2.521,[(38,.68),(45,.46),(50,.64),(53,.3)],.94,1.,True)
    s.strings(2.5,[26,38,45,50,53],1.03,.45)
    s.bell(2.556,62,.145,True)
    s.render('defeat','Defeat / falling minor horn line, low strings, single distant drum and dark decay',2.05,.173,.80)


def close_net():
    s = Signal(2.74, 29304)
    s.radio(.004,.32)
    s.drum(.096,.57,72)
    s.strings(.057,[45,52,57],1.21,.47)
    s.bell(.108,69,.49,True)
    s.bell(.589,76,.29,True)
    s.signal(1.061,81,.072,.134)
    s.signal(1.191,81,.084,.134)
    s.radio(1.29,.27)
    s.render('ceasefire','Ceasefire / neutral open fifth with two radio sign-off tones',1.57,.151,.74)


if __name__ == '__main__':
    effects, assets = {}, {}
    opening()
    victory()
    defeat()
    close_net()
    for name in ['manifest', 'sources']:
        path = ROOT / (name + '.json')
        record = json.loads(path.read_text(encoding='utf-8'))
        record['effects'].update(effects)
        if name == 'manifest':
            record['assets'].update(assets)
            record['files'] = sorted(set(record['files']) | {v['file'] for v in assets.values()})
            record['rebuild']['match'] = 'python ' + GENERATOR
        path.write_text(json.dumps(record, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')

