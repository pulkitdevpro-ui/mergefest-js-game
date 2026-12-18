import { BUMP } from '../data/messages.js';
import { COUNTDOWN } from '../game/config.js';

// What screen readers hear. They queue polite messages and read them one by
// one, and a message can't be taken back once it's on the page. So messages
// are short, start with the word that matters, and wait here before they're
// written. No DOM in this file: `write` puts the text on the page.

const AREA_WAIT = 1000; // ms; walk through an area faster than this and it isn't read out
const WRITE_WAIT = 100; // ms the region stays empty, so the same text twice is read twice
const READ_TIME = 65; // ms a screen reader needs per letter, roughly; a hit is left alone this long

// Toasts about walking into a tree or a building. They're the least important:
// they're only read if nothing else is about to be.
const BUMPS = new Set(Object.values(BUMP).flat());

export function createAnnouncer(write) {
  let area = null; // waiting to be read out
  let lastArea = null; // the last one read out
  let unwritten = null; // the message about to be written: { type, text }
  let hitNext = false; // the next toast is about a hit
  let hitTimer = 0; // runs while a hit is being read out
  let held = []; // what happened meanwhile, said after the hit
  let areaTimer = 0;
  let writeTimer = 0;

  // Only the latest message is written. An area that's waiting starts its
  // wait again, so it never cuts in on this one.
  function say(type, text) {
    clearTimeout(writeTimer);
    write('');
    unwritten = { type, text };
    writeTimer = setTimeout(() => {
      unwritten = null;
      write(text);
    }, WRITE_WAIT);
    if (area) waitToSayArea();
  }

  // A hit must be heard, and some screen readers drop a message when the next
  // one comes. So a hit goes first and everything else waits until it's read.
  function sayHit(text) {
    const before = unwritten;
    clearTimeout(hitTimer); // after a second hit, what was held still waits
    say('hit', text);
    hitTimer = setTimeout(() => {
      const rest = held.join(' ');
      endHit();
      if (rest) say('held', rest);
    }, WRITE_WAIT + text.length * READ_TIME);
    if (before && !['area', 'hit', 'bump'].includes(before.type)) hold(before.type, before.text);
  }

  function hold(type, text) {
    if (type === 'soon') return; // "5 seconds left" would be wrong by then
    if (type === 'arrive' || type === 'day') held = []; // old news now
    held.push(text);
  }

  function endHit() {
    clearTimeout(hitTimer);
    hitTimer = 0;
    held = [];
  }

  function waitToSayArea() {
    clearTimeout(areaTimer);
    areaTimer = setTimeout(() => {
      if (hitTimer) return waitToSayArea();
      lastArea = area;
      area = null;
      say('area', phrase('area', lastArea));
    }, AREA_WAIT);
  }

  // A new area replaces the one waiting. Stepping back into the area that was
  // read out last says nothing.
  function enterArea(name) {
    clearTimeout(areaTimer);
    area = name === lastArea ? null : name;
    if (area) waitToSayArea();
  }

  function forgetArea() {
    clearTimeout(areaTimer);
    area = null;
    lastArea = null;
  }

  function stop() {
    forgetArea();
    endHit();
    hitNext = false;
    unwritten = null;
    clearTimeout(writeTimer);
  }

  return {
    // Takes every event from the game; the ones with nothing to say are ignored.
    handle(type, data) {
      if (type === 'area') return enterArea(data);
      // The pause and game-over cards are read out when the focus moves to
      // them, so nothing that was waiting may talk over them.
      if (type === 'start' || type === 'over' || type === 'pause') return stop();
      // The student is somewhere else now, so a waiting area is out of date.
      if (type === 'hit' || type === 'arrive' || type === 'day') forgetArea();
      // Its words come in the toast the game sends right after. The hit that
      // ends the run has none: `over` comes instead, and stop() clears this.
      if (type === 'hit') hitNext = true;
      const text = phrase(type, data);
      if (!text) return;
      if (type === 'toast' && hitNext) {
        hitNext = false;
        sayHit(text);
      } else if (BUMPS.has(text)) {
        if (!hitTimer && (!unwritten || unwritten.type === 'bump')) say('bump', text);
      } else if (hitTimer) hold(type, text);
      else say(type, text);
    },
    stop,
  };
}

// The words for an event, or '' if it isn't read out.
export function phrase(type, data) {
  if (type === 'toast') return data;
  if (type === 'area') return capital(data.replace(/^the /, ''));
  if (type === 'countdown') return data === COUNTDOWN ? `Carrying on in ${data} seconds.` : '';
  if (type === 'resume') return 'Go! The game has carried on.';
  if (type === 'soon') return `${data} seconds left.`;
  if (type === 'snack') return snackPhrase(data);
  if (type === 'arrive') return `${capital(data.place)} reached. Dinner: ${data.menu}.`;
  if (type === 'day') return `Day ${data.day}. ${data.bhawan} mess. ${data.says ? `${data.says} ` : ''}${data.sooner ? 'Now only ' : ''}${data.closesAt} seconds.`;
  return '';
}

function snackPhrase({ kind, points, seconds, lives }) {
  const name = kind === 'life' ? 'Extra life.' : `${capital(kind)}.`;
  if (points) return `${name} ${points} points.`;
  if (seconds) return `${name} ${seconds} more seconds.`;
  if (lives) return `${name} ${lives} lives.`;
  return name;
}

function capital(text) {
  return text[0].toUpperCase() + text.slice(1);
}
