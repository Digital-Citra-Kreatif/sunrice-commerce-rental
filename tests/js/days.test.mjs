import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, segments, weekday } from '../../resources/js/days.ts';

for (const zone of ['Asia/Jakarta', 'America/New_York', 'UTC']) {
    test(`steps land on the right day in ${zone}, also when the clocks change`, () => {
        process.env.TZ = zone;
        assert.equal(addDays('2026-12-29', 7), '2027-01-05');
        assert.equal(addDays('2027-01-05', -7), '2026-12-29');
        assert.equal(addDays('2026-02-28', 1), '2026-03-01');
        // New York moves its clocks on 8 March and 1 November 2026.
        assert.equal(addDays('2026-03-07', 1), '2026-03-08');
        assert.equal(addDays('2026-03-07', 14), '2026-03-21');
        assert.equal(addDays('2026-03-21', -14), '2026-03-07');
        assert.equal(addDays('2026-10-31', 2), '2026-11-02');
        assert.equal(addDays('2026-11-02', -28), '2026-10-05');
        assert.equal(weekday('2026-12-29', 'en'), 'Tue');
        assert.equal(weekday('2026-12-29', 'id'), 'Sel');
    });
}

const booking = (id, start, end, free, until = end) => ({ id, kind: 'order', start, end, until, free, stage: 'out', label: `#${id}`, href: `/orders/${id}` });
const dates = Array.from({ length: 7 }, (_, i) => addDays('2026-12-29', i));
const row = (...bookings) => segments(bookings, dates).filter((s) => s.booking).map((s) => [s.booking.id, s.rest ? 'rest' : 'out', s.date, s.days]);

test('a booking is one cell from its first visible day, also when it began earlier', () => {
    assert.deepEqual(row(booking(1, '2026-12-20', '2026-12-31', '2027-01-02')), [[1, 'out', '2026-12-29', 3], [1, 'rest', '2027-01-01', 1]]);
    assert.equal(segments([booking(1, '2026-12-20', '2026-12-31', '2027-01-02')], dates).reduce((days, s) => days + s.days, 0), 7);
});

test('two bookings back to back are two cells', () => {
    assert.deepEqual(row(booking(1, '2026-12-29', '2026-12-30', '2026-12-31'), booking(2, '2026-12-31', '2027-01-10', '2027-01-12')),
        [[1, 'out', '2026-12-29', 2], [2, 'out', '2026-12-31', 5]]);
});

test('rest days never hide the booking after them', () => {
    assert.deepEqual(row(booking(1, '2026-12-20', '2026-12-29', '2027-01-02'), booking(2, '2026-12-31', '2027-01-01', '2027-01-03')),
        [[1, 'out', '2026-12-29', 1], [1, 'rest', '2026-12-30', 1], [2, 'out', '2026-12-31', 2], [2, 'rest', '2027-01-02', 1]]);
});

test('a rental that is not back yet is away through today', () => {
    assert.deepEqual(row(booking(1, '2026-12-20', '2026-12-25', '2026-12-28', '2026-12-30')), [[1, 'out', '2026-12-29', 2]]);
});
