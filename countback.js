// SPDX-License-Identifier: Apache-2.0
// Works as a local classic script (no file:// module fetches) or a CommonJS import.
(function (root) {
  'use strict';
  function parse(label) {
    if (typeof label !== 'string' || label.length > 10 ||
        !/^(?:0|[1-9]\d{0,2})(?:\.\d{1,6})?$/.test(label)) {
      throw new TypeError('Give each display as a string, e.g. "0.0" (up to six places)');
    }
    const scale = 100n * 10n ** BigInt((label.split('.')[1] || '').length);
    const k = BigInt(label.replace('.', ''));
    if (k > scale) throw new RangeError('Percentage exceeds 100');
    return { k, scale };
  }

  // At a boundary, move a strict inequality inward by one integer unit.
  function endpoints({ k, scale }, n, mode) {
    const den = 2n * scale;
    const includeLeft = mode === 'half-up' || k % 2n === 0n;
    const includeRight = mode === 'half-even' && k % 2n === 0n;
    const left = (2n * k - 1n) * n + (includeLeft ? 0n : 1n);
    const right = (2n * k + 1n) * n - (includeRight ? 0n : 1n);
    return [left <= 0n ? 0n : (left + den - 1n) / den, right >= n * den ? n : right / den];
  }

  const sum = xs => xs.reduce((a, b) => a + b, 0n);
  function underRule(display, n, group, mode) {
    const spans = display.map(cell => endpoints(cell, n, mode));
    const empty = spans.findIndex(([a,b]) => a > b);
    if (empty !== -1) return { mode, reason:'unattainable-label', index:empty };
    const lows = spans.map(x => x[0]);
    const residual = n - sum(lows);
    const gap = n - sum(spans.map(x => x[1]));
    if (residual < 0n) return { mode, reason:'excess', by:String(-residual) };
    if (gap > 0n) return { mode, reason:'shortfall', by:String(gap) };

    function witness(maximize) {
      let left = residual;
      const counts = lows.slice();
      for (const inside of [maximize, !maximize]) {
        for (let i=0; i<counts.length && left; ++i) {
          if (group.has(i) !== inside) continue;
          const room = spans[i][1] - counts[i];
          const add = room < left ? room : left;
          counts[i] += add;
          left -= add;
        }
      }
      const focus = sum(counts.filter((_,i) => group.has(i)));
      return { mode, focus:String(focus), counts:counts.map(String) };
    }
    return { mode, min:witness(false), max:witness(true) };
  }

  function solve({total, labels, focus, rule}) {
    if (typeof total !== 'string' || total.length > 30 || !/^[1-9]\d*$/.test(total)) {
      throw new RangeError('Total must be a positive integer string of up to 30 digits');
    }
    if (!Array.isArray(labels) || !labels.length || labels.length > 200) {
      throw new RangeError('Expected 1 to 200 display strings');
    }
    const display = Array.from(labels, parse);
    if (!Array.isArray(focus) || !focus.length || focus.length > labels.length ||
        Array.from(focus).some(i => !Number.isInteger(i) || i < 0 || i >= labels.length) ||
        new Set(focus).size !== focus.length) throw new RangeError('Invalid group of zero-based indices');
    const modes = ['half-up', 'half-even'];
    if (rule !== 'either' && !modes.includes(rule)) throw new RangeError('Unsupported rounding rule');
    const group = new Set(focus);
    const trials = (rule === 'either' ? modes : [rule]).map(mode =>
      underRule(display, BigInt(total), group, mode));
    const ok = trials.filter(t => t.min);
    if (!ok.length) return { status:'inconsistent', trials };
    const min = ok.map(t => t.min).reduce((a,b) => BigInt(a.focus) <= BigInt(b.focus) ? a : b);
    const max = ok.map(t => t.max).reduce((a,b) => BigInt(a.focus) >= BigInt(b.focus) ? a : b);
    return { status:min.focus === max.focus ? 'forced' : 'ambiguous', min, max, trials };
  }
  if (typeof module !== 'undefined') module.exports = { solve };
  else root.Countback = Object.freeze({ solve });
})(globalThis);
