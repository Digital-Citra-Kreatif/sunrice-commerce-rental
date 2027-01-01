<?php

declare(strict_types=1);

namespace Sunrice\CommerceRental;

use Illuminate\View\View;
use Sunrice\Commerce\Catalog\Models\Variant;
use Sunrice\Commerce\Catalog\ProductView;
use Sunrice\CommerceRental\Models\Unit;

/** Adapt the buying block only, leaving catalog prices and inventory intact. */
final class RentalProductView
{
    public function compose(View $view): void
    {
        $product = $view->getData()['product'] ?? null;
        if (! $product instanceof ProductView || ! $product->product->exists || ! commerce_feature('rental')) {
            return;
        }

        // Inactive units still require dates at checkout.
        $ids = Unit::query()->whereIn('variant_id', $product->product->variants->where('active', true)->pluck('id'))
            ->distinct()->pluck('variant_id');
        if ($ids->isEmpty()) {
            return;
        }

        $view->with('rentalVariants', $ids);
        if ($product->cta['type'] === 'cart' && $ids->contains(self::selected($product)?->id)) {
            $view->with('product', $product->with(cta: [...$product->cta, 'type' => 'rental', 'url' => null]));
        }
    }

    /** Commerce posts the picker's options even without JS. Links keep them out of a sale form. */
    public function picker(View $view): void
    {
        if (isset($view->getData()['rentalVariants'])) {
            $view->setPath(view('commerce-rental::variants')->getPath());
        }
    }

    /** A rental's availability depends on dates and location, not the ordinary stock line. */
    public function stock(View $view): void
    {
        $data = $view->getData();
        if (isset($data['rentalVariants'], $data['default']) && $data['rentalVariants']->contains($data['default']->id)) {
            $view->setPath(view('commerce-rental::slot')->getPath());
        }
    }

    /** Match Commerce's selection when it restores a form after a validation error. */
    private static function selected(ProductView $product): ?Variant
    {
        if ($product->isVariable() && session('errors')?->hasAny(['variant', 'email'])) {
            return $product->product->variants->first(fn (Variant $v) => $v->active && $v->id === (int) old('variant')) ?? $product->defaultVariant();
        }

        return $product->defaultVariant();
    }
}
