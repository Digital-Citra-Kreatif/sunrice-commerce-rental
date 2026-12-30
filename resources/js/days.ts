/** Days are as the server sends them: "2026-12-29", without a time or a time zone. `until` is the last day the unit is away: `end`, or today for a rental that isn't back yet. */
export type Booking = { id: number; kind: 'order' | 'block'; start: string; end: string; until: string; free: string; stage: string | null; label: string; href: string | null };

/** Consecutive days of a unit's row drawn as one cell: a booking, the rest days after it, or one free day. */
export type Segment = { date: string; days: number; booking: Booking | null; rest: boolean };

/** Counted in UTC, where every day has 24 hours: the same answer in every time zone, also when the clocks change. */
export function addDays(date: string, days: number): string {
    const day = new Date(`${date}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + days);
    return day.toISOString().slice(0, 10);
}

/** "Tue", "Sel": the day of the week in the panel's language. */
export function weekday(date: string, locale?: string): string {
    return new Date(`${date}T00:00:00Z`).toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' });
}

/** A unit's row over these days. A booking's own days go before another one's late or rest days. */
export function segments(bookings: Booking[], dates: string[]): Segment[] {
    const row: Segment[] = [];
    for (const date of dates) {
        const taken = bookings.find((b) => date >= b.start && date <= b.end) ?? bookings.find((b) => date > b.end && date <= b.until);
        const booking = taken ?? bookings.find((b) => date > b.until && date < b.free) ?? null;
        const rest = booking !== null && !taken;
        const last = row.at(-1);
        if (last && booking && last.booking === booking && last.rest === rest) last.days++;
        else row.push({ date, days: 1, booking, rest });
    }
    return row;
}

/** A place in the calendar's grid: a row, and a day in it (-1 is the unit's name). */
export type Place = { row: number; day: number };

/** The same place, or the nearest one left when there are fewer units or days than before. */
export function within(at: Place, rows: Segment[][], dates: string[]): Place {
    return { row: Math.min(at.row, rows.length - 1), day: Math.min(at.day, dates.length - 1) };
}

/** Where an arrow key, Home or End goes from here: over a booking at once, and up or down to the same day. Null for other keys and at the edges. */
export function step(key: string, from: Place, rows: Segment[][], dates: string[]): Place | null {
    const here = rows[from.row]?.find((s) => { const first = dates.indexOf(s.date); return from.day >= first && from.day < first + s.days; });
    const first = here ? dates.indexOf(here.date) : -1;
    const to = {
        ArrowLeft: { row: from.row, day: first - 1 },
        ArrowRight: { row: from.row, day: first + (here?.days ?? 1) },
        ArrowUp: { row: from.row - 1, day: from.day },
        ArrowDown: { row: from.row + 1, day: from.day },
        Home: { row: from.row, day: -1 },
        End: { row: from.row, day: dates.length - 1 },
    }[key];
    return to && to.row >= 0 && to.row < rows.length && to.day >= -1 && to.day < dates.length ? to : null;
}
