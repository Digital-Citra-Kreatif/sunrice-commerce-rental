import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { chrome, open } from './chrome.mjs';

/** The calendar's grid with the built stylesheet, in a card this wide: how much of it scrolls, and where the unit's name is then. */
function measure(width, days) {
    const page = `<!doctype html><style>*{box-sizing:border-box}${readFileSync(new URL('../../dist/admin.css', import.meta.url), 'utf8')}</style>
        <div style="width:${width}px"><div class="rental-scroll" style="display:block"><table class="rental-grid" style="--rental-days:${days}">
        <thead><tr><th class="rental-unit">Unit</th>${'<th>Wed<br>30</th>'.repeat(days)}</tr></thead>
        <tbody><tr><th class="rental-unit">JKT-GM-0001</th>${`<td colspan="2"><div class="rental-bar" style="white-space:nowrap"><span>ORD-1024 · A customer with a very long name</span></div></td>`.repeat(days / 2)}</tr></tbody>
        </table></div></div><script>const s = document.querySelector('.rental-scroll'); s.scrollLeft = 9999;
        document.body.textContent = JSON.stringify({ hidden: s.scrollWidth - s.clientWidth, name: document.querySelector('tbody .rental-unit').getBoundingClientRect().left - s.getBoundingClientRect().left });</script>`;

    return open(page);
}

test('all days fit when there is room, and scroll beside the unit names when there is not', { skip: !chrome && 'needs Chrome' }, () => {
    assert.equal(measure(1050, 14).hidden, 0);
    assert.equal(measure(1050, 28).hidden, 0);
    const narrow = measure(700, 28);
    assert.ok(narrow.hidden > 0);
    assert.equal(narrow.name, 0);
});
