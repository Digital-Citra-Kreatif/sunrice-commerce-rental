import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { adminUrl, t } from '@imajiner/admin-sdk';
import {
    Badge, Button, Card, CardContent, DatePicker, Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
    formatDate, formatDateTime, Label, PageHeader, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Textarea, useBreadcrumbs, useConfirm,
} from '@imajiner/admin-sdk/ui';
import { VARIANTS } from './status';

type Booking = {
    id: number; title: string; status: string; order: string; orderHref: string | null; customer: string | null; unit: string; unitHref: string | null;
    item: string; location: string; start: string; end: string; pickedUpAt: string | null; returnedAt: string | null; condition: string | null; note: string | null;
};
type Props = { booking: Booking; locationLabel: string; stages: Record<string, string>; returnConditions: Record<string, string>; canUpdate: boolean };
type Page = { props: Record<string, unknown> };

const failure = (page: Page) => (page.props.flash as { error?: string } | undefined)?.error ?? '';

/** One booking to read, with what staff do next as its buttons: the actions of the list, on the same addresses. */
export default function BookingPage({ booking, locationLabel, stages, returnConditions, canUpdate }: Props) {
    const list = adminUrl('rental/bookings');
    const actions = `${list}/${booking.id}/actions`;
    useBreadcrumbs([{ label: t('Rentals') }, { label: t('Bookings'), href: list }, { label: booking.title }]);
    const [confirm, confirmDialog] = useConfirm();
    const [asking, setAsking] = useState<'returned' | 'dates' | null>(null);
    const pickUp = () => confirm(t('Does the customer have the item?'), () => new Promise<boolean>((resolve) => router.post(`${actions}/picked-up`, {}, {
        preserveScroll: true, onSuccess: (page) => resolve(failure(page) === ''), onError: () => resolve(false),
    })), { label: t('Mark as picked up') });

    const steps = [
        { key: 'picked-up', label: t('Mark as picked up'), run: pickUp, offered: booking.pickedUpAt === null && booking.returnedAt === null },
        { key: 'returned', label: t('Mark as returned'), run: () => setAsking('returned'), offered: booking.returnedAt === null },
        { key: 'dates', label: t('Change dates'), run: () => setAsking('dates'), offered: booking.returnedAt === null },
    ].filter((step) => canUpdate && step.offered);
    // The next step is the main button; while the unit isn't there yet, that is another day or another unit.
    const next = steps.find((step) => step.key === (booking.status === 'waiting' ? 'dates' : steps[0].key));

    return (
        <div className="rental-booking">
            <Head title={booking.title} />
            {confirmDialog}
            <PageHeader
                title={booking.title}
                back={{ href: list, label: t('Back to :resource', { resource: t('Bookings').toLowerCase() }) }}
                primary={next && <Button onClick={next.run}>{next.label}</Button>}
                menu={[
                    ...steps.filter((step) => step !== next).map((step) => ({ label: step.label, onSelect: step.run })),
                    ...(booking.orderHref ? [{ label: t('Open order'), href: booking.orderHref }] : []),
                ]}
            >
                <Badge variant={VARIANTS[booking.status]}>{t(stages[booking.status])}</Badge>
            </PageHeader>

            <Card>
                <CardContent>
                    <dl className="rental-facts">
                        <Fact label={t('Order number')}><Linked href={booking.orderHref}>{booking.order}</Linked></Fact>
                        <Fact label={t('Customer')}>{booking.customer}</Fact>
                        <Fact label={t('Unit')}><Linked href={booking.unitHref}>{booking.unit}</Linked></Fact>
                        <Fact label={t('Product')}>{booking.item}</Fact>
                        <Fact label={locationLabel}>{booking.location}</Fact>
                        <Fact label={t('Pickup day')}>{formatDate(booking.start)}</Fact>
                        <Fact label={t('Return day')}>{formatDate(booking.end)}</Fact>
                        <Fact label={t('Picked up at')}>{booking.pickedUpAt && formatDateTime(booking.pickedUpAt)}</Fact>
                        <Fact label={t('Returned at')}>{booking.returnedAt && formatDateTime(booking.returnedAt)}</Fact>
                        {booking.condition && <Fact label={t('Item condition')}>{booking.condition === 'good' ? t('Good') : t(returnConditions[booking.condition] ?? booking.condition)}</Fact>}
                        {booking.note && <Fact label={t('Note')}>{booking.note}</Fact>}
                    </dl>
                </CardContent>
            </Card>

            {asking === 'returned' && <ReturnDialog url={`${actions}/returned`} conditions={returnConditions} onClose={() => setAsking(null)} />}
            {asking === 'dates' && <DatesDialog url={`${actions}/dates`} booking={booking} onClose={() => setAsking(null)} />}
        </div>
    );
}

function ReturnDialog({ url, conditions, onClose }: { url: string; conditions: Record<string, string>; onClose: () => void }) {
    const form = useForm({ condition: 'good', note: '' });

    return (
        <FormDialog title={t('Mark as returned')} description={t('In repair, the unit stays out of bookings until you mark it as good again.')} form={form} url={url} onClose={onClose}>
            <Field id="rental-condition" label={t('It came back')} error={form.errors.condition}>
                <Select value={form.data.condition} onValueChange={(value: string) => form.setData('condition', value)}>
                    <SelectTrigger id="rental-condition" aria-invalid={!!form.errors.condition}><SelectValue /></SelectTrigger>
                    <SelectContent>{Object.entries(conditions).map(([value, label]) => <SelectItem key={value} value={value}>{t(label)}</SelectItem>)}</SelectContent>
                </Select>
            </Field>
            <Field id="rental-note" label={t('Note (damage, stains, missing parts)')} error={form.errors.note}>
                <Textarea id="rental-note" maxLength={500} value={form.data.note} aria-invalid={!!form.errors.note}
                    onChange={(event: { target: { value: string } }) => form.setData('note', event.target.value)} />
            </Field>
        </FormDialog>
    );
}

function DatesDialog({ url, booking, onClose }: { url: string; booking: Booking; onClose: () => void }) {
    const form = useForm({ start: booking.start, end: booking.end });

    return (
        <FormDialog title={t('Change dates')} description={t('The unit stays the same when it is free on these days. Otherwise the booking gets another free unit.')} form={form} url={url} onClose={onClose}>
            <Field id="rental-start" label={t('Pickup day')} error={form.errors.start}>
                <DatePicker id="rental-start" required value={form.data.start} invalid={!!form.errors.start} onChange={(value) => form.setData('start', value ?? '')} />
            </Field>
            <Field id="rental-end" label={t('Return day')} error={form.errors.end}>
                <DatePicker id="rental-end" required value={form.data.end} invalid={!!form.errors.end} onChange={(value) => form.setData('end', value ?? '')} />
            </Field>
        </FormDialog>
    );
}

type Form = { isDirty: boolean; processing: boolean; post: (url: string, options: { preserveScroll: boolean; onSuccess: (page: Page) => void }) => void };

/** Stays open, saying why, when the change is refused. */
function FormDialog({ title, description, form, url, onClose, children }: { title: string; description: string; form: Form; url: string; onClose: () => void; children: ReactNode }) {
    const [error, setError] = useState('');
    const submit = (event: FormEvent) => {
        event.preventDefault();
        setError('');
        form.post(url, { preserveScroll: true, onSuccess: (page) => (failure(page) === '' ? onClose() : setError(failure(page))) });
    };

    return (
        <Dialog open dirty={form.isDirty} onOpenChange={(open: boolean) => !open && onClose()}>
            <DialogContent>
                <form className="rental-form" onSubmit={submit}>
                    <DialogHeader>
                        <DialogTitle>{title}</DialogTitle>
                        <DialogDescription>{description}</DialogDescription>
                    </DialogHeader>
                    {children}
                    {error !== '' && <p role="alert" className="rental-error">{error}</p>}
                    <DialogFooter>
                        <DialogClose asChild><Button type="button" variant="outline">{t('Cancel')}</Button></DialogClose>
                        <Button type="submit" disabled={form.processing}>{title}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
    return (
        <div className="rental-field">
            <Label htmlFor={id}>{label}</Label>
            {children}
            {error && <p role="alert" className="rental-error">{error}</p>}
        </div>
    );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
    return <div><dt>{label}</dt><dd>{children || '—'}</dd></div>;
}

function Linked({ href, children }: { href: string | null; children: ReactNode }) {
    return href ? <Link href={href} className="rental-link">{children}</Link> : <>{children}</>;
}
