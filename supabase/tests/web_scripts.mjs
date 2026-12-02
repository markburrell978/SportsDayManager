import { readFile } from 'node:fs/promises';

/** Organiser controller scripts, in the order web/index.html loads them. */
export const APP_SCRIPTS = [
  'app',
  'app-sports-days',
  'app-leaderboard',
  'app-events',
  'app-event-formats',
  'app-point-profiles',
  'app-competitors',
  'app-backup',
];

/** Rendering scripts, in the order web/index.html loads them. */
export const UI_SCRIPTS = ['ui', 'ui-events', 'ui-history', 'ui-event-formats'];

/** Read several web/js scripts as one source so a test can run them together. */
export async function readWebScripts(names) {
  const sources = await Promise.all(
    names.map((name) =>
      readFile(new URL(`../../web/js/${name}.js`, import.meta.url), 'utf8'),
    ),
  );
  return sources.join('\n;\n');
}
