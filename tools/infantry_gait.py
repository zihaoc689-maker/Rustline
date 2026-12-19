"""Local, right-facing skeleton for the 20-frame infantry loops.

One phase starts with the heel strike. During stance the ankle retreats
linearly by as much as the pelvis advances. Swing keys are (x, lift,
toe pitch in degrees). They describe the boot only; both knees are solved.
"""

import math

FRAMES = 20
GROUND = 58
ANKLE_Y = GROUND - 3
THIGH = 7.55
SHIN = 7.95

# Distance per complete cycle in atlas pixels. The simulation uses these
# same lengths to advance the visible frame and the hit contour together.
TRAVEL = {'walk': 20, 'run': 50}
STANCE_END = {'walk': 12, 'run': 7}
SWING = {
    'walk': (
        (-6.7, 1.6, 15), (-6, 3.2, 24), (-3.5, 3.8, 22),
        (0, 3.6, 14), (3.7, 2.6, 3), (6.1, 1.6, -8), (6.7, .7, -11),
    ),
    'run': (
        (-10.7, 2.4, 24), (-11.4, 4.6, 42), (-11, 6.4, 58),
        (-9.8, 7.4, 62), (-7.8, 7.8, 56), (-5.1, 7.4, 47),
        (-1.5, 6.7, 36), (2.5, 5.7, 21), (6.2, 4.5, 7),
        (9.1, 3.3, -6), (10.4, 2, -12), (9.4, 1.4, -9),
    ),
}


def hip_bob(anim, frame):
    # Cross the stance leg smoothly, with the pelvis rising on toe-off.
    phase = (frame % (FRAMES // 2)) / (FRAMES // 2)
    if anim == 'run':
        return (0, 1, 1, 1, 1, 0, 0, 0, -1, -1)[frame % (FRAMES // 2)]
    return round(.72 * math.cos((phase - .08) * math.tau))


def ankle_path(anim, frame):
    contact = STANCE_END[anim]
    if frame <= contact:
        front = 8.5 if anim == 'run' else 6
        x = front - TRAVEL[anim] * frame / FRAMES
        return x, 0, 0
    return SWING[anim][frame - contact - 1]


def forward_knee(hip, ankle):
    """Intersect limb-length circles, always taking the forward solution."""
    dx, dy = ankle[0] - hip[0], ankle[1] - hip[1]
    length = math.hypot(dx, dy)
    if not abs(THIGH - SHIN) < length < THIGH + SHIN:
        raise ValueError(f'Unreachable boot for this skeleton: {hip} -> {ankle}')
    along = (THIGH**2 - SHIN**2 + length**2) / (2 * length)
    front = math.sqrt(THIGH**2 - along**2)
    return (hip[0] + (along * dx + front * dy) / length,
            hip[1] + (along * dy - front * dx) / length)


def leg_pose(hip, anim, index, far):
    frame = (index + (FRAMES // 2 if far else 0)) % FRAMES
    x, lift, pitch = ankle_path(anim, frame)
    joint = (hip[0] + (-1 if far else 1), hip[1])
    ankle = (joint[0] + x, ANKLE_Y - lift)
    return joint, forward_knee(joint, ankle), ankle, math.radians(pitch)

