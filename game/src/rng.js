// Seeded RNG (mulberry32). Combat rolls and map decoration both draw from
// one stream per battle, so a seed fully reproduces a battle - the tests
// rely on that for determinism checks.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  EL.makeRng = function (seed) {
    var s = (seed >>> 0) || 1;
    return {
      next: function () {
        s = (s + 0x6D2B79F5) >>> 0;
        var t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      int: function (n) { return Math.floor(this.next() * n); },
      chance: function (pct) { return this.next() * 100 < pct; },
      pick: function (arr) { return arr[this.int(arr.length)]; }
    };
  };

  EL.hashSeed = function (text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
})(typeof window !== 'undefined' ? window : globalThis);
