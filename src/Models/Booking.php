<?php

declare(strict_types=1);

namespace Sunrice\CommerceRental\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;
use Sunrice\Commerce\Orders\Models\Order;
use Sunrice\CommerceRental\RentalPeriod;

/**
 * @property int $id
 * @property int $unit_id
 * @property string $kind order|block
 * @property int|null $order_id
 * @property int|null $order_item_id
 * @property Carbon $starts_on
 * @property Carbon $ends_on
 * @property Carbon $available_from
 * @property int $buffer_days
 * @property string $status active|released
 * @property string|null $note
 * @property int|null $user_id
 * @property Carbon|null $picked_up_at
 * @property Carbon|null $returned_at
 * @property string|null $return_condition
 * @property string|null $return_note
 */
class Booking extends Model
{
    public const ORDER = 'order';

    public const BLOCK = 'block';

    public const ACTIVE = 'active';

    public const RELEASED = 'released';

    protected $table = 'commerce_rental_bookings';

    protected $guarded = ['id'];

    protected $casts = [
        'starts_on' => 'date', 'ends_on' => 'date', 'available_from' => 'date', 'picked_up_at' => 'datetime', 'returned_at' => 'datetime',
        'buffer_days' => 'integer', 'unit_id' => 'integer', 'order_id' => 'integer', 'order_item_id' => 'integer',
    ];

    /**
     * A block (staff taking a unit out for some days: a photo shoot, repairs)
     * is free again the day after it ends, without rest days. It is saved only
     * when the unit has nothing else on those days: the unit row is locked
     * first, as checkout locks it, so a block and an order can't both get it.
     * One that keeps its unit and days is saved as it is: a new note never
     * fails because another customer is late.
     */
    protected static function booted(): void
    {
        static::saving(function (Booking $booking): void {
            if ($booking->kind !== self::BLOCK || $booking->status !== self::ACTIVE
                || ($booking->exists && ! $booking->isDirty(['kind', 'status', 'unit_id', 'starts_on', 'ends_on']))) {
                return;
            }
            if ($booking->ends_on->lt($booking->starts_on)) {
                throw ValidationException::withMessages(['ends_on' => __('commerce-rental::rental.block.ends_before')]);
            }
            $booking->buffer_days = 0;
            $booking->available_from = $booking->ends_on->copy()->addDay();
            Unit::query()->whereKey($booking->unit_id)->lockForUpdate()->first();
            $period = new RentalPeriod(CarbonImmutable::instance($booking->starts_on), CarbonImmutable::instance($booking->ends_on), 0);
            $clash = self::query()->where('unit_id', $booking->unit_id)->when($booking->exists, fn ($q) => $q->whereKeyNot($booking->id))
                ->overlapping($period, 0)->orderBy('starts_on')->lockForUpdate()->first(); // with a lock, as Availability::taken()
            if ($clash !== null) {
                throw ValidationException::withMessages(['starts_on' => __('commerce-rental::rental.block.clash', [
                    'from' => $clash->starts_on->translatedFormat('j M'), 'to' => $clash->freeFrom()->subDay()->translatedFormat('j M Y'),
                ])]);
            }
        });
    }

    /**
     * A block is checked and written in one transaction: the unit's lock would
     * be gone before the block is there otherwise. Not tried again here after
     * a deadlock: this model would count as saved already (the panel tries
     * again with a new one, see BlockResource::writeAttempts()).
     *
     * @param  array<string, mixed>  $options
     */
    public function save(array $options = []): bool
    {
        return $this->kind === self::BLOCK ? $this->getConnection()->transaction(fn (): bool => parent::save($options)) : parent::save($options);
    }

    /** The customer's order in a few words: "ORD-1042 · Rina". */
    public function orderLabel(): string
    {
        return implode(' · ', array_filter([$this->order?->displayNumber() ?? '#'.$this->order_id, (string) $this->order?->customer_name]));
    }

    /** What staff see as its status: stage(), or waiting while its unit isn't there yet (see isWaiting()). */
    public function status(): string
    {
        return $this->isWaiting() ? 'waiting' : $this->stage();
    }

    /** Where a customer's rental is: to pick up, out (rented), late (not back after its return day) or returned. */
    public function stage(): string
    {
        return match (true) {
            $this->returned_at !== null => 'returned',
            $this->picked_up_at === null => 'to_pick_up',
            $this->ends_on->lt(today()) => 'late',
            default => 'out',
        };
    }

    /**
     * The first day the unit can go out again. A late rental counts as ending
     * today, so this moves along every day until the unit is back.
     */
    public function freeFrom(): CarbonImmutable
    {
        return $this->stage() === 'late' ? CarbonImmutable::today()->addDays(1 + $this->buffer_days) : CarbonImmutable::instance($this->available_from);
    }

    /**
     * Whether this customer's unit is still with a late one, or not through
     * its rest days before the pickup. Eager load `lateOnUnit` for a list.
     */
    public function isWaiting(): bool
    {
        return $this->kind === self::ORDER && $this->stage() === 'to_pick_up' && $this->ends_on->gte(today())
            && $this->lateOnUnit->contains(fn (Booking $late) => $late->freeFrom()->gt($this->starts_on));
    }

    /** @return HasMany<Booking, $this> the unit's late rentals */
    public function lateOnUnit(): HasMany
    {
        return $this->hasMany(self::class, 'unit_id', 'unit_id')->late();
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class)->withTrashed();
    }

    /** @return BelongsTo<Unit, $this> */
    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class);
    }

    /**
     * Rentals the customer still has after their last day.
     *
     * @param  Builder<Booking>  $query
     */
    public function scopeLate(Builder $query): void
    {
        $query->where('status', self::ACTIVE)->whereNotNull('picked_up_at')->whereNull('returned_at')->whereDate('ends_on', '<', today()->toDateString());
    }

    /**
     * The same bookings as isWaiting(): a late rental's rest days, counted from today, reach their pickup day.
     *
     * @param  Builder<Booking>  $query
     */
    public function scopeWaiting(Builder $query): void
    {
        $query->where('kind', self::ORDER)->whereNull('picked_up_at')->whereNull('returned_at')->whereDate('ends_on', '>=', today()->toDateString())
            ->where(function (Builder $any): void {
                $any->whereIn('id', []);
                foreach (self::query()->late()->distinct()->pluck('buffer_days') as $rest) {
                    $any->orWhere(fn (Builder $q) => $q->whereIn('unit_id', self::query()->late()->where('buffer_days', $rest)->select('unit_id'))
                        ->whereDate('starts_on', '<=', today()->addDays($rest)->toDateString()));
                }
            });
    }

    /**
     * Active bookings that keep a unit from being rented for $period with $buffer rest days after
     * it: an existing booking [s', free'), against the new [s, e + 1 + buffer). As in freeFrom(),
     * free' is today + 1 + its own rest days for a late one, compared here in days from today.
     *
     * @param  Builder<Booking>  $query
     */
    public function scopeOverlapping(Builder $query, RentalPeriod $period, int $buffer): void
    {
        $query->where('status', self::ACTIVE)
            ->whereDate('starts_on', '<', $period->availableFrom($buffer)->toDateString())
            ->where(fn (Builder $q) => $q->whereDate('available_from', '>', $period->start->toDateString())
                ->orWhere(fn (Builder $late) => $late->late()->where('buffer_days', '>=', (int) CarbonImmutable::today()->diffInDays($period->start))));
    }
}
