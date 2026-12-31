import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { chrome, open } from './chrome.mjs';

const view = readFileSync(new URL('../../resources/views/booking.blade.php', import.meta.url), 'utf8');
const texts = { choose: 'choose', available: 'free at :name', unavailable: 'taken at :name', price: ':price' };
const script = view.match(/<script>.*<\/script>/s)[0].replace(/\{!!.*!!\}/, JSON.stringify(texts));
const buttons = view.match(/<button.*<\/button>/g).join('').replace(/\{\{.*?\}\}/g, '');

/** The form's own buttons and script, with the server's answer for each pickup day: what a customer sees after choosing it. */
function choose(days, timezone) {
    const answers = { '2027-01-04': { locations: [{ id: 1, available: 1 }], days: 7 }, '2027-02-01': { locations: [{ id: 1, available: 0 }], days: 7 }, '2027-03-01': { message: 'too far' } };
    return open(`<!doctype html><form data-commerce-rental data-availability="/free"><input data-rental-variant value="1"><input type="radio" data-rental-package data-days="7" checked>
        <input type="date" data-rental-start><input type="date" data-rental-end><select data-rental-location><option value="1">Jakarta</option></select><p data-rental-status></p>${buttons}</form>
        <script>const answers = ${JSON.stringify(answers)};
        window.fetch = (url) => Promise.resolve({ json: () => Promise.resolve(answers[new URLSearchParams(url.split('?')[1]).get('start')]) });</script>${script}
        <script>(async () => { const seen = [], start = document.querySelector('[data-rental-start]');
        for (const day of ${JSON.stringify(days)}) {
            start.value = day; start.dispatchEvent(new Event('change')); await new Promise((done) => setTimeout(done, 400));
            seen.push({ off: [...document.querySelectorAll('button')].map((button) => button.disabled), end: document.querySelector('[data-rental-end]').value, status: document.querySelector('[data-rental-status]').textContent });
        }
        document.body.textContent = JSON.stringify(seen); })();</script>`, { timezone, wait: 5000 });
}

test('neither button can be used while the days are not available, and both can again after', { skip: !chrome && 'needs Chrome' }, () => {
    const [free, taken, refused, again, none] = choose(['2027-01-04', '2027-02-01', '2027-03-01', '2027-01-04', '']);
    assert.deepEqual(free.off, [false, false]);
    assert.deepEqual(taken.off, [true, true]);
    assert.match(taken.status, /taken at Jakarta/);
    assert.deepEqual(refused.off, [true, true]);
    assert.equal(refused.status, 'too far');
    assert.deepEqual(again.off, [false, false]);
    assert.deepEqual(none.off, [false, false]);
});

test('a package ends on its last day in every time zone', { skip: !chrome && 'needs Chrome' }, () => {
    for (const zone of ['Asia/Jakarta', 'America/New_York']) assert.equal(choose(['2027-01-04'], zone)[0].end, '2027-01-10');
});
