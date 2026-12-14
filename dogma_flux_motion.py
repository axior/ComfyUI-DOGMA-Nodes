"""Detect recurring FLUX motion gaps by tracking the same features across time."""
from collections import Counter
import math

import numpy as np


def _track(a, b, points):
    import cv2
    new, ok, error = cv2.calcOpticalFlowPyrLK(a, b, points, None, winSize=(19, 19), maxLevel=3)
    return new, (ok.ravel() == 1) & (error.ravel() < 16)


def _step(frames, j, start, end, times):
    """Travel relative to neighbouring frames, projected onto each local trajectory."""
    import cv2
    a, b = frames[j-1:j+1]
    points = cv2.goodFeaturesToTrack(a, 320, .006, 6)
    if points is None or len(points) < 18:
        return None
    q, good = _track(a, b, points)
    back, valid = _track(b, a, q)
    good &= valid & (np.linalg.norm(back[:, 0]-points[:, 0], axis=1) < .7)
    n, m = min(2, j-1-start), min(2, end-1-j)
    if not n+m:
        return None
    u, v = points, q
    for k in range(n):
        u, ok = _track(frames[j-1-k], frames[j-2-k], u)
        good &= ok
    for k in range(m):
        v, ok = _track(frames[j+k], frames[j+1+k], v)
        good &= ok
    dt = times[j]-times[j-1]
    left = times[j-1]-times[j-1-n]
    right = times[j+m]-times[j]
    ref = ((points-u)+(v-q))[:, 0] * (dt/(left+right))
    power = np.sum(ref*ref, axis=1)
    if n and m:
        before = (points-u)[:, 0] * (dt/left)
        after = (v-q)[:, 0] * (dt/right)
        good &= np.sum(before*after, axis=1) > .38*power
    good &= power > .075
    if good.sum() < 16:
        return None
    ratios = np.sum((q-points)[:, 0]*ref, axis=1)[good]/power[good]
    return np.percentile(ratios, [25, 50, 75]).tolist() + [len(ratios)]


def _cadence(spikes, length, rate):
    # Multiple independent hits are required. No fixed FPS, interval or starting phase.
    choices = []
    for period in range(6, min(max(12, round(rate*3)), length//2)+1):
        for phase, hits in Counter(i % period for i in spikes).items():
            expected = (length-1-phase)//period + int(phase != 0)
            if hits >= 3 and hits >= .60*expected:
                choices.append((hits, hits/expected, -period, phase))
    if not choices:
        return None
    support, density, neg_period, phase = max(choices)
    return dict(period=-neg_period, phase=phase, support=support,
                count=round(support/density), seconds=round(-neg_period/rate, 6))


def plan_flux(frames, metrics, times, fps, cancel=None, progress=None):
    """Redistribute missing travel on original PTS, one continuous shot at a time."""
    rate = float(fps)
    count = len(frames)
    cuts = [i for i in range(1, count) if metrics[i]['cut']]
    requests, events, holds, groups, checks, patterns = {}, {}, [], [], [], []
    for start, end in zip([0, *cuts], [*cuts, count]):
        if end-start < 12:
            continue
        scores = {}
        for j in range(start+1, end):
            if cancel:
                cancel()
            if progress and j % 16 == 0:
                progress('Verifica cadenza FLUX', .14+.055*j/count)
            if metrics[j]['reliability'] < .55:
                continue
            row = _step(frames, j, start, end, times)
            if row:
                scores[j] = row
        spikes = {i for i,(lo, value, hi, _) in scores.items()
                  if lo > 1.36 and 1.62 < value < 3.05 and hi-lo < 1.55}
        pattern = _cadence({j-start for j in spikes}, end-start, rate)
        if not pattern:
            continue
        patterns.append(dict(pattern, start=start, end=end-1))
        period, phase = pattern['period'], pattern['phase']
        jumps = [j for j, (lo, value, hi, _) in scores.items()
                 if (j-start) % period == phase and 1.45 < value < 3.1 and lo > 1.27]
        radius = min(max(3, round(rate*.31)), (period-2)//2)
        for j in jumps:
            left, right = max(start, j-radius-1), min(end-1, j+radius)
            if right-left < 4:
                continue
            local = np.arange(left, right+1)
            dt = np.diff(times[local])
            travel = dt.copy()
            # A half step or hold sometimes occurs just before the larger gap.
            pauses = [k for k in range(max(left+1, j-3), min(right, j+3)+1)
                      if k in scores and -.12 < scores[k][1] < .6 and scores[k][2] < .73]
            if len(pauses) > 1:
                continue
            for k in pauses:
                travel[k-left-1] *= max(.001, scores[k][1])
                holds.append([k, k])
            ratio = scores[j][1]
            # Neighbouring holds bias the ratio upward. Use the supported cadence.
            travel[j-left-1] *= 2. if 1.73 <= ratio <= 2.4 or pauses else ratio
            source_time = np.r_[0., np.cumsum(travel)]
            # Keep both ends fixed. Spread rate changes gently, avoiding a speed step.
            weights = np.sin(np.linspace(0, np.pi, len(dt)))**.6
            desired = dt + (source_time[-1]-dt.sum())*weights/weights.sum()
            positions = np.interp(np.cumsum(desired)[:-1], source_time, local)
            for i, pos in enumerate(positions, left+1):
                a = math.floor(pos)
                alpha = float(pos-a)
                if .025 <= alpha <= .975:
                    requests[i] = (a, a+1, alpha)
                elif round(pos) != i:
                    anchor = int(round(pos))
                    requests[i] = (anchor, anchor, 0.)
            if any(k in requests for k in range(left+1, right)):
                events[j] = round(ratio, 3)
                groups.append([left, right])
                checks.append((start, end, j))
    result = dict(jump_frames=sorted(events), held_ranges=holds, cadence=patterns[0] if patterns else None,
                  cadences=patterns, cuts=cuts, regions=groups, repaired_frames=sorted(requests),
                  jump_ratios={str(k): v for k,v in events.items()})
    return requests, result, checks


def flux_quality(frames, times, checks, cancel=None):
    # Re-measure motion close to every gap, with the same projection as the detector.
    errors = []
    for start, end, j in checks:
        if cancel:
            cancel()
        for i in range(max(start+1, j-3), min(end, j+4)):
            row = _step(frames, i, start, end, times)
            if row:
                errors.append(min(2., abs(row[1]-1.)))
    return float(np.sqrt(np.mean(np.square(errors)))) if errors else None

