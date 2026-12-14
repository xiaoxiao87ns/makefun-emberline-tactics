// Pointer and keyboard input. Translates raw events into app-level actions
// (click tile, hover tile, confirm, cancel, pause, mute, fullscreen, cycle
// skill) so main.js never touches DOM event shapes directly.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  EL.bindInput = function (canvas, app) {
    function pos(e) {
      var r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) * (1280 / r.width),
        y: (e.clientY - r.top) * (720 / r.height)
      };
    }
    canvas.addEventListener('mousemove', function (e) {
      var p = pos(e);
      app.onHoverPixel(p.x, p.y);
    });
    canvas.addEventListener('click', function (e) {
      var p = pos(e);
      app.onClickPixel(p.x, p.y);
    });
    canvas.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      app.onCancel();
    });
    window.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === 'Escape' || k === 'p' || k === 'P') { app.onPauseKey(); }
      else if (k === 'm' || k === 'M') { app.onMuteKey(); }
      else if (k === 'f' || k === 'F') { app.onFullscreenKey(); }
      else if (k === 'c' || k === 'C') { app.onCameraKey(); }
      else if (k === 'Tab') { e.preventDefault(); app.onCycleSkill(); }
      else if (k === '1') { app.onActionKey('attack'); }
      else if (k === '2') { app.onActionKey('skill'); }
      else if (k === '3') { app.onActionKey('wait'); }
      else if (k === '4') { app.onActionKey('undo'); }
      else if (k === 'Enter' || k === ' ') { app.onConfirmKey(); }
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { app.onCursorMove(-1, 0); }
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') { app.onCursorMove(1, 0); }
      else if (k === 'ArrowUp' || k === 'w' || k === 'W') { app.onCursorMove(0, -1); }
      else if (k === 'ArrowDown' || k === 's' || k === 'S') { app.onCursorMove(0, 1); }
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
