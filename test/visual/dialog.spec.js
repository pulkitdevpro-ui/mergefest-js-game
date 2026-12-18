import { expect, test } from '@playwright/test';
import { startFixtureServer } from './serve.js';

// The pause and game-over cards in a real browser, the way a screen reader
// and a keyboard meet them: the accessibility tree and the Tab order. There
// are links before and after the game, like on the 404 page.

const PAUSED = 'The mess clock has stopped too. Lucky you.';

let server;
test.beforeAll(async () => { server = await startFixtureServer(); });
test.afterAll(async () => { await server?.close(); });

test.beforeEach(async ({ page }) => {
  await page.goto(`${server.origin}/test/visual/game.html`);
  await page.waitForFunction(() => document.querySelector('cross-to-the-mess')?.game);
});

const board = (page) => page.getByRole('img', { name: /^Campus at night/ });
const mute = (page) => page.getByRole('button', { name: 'Mute sound' });

// What Chromium hands to screen readers: every node it doesn't ignore, as
// "role name". Playwright's own role queries still find inert elements, so
// this asks the browser directly.
async function exposed(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes
    .filter((n) => !n.ignored && !['StaticText', 'InlineTextBox', 'generic', 'none'].includes(n.role?.value))
    .map((n) => `${n.role.value} ${n.name?.value ?? ''}`.trim());
}

async function startRun(page) {
  await board(page).focus();
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => page.evaluate(() => document.querySelector('cross-to-the-mess').game.state.mode)).toBe('play');
}

// Puts a monkey right in front of the student on their last life.
async function loseLastLife(page) {
  await page.evaluate(() => {
    const { state } = document.querySelector('cross-to-the-mess').game;
    for (const lane of state.level.lanes) Object.assign(lane, { ents: [], snacks: [], trees: [], blocks: [] });
    state.level.lanes[state.player.row - 1] = {
      type: 'path', kind: 'monkey', dir: 1, speed: 0, tufts: [],
      ents: [{ x: state.player.col, len: 1, phase: 0, look: 0 }],
    };
    state.lives = 1;
    state.safe = 0;
  });
  await page.keyboard.press('ArrowUp');
}

test('the pause card is a dialog with a name and a description, and its button has the focus', async ({ page }) => {
  await startRun(page);
  await page.getByRole('button', { name: 'Pause' }).click();
  const dialog = page.getByRole('dialog', { name: 'Paused' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleDescription(PAUSED);
  const resume = dialog.getByRole('button', { name: 'Resume' });
  await expect(resume).toBeFocused();
  // Only the dialog points at the text, so it isn't read again with the button.
  await expect(resume).toHaveAccessibleDescription('');
});

test('while the card is open, Tab leaves the game instead of reaching the board or the chips', async ({ page }) => {
  await startRun(page);
  await page.keyboard.press('KeyP');
  const resume = page.getByRole('button', { name: 'Resume' });
  await expect(resume).toBeFocused();

  // Hidden from screen readers too, not only from Tab.
  const tree = await exposed(page);
  expect(tree).not.toContain('button Mute sound');
  expect(tree).not.toContain('button Pause');
  expect(tree.some((node) => node.startsWith('img Campus at night'))).toBe(false);

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'After the game' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(resume).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('link', { name: 'Before the game' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(resume).toBeFocused();
});

test('Resume puts the focus back on the board, and the chips can be reached again', async ({ page }) => {
  await startRun(page);
  await page.keyboard.press('KeyP');
  await page.getByRole('button', { name: 'Resume' }).press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(board(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(mute(page)).toBeFocused();
});

test('Escape resumes from the card and the focus is back on the board', async ({ page }) => {
  await startRun(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(board(page)).toBeFocused();
});

test('the game-over card reads its title, the score and its button, and Run again goes back to the board', async ({ page }) => {
  await startRun(page);
  await loseLastLife(page);
  const dialog = page.getByRole('dialog', { name: 'Out of lives' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleDescription(/You reached day 1 with \d+ points\. (Best: \d+\.|New best!)$/);
  const again = dialog.getByRole('button', { name: 'Run again' });
  await expect(again).toBeFocused();
  expect(await exposed(page)).not.toContain('button Mute sound');

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'After the game' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await again.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(board(page)).toBeFocused();
  expect(await exposed(page)).toContain('button Mute sound');
});

test('the open card in the accessibility tree: the dialog, its title, its text and its button, and nothing else of the game', async ({ page }) => {
  await startRun(page);
  await page.keyboard.press('KeyP');
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await exposed(page)).toEqual([
    'RootWebArea Game fixture',
    'link Before the game',
    'link After the game',
    'status', // the one live region, outside the card, with nothing new to say
    'dialog Paused',
    'heading Paused',
    'paragraph',
    'button Resume',
  ]);
});
