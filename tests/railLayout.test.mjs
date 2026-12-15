import test from "node:test";
import assert from "node:assert/strict";
import { dragOffset, releaseIndex, railPosition } from "../src/railLayout.ts";
import { balancedRows, photoGap } from "../src/photoRows.ts";

test("the photo wall preserves order and aspect ratios at each width and filter size", () => {
  const ratios = [4/3, .75, .75, .75, 4/3, 1.5, .8, 2.1, .75, 1.28, 1.5, 1.4, 4/3];
  assert.deepEqual(balancedRows(ratios, 0), []);
  for (const width of [288, 343, 405, 495, 760, 856]) {
    for (let size = 0; size <= ratios.length; size++) {
      const items = ratios.slice(0, size);
      let next = 0;
      for (const {start, count, height} of balancedRows(items, width)) {
        assert.equal(start, next);
        assert.ok(count > 0 && height > 0);
        const imagesWidth = items.slice(start, start + count).reduce((w, r) => w + r * height, 0);
        assert.ok(Math.abs(imagesWidth + (count - 1) * photoGap - width) < .001);
        next += count;
      }
      assert.equal(next, size);
    }
  }
});

test("a single flick never skips a card, even at the shorter last step or a boundary", () => {
  const stops = [0, 312, 624, 898];
  for (let start = 0; start < stops.length; start++) {
    assert.equal(releaseIndex(start, stops, 1800, 8), Math.min(3, start + 1));
    assert.equal(releaseIndex(start, stops, -1800, -8), Math.max(0, start - 1));
    assert.equal(releaseIndex(start, stops, 20, 2), start);
    assert.equal(releaseIndex(start, stops, 45, .12), start);
  }
  assert.equal(releaseIndex(1, stops, -35, -.6), 0);
  assert.equal(releaseIndex(2, stops, 72, 0), 3);
  assert.equal(releaseIndex(0, [0], 1200, 2), 0);
});

test("resistance increases with distance and works in either direction", () => {
  assert.equal(dragOffset(50, 0), 0);
  assert.ok(dragOffset(100, 312) < 100);
  assert.ok(dragOffset(200, 312) < 2 * dragOffset(100, 312));
  assert.ok(dragOffset(5000, 312) <= 312);
  assert.equal(dragOffset(-250, 312), -dragOffset(250, 312));
});

test("swiping continuously tracks fractions, including the shorter last step", () => {
  const stops = [0, 312, 624, 898];
  assert.equal(railPosition(78, stops), .25);
  assert.equal(railPosition(468, stops), 1.5);
  assert.equal(railPosition(761, stops), 2.5);
  stops.forEach((left, i) => assert.equal(railPosition(left, stops), i));
  assert.equal(railPosition(897.9, stops), 3);
});

test("overscroll and single-card lists stay in range", () => {
  assert.equal(railPosition(-28, [0,380]), 0);
  assert.equal(railPosition(388, [0,380]), 1);
  assert.equal(railPosition(9, [0]), 0);
  assert.equal(railPosition(0, []), 0);
});
