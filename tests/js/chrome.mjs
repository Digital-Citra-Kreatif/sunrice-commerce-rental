import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const chrome = ['google-chrome', 'chromium', 'chromium-browser'].find((name) => {
    try { return execFileSync('which', [name]); } catch { return false; }
});

/** Opens this page in Chrome and gives what it left as JSON in its body, within so many (virtual) milliseconds. */
export function open(page, { timezone, wait = 0 } = {}) {
    const folder = mkdtempSync(join(tmpdir(), 'rental-page-'));
    try {
        writeFileSync(join(folder, 'page.html'), page);
        const dom = execFileSync(chrome, ['--headless', '--no-sandbox', '--disable-gpu', ...(wait > 0 ? [`--virtual-time-budget=${wait}`] : []), `--user-data-dir=${folder}/profile`, '--dump-dom', `file://${folder}/page.html`],
            { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60000, env: { ...process.env, ...(timezone ? { TZ: timezone } : {}) } });
        return JSON.parse(dom.match(/<body>([[{].*[\]}])/)[1]);
    } finally {
        rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
    }
}
