import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const chrome = ['google-chrome', 'chromium', 'chromium-browser'].find((name) => {
    try { return execFileSync('which', [name]); } catch { return false; }
});

/** The calendar's grid with the built stylesheet, in a card this wide: how much of it scrolls, and where the unit's name is then. */
function measure(width, days) {
    const folder = mkdtempSync(join(tmpdir(), 'rental-layout-'));
    const page = `<!doctype html><style>*{box-sizing:border-box}${readFileSync(new URL('../../dist/admin.css', import.meta.url), 'utf8')}</style>
        <div style="width:${width}px"><div class="rental-scroll" style="display:block"><table class="rental-grid" style="--rental-days:${days}">
        <thead><tr><th class="rental-unit">Unit</th>${'<th>Wed<br>30</th>'.repeat(days)}</tr></thead>
        <tbody><tr><th class="rental-unit">JKT-GM-0001</th>${`<td colspan="2"><div class="rental-bar" style="white-space:nowrap"><span>ORD-1024 · A customer with a very long name</span></div></td>`.repeat(days / 2)}</tr></tbody>
        </table></div></div><script>const s = document.querySelector('.rental-scroll'); s.scrollLeft = 9999;
        document.body.textContent = JSON.stringify({ hidden: s.scrollWidth - s.clientWidth, name: document.querySelector('tbody .rental-unit').getBoundingClientRect().left - s.getBoundingClientRect().left });</script>`;
    try {
        writeFileSync(join(folder, 'page.html'), page);
        const dom = execFileSync(chrome, ['--headless', '--no-sandbox', '--disable-gpu', `--user-data-dir=${folder}/profile`, '--dump-dom', `file://${folder}/page.html`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60000 });
        return JSON.parse(dom.match(/<body>(\{.*\})/)[1]);
    } finally {
        rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
    }
}

test('all days fit when there is room, and scroll beside the unit names when there is not', { skip: !chrome && 'needs Chrome' }, () => {
    assert.equal(measure(1050, 14).hidden, 0);
    assert.equal(measure(1050, 28).hidden, 0);
    const narrow = measure(700, 28);
    assert.ok(narrow.hidden > 0);
    assert.equal(narrow.name, 0);
});
