import { Head, Link, router } from '@inertiajs/react';
import type { CSSProperties } from 'react';
import { adminUrl, t } from '@imajiner/admin-sdk';
import {
    Badge, Button, Card, formatDate, ListFooter, NothingMatches, PageHeader, SearchInput, Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
    Tabs, TabsContent, TabsList, TabsTrigger, useBreadcrumbs,
} from '@imajiner/admin-sdk/ui';
import { addDays, segments, weekday, type Booking, type Segment } from './days';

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
};

/** What a booking is, in the panel's status colours. */
const VARIANTS: Record<string, string> = { to_pick_up: 'warning', out: 'success', late: 'destructive', waiting: 'destructive', returned: 'secondary', block: 'outline' };

const status = (booking: Booking) => (booking.kind === 'block' ? 'block' : booking.stage ?? 'to_pick_up');
const period = (start: string, end: string) => (start === end ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`);
const restUntil = (booking: Booking) => t('Rest days until :date', { date: formatDate(addDays(booking.free, -1)) });

export default function Calendar({ branches, locationLabel, filters, dates, today, total, perPage, units, stages }: Props) {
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
                            : <><Grid units={units} dates={dates} today={today} words={words} /><List units={units} words={words} /></>}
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

/** From 1024px: units down the side, days across. */
function Grid({ units, dates, today, words }: { units: Unit[]; dates: string[]; today: string; words: Record<string, string> }) {
    const locale = document.documentElement.lang || undefined;

    return (
        <div className="rental-scroll">
            <table className="rental-grid" style={{ '--rental-days': dates.length } as CSSProperties}>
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
                    {units.map((unit) => (
                        <tr key={unit.id}>
                            <th scope="row" className="rental-unit"><UnitName unit={unit} /></th>
                            {segments(unit.bookings, dates).map((segment) => (
                                <td key={segment.date} colSpan={segment.days} className={unit.available ? undefined : 'rental-off'}>
                                    {segment.booking && <Bar unit={unit} segment={segment} booking={segment.booking} words={words} />}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/** One booking (a link to its order) or its rest days, as wide as its days; the edge is straight where it goes on outside them. */
function Bar({ unit, segment, booking, words }: { unit: Unit; segment: Segment; booking: Booking; words: Record<string, string> }) {
    if (segment.rest) {
        const name = `${restUntil(booking)}, ${booking.label}`;
        return <div className="rental-rest" title={name}><span className="rental-sr">{name}</span><span aria-hidden>{t('Rest days')}</span></div>;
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
        className: 'rental-bar', title: name,
        'data-began': booking.start < segment.date ? '' : undefined,
        'data-goes-on': booking.until > addDays(segment.date, segment.days - 1) ? '' : undefined,
    };

    return <Badge asChild variant={VARIANTS[status(booking)]}>{booking.href ? <Link href={booking.href} {...bar}>{text}</Link> : <div {...bar}>{text}</div>}</Badge>;
}

/** Under 1024px: each unit with what it has on these days. */
function List({ units, words }: { units: Unit[]; words: Record<string, string> }) {
    return (
        <ul className="rental-list">
            {units.map((unit) => (
                <li key={unit.id}>
                    <UnitName unit={unit} />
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

function UnitName({ unit }: { unit: Unit }) {
    const state = unit.condition === 'good' ? t('Inactive') : { repair: t('Needs repair'), retired: t('Retired') }[unit.condition] ?? unit.condition;

    return (
        <div className="rental-name">
            <Link href={adminUrl(`rental/units/${unit.id}/edit`)} className="rental-link">{unit.code}</Link>
            <span className="rental-muted">{[unit.product, unit.variant].filter(Boolean).join(' · ')}</span>
            {!unit.available && <Badge variant={unit.condition === 'repair' ? 'warning' : 'secondary'}>{state}</Badge>}
        </div>
    );
}

/** Lucide's chevrons, as the panel's own previous and next buttons have. */
function Chevron({ d }: { d: string }) {
    return <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
}
