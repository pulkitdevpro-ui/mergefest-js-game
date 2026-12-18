import test from 'node:test';
import assert from 'node:assert/strict';
import { createView } from '../src/ui/view.js';
import { createAnnouncer } from '../src/ui/announcer.js';
import { createGame } from '../src/game/game.js';
import { COUNTDOWN, START } from '../src/game/config.js';

// The pause and game-over card, as a screen reader meets it. The repo has no
// DOM library, so like test/pause-button.test.js this uses a stand-in for the
// shadow root that knows every data-el tag and the attributes on it.
function fakeRoot() {
  const els = new Map();
  let markup = '';
  const root = {
    focused: null,
    get innerHTML() {
      return markup;
    },
    set innerHTML(html) {
      markup = html;
      for (const [, tag, attrs, name] of html.matchAll(/<(\w+)([^>]*?data-el="([^"]+)"[^>]*)>/g)) {
        const attr = {};
        for (const [, k, v] of attrs.matchAll(/([\w-]+)="([^"]*)"/g)) attr[k] = v;
        const el = {
          tag,
          attr,
          hidden: /\shidden(\s|$)/.test(attrs),
          disabled: /\sdisabled(\s|$)/.test(attrs),
          textContent: '',
          innerHTML: '',
          children: [0, 1, 2].map(() => ({ classList: { toggle() {} } })),
          classList: { toggle() {}, add() {}, remove() {} },
          setAttribute(k, v) { this.attr[k] = String(v); },
          getAttribute(k) { return this.attr[k]; },
          removeAttribute(k) { delete this.attr[k]; },
          hasAttribute(k) { return k in this.attr; },
          addEventListener() {},
          focus(options) {
            // Like a browser: an inert element can't take the focus.
            if (this.inert) return;
            root.focused = this;
            root.focusOptions = options;
          },
        };
        els.set(name, el);
      }
    },
    querySelector(sel) {
      return els.get(/data-el="([^"]+)"/.exec(sel)[1]) || null;
    },
    byId(id) {
      return [...els.values()].find((el) => el.attr.id === id);
    },
  };
  return root;
}

function setup() {
  const root = fakeRoot();
  const view = createView(root);
  const $ = (name) => root.querySelector(`[data-el="${name}"]`);
  return { root, view, $ };
}

// Everything a screen reader says when the focus lands on the card's button:
// the dialog's name and description, then the button.
function spoken(root, $) {
  const card = $('card');
  const name = root.byId(card.getAttribute('aria-labelledby'));
  const description = root.byId(card.getAttribute('aria-describedby'));
  return [card.getAttribute('role'), name.textContent, description.textContent, root.focused.textContent];
}

test('the card is a dialog named by its title and described by its text', () => {
  const { root, $ } = setup();
  const card = $('card');
  assert.equal(card.getAttribute('role'), 'dialog');
  const title = root.byId(card.getAttribute('aria-labelledby'));
  const text = root.byId(card.getAttribute('aria-describedby'));
  assert.equal(title, $('overlay-title'), 'aria-labelledby points at the title');
  assert.equal(text, $('overlay-text'), 'aria-describedby points at the text');
  assert.equal(title.tag, 'h2');
  assert.equal(text.tag, 'p');
});

test('each part of the card is read once: only the dialog points at the title and text', () => {
  const { root, $ } = setup();
  const ids = [...root.innerHTML.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique in the shadow root');
  for (const id of ['card-title', 'card-text']) {
    const refs = root.innerHTML.match(new RegExp(`aria-(labelledby|describedby)="${id}"`, 'g'));
    assert.equal(refs.length, 1, `${id} is referenced once, by the dialog`);
  }
  const button = $('overlay-btn');
  for (const k of ['aria-label', 'aria-labelledby', 'aria-describedby']) {
    assert.equal(button.getAttribute(k), undefined, `the button's ${k} would read the card twice`);
  }
  const card = root.innerHTML.match(/<div class="overlay"[^]*?<\/div>\s*<\/div>/)[0];
  assert.doesNotMatch(card, /aria-live|role="(status|alert|log|alertdialog)"/, 'the card is not a live region too');
});

test('the card does not claim to be modal, so Tab can still leave the game', () => {
  const { $ } = setup();
  assert.equal($('card').getAttribute('aria-modal'), undefined);
  assert.equal($('overlay-btn').getAttribute('tabindex'), undefined);
});

test('the game-over card reads its title, its text with the score, and its button', () => {
  const { root, view, $ } = setup();
  view.showOverlay('Out of lives', 'Ouch. You reached day 2 with 340 points. Best: 500.', 'Run again');
  assert.equal($('overlay').hidden, false);
  assert.deepEqual(spoken(root, $), ['dialog', 'Out of lives', 'Ouch. You reached day 2 with 340 points. Best: 500.', 'Run again']);
  assert.deepEqual(root.focusOptions, { preventScroll: true }, 'the page does not jump');
});

test('the pause card is read out too', () => {
  const { root, view, $ } = setup();
  view.showOverlay('Paused', 'The mess clock has stopped too. Lucky you.', 'Resume');
  assert.deepEqual(spoken(root, $), ['dialog', 'Paused', 'The mess clock has stopped too. Lucky you.', 'Resume']);
});

test('while the card is open, the board and the mute and pause buttons are inert', () => {
  const { view, $ } = setup();
  assert.equal(!!$('canvas').inert, false);
  assert.equal(!!$('chips').inert, false);
  view.showOverlay('Paused', 'The mess clock has stopped too. Lucky you.', 'Resume');
  assert.equal(!!$('canvas').inert, true, 'the board is out of the Tab order');
  assert.equal(!!$('chips').inert, true, 'and so are the mute and pause buttons');
  assert.equal(!!$('card').inert, false);
  assert.equal(!!$('live').inert, false, 'the live region still speaks after the card closes');
});

test('the mute and pause buttons are inside the part that turns inert', () => {
  const { root } = setup();
  const chips = root.innerHTML.match(/<div class="chips" data-el="chips">([^]*?)<p class="toast"/)[1];
  assert.match(chips, /data-el="mute"/);
  assert.match(chips, /data-el="pause"/);
  assert.doesNotMatch(chips, /data-el="(overlay|card|live)"/);
});

test('closing the card frees the board before the focus goes back to it', () => {
  const { root, view, $ } = setup();
  view.showOverlay('Paused', 'The mess clock has stopped too. Lucky you.', 'Resume');
  view.hideOverlay();
  assert.equal($('overlay').hidden, true);
  assert.equal(!!$('canvas').inert, false);
  assert.equal(!!$('chips').inert, false);
  view.canvas.focus();
  assert.equal(root.focused, view.canvas, 'the focus is back on the board');
});

test('opening and closing the card again and again leaves nothing inert', () => {
  const { view, $ } = setup();
  for (let i = 0; i < 3; i++) {
    view.showOverlay('Paused', 'x', 'Resume');
    view.hideOverlay();
  }
  view.hideOverlay(); // a run starting with no card open
  assert.equal(!!$('canvas').inert, false);
  assert.equal(!!$('chips').inert, false);
});

// index.js, as far as the card goes: the same calls in the same order.
function wire(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { root, view, $ } = setup();
  const writes = [];
  const announcer = createAnnouncer((text) => writes.push(text));
  const game = createGame({
    seed: 5,
    onEvent(type, data) {
      announcer.handle(type, data);
      if (type === 'start') view.hideOverlay();
      else if (type === 'pause') view.showOverlay('Paused', 'The mess clock has stopped too. Lucky you.', 'Resume');
      else if (type === 'countdown' && data === COUNTDOWN) {
        view.hideOverlay();
        view.canvas.focus();
      } else if (type === 'over') view.showOverlay(data.title, data.text, 'Run again');
    },
  });
  const wait = (ms) => {
    for (let left = ms; left > 0; left -= 10) t.mock.timers.tick(Math.min(10, left));
  };
  return { root, view, $, game, heard: () => writes.filter(Boolean), wait };
}

test('pausing opens the card, and Resume brings the focus back to the board', (t) => {
  const { root, view, $, game, heard, wait } = wire(t);
  game.move(0, -1);
  wait(500);
  const before = heard().length;
  game.pause();
  assert.equal(root.focused, view.overlayButton);
  wait(3000);
  assert.deepEqual(heard().slice(before), [], 'the live region stays quiet: the card is read through the focus');
  game.resume(); // what the Resume button, P and Escape do
  assert.equal($('overlay').hidden, true);
  assert.equal(root.focused, view.canvas);
  wait(500);
  assert.deepEqual(heard().slice(before), [`Carrying on in ${COUNTDOWN} seconds.`]);
});

test('a message waiting to be read is dropped when the game pauses, so it never talks over the card', (t) => {
  const { game, heard, wait } = wire(t);
  game.move(0, -1);
  wait(500);
  const before = heard().length;
  game.state.level.lanes[game.state.player.row - 1].area = 'MGCL';
  game.move(0, -1); // walks into an area, which waits a second before it's read
  for (let i = 0; i < 15; i++) {
    game.step(1 / 60);
    wait(1000 / 60);
  }
  game.pause();
  wait(5000);
  assert.deepEqual(heard().slice(before), []);
});

test('losing the last life opens the card with the score, and Run again brings the focus back', (t) => {
  const { root, view, $, game, heard, wait } = wire(t);
  for (const lane of game.state.level.lanes) Object.assign(lane, { ents: [], snacks: [], trees: [], blocks: [] });
  game.state.level.lanes[START.row - 1] = {
    type: 'path', kind: 'monkey', dir: 1, speed: 0, tufts: [],
    ents: [{ x: START.col, len: 1, phase: 0, look: 0 }],
  };
  game.state.lives = 1;
  game.move(0, -1);
  for (let i = 0; i < 60 && game.state.mode !== 'over'; i++) {
    game.step(1 / 60);
    wait(1000 / 60);
  }
  assert.equal(game.state.mode, 'over');
  assert.equal(root.focused, view.overlayButton);
  const [role, title, text, button] = spoken(root, $);
  assert.deepEqual([role, title, button], ['dialog', 'Out of lives', 'Run again']);
  assert.match(text, /You reached day 1 with \d+ points\./);
  const before = heard().length;
  wait(5000);
  assert.deepEqual(heard().slice(before), [], 'the card is not read a second time by the live region');

  game.restart(); // the Run again button, then index.js focuses the board
  view.canvas.focus();
  assert.equal($('overlay').hidden, true);
  assert.equal(root.focused, view.canvas);
  game.move(0, -1);
  game.pause();
  assert.equal(root.focused, view.overlayButton, 'the next run gets its card too');
});
