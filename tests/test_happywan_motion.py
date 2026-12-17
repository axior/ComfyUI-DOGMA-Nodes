"""Run with python tests/test_happywan_motion.py. No API call or model weights."""
import sys
import types
import unittest
from pathlib import Path

import cv2
import numpy as np

# Load the motion utilities without executing the ComfyUI package entry point.
package = types.ModuleType('_dogma_test_motion')
package.__path__ = [str(Path(__file__).resolve().parents[1])]
sys.modules[package.__name__] = package
from _dogma_test_motion.dogma_video_repair import measure_pair
from _dogma_test_motion.dogma_happywan_motion import plan_happywan, happywan_quality


def pan(positions, seed=2):
    base = np.random.default_rng(seed).integers(15, 240, (180, 850), dtype=np.uint8)
    base = cv2.GaussianBlur(base, (5,5), 1)
    return [base[:, 10+x*2:330+x*2].copy() for x in positions]


def plan(frames, cuts=(), fps=24):
    metrics = [measure_pair(frames[max(j-1,0)],f) for j,f in enumerate(frames)]
    for j in cuts:
        metrics[j]['cut'] = True
    times = np.arange(len(frames))/fps
    return plan_happywan(frames, metrics, times, fps), metrics, times


class HappyWanTests(unittest.TestCase):
    def test_smooth_static_and_isolated_pause(self):
        frames = pan(range(35))
        for shot in (frames, [frames[0]]*20, frames[:10]+[frames[9]]+frames[11:],
                     frames[:20]+[frames[19]]*12+frames[20:]):
            self.assertFalse(plan(shot)[0][0])

    def test_recurring_holds_before_and_after_jump(self):
        for period in (3, 4):
            for direction in (-1, 1):
                indices = list(range(46))
                expected = list(range(period-1, 45, period))
                for i in expected:
                    indices[i] += direction
                (requests, _), _, _ = plan(pan(indices))
                self.assertEqual(sorted(requests), expected)
                for i in expected:
                    np.testing.assert_allclose(requests[i], (i-1,i+1,.5))

    def test_cut_changes_period_and_phase(self):
        a = pan([i+(i%3 == 2 and i<38) for i in range(39)])
        b = pan([i-(i%4 == 3) for i in range(35)], seed=3)
        (requests, details), _, _ = plan(a+b, cuts=[len(a)], fps=30)
        self.assertEqual(len(details['cadences']), 2)
        self.assertEqual(len(requests), 20)
        for i,(l,r,_) in requests.items():
            self.assertTrue(l <= i <= r)
            self.assertFalse(l < len(a) <= r)

    def test_drifting_period_motion_without_duplicates(self):
        spikes = [17,33,50,66,82,99]
        pts = np.arange(110)
        frames = pan(pts+np.searchsorted(spikes, pts, side='right'))
        (requests, details), metrics, times = plan(frames)
        self.assertEqual(details['jump_frames'], spikes)
        self.assertFalse(details['held_ranges'])
        self.assertNotIn(0, requests)
        self.assertNotIn(len(pts)-1, requests)
        self.assertGreater(happywan_quality(metrics, times, details), .2)
        self.assertFalse(plan(pan(pts+(pts>=50)))[0][0])


if __name__ == '__main__':
    unittest.main()

