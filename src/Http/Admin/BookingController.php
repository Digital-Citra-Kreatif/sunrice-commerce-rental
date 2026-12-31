<?php

declare(strict_types=1);

namespace Sunrice\CommerceRental\Http\Admin;

use Illuminate\Contracts\Auth\Access\Authorizable;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Sunrice\Commerce\Analytics\ProductTitles;
use Sunrice\CommerceRental\Admin\BookingResource;
use Sunrice\CommerceRental\Models\Booking;
use Sunrice\CommerceRental\Wording;

/**
 * Rentals → Bookings → one booking: what it is, to read, with what staff can
 * do next. The buttons run the actions of BookingResource, as its list does.
 */
class BookingController
{
    public function __invoke(Request $request, string $record): Response
    {
        /** @var Booking $booking */
        $booking = BookingResource::query()->with('unit.variant')->findOrFail($record);
        $user = $request->user();
        $can = fn (string $permission): bool => $user instanceof Authorizable && $user->can($permission);
        $variant = $booking->unit?->variant;
        $product = $variant !== null ? (ProductTitles::for([(int) $variant->product_id])[(int) $variant->product_id]['title'] ?? '') : '';

        return Inertia::render('Rental/Booking', [
            'booking' => [
                'id' => $booking->id,
                'title' => BookingResource::title($booking),
                'status' => $booking->status(),
                'order' => $booking->order?->displayNumber() ?? '#'.$booking->order_id,
                'orderHref' => $booking->order !== null && $can('commerce.orders.view') ? route('sunrice.admin.commerce.orders.show', $booking->order_id, false) : null,
                'customer' => $booking->order?->customer_name,
                'unit' => $booking->unit->code ?? '',
                'unitHref' => $booking->unit !== null && $can('rental.units.update') ? route('sunrice.admin.rental.units.edit', $booking->unit_id, false) : null,
                'item' => implode(' · ', array_filter([$product, (string) $variant?->title])),
                'location' => $booking->unit->location->name ?? '',
                'start' => $booking->starts_on->toDateString(),
                'end' => $booking->ends_on->toDateString(),
                'pickedUpAt' => $booking->picked_up_at?->toIso8601String(),
                'returnedAt' => $booking->returned_at?->toIso8601String(),
                'condition' => $booking->return_condition,
                'note' => $booking->return_note,
            ],
            'locationLabel' => Str::ucfirst(Wording::location()),
            'stages' => BookingResource::STAGES,
            'returnConditions' => BookingResource::RETURN_CONDITIONS,
            'canUpdate' => $user instanceof Authorizable && BookingResource::mayUpdate($user),
        ]);
    }
}
