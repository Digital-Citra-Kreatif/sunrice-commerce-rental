import { Head, Link, router } from '@inertiajs/react';
import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { adminUrl, t } from '@imajiner/admin-sdk';
import {
    Badge, Button, Card, formatDate, ListFooter, NothingMatches, PageHeader, SearchInput, Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
    Tabs, TabsContent, TabsList, TabsTrigger, Tooltip, TooltipContent, TooltipTrigger, useBreadcrumbs,
} from '@imajiner/admin-sdk/ui';
import { addDays, segments, step, weekday, type Booking, type Segment } from './days';
import { VARIANTS } from './status';

type Unit = { id: number; code: string; available: boolean; condition: string; product: string; variant: string; sku: string; bookings: Booking[] };
type Filters = { branch: number; from: string; days: number; search: string; page: number };
type Props = {
    branches: { id: number; name: string }[];
    locationLabel: string;
    filters: Filters;
    dates: string[];
    today: string;
    total: number;
    perPage: number;
    units: Unit[];
    stages: Record<string, string>;
    conditions: Record<string, string>;
};

const status = (booking: Booking) => (booking.kind === 'block' ? 'block' : booking.stage ?? 'to_pick_up');
const period = (start: string, end: string) => (start === end ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`);
const restUntil = (booking: Booking) => t('Rest days until :date', { date: formatDate(addDays(booking.free, -1)) });

export default function Calendar({ branches, locationLabel, filters, dates, today, total, perPage, units, stages, conditions }: Props) {
    useBreadcrumbs([{ label: t('Rentals') }, { label: t('Calendar') }]);
    const base = adminUrl('rental/calendar');
    const visit = (changes: Partial<Filters>) => router.get(base, { ...filters, ...changes }, { preserveState: true, preserveScroll: true, replace: true });
    const words: Record<string, string> = { ...Object.fromEntries(Object.entries(stages).map(([key, label]) => [key, t(label)])), block: t('Blocked') };
    const pages = Math.max(1, Math.ceil(total / perPage));
    const first = (filters.page - 1) * perPage + 1;
    const pageUrl = (page: number) => (page < 1 || page > pages ? null
        : `${base}?${new URLSearchParams(Object.entries({ ...filters, page }).map(([key, value]) => [key, String(value)]))}`);

    return (
        <div className="rental-calendar">
            <Head title={t('Calendar')} />
            <PageHeader title={t('Calendar')} description={t('Each unit\'s rentals, blocked dates and rest days. Choose a rental to open its order.')} />
            <Tabs value={String(filters.days)} onValueChange={(days: string) => visit({ days: Number(days) })} activationMode="manual" className="rental-body">
                <div className="rental-toolbar">
                    <Button variant="outline" size="icon" aria-label={t('Previous :days days', { days: filters.days })} onClick={() => visit({ from: addDays(filters.from, -filters.days) })}>
                        <Chevron d="m15 18-6-6 6-6" />
                    </Button>
                    <Button variant="outline" onClick={() => visit({ from: today })}>{t('Today')}</Button>
                    <Button variant="outline" size="icon" aria-label={t('Next :days days', { days: filters.days })} onClick={() => visit({ from: addDays(filters.from, filters.days) })}>
                        <Chevron d="m9 18 6-6-6-6" />
                    </Button>
                    <TabsList aria-label={t('Days shown')}>
                        {[7, 14, 28].map((days) => <TabsTrigger key={days} value={String(days)}>{t(':days days', { days })}</TabsTrigger>)}
                    </TabsList>
                    <Select value={String(filters.branch)} onValueChange={(branch: string) => visit({ branch: Number(branch), page: 1 })}>
                        <SelectTrigger className="rental-location" aria-label={locationLabel}><SelectValue /></SelectTrigger>
                        <SelectContent>{branches.map((b) => <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>)}</SelectContent>
                    </Select>
                    <SearchInput value={filters.search} onSearch={(search: string) => visit({ search, page: 1 })} placeholder={t('Unit code, SKU or size')} aria-label={t('Search units')} />
                </div>

                <TabsContent value={String(filters.days)}>
                    <Card className="rental-card">
                        <div className="rental-top">
                            <p className="rental-range" aria-live="polite">{period(dates[0], dates[dates.length - 1])}</p>
                            <div className="rental-legend">
                                {Object.entries(words).map(([key, label]) => <Badge key={key} variant={VARIANTS[key]}>{label}</Badge>)}
                                <span className="rental-rest">{t('Rest days')}</span>
                            </div>
                        </div>
                        {units.length === 0
                            ? <div className="rental-empty">{filters.search !== '' ? <NothingMatches onClear={() => visit({ search: '', page: 1 })} /> : t('No units here yet.')}</div>
                            : <><Grid units={units} dates={dates} today={today} words={words} conditions={conditions} /><List units={units} words={words} conditions={conditions} /></>}
                        {total > 0 && (
                            <ListFooter from={units.length > 0 ? first : null} to={units.length > 0 ? first + units.length - 1 : null} total={total}
                                page={filters.page} pages={pages} prevUrl={pageUrl(filters.page - 1)} nextUrl={pageUrl(filters.page + 1)} />
                        )}
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}

/**
 * From 1024px: units down the side, days across. One stop for the Tab key: the
 * arrow keys, Home and End go from there to every unit, booking and free day.
 */
function Grid({ units, dates, today, words, conditions }: { units: Unit[]; dates: string[]; today: string; words: Record<string, string>; conditions: Record<string, string> }) {
    const locale = document.documentElement.lang || undefined;
    const rows = units.map((unit) => segments(unit.bookings, dates));
    // The unit's name is day -1. A booking is on all its days: `day` is the one the arrows came by, so up and down stay in it.
    const [at, setAt] = useState({ row: 0, day: -1 });
    const row = Math.min(at.row, units.length - 1);
    const stop = (index: number, segment?: Segment) => {
        const first = segment ? dates.indexOf(segment.date) : -1;
        return { 'data-stop': `${index}:${first}`, tabIndex: index === row && at.day >= first && at.day < first + (segment?.days ?? 1) ? 0 : -1 };
    };
    const move = (event: KeyboardEvent<HTMLTableElement>) => {
        const to = event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ? null : step(event.key, { row, day: Math.min(at.day, dates.length - 1) }, rows, dates);
        if (!to) return;
        event.preventDefault();
        setAt(to);
        const segment = rows[to.row].find((s) => dates.indexOf(s.date) <= to.day && to.day < dates.indexOf(s.date) + s.days);
        event.currentTarget.querySelector<HTMLElement>(`[data-stop="${to.row}:${segment ? dates.indexOf(segment.date) : -1}"]`)?.focus();
    };
    // A click or a screen reader can put the focus anywhere: go on from there.
    const follow = (event: { target: EventTarget }) => {
        const [r, day] = ((event.target as HTMLElement).dataset.stop ?? '').split(':').map(Number);
        const segment = rows[r]?.find((s) => dates.indexOf(s.date) === day);
        if (day !== undefined) setAt((now) => (now.row === r && now.day >= day && now.day < day + (segment?.days ?? 1) ? now : { row: r, day }));
    };

    return (
        <div className="rental-scroll">
            <table role="grid" aria-label={t('Calendar')} className="rental-grid" onKeyDown={move} onFocus={follow} style={{ '--rental-days': dates.length } as CSSProperties}>
                <thead>
                    <tr>
                        <th scope="col" className="rental-unit">{t('Unit')}</th>
                        {dates.map((date) => (
                            <th key={date} scope="col" aria-current={date === today ? 'date' : undefined}>
                                <span className="rental-sr">{weekday(date, locale)}, {formatDate(date)}</span>
                                <span aria-hidden>{weekday(date, locale)}<br />{Number(date.slice(8))}</span>
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {units.map((unit, index) => (
                        <tr key={unit.id}>
                            <th scope="row" className="rental-unit"><UnitName unit={unit} conditions={conditions} stop={stop(index)} /></th>
                            {rows[index].map((segment) => (
                                <td key={segment.date} colSpan={segment.days} className={unit.available ? undefined : 'rental-off'}
                                    {...(segment.booking ? {} : { ...stop(index, segment), 'aria-label': `${t('Nothing on :date', { date: formatDate(segment.date) })}, ${unit.code}` })}>
                                    {segment.booking && <Bar unit={unit} segment={segment} booking={segment.booking} words={words} stop={stop(index, segment)} />}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/** What the arrow keys can focus: exactly one of them is in the page's tab order. */
type Stop = { 'data-stop': string; tabIndex: number };

/** One booking (a link to its order, a block to its form) or its rest days, as wide as its days; the edge is straight where it goes on outside them. */
function Bar({ unit, segment, booking, words, stop }: { unit: Unit; segment: Segment; booking: Booking; words: Record<string, string>; stop: Stop }) {
    if (segment.rest) {
        const name = `${restUntil(booking)}, ${booking.label}, ${unit.code}`;
        return <Hint text={name}><div className="rental-rest" {...stop}><span className="rental-sr">{name}</span><span aria-hidden>{t('Rest days')}</span></div></Hint>;
    }
    const word = words[status(booking)];
    const name = [...new Set([booking.label, word])].concat(period(booking.start, booking.end), unit.code).join(', ');
    const text = (
        <>
            <span className="rental-sr">{name}</span>
            <span aria-hidden>{booking.label}</span>
            {booking.label !== word && <span aria-hidden>{word}</span>}
        </>
    );
    const bar = {
        className: 'rental-bar', ...stop,
        'data-began': booking.start < segment.date ? '' : undefined,
        'data-goes-on': booking.until > addDays(segment.date, segment.days - 1) ? '' : undefined,
    };

    return <Hint text={name}><Badge asChild variant={VARIANTS[status(booking)]}>{booking.href ? <Link href={booking.href} {...bar}>{text}</Link> : <div {...bar}>{text}</div>}</Badge></Hint>;
}

/** The whole text of what is cut off, on hover and on keyboard focus. Its name says the same already, so it isn't read twice. */
function Hint({ text, children }: { text: string; children: ReactNode }) {
    return <Tooltip><TooltipTrigger asChild aria-describedby={undefined}>{children}</TooltipTrigger><TooltipContent>{text}</TooltipContent></Tooltip>;
}

/** Under 1024px: each unit with what it has on these days. */
function List({ units, words, conditions }: { units: Unit[]; words: Record<string, string>; conditions: Record<string, string> }) {
    return (
        <ul className="rental-list">
            {units.map((unit) => (
                <li key={unit.id}>
                    <UnitName unit={unit} conditions={conditions} />
                    {unit.bookings.length === 0 && <p className="rental-muted">{t('Nothing on these days.')}</p>}
                    {unit.bookings.length > 0 && (
                        <ul>
                            {unit.bookings.map((booking) => (
                                <li key={booking.id}>
                                    <div>
                                        {booking.href ? <Link href={booking.href} className="rental-link">{booking.label}</Link> : booking.label}
                                        <p className="rental-muted">{period(booking.start, booking.end)}</p>
                                        {addDays(booking.until, 1) < booking.free && <p className="rental-muted">{restUntil(booking)}</p>}
                                    </div>
                                    <Badge variant={VARIANTS[status(booking)]}>{words[status(booking)]}</Badge>
                                </li>
                            ))}
                        </ul>
                    )}
                </li>
            ))}
        </ul>
    );
}

function UnitName({ unit, conditions, stop }: { unit: Unit; conditions: Record<string, string>; stop?: Stop }) {
    const state = unit.condition === 'good' ? t('Inactive') : t(conditions[unit.condition] ?? unit.condition);

    return (
        <div className="rental-name">
            <Link href={adminUrl(`rental/units/${unit.id}/edit`)} className="rental-link" {...stop}>{unit.code}</Link>
            <span className="rental-muted">{[unit.product, unit.variant].filter(Boolean).join(' · ')}</span>
            {!unit.available && <Badge variant={unit.condition === 'repair' ? 'warning' : 'secondary'}>{state}</Badge>}
        </div>
    );
}

/** Lucide's chevrons, as the panel's own previous and next buttons have. */
function Chevron({ d }: { d: string }) {
    return <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
}
