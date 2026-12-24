"""Validate the skeleton and optionally compare the two published sprite atlases."""
import argparse
import json
import math
from pathlib import Path

from infantry_gait import (ANKLE_Y, FRAMES, SHIN, STANCE_END, THIGH, TRAVEL,
                           hip_bob, leg_pose)


def verify_cycle(anim):
    distances = []
    for frame in range(FRAMES):
        hip = (27 + int(anim == 'run'), 43 + hip_bob(anim, frame))
        for far in (False, True):
            phase = (frame + int(far) * (FRAMES // 2)) % FRAMES
            root, knee, ankle, pitch = leg_pose(hip, anim, frame, far)
            assert abs(math.dist(root, knee) - THIGH) < 1e-6
            assert abs(math.dist(knee, ankle) - SHIN) < 1e-6
            assert ankle[1] <= ANKLE_Y and abs(pitch) < math.pi / 2
            if phase <= STANCE_END[anim]:
                assert ankle[1] == ANKLE_Y and pitch == 0
                ground_x = ankle[0] - root[0] + phase * TRAVEL[anim] / FRAMES
                assert abs(ground_x - (8.5 if anim == 'run' else 6)) < 1e-6
            # The rendering primitives round to integer pixel centers. Check
            # both orientations, including late swing, after this rounding.
            for sign in (-1, 1):
                h, k, a = [(sign * round(x), round(y)) for x, y in (root, knee, ankle)]
                area = sign * ((a[1]-h[1])*(k[0]-h[0])-(a[0]-h[0])*(k[1]-h[1]))
                assert area > 0, (anim, frame, far, sign, h, k, a)
                distances.append(area / math.dist(h, a))
    return dict(positions=len(distances), frames=FRAMES, minimumForwardPixels=round(min(distances), 3),
                stridePixels=TRAVEL[anim], reversedKnees=0)


def compare_atlas(name, previous):
    from PIL import Image
    def load(root):
        meta = json.loads((root/'assets'/(name+'.json')).read_text(encoding='utf-8'))
        return meta['frames'], Image.open(root/'assets'/meta['image'])
    def pixels(src, f):
        x, y = f['x'], f['y']
        return src.crop((x, y, x+f['w'], y+f['h'])).tobytes()
    old, before = load(previous)
    new, after = load(Path(__file__).resolve().parents[1])
    assert old.keys() == new.keys()
    motion, other, examples = 0, 0, []
    for key, spec in new.items():
        if (pixels(after, spec) == pixels(before, old[key]) and
                all(spec[k] == old[key][k] for k in ('px','py','w','h'))):
            continue
        if key.split('/')[-2] in TRAVEL:
            motion += 1
        else:
            other += 1
            if len(examples)<6:
                examples.append(key)
    assert motion > 0 and not other, (name, motion, other, examples)
    return dict(logicalFrames=len(new), changedWalkOrRun=motion, changedOther=other)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--previous', type=Path, help='directory with the previous assets/ folder')
    args = parser.parse_args()
    results = {anim:verify_cycle(anim) for anim in TRAVEL}
    if args.previous:
        for bank in ('pixel-atlas','pacific-infantry','banner-infantry'):
            results[bank] = compare_atlas(bank, args.previous)
    print(json.dumps(results, indent=2))
