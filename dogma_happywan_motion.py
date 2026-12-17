"""Shot-local HappyWan cadence correction on the generated clip's original timestamps."""
import math

import numpy as np

from .dogma_flux_motion import _step


def _recurring(events, minimum, maximum, tolerance):
    """Confirm adjacent intervals, allowing a fractional period to drift by one frame."""
    hits = {}
    indices = sorted(events)
    for a, b, c in zip(indices, indices[1:], indices[2:]):
        x, y = b-a, c-b
        if minimum <= min(x, y) and max(x, y) <= maximum and abs(x-y) <= tolerance:
            for j in (a, b, c):
                hits[j] = min(hits.get(j, maximum), x, y)
    return hits


def _held_steps(metrics, speed, start, end):
    # A true repeat can follow OR precede the compensating long step.
    pairs = {}
    for j in range(start+1, end):
        if metrics[j]['reliability'] < .55:
            continue
        nearby = list(range(max(start+1, j-5), min(end, j+6)))
        if len(nearby) < 5:
            continue
        normal = float(np.median(speed[nearby]))
        if normal < .20 or speed[j] > .25*normal:
            continue
        if metrics[j]['diff'] > .48*np.median([metrics[i]['diff'] for i in nearby]):
            continue
        neighbors = [i for i in (j-1, j+1) if start < i < end]
        jump = max(neighbors, key=speed.__getitem__)
        if not (1.45*normal < speed[jump] < 2.8*normal and metrics[jump]['reliability'] >= .55):
            continue
        if any(speed[i] < .45*normal for i in neighbors):
            continue
        # The intermediate frame is always the one between the short and long steps.
        pairs[j] = jump
    return pairs


def _spread(requests, times, left, right, j, ratio):
    # Local time map with unaltered boundary poses and no extrapolation.
    dt = np.diff(times[left:right+1])
    travel = dt.copy()
    travel[j-left-1] *= ratio
    weight = dt * np.sin(np.linspace(0., np.pi, len(dt)))**.6
    desired = dt + (travel.sum()-dt.sum()) * weight/weight.sum()
    positions = np.interp(np.cumsum(desired)[:-1], np.r_[0., np.cumsum(travel)],
                          np.arange(left, right+1))
    for i, pos in enumerate(positions, left+1):
        a = math.floor(pos)
        alpha = float(pos-a)
        if .025 <= alpha <= .975:
            requests[i] = (a, a+1, alpha)
        elif round(pos) != i:
            anchor = int(round(pos))
            requests[i] = (anchor, anchor, 0.)


def plan_happywan(frames, metrics, times, fps, cancel=None, progress=None):
    count, rate = len(frames), float(fps)
    cuts = [i for i in range(1, count) if metrics[i]['cut']]
    requests, jumps, holds, regions, patterns = {}, {}, [], [], []
    speed = np.zeros(count)
    speed[1:] = np.array([r['motion'] for r in metrics[1:]]) / (np.diff(times)*rate)
    for start, end in zip([0, *cuts], [*cuts, count]):
        if end-start < 8:
            continue
        if cancel:
            cancel()
        pairs = _held_steps(metrics, speed, start, end)
        for side in (-1, 1):
            hits = _recurring([j for j in pairs if pairs[j]-j == side], 3, 5, 0)
            if hits:
                patterns.append(dict(kind='hold', start=start, end=end-1, support=len(hits),
                                     intervals=sorted(set(hits.values())), jump_side=side))
            for j in sorted(hits):
                i = min(j, pairs[j])
                if i-1 in requests or i in requests or i+1 in requests:
                    continue
                alpha = float((times[i]-times[i-1])/(times[i+1]-times[i-1]))
                requests[i] = (i-1, i+1, alpha)
                holds.append([i, i])
                jumps[pairs[j]] = round(float(speed[pairs[j]]/np.median(
                    speed[max(start+1,j-5):min(end,j+6)])), 3)

        # A long step without a hold requires a different correction. Track the same
        # points across the suspect step and both sides, independent of global pan speed.
        scores = {}
        for j in range(start+1, end):
            if cancel:
                cancel()
            if progress and j % 16 == 0:
                progress('Verifica cadenza HappyWan', .14+.055*j/count)
            if metrics[j]['reliability'] < .55 or speed[j] < .28:
                continue
            nearby = speed[max(start+1,j-2):min(end,j+3)]
            others = np.delete(nearby, j-max(start+1,j-2))
            if speed[j] < max(speed[max(start+1,j-1):min(end,j+2)]) or speed[j] < 1.13*np.mean(others):
                continue
            if any(k in pairs for k in range(j-2,j+3)):
                continue
            row = _step(frames, j, start, end, times)
            if row:
                lo, ratio, hi, _ = row
                if lo > 1.22 and 1.29 < ratio < 2.85 and hi-lo < .85:
                    scores[j] = ratio
        hits = _recurring(scores, 6, max(12, round(rate*3)), 1)
        if not hits or sum(scores[j] > 1.48 for j in hits) < 2:
            continue
        patterns.append(dict(kind='gap', start=start, end=end-1, support=len(hits),
                             intervals=sorted(set(int(v) for v in np.diff(sorted(hits))))))
        for j, period in sorted(hits.items()):
            radius = min(max(3, round(rate*.28)), (period-2)//2)
            left, right = max(start, j-radius-1), min(end-1, j+radius)
            if right-left < 4 or any(i in requests or i in pairs for i in range(left,right+1)):
                continue
            if any(i != j and i in scores for i in range(left+1, right+1)):
                continue
            # A large timing discontinuity may be an intentional freeze or a VFR edit.
            dt = np.diff(times[left:right+1])
            if dt.max() > 1.5*dt.min() or any(metrics[k]['reliability'] < .4
                                             for k in range(left+1, right+1)):
                continue
            _spread(requests, times, left, right, j, scores[j])
            regions.append([left, right])
            jumps[j] = round(scores[j], 3)
    details = dict(jump_frames=sorted(jumps), held_ranges=holds, cuts=cuts,
                   cadence=patterns[0] if patterns else None, cadences=patterns, regions=regions,
                   repaired_frames=sorted(requests), jump_ratios={str(k):v for k,v in jumps.items()})
    return requests, details


def happywan_quality(rows, times, details):
    """Normalized changes in speed over the entire corrected regions, including holds."""
    errors = []
    for left, right in details['regions']+[(i-1,i+1) for i,_ in details['held_ranges']]:
        window = rows[left+1:right+1]
        if any(r['cut'] or r['reliability'] < .4 for r in window):
            return None
        speeds = np.array([r['motion'] for r in window]) / np.diff(times[left:right+1])
        scale = np.mean(speeds)
        if scale <= 0:
            return None
        errors.append(float(np.mean(np.square(np.diff(speeds)/scale))))
    return float(np.sqrt(np.mean(errors))) if errors else None



def slow_pairs(requests, metrics, meta):
    # Work in the original YUV space for small, well-tracked sub-frame shifts.
    # Larger displacements, holds and occlusions use the existing RIFE path.
    if not requests:
        return set()
    import cv2
    if not hasattr(cv2, 'DISOpticalFlow_create'):
        return set()
    if meta['pixel_format'] not in ('yuv420p', 'yuv420p10le') or min(meta['width'],meta['height']) < 96:
        return set()
    return {i for i,(a,b,_) in requests.items() if b == a+1
            and metrics[b]['reliability'] >= .95 and metrics[b]['motion'] <= 3.2 and metrics[b]['diff'] < 6.}


def slow_frame(first, second, alpha, meta):
    """Warp both nearby samples at fractional time without a YUV/RGB round trip."""
    import av
    import cv2
    w, h = first.width, first.height
    sw = min(w, 768)
    sh = max(32, round(h*sw/w))
    pixel = first.format.name
    dtype = np.uint8 if pixel == 'yuv420p' else np.uint16
    def pixels(p):
        return np.ndarray((p.height,p.width), dtype=dtype, buffer=p, strides=(p.line_size, np.dtype(dtype).itemsize))
    def gray(f):
        y = cv2.resize(pixels(f.planes[0]), (sw, sh), interpolation=cv2.INTER_AREA)
        return y if dtype == np.uint8 else (y >> 2).astype(np.uint8)
    a, b = gray(first), gray(second)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    dis.setFinestScale(1)
    forward = dis.calc(a, b, None)
    backward = dis.calc(b, a, None)
    out = av.VideoFrame(w, h, pixel)
    maps = {}
    for p, q, dest in zip(first.planes, second.planes, out.planes):
        size = (p.width, p.height)
        if size not in maps:
            x = np.arange(p.width, dtype=np.float32)[None,:]
            y = np.arange(p.height, dtype=np.float32)[:,None]
            def coords(flow, amount):
                field = cv2.resize(flow, size)
                return (x - field[:,:,0]*(amount*p.width/sw), y - field[:,:,1]*(amount*p.height/sh))
            maps[size] = (coords(forward, alpha), coords(backward, 1.-alpha))
        fwd, back = maps[size]
        u = cv2.remap(pixels(p), *fwd, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        v = cv2.remap(pixels(q), *back, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        mixed = cv2.addWeighted(u, 1.-alpha, v, alpha, 0)
        if dtype == np.uint16:
            np.minimum(mixed, 1023, out=mixed)
        pixels(dest)[:] = mixed
    for name in ('color_range','colorspace','color_primaries','color_trc'):
        setattr(out, name, meta[name])
    return out
