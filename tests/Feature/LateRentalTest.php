<?php

declare(strict_types=1);

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Sunrice\Commerce\Catalog\ProductQuery;
use Sunrice\Commerce\Orders\Actor;
use Sunrice\CommerceRental\Actions\ChangeDates;
use Sunrice\CommerceRental\Actions\MoveUnit;
use Sunrice\CommerceRental\Actions\RecordReturn;
use Sunrice\CommerceRental\Availability;
use Sunrice\CommerceRental\Models\Booking;
use Sunrice\CommerceRental\Models\Unit;
use Sunrice\CommerceRental\RentalException;
use Sunrice\CommerceRental\Wording;

beforeEach(function () {
    $this->variant = rentalStore(jakartaUnits: 1);
    $this->unit = Unit::query()->firstOrFail();
    $this->free = fn (int $inDays) => app(Availability::class)->count($this->variant, period($inDays, days: 1));
});

it('keeps a late unit for today and its rest days after today, and frees it for later days', function (int $daysLate, int $rest) {
    $late = lateRental($this->unit, $daysLate, $rest);
    $stored = $late->fresh()->getAttributes();

    expect(($this->free)(0))->toBe(0)
        ->and(($this->free)($rest))->toBe(0)
        ->and(($this->free)($rest + 1))->toBe(1);

    // Still not back the next day: it moves along, and nothing was written.
    $this->travel(1)->days();
    expect(($this->free)($rest))->toBe(0)
        ->and(($this->free)($rest + 1))->toBe(1)
        ->and($late->fresh()->getAttributes())->toBe($stored);
})->with(['one day late' => 1, 'weeks late' => 24])->with(['no rest days' => 0, 'two rest days' => 2]);

it('does not hold a unit for a rental that is out on time, never picked up or back', function () {
    $rental = lateRental($this->unit, daysLate: 10, rest: 2);
    $rental->update(['picked_up_at' => null]);
    expect(($this->free)(0))->toBe(1);

    $rental->update(['picked_up_at' => now()->subDays(12), 'returned_at' => now()->subDays(9)]);
    expect(($this->free)(0))->toBe(1);

    // Its last day is today: free after its rest days, as stored.
    $rental->update(['returned_at' => null, 'ends_on' => today(), 'available_from' => today()->addDays(3)]);
    expect(($this->free)(2))->toBe(0)->and(($this->free)(3))->toBe(1);
});

it('says the same in the date picker, with two queries for any number of days', function () {
    lateRental($this->unit, daysLate: 24, rest: 2);
    $availability = app(Availability::class);
    $from = period(0)->start;
    $queries = function (int $days) use ($availability, $from): int {
        DB::flushQueryLog();
        $availability->calendar($this->variant, location('JKT')->id, $from, $days);

        return count(DB::getQueryLog());
    };
    $availability->calendar($this->variant, location('JKT')->id, $from, 1); // loads the product

    DB::enableQueryLog();
    expect($queries(31))->toBe($queries(1));

    expect(array_values($availability->calendar($this->variant, location('JKT')->id, $from, 6)))->toBe([0, 0, 0, 1, 1, 1])
        ->and($availability->calendar($this->variant, location('JKT')->id, $from, 0))->toBe([]);
    $this->getJson("/rental/availability?variant={$this->variant->id}&location=".location('JKT')->id.'&month='.$from->format('Y-m'))
        ->assertOk()->assertJsonPath('days.'.$from->toDateString(), 0);
});

it('refuses a late unit at checkout for now, and books it for later days', function () {
    lateRental($this->unit, daysLate: 24, rest: 2);

    submitCheckout(rentalCart($this->variant, period(1)))->assertSessionHas('commerce.error', Wording::trans('commerce-rental::rental.errors.unavailable'));
    expect(Booking::query()->count())->toBe(1);

    $order = placeRental(rentalCart($this->variant, period(3)));
    expect(Booking::query()->where('order_id', $order->id)->sole()->unit_id)->toBe($this->unit->id);
});

it('gives the customer another free unit instead of the late one', function () {
    lateRental($this->unit, daysLate: 5, rest: 2);
    $other = Unit::query()->create(['variant_id' => $this->variant->id, 'location_id' => $this->unit->location_id, 'code' => 'JKT-GM-0002']);

    $order = placeRental(rentalCart($this->variant, period(0)));

    expect(Booking::query()->where('order_id', $order->id)->sole()->unit_id)->toBe($other->id);
});

it('leaves dresses that are late out of the catalog for these days', function () {
    lateRental($this->unit, daysLate: 5, rest: 2);
    $count = fn (int $inDays) => ProductQuery::fromRequest(Request::create('/products', 'GET', ['rent_from' => period($inDays)->start->toDateString()]))->count();

    expect($count(1))->toBe(0)->and($count(3))->toBe(1);
});

it('follows the same rule when staff change dates, and can still extend the late rental itself', function () {
    $late = lateRental($this->unit, daysLate: 5, rest: 2);
    $next = Booking::query()->where('order_id', placeRental(rentalCart($this->variant, period(10)))->id)->sole();

    expect(fn () => app(ChangeDates::class)->handle($next, period(1), Actor::system()))->toThrow(RentalException::class);
    app(ChangeDates::class)->handle($next->fresh(), period(6), Actor::system());
    expect($next->fresh()->starts_on->toDateString())->toBe(period(6)->start->toDateString());

    app(ChangeDates::class)->handle($late->fresh(), period(-7, days: 9), Actor::system()); // through tomorrow
    expect($late->fresh()->stage())->toBe('out');
});

it('does not move a unit a late customer still has', function () {
    $late = lateRental($this->unit, daysLate: 5, rest: 2);
    expect(fn () => app(MoveUnit::class)->handle($this->unit, location('BDG')))->toThrow(RentalException::class);

    app(RecordReturn::class)->handle($late, Actor::system());
    app(MoveUnit::class)->handle($this->unit, location('BDG'));
    expect($this->unit->fresh()->location_id)->toBe(location('BDG')->id);
});

it('does not block days the late unit is away, says until when, and keeps blocks from before editable', function () {
    $block = fn (int $inDays) => Booking::query()->create(['unit_id' => $this->unit->id, 'kind' => Booking::BLOCK, 'status' => Booking::ACTIVE,
        'starts_on' => period($inDays)->start, 'ends_on' => period($inDays)->end]);
    $before = $block(1);
    lateRental($this->unit, daysLate: 5, rest: 2);

    expect(fn () => $block(0))->toThrow(ValidationException::class, today()->addDays(2)->format('j M Y'));
    $before->fresh()->update(['note' => 'Pemotretan']);
    expect($before->fresh()->note)->toBe('Pemotretan')
        ->and($block(5)->exists)->toBeTrue();
});

it('shows staff the next customer who waits for the late unit, without changing that booking', function () {
    $soon = Booking::query()->where('order_id', placeRental(rentalCart($this->variant, period(2)))->id)->sole();
    $later = Booking::query()->where('order_id', placeRental(rentalCart($this->variant, period(10)))->id)->sole();
    $stored = $soon->getAttributes();
    $late = lateRental($this->unit, daysLate: 5, rest: 2);
    actingAsSuperAdmin();
    $list = fn () => json_encode($this->get('/admin/rental/bookings')->assertOk()->viewData('page')['props']['rows']);

    expect(substr_count($list(), 'Waiting for unit'))->toBe(1)
        ->and($soon->fresh()->isWaiting())->toBeTrue()
        ->and($later->fresh()->isWaiting())->toBeFalse()
        ->and($soon->fresh()->getAttributes())->toBe($stored);
    $this->get('/admin/rental/calendar')->assertInertia(fn ($page) => $page
        ->where('units.0.bookings.0.stage', 'late')
        ->where('units.0.bookings.1.stage', 'waiting')
        ->where('units.0.bookings.2.stage', 'to_pick_up'));

    // Another unit frees them: the same days again, on that one.
    Unit::query()->create(['variant_id' => $this->variant->id, 'location_id' => $this->unit->location_id, 'code' => 'JKT-GM-0002']);
    app(ChangeDates::class)->handle($soon->fresh(), period(2), Actor::system());
    expect($soon->fresh()->unit_id)->not->toBe($late->unit_id)
        ->and($list())->not->toContain('Waiting for unit');
});

it('finds the bookings that wait for a late unit, and leaves them out of the ones to pick up', function () {
    foreach ([['A', 2, 1], ['B', 0, 2], ['C', 2, 3], ['D', null, 1]] as [$code, $rest, $pickup]) {
        $unit = Unit::query()->create(['variant_id' => $this->variant->id, 'location_id' => $this->unit->location_id, 'code' => $code]);
        if ($rest !== null) {
            lateRental($unit, daysLate: 5, rest: $rest);
        }
        foreach ([-9, 0, $pickup, $pickup + 10] as $day) {
            Booking::query()->create(['unit_id' => $unit->id, 'kind' => Booking::ORDER, 'status' => Booking::ACTIVE, 'starts_on' => today()->addDays($day), 'ends_on' => today()->addDays($day + 1), 'available_from' => today()->addDays($day + 2), 'buffer_days' => 0]);
        }
    }
    $waiting = Booking::query()->get()->filter(fn (Booking $b) => $b->isWaiting())->pluck('id')->all();

    expect(count($waiting))->toBe(4) // the three that should go out today, and A's within its rest days
        ->and(Booking::query()->waiting()->pluck('id')->all())->toBe($waiting);

    actingAsSuperAdmin();
    $statuses = fn (string $filter): array => collect($this->get("/admin/rental/bookings?filters[stage]={$filter}")->assertOk()->viewData('page')['props']['rows']['data'])->pluck('cells.stage')->countBy()->all();
    expect($statuses('waiting'))->toBe(['Waiting for unit' => 4])->and($statuses('to_pick_up'))->toBe(['To pick up' => 12])->and($statuses('late'))->toBe(['Late' => 3]);

    Booking::query()->late()->update(['returned_at' => now()]);
    expect(Booking::query()->waiting()->count())->toBe(0);
});

it('colours booking statuses independently of their translated labels', function () {
    config(['sunrice-admin.locale' => 'id']);
    actingAsSuperAdmin();
    lateRental($this->unit, daysLate: 10, rest: 0)->update(['returned_at' => today()->subDays(10)]);
    $other = Unit::query()->create(['variant_id' => $this->variant->id, 'location_id' => $this->unit->location_id, 'code' => 'JKT-GM-0002']);
    lateRental($other, daysLate: 0, rest: 0);
    lateRental($this->unit, daysLate: 3, rest: 1);
    foreach ([1, 5] as $day) {
        Booking::query()->create(['unit_id' => $this->unit->id, 'kind' => Booking::ORDER, 'status' => Booking::ACTIVE,
            'starts_on' => today()->addDays($day), 'ends_on' => today()->addDays($day + 1), 'available_from' => today()->addDays($day + 2)]);
    }

    $rows = $this->get('/admin/rental/bookings')->assertOk()->viewData('page')['props']['rows']['data'];

    expect(collect($rows)->pluck('badges.stage', 'cells.stage')->all())->toBe([
        'Dikembalikan' => null,
        'Terlambat' => 'destructive',
        'Sedang disewa' => 'success',
        'Menunggu unit' => 'destructive',
        'Belum diambil' => 'warning',
    ]);
});
