import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import virtualMachine from 'node:vm';
import { readWebScripts } from './web_scripts.mjs';

/** Load the Sports Day controls with a fake page address and window opener. */
async function tournamentLinkFixture(address) {
  const opened = [];
  const context = virtualMachine.createContext({
    URL,
    location: { href: address },
    open: (...parameters) => opened.push(parameters),
  });
  context.window = context;
  virtualMachine.runInContext(
    await readWebScripts(['app-sports-days']),
    context,
  );
  return { context, opened };
}

test('Settings offers a button and address for the Tournament view', async () => {
  const pageSource = await readFile(
    new URL('../../web/index.html', import.meta.url),
    'utf8',
  );
  const settings = pageSource.slice(
    pageSource.indexOf('id="page-settings"'),
    pageSource.indexOf('</section>', pageSource.indexOf('id="page-settings"')),
  );
  assert.match(settings, /<button id="btn-open-tournament-view" type="button"/);
  assert.match(settings, /id="tournament-view-address"/);
});

test('Tournament view address sits beside the organiser page and ignores the tab fragment', async () => {
  const { context } = await tournamentLinkFixture(
    'https://example.github.io/SportsDayManager/#page=settings&sportsDay=DAY',
  );
  assert.equal(
    context.tournamentViewAddress(),
    'https://example.github.io/SportsDayManager/participants.html',
  );
  const practice = await tournamentLinkFixture('http://127.0.0.1:8080/');
  assert.equal(
    practice.context.tournamentViewAddress(),
    'http://127.0.0.1:8080/participants.html',
  );
});

test('opening the Tournament view uses a new tab without access back to the organiser page', async () => {
  const { context, opened } = await tournamentLinkFixture(
    'https://example.github.io/SportsDayManager/index.html#page=settings',
  );
  context.openTournamentView();
  assert.deepEqual(opened, [
    [
      'https://example.github.io/SportsDayManager/participants.html',
      '_blank',
      'noopener',
    ],
  ]);
});
