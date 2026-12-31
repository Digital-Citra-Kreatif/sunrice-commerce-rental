<?php

declare(strict_types=1);

use Sunrice\Commerce\Payments\Actions\RecordPaymentResult;
use Sunrice\Commerce\Payments\PaymentResult;
use Sunrice\CommerceRental\Models\Booking;
use Sunrice\CommerceRental\Models\Unit;

beforeEach(function () {
    $this->variant = rentalStore(jakartaUnits: 1);
    $order = placeRental(rentalCart($this->variant, period(0)));
    app(RecordPaymentResult::class)->handle($order->payments->sole(), PaymentResult::paid($order->total));
    $this->order = $order;
    $this->booking = Booking::query()->sole();
    $this->page = "/admin/rental/bookings/{$this->booking->id}/edit";
});

it('shows a booking to read, with its order, unit, item and days', function () {
    actingAsSuperAdmin();

    $this->get($this->page)->assertOk()->assertInertia(fn ($page) => $page
        ->component('Rental/Booking', false)
        ->where('booking.title', "{$this->order->number} · Rina")
        ->where('booking.status', 'to_pick_up')
        ->where('booking.orderHref', "/admin/commerce/orders/{$this->order->id}")
        ->where('booking.unit', 'JKT-GM-0001')
        ->where('booking.item', fn (string $item) => str_contains($item, 'Gaun Merah'))
        ->where('booking.location', 'Jakarta')
        ->where('booking.start', period(0)->start->toDateString())
        ->where('canUpdate', true));
    // The list's title opens it, and it is still the address of the resource's edit page.
    expect(route('sunrice.admin.rental.bookings.edit', $this->booking->id, false))->toBe($this->page)
        ->and(json_encode($this->get('/admin/rental/bookings')->viewData('page')['props'], JSON_UNESCAPED_SLASHES))->toContain($this->page);
});

it('has nothing to save: only the actions change a booking', function () {
    actingAsSuperAdmin();

    $this->put("/admin/rental/bookings/{$this->booking->id}", ['starts_on' => period(9)->start->toDateString()])->assertForbidden();
    $this->post("/admin/rental/bookings/{$this->booking->id}/actions/dates", ['start' => period(3)->start->toDateString(), 'end' => period(3)->end->toDateString()])
        ->assertSessionHasNoErrors()->assertSessionHas('success');
    expect($this->booking->fresh()->starts_on->toDateString())->toBe(period(3)->start->toDateString());

    $this->post("/admin/rental/bookings/{$this->booking->id}/actions/picked-up")->assertSessionHas('success', 'Marked as picked up.');
    $this->post("/admin/rental/bookings/{$this->booking->id}/actions/returned", ['condition' => 'repair', 'note' => 'Torn'])->assertSessionHasNoErrors();
    $this->get($this->page)->assertInertia(fn ($page) => $page->where('booking.status', 'returned')->where('booking.condition', 'repair')->where('booking.note', 'Torn'));
});

it('lets who may only see bookings read them, without the buttons and links they cannot use', function () {
    actingAsStaff('rental.bookings.view');

    $this->get($this->page)->assertOk()->assertInertia(fn ($page) => $page
        ->where('canUpdate', false)->where('booking.orderHref', null)->where('booking.unitHref', null));
    foreach (['picked-up' => [], 'returned' => ['condition' => 'good'], 'dates' => ['start' => period(3)->start->toDateString(), 'end' => period(3)->end->toDateString()]] as $action => $input) {
        $this->post("/admin/rental/bookings/{$this->booking->id}/actions/{$action}", $input)->assertForbidden();
    }
    expect($this->booking->fresh()->only(['picked_up_at', 'returned_at']))->toBe(['picked_up_at' => null, 'returned_at' => null]);
});

it('lets who may change bookings do so, and keeps everyone else out', function () {
    actingAsStaff('rental.bookings.view', 'rental.bookings.update');
    $this->get($this->page)->assertInertia(fn ($page) => $page->where('canUpdate', true));
    $this->post("/admin/rental/bookings/{$this->booking->id}/actions/picked-up")->assertSessionHasNoErrors();
    expect($this->booking->fresh()->picked_up_at)->not->toBeNull();

    actingAsStaff('rental.units.view');
    $this->get($this->page)->assertForbidden();
});

it('can still be exported', function () {
    actingAsSuperAdmin();

    $this->get('/admin/rental/bookings')->assertInertia(fn ($page) => $page->where('can.export', true)->where('can.create', false));
    expect($this->get('/admin/rental/bookings/export')->assertOk()->streamedContent())->toContain($this->order->number);
});

it('has no page for blocked dates or a booking that is gone', function () {
    $block = Booking::query()->create(['unit_id' => Unit::query()->value('id'), 'kind' => Booking::BLOCK, 'status' => Booking::ACTIVE, 'starts_on' => period(20)->start, 'ends_on' => period(20)->end]);
    actingAsSuperAdmin();

    $this->get("/admin/rental/bookings/{$block->id}/edit")->assertNotFound();
    $this->get('/admin/rental/bookings/999/edit')->assertNotFound();
});
