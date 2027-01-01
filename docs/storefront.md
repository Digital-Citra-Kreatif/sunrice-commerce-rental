# Product pages

Use `<x-commerce::product :entry="$entry" />` once on the product page. On products with rental units,
each variant links to its own `?variant=` selection. Following a link loads the price, options and form
together, even when JavaScript is off. A sale variant keeps Commerce’s quantity and cart controls.
A variant with units requires dates, even if every unit is inactive. Without an active unit at an active
location, the shopper sees a message that the item is unavailable for rent.

Rental composes Commerce’s `partials.buy`, `partials.variant-picker` and `partials.stock`, including
published copies with the same names. The booking form takes the place of the ordinary stock line.
If a theme previously relied on the `product.before_add_to_cart` slot alone, use the product component
or render the booking form explicitly. A custom layout can pass the selected variant ID as the second
argument to `BookingForm::forProduct($product, $variantId)`. Check `Availability::isRental($variant)`
before offering a sale. A missing booking form can mean that a rental is unavailable.

The standalone `<x-commerce-rental::booking :product="$product" />` still lists all active rental
choices. Avoid adding it alongside the product component, which already includes the selected rental.
