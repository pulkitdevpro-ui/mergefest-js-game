import { timeText } from '../game/game.js';
import { SOON } from '../game/config.js';

const CSS = `
:host{--accent:#6435c9;--accent-text:#fff;--ink:rgba(0,0,0,.87);--mute:rgba(0,0,0,.6);--line:rgba(34,36,38,.15);--soft:#f9fafb;--red:#db2828;--radius:.28571429rem;display:block;color:var(--ink);font:15px/1.4285em Lato,"Helvetica Neue",Arial,Helvetica,sans-serif}
*{box-sizing:border-box;min-width:0}
.board{position:relative;height:var(--board-height,clamp(360px,calc(100svh - 260px),900px));border-radius:var(--radius);overflow:hidden;background:#233d3c;box-shadow:0 0 0 1px var(--line),0 2px 4px 0 rgba(34,36,38,.12),0 2px 10px 0 rgba(34,36,38,.15)}
.board:focus-within{box-shadow:0 0 0 2px var(--accent),0 2px 10px 0 rgba(34,36,38,.15)}
canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;outline:none}
.chips{position:absolute;top:10px;left:10px;right:10px;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;pointer-events:none}
.left{display:flex;align-items:center;gap:6px}
.side{display:flex;flex-direction:column;align-items:flex-end;gap:6px}
.closing.soon{background:rgba(214,69,69,.9);animation:beat 1s ease-in-out infinite}
.closing.shut{background:rgba(214,69,69,.9)}
@keyframes beat{50%{transform:scale(1.06)}}
.chip{display:inline-flex;align-items:center;gap:10px;padding:4px 12px;border-radius:999px;background:rgba(14,12,34,.72);color:#fff;font-weight:700;font-size:15px;line-height:1.6;white-space:nowrap}
.mute{border:0;cursor:pointer;pointer-events:auto;padding:6px 10px;font:inherit;min-height:32px}
.mute:hover:not(:disabled){background:rgba(14,12,34,.9)}
.mute:disabled{cursor:default;opacity:.45}
.mute svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;display:block}
.mute[aria-pressed="true"] .wave,.mute:not([aria-pressed="true"]) .off{display:none}
.watch{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;margin-right:-4px}
.chip .late{color:#ff8a80}
.lives{display:flex;gap:4px}
.lives i{width:11px;height:11px;border-radius:50%;background:rgba(255,255,255,.22)}
.lives i.on{background:#fff;box-shadow:0 0 0 2px var(--accent)}
.toast{position:absolute;left:50%;top:96px;width:max-content;max-width:calc(100% - 24px);margin:0;padding:.7em 1em;border-radius:var(--radius);background:#fff;color:var(--ink);box-shadow:0 0 0 1px var(--line),0 2px 10px rgba(0,0,0,.25);font-size:14px;text-align:center;pointer-events:none;opacity:0;transform:translate(-50%,-6px);transition:opacity .2s,transform .2s}
.toast.on{opacity:1;transform:translate(-50%,0)}
.live{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.overlay{position:absolute;inset:0;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.55)}
.overlay[hidden]{display:none}
.count{position:absolute;inset:0;display:grid;place-items:center;margin:0;color:#fff;font:900 clamp(72px,24vmin,160px)/1 Lato,"Helvetica Neue",Arial,sans-serif;text-shadow:0 2px 0 rgba(0,0,0,.45),0 0 24px rgba(0,0,0,.6);pointer-events:none}
.count[hidden]{display:none}
.count.a{animation:pa .9s ease-out both}
.count.b{animation:pb .9s ease-out both}
@keyframes pa{from{transform:scale(1.4);opacity:0}30%{transform:scale(1);opacity:1}}
@keyframes pb{from{transform:scale(1.4);opacity:0}30%{transform:scale(1);opacity:1}}
.card{max-width:320px;padding:1.25rem 1.5rem;border-radius:var(--radius);background:#fff;box-shadow:0 1px 3px 0 #d4d4d5,0 0 0 1px #d4d4d5;text-align:center}
.card h2{margin:0;font-size:1.43rem;line-height:1.2;font-weight:700}
.card p{color:var(--mute);margin:.6em 0 1.2em}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 1.5em;border-radius:var(--radius);border:0;background:var(--accent);color:var(--accent-text);font:700 15px Lato,"Helvetica Neue",Arial,sans-serif;cursor:pointer}
.btn:hover{filter:brightness(.93)}
.btn[hidden]{display:none}
:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
@media (prefers-reduced-motion:reduce){.toast{transition:none}.closing.soon,.count.a,.count.b{animation:none}}
`;

const HTML = `
<div class="board">
  <canvas data-el="canvas" tabindex="0" role="img" aria-label="Campus at night: the start at the bottom, the mess at the top, and in between roads, dirt tracks, footpaths and LBS ground, with cycles, e-rickshaws, dogs, joggers and monkeys, and campus buildings in the way."></canvas>
  <div class="chips" data-el="chips">
    <div class="left">
      <span class="chip"><svg class="watch" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="9" r="5.5"/><path d="M8 9V6M6.5 2h3M12 4.5l1-1"/></svg><span data-el="clock" role="timer" aria-label="Time">0:00</span></span>
      <button class="chip mute" type="button" data-el="pause" aria-label="Pause" disabled><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 3.5v9M10.5 3.5v9"/></svg></button>
      <button class="chip mute" type="button" data-el="mute" aria-label="Mute sound" aria-pressed="false"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 6.2h2.5l3.5-2.8v9.2L5 9.8H2.5z"/><path class="wave" d="M11 5.6a3.4 3.4 0 0 1 0 4.8M12.8 4a5.6 5.6 0 0 1 0 8"/><path class="off" d="M11 6l3 4M14 6l-3 4"/></svg></button>
    </div>
    <div class="side">
      <span class="chip"><span class="lives" data-el="lives" role="img"></span><b class="score" data-el="score" aria-label="Score">0</b></span>
      <span class="chip closing" data-el="closing" role="timer">Mess closes in 15s</span>
    </div>
  </div>
  <p class="toast" data-el="toast" aria-hidden="true"></p>
  <p class="count" data-el="count" aria-hidden="true" hidden></p>
  <p class="live" data-el="live" role="status" aria-live="polite"></p>
  <div class="overlay" data-el="overlay" hidden>
    <div class="card" data-el="card" role="dialog" aria-labelledby="card-title" aria-describedby="card-text"><h2 id="card-title" data-el="overlay-title"></h2><p id="card-text" data-el="overlay-text"></p><button class="btn" type="button" data-el="overlay-btn"></button></div>
  </div>
</div>
`;

// Share the constructed sheet across games without requiring inline styles.
let sheet;

function mountView(root) {
  if (!('adoptedStyleSheets' in root) || typeof CSSStyleSheet.prototype.replaceSync !== 'function') {
    // Older browsers can still play on pages that allow inline styles.
    root.innerHTML = `<style>${CSS}</style>${HTML}`;
    return;
  }

  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
  }
  // Reconnecting the element reuses its shadow root and adopted sheets.
  if (!root.adoptedStyleSheets.includes(sheet)) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
  }
  root.innerHTML = HTML;
}

// The DOM around the canvas: stopwatch, lives and score on top of the board,
// messages, pause and game-over cards.
export function createView(root) {
  mountView(root);
  const $ = (name) => root.querySelector(`[data-el="${name}"]`);
  const el = {
    canvas: $('canvas'),
    muteButton: $('mute'),
    pauseButton: $('pause'),
    overlayButton: $('overlay-btn'),
  };
  let lastHud = '';
  let toastTimer = 0;

  // The board and the chips (pause and mute) behind the card: out of the Tab
  // order and hidden from screen readers while it's open.
  function setInert(on) {
    for (const behind of [el.canvas, $('chips')]) behind.inert = on;
  }

  return {
    ...el,

    hud(state) {
      const { level } = state;
      const clock = timeText(state.clock);
      const left = Math.max(0, Math.ceil(level.closesAt - state.clock));
      // Pausing only works mid-run, so the button is off before the first move,
      // on the game-over card and under the pause card.
      const canPause = state.mode === 'play' && !state.paused;
      const key = [clock, state.lives, state.score, level.closed, left, canPause].join('|');
      if (key === lastHud) return;
      lastHud = key;
      el.pauseButton.disabled = !canPause;
      $('clock').textContent = clock;
      $('clock').classList.toggle('late', level.closed);
      const closing = $('closing');
      closing.textContent = level.closed ? 'Mess closed: canteen' : `Mess closes in ${left}s`;
      closing.classList.toggle('soon', !level.closed && left <= SOON);
      closing.classList.toggle('shut', level.closed);
      const lives = $('lives');
      lives.innerHTML = '<i></i><i></i><i></i>';
      [...lives.children].forEach((dot, i) => dot.classList.toggle('on', i < state.lives));
      lives.setAttribute('aria-label', `${state.lives} lives left`);
      $('score').textContent = String(state.score);
    },

    // The HUD isn't redrawn while the game is paused, so the pause card turns
    // the button off itself. Forgetting the last frame makes the first frame
    // after the resume turn it back on.
    setPaused() {
      el.pauseButton.disabled = true;
      lastHud = '';
    },

    // Text for screen readers only. It's the one live region on the board, so
    // messages can't compete; src/ui/announcer.js decides what goes in and when.
    announce(text) {
      $('live').textContent = text;
    },

    // A message that stays up until the next toast, like "press a key to start".
    prompt(text) {
      const t = $('toast');
      clearTimeout(toastTimer);
      t.textContent = text;
      t.classList.add('on');
    },

    toast(text) {
      const t = $('toast');
      t.textContent = text;
      t.classList.add('on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
    },

    // The pause and game-over card. It's a dialog named by its title and
    // described by its text, so a screen reader reads both, then the button,
    // when the focus lands on it. Nothing else on the board can be reached
    // while it's open, but Tab can still leave the game for the rest of the page.
    showOverlay(title, text, button) {
      $('overlay-title').textContent = title;
      $('overlay-text').textContent = text;
      el.overlayButton.textContent = button;
      setInert(true);
      $('overlay').hidden = false;
      // No scrolling: a board paused off screen stays where the reader left it.
      el.overlayButton.focus({ preventScroll: true });
    },

    hideToast() {
      clearTimeout(toastTimer);
      $('toast').classList.remove('on');
    },

    // Before the focus goes back to the board: an inert canvas can't take it.
    hideOverlay() {
      $('overlay').hidden = true;
      setInert(false);
    },

    // Boxes on the board (px, the same units the canvas draws in) that the day
    // banner must stay clear of: every chip, plus the toast while it shows.
    keepOutRects() {
      if (!root.querySelectorAll) return [];
      const box = root.querySelector('.chips');
      const rects = [...root.querySelectorAll('.chip')].map((c) => ({
        x: box.offsetLeft + c.offsetLeft,
        y: box.offsetTop + c.offsetTop,
        w: c.offsetWidth,
        h: c.offsetHeight,
      }));
      const t = $('toast');
      if (t.classList.contains('on')) {
        rects.push({ x: t.offsetLeft - t.offsetWidth / 2, y: t.offsetTop, w: t.offsetWidth, h: t.offsetHeight });
      }
      return rects;
    },

    // The big 3, 2, 1 before a paused run carries on; 0 hides it. Each number
    // switches between two copies of the same animation, so it plays again.
    count(n) {
      const c = $('count');
      c.hidden = !n;
      c.textContent = n ? String(n) : '';
      c.className = n ? `count ${n % 2 ? 'a' : 'b'}` : 'count';
    },

    setMuted(muted) {
      el.muteButton.setAttribute('aria-pressed', String(muted));
      el.muteButton.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    },

    destroy() {
      clearTimeout(toastTimer);
    },
  };
}
