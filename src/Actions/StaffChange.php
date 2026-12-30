<?php

declare(strict_types=1);

namespace Sunrice\CommerceRental\Actions;

use Closure;
use Illuminate\Database\DetectsConcurrencyErrors;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Sunrice\CommerceRental\Models\Booking;
use Sunrice\CommerceRental\Models\Unit;
use Sunrice\CommerceRental\RentalException;
use Throwable;

/**
 * One change by staff to a booking or a unit, while colleagues and checkouts
 * may be changing the same ones. When the database undoes it for a deadlock it
 * is done again, a few times; after that staff hear that a colleague changed it
 * just now. Every try reads the records again inside its own transaction: a
 * model from outside it would keep what an undone try gave it, and then count
 * as saved without being stored.
 *
 * @internal
 */
final class StaffChange
{
    use DetectsConcurrencyErrors;

    private const TRIES = 3;

    /**
     * $change gives the record as it stored it, and the result. $record (the
     * caller's own) gets those values once the change is stored.
     *
     * @template T
     *
     * @param  Closure(): array{Model, T}  $change
     * @return T
     */
    public static function to(Model $record, Closure $change): mixed
    {
        try {
            [$stored, $result] = DB::transaction($change, self::TRIES);
        } catch (Throwable $e) {
            // Inside a transaction of the caller's, only that one can be done again.
            if (DB::transactionLevel() > 0 || ! (new self)->causedByConcurrencyError($e)) {
                throw $e;
            }
            throw self::changedByColleague($e);
        }
        $record->setRawAttributes($stored->getAttributes(), true)->setRelations([]);

        return $result;
    }

    /**
     * A customer's booking as it is now, locked after its unit: the order in
     * which a checkout locks them.
     */
    public static function lockBooking(Booking $booking): Booking
    {
        $unitId = (int) Booking::query()->whereKey($booking->id)->value('unit_id');
        Unit::query()->whereKey($unitId)->lockForUpdate()->value('id');
        $locked = Booking::query()->lockForUpdate()->findOrFail($booking->id);
        if ($locked->unit_id !== $unitId) {
            throw self::changedByColleague();
        }
        if ($locked->kind !== Booking::ORDER || $locked->status !== Booking::ACTIVE) {
            throw new RentalException(__('commerce-rental::rental.ops.not_active'));
        }

        return $locked;
    }

    public static function changedByColleague(?Throwable $previous = null): RentalException
    {
        return new RentalException(__('commerce-rental::rental.ops.busy'), previous: $previous);
    }
}
