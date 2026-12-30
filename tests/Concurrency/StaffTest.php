<?php

declare(strict_types=1);

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Sunrice\Commerce\Catalog\Models\Variant;
use Sunrice\Commerce\Orders\Actor;
use Sunrice\CommerceRental\Actions\ChangeDates;
use Sunrice\CommerceRental\Actions\MoveUnit;
use Sunrice\CommerceRental\Availability;
use Sunrice\CommerceRental\Models\Booking;
use Sunrice\CommerceRental\Models\Transfer;
use Sunrice\CommerceRental\Models\Unit;
use Sunrice\CommerceRental\RentalException;
use Sunrice\CommerceRental\RentalPeriod;
use Sunrice\CommerceRental\Tests\Concurrency\ConcurrencyTestCase;

uses(ConcurrencyTestCase::class);

/*
 * Staff and a checkout want the same unit at the same moment, each first once.
 * The second has read something before it waits, so on MySQL its plain reads
 * keep showing the database as it was before the first was done.
 */

beforeEach(function () {
    $this->variant = rentalStore(jakartaUnits: 1);
    $this->unit = Unit::query()->firstOrFail();
});

/** A checkout, as PlaceOrder and RentalReservations do it: the booked unit's code, or null when none is free. $then runs before it commits. */
function bookAtCheckout(Variant $variant, RentalPeriod $period, ?Closure $then = null): ?string
{
    return DB::transaction(function () use ($variant, $period, $then): ?string {
        Booking::query()->count();
        $unit = app(Availability::class)->freeUnits($variant, $period, lock: true)->first();
        if ($unit !== null) {
            bookingFor($unit, $period);
        }
        $then?->__invoke();

        return $unit?->code;
    });
}

function bookingFor(Unit $unit, RentalPeriod $period): Booking
{
    return Booking::query()->create(['unit_id' => $unit->id, 'kind' => Booking::ORDER, 'status' => Booking::ACTIVE, 'order_id' => 1, 'buffer_days' => 2,
        'starts_on' => $period->start->toDateString(), 'ends_on' => $period->end->toDateString(), 'available_from' => $period->availableFrom(2)->toDateString()]);
}

function blockUnit(Unit $unit, RentalPeriod $period): Booking
{
    return Booking::query()->create(['unit_id' => $unit->id, 'kind' => Booking::BLOCK, 'status' => Booking::ACTIVE,
        'starts_on' => $period->start->toDateString(), 'ends_on' => $period->end->toDateString()]);
}

/** Staff work inside a transaction that has read before. */
function afterReading(Closure $work): mixed
{
    return DB::transaction(function () use ($work): mixed {
        Booking::query()->count();

        return $work();
    });
}

/** Runs $then once, when the model is written: after the checks, before the commit. */
function whenWriting(string $event, string $model, Closure $then): void
{
    $done = false;
    $model::$event(function () use (&$done, $then): void {
        if (! $done) {
            $done = true;
            $then();
        }
    });
}

it('changes dates after a checkout took the unit: refused', function () {
    $booking = bookingFor($this->unit, period(20));
    $code = bookAtCheckout($this->variant, period(5), function () use (&$staff, $booking): void {
        $staff = $this->meanwhile(fn () => app(ChangeDates::class)->handle($booking, period(5), Actor::system())->id);
    });

    expect($code)->toBe($this->unit->code)->and($staff())->toBe(RentalException::class)
        ->and($booking->fresh()->starts_on->toDateString())->toBe(period(20)->start->toDateString());
});

it('checks out after staff changed dates to these days: refused', function () {
    $booking = bookingFor($this->unit, period(20));
    whenWriting('updating', Booking::class, function () use (&$shopper): void {
        $shopper = $this->meanwhile(fn () => bookAtCheckout($this->variant, period(5)));
    });
    app(ChangeDates::class)->handle($booking, period(5), Actor::system());

    expect($shopper())->toBeNull()->and(Booking::query()->count())->toBe(1);
});

it('never changes dates to a unit that just went into repair', function () {
    $booking = bookingFor($this->unit, period(20));
    bookingFor($this->unit, period(5));
    $other = Unit::query()->create(['variant_id' => $this->variant->id, 'location_id' => $this->unit->location_id, 'code' => 'JKT-GM-0002']);
    DB::transaction(function () use (&$staff, $other, $booking): void {
        $other->update(['condition' => 'repair']);
        $staff = $this->meanwhile(fn () => app(ChangeDates::class)->handle($booking, period(5), Actor::system())->id);
    });

    expect($staff())->toBe(RentalException::class)->and($booking->fresh()->unit_id)->toBe($this->unit->id);
});

it('blocks days after a checkout took them: refused', function () {
    bookAtCheckout($this->variant, period(5), function () use (&$staff): void {
        $staff = $this->meanwhile(fn () => afterReading(fn () => blockUnit($this->unit, period(5))->id));
    });

    expect($staff())->toBe(ValidationException::class)->and(Booking::query()->count())->toBe(1);
});

it('checks out after staff blocked these days: refused', function () {
    whenWriting('creating', Booking::class, function () use (&$shopper): void {
        $shopper = $this->meanwhile(fn () => bookAtCheckout($this->variant, period(5)));
    });
    blockUnit($this->unit, period(5));

    expect($shopper())->toBeNull()->and(Booking::query()->count())->toBe(1);
});

it('moves a unit after a checkout took it: refused', function () {
    bookAtCheckout($this->variant, period(5), function () use (&$staff): void {
        $staff = $this->meanwhile(fn () => afterReading(fn () => app(MoveUnit::class)->handle($this->unit, location('BDG'))->id));
    });

    expect($staff())->toBe(RentalException::class)->and($this->unit->fresh()->location_id)->toBe(location('JKT')->id);
});

it('checks out after staff moved the unit away: refused', function () {
    whenWriting('creating', Transfer::class, function () use (&$shopper): void {
        $shopper = $this->meanwhile(fn () => bookAtCheckout($this->variant, period(5)));
    });
    app(MoveUnit::class)->handle($this->unit, location('BDG'));

    expect($shopper())->toBeNull()->and(Booking::query()->count())->toBe(0);
});

it('checks out after staff took the unit out of bookings: refused', function (array $change) {
    DB::transaction(function () use (&$shopper, $change): void {
        $this->unit->update($change);
        $shopper = $this->meanwhile(fn () => bookAtCheckout($this->variant, period(5)));
    });

    expect($shopper())->toBeNull()->and(Booking::query()->count())->toBe(0);
})->with(['needs repair' => [['condition' => 'repair']], 'inactive' => [['active' => false]]]);

/** The database undoes the first try for a deadlock, after the row was written. */
function deadlockOnce(string $event): void
{
    whenWriting($event, Booking::class, fn () => throw new PDOException('Deadlock found when trying to get lock; try restarting transaction'));
}

it('never says a block is saved when a deadlock undid it', function () {
    deadlockOnce('created');
    expect(fn () => blockUnit($this->unit, period(5)))->toThrow(PDOException::class)
        ->and(Booking::query()->count())->toBe(0);

    $block = blockUnit($this->unit, period(5));
    deadlockOnce('updated');
    expect(fn () => $block->update(['ends_on' => period(5, days: 6)->end]))->toThrow(PDOException::class)
        ->and($block->fresh()->ends_on->toDateString())->toBe(period(5)->end->toDateString());
});

it('saves a block from the panel again when a deadlock undid it', function () {
    actingAsSuperAdmin();
    $input = fn (int $days) => ['unit' => $this->unit->id, 'starts_on' => period(5)->start->toDateString(), 'ends_on' => period(5, days: $days)->end->toDateString(), 'note' => 'Photos'];

    deadlockOnce('created');
    $this->post('/admin/rental/blocks', $input(3))->assertRedirect()->assertSessionHasNoErrors();
    $block = Booking::query()->sole();
    expect($block->ends_on->toDateString())->toBe(period(5)->end->toDateString());

    deadlockOnce('updated');
    $this->put("/admin/rental/blocks/{$block->id}", $input(6))->assertRedirect()->assertSessionHasNoErrors();
    expect($block->fresh()->ends_on->toDateString())->toBe(period(5, days: 6)->end->toDateString());
});
