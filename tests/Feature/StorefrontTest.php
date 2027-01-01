<?php

declare(strict_types=1);

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\MessageBag;
use Illuminate\Support\ViewErrorBag;
use Sunrice\Commerce\Cart\Models\Cart;
use Sunrice\Commerce\Cart\Models\CartItem;
use Sunrice\Commerce\Catalog\Models\Variant;
use Sunrice\Commerce\Catalog\ProductQuery;
use Sunrice\CommerceRental\Models\Booking;
use Sunrice\CommerceRental\Models\Unit;
use Sunrice\CommerceRental\Wording;

beforeEach(function () {
    $this->variant = rentalStore(jakartaUnits: 1);
    $this->jkt = location('JKT');
});

function addRental(array $input)
{
    return test()->from('/products/gaun-merah')->post('/rental/cart', $input);
}

it('shows the booking form on a rental product page', function () {
    $this->get('/products/gaun-merah')->assertOk()
        ->assertSee('data-commerce-rental', false)
        ->assertSee(__('commerce-rental::rental.form.title'))
        ->assertSee('Jakarta')
        ->assertDontSee('<option value="'.location('BDG')->id.'"', false); // Bandung has no unit of it
});

it('renders the booking form as a component for themes', function () {
    $html = Blade::render('<x-commerce-rental::booking :entry="$entry" />', ['entry' => $this->variant->product->entry()]);

    expect($html)->toContain('data-commerce-rental')->toContain('name="start"');
});

it('adds a rental to the cart with its dates and location, shown under the line', function () {
    $p = period(5);

    addRental(['variant' => $this->variant->id, 'location' => $this->jkt->id, 'start' => $p->start->toDateString(), 'end' => $p->end->toDateString()])
        ->assertRedirect('/products/gaun-merah')->assertSessionHas('commerce.success');

    $item = CartItem::query()->sole();
    expect($item->meta)->toBe($p->toMeta());

    $cart = Cart::query()->sole();
    $this->withCookie('commerce_cart', $cart->token)->get('/cart')->assertOk()
        ->assertSee('Lokasi Jakarta')->assertSee('3 hari')->assertSee('450.000');
});

it('puts the same dress on other dates on its own line', function () {
    foreach ([period(5), period(20)] as $p) {
        addRental(['variant' => $this->variant->id, 'location' => $this->jkt->id, 'start' => $p->start->toDateString(), 'end' => $p->end->toDateString()]);
        $this->withCookie('commerce_cart', Cart::query()->value('token'));
    }

    expect(CartItem::query()->count())->toBe(2);
});

it('refuses dates that are taken or out of the limits', function () {
    $taken = period(5);
    Booking::query()->create(['unit_id' => Unit::query()->value('id'), 'kind' => Booking::BLOCK, 'starts_on' => $taken->start, 'ends_on' => $taken->end, 'status' => Booking::ACTIVE]);

    addRental(['variant' => $this->variant->id, 'location' => $this->jkt->id, 'start' => $taken->start->toDateString(), 'end' => $taken->end->toDateString()])
        ->assertSessionHas('commerce.error', Wording::trans('commerce-rental::rental.errors.unavailable'));
    addRental(['variant' => $this->variant->id, 'location' => $this->jkt->id, 'start' => now()->subDay()->toDateString(), 'end' => now()->toDateString()])
        ->assertSessionHas('commerce.error', __('commerce-rental::rental.errors.past'));
    addRental(['variant' => $this->variant->id, 'location' => location('BDG')->id, 'start' => period(30)->start->toDateString(), 'end' => period(30)->end->toDateString()])
        ->assertSessionHas('commerce.error', Wording::trans('commerce-rental::rental.errors.unavailable'));

    expect(CartItem::query()->count())->toBe(0);
});

it('answers what is free at each location, and on each day of a month', function () {
    $p = period(5);
    $this->getJson("/rental/availability?variant={$this->variant->id}&start={$p->start->toDateString()}&end={$p->end->toDateString()}")
        ->assertOk()->assertJson(['days' => 3, 'price' => 450000, 'message' => null, 'locations' => [['id' => $this->jkt->id, 'name' => 'Jakarta', 'available' => 1]]]);

    placeRental(rentalCart($this->variant, $p));
    $this->getJson("/rental/availability?variant={$this->variant->id}&start={$p->start->toDateString()}&end={$p->end->toDateString()}")
        ->assertJson(['locations' => [['available' => 0]], 'branches' => [['available' => 0]]]); // branches: for themes from before locations

    $month = $p->start->format('Y-m');
    $days = $this->getJson("/rental/availability?variant={$this->variant->id}&branch={$this->jkt->id}&month={$month}")->assertOk()->json('days');
    expect($days[$p->start->toDateString()])->toBe(0);
    // Free again after the return and the 2 rest days.
    $free = $p->end->addDays(3)->toDateString();
    if (isset($days[$free])) {
        expect($days[$free])->toBe(1);
    }
});

it('shows the rental on the order page', function () {
    $order = placeRental(rentalCart($this->variant, period(5)));

    $this->get($order->url())->assertOk()->assertSee('Lokasi Jakarta')
        ->assertSee('https://wa.me/6281100000001', false)->assertSee(Wording::trans('commerce-rental::rental.order.whatsapp'));
    expect($order->items->sole()->details()[0])->toContain('3 hari');
});

it('filters the catalog to dresses free on some days, at a location', function () {
    publishDress('Gaun Biru', [['id' => 'gb-s', 'sku' => 'GB-S', 'price' => 100000, 'track_stock' => false]]);
    $blue = Variant::query()->where('sku', 'GB-S')->firstOrFail();
    Unit::query()->create(['variant_id' => $blue->id, 'location_id' => location('BDG')->id, 'code' => 'BDG-GB-0001']);
    placeRental(rentalCart($this->variant, period(5)));
    $count = fn (array $q) => ProductQuery::fromRequest(Request::create('/products', 'GET', $q))->count();
    $p = period(5);

    expect($count([]))->toBe(2)
        ->and($count(['rent_from' => $p->start->toDateString(), 'rent_to' => $p->end->toDateString()]))->toBe(1) // the red one is taken
        ->and($count(['rent_from' => period(30)->start->toDateString(), 'rent_to' => period(30)->end->toDateString()]))->toBe(2)
        ->and($count(['rent_from' => period(30)->start->toDateString(), 'rent_to' => period(30)->end->toDateString(), 'rent_branch' => $this->jkt->id]))->toBe(1)
        ->and($count(['rent_from' => 'nonsense']))->toBe(2);
});

it('only offers dates for a rental and no purchase when its units are inactive', function () {
    $this->get('/products/gaun-merah')->assertOk()->assertSee('data-commerce-rental', false)->assertDontSee('data-commerce-add ', false);

    Unit::query()->update(['active' => false]);
    $this->get('/products/gaun-merah')->assertOk()->assertDontSee('data-commerce-rental', false)
        ->assertDontSee('data-commerce-add ', false)->assertDontSee('data-commerce-stock ', false)->assertSee(__('commerce-rental::rental.form.not_rentable'));
});

function mixedDress(): array
{
    publishDress('Gaun Biru', [
        ['id' => 'sale', 'sku' => 'SALE', 'price' => 350000, 'track_stock' => false, 'options' => ['size' => 's']],
        ['id' => 'rent', 'sku' => 'RENT', 'price' => 100000, 'track_stock' => false, 'options' => ['size' => 'm']],
        ['id' => 'off', 'sku' => 'OFF', 'price' => 100000, 'track_stock' => false, 'options' => ['size' => 'l']],
    ], [['id' => 'size', 'name' => 'Ukuran', 'values' => [['id' => 's', 'label' => 'S'], ['id' => 'm', 'label' => 'M'], ['id' => 'l', 'label' => 'L']]]]);
    $ids = Variant::query()->pluck('id', 'sku');
    foreach (['RENT', 'OFF'] as $sku) {
        Unit::query()->create(['variant_id' => $ids[$sku], 'location_id' => location('JKT')->id, 'code' => $sku, 'active' => $sku === 'RENT']);
    }

    return $ids->all();
}

it('books the rental variant restored after a validation error', function () {
    $ids = mixedDress();
    $this->withSession([
        '_old_input' => ['variant' => $ids['RENT']],
        'errors' => (new ViewErrorBag)->put('default', new MessageBag(['variant' => ['Invalid']])),
    ])->get('/products/gaun-biru?variant=sale')->assertOk()
        ->assertDontSee('data-commerce-add ', false)->assertSee('value="'.$ids['RENT'].'" data-rental-variant', false);

    $dates = period(5);
    addRental(['variant' => $ids['RENT'], 'location' => $this->jkt->id, 'start' => $dates->start->toDateString(), 'end' => $dates->end->toDateString()])
        ->assertSessionHas('commerce.success');
    $line = CartItem::query()->sole();
    expect($line->variant_id)->toBe($ids['RENT'])->and($line->meta)->toBe($dates->toMeta());
});

it('follows the selected variant from sale to rental and back', function () {
    $ids = mixedDress();
    $url = '/products/gaun-biru';
    $this->get($url)->assertOk()->assertSee('data-commerce-add ', false)->assertDontSee('data-commerce-rental', false)
        ->assertSee('?variant=rent', false)->assertDontSee('name="options[', false);
    $this->get($url.'?variant=rent')->assertOk()->assertDontSee('data-commerce-add ', false)
        ->assertSee('value="'.$ids['RENT'].'" data-rental-variant', false)->assertSee('?variant=sale', false);
    $this->get($url.'?variant=off')->assertOk()->assertDontSee('data-commerce-add ', false)
        ->assertDontSee('data-commerce-rental', false)->assertSee(__('commerce-rental::rental.form.not_rentable'));
    $this->get($url.'?variant=sale')->assertOk()->assertSee('value="'.$ids['SALE'].'" data-commerce-variant', false)
        ->assertDontSee('data-commerce-rental', false);

    $this->post('/cart/items', ['variant' => $ids['SALE'], 'quantity' => 1])->assertSessionHasNoErrors();
    $cart = Cart::query()->sole();
    $this->withCookie('commerce_cart', $cart->token);
    expect(placeRental($cart)->items->sole()->variant_id)->toBe($ids['SALE']);
});

it('keeps the ordinary cart for products without units', function () {
    publishDress('Topi', [['id' => 'hat', 'sku' => 'HAT', 'price' => 50000, 'track_stock' => false]]);
    $this->get('/products/topi')->assertOk()->assertSee('data-commerce-add ', false)
        ->assertDontSee('data-commerce-rental', false);

    $hat = Variant::query()->where('sku', 'HAT')->firstOrFail();
    $this->post('/cart/items', ['variant' => $hat->id, 'quantity' => 1])->assertSessionHasNoErrors();
    $cart = Cart::query()->sole();
    $this->withCookie('commerce_cart', $cart->token);
    expect(placeRental($cart)->subtotal)->toBe(50000);
});
