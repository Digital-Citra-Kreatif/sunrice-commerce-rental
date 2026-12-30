# Changelog

## 0.2.0 (2026-12-30)

**Before you update**, mark every rental that came back as Returned (Rentals → Bookings).

Your `composer.json` needs `^0.2`: `^0.1` stays on 0.1. After updating, run `php artisan migrate` (Commerce and
Multi-Locations can have migrations; Rental has none) and `php artisan sunrice:assets`.

- Require Commerce `^0.6.149` and Multi-Locations `^0.2`. Upgrade the three packages
  together and register Account before Commerce, then Multi-Locations and Rental.
  Checkouts use the signed-in shopper’s account.

### Late rentals keep their unit

- A unit that is late and not back yet can't be booked for today, or for its rest days right after
  today. Later dates stay open. This moves along every day until the unit is back, in the date
  picker, the catalog filter, the cart and checkout, and when staff change dates or block days.
  Stored dates don't change, and there is nothing to run or schedule.
- Mark every rental that came back as Returned (Rentals → Bookings). One that is still marked as
  picked up after its last day now keeps its unit.
- A later booking of a late unit is never changed. While its pickup day is too soon for that unit,
  its status in Bookings and the Calendar is Waiting for unit instead of To pick up. Change dates
  with the same days gives the customer another unit, when one is free.
- The calendar shows the rest days after today for a late rental.
- A unit can't move to another location while a late customer has it.
- Blocked dates that keep their unit and days can always be saved, also when a rental now overlaps
  them.

### Two people, one unit, the same moment

- On MySQL and MariaDB, two people who wanted the same unit at the same moment could both get it:
  two checkouts, or a checkout while staff changed dates, blocked days or moved the unit. Now the
  first one gets it. The other gets another free unit, or hears that it is taken.

### Rentals → Calendar

- The arrows land on the right day in every time zone. East of UTC they were a day early.
- 14 and 28 days share the width of the screen. When a screen is too narrow for them, the days
  scroll inside the calendar and the unit names stay in view.
- On phones and tablets it is a list: each unit with its rentals, blocked dates and rest days.
- A rental is one link with its order, customer and status, also when it began before the days
  shown. Screen readers hear its dates and unit too, and the arrows and the search have names.
- A rental that isn't back yet stays on the calendar as Late through today. It used to turn into
  rest days and then disappear.
- It uses the panel's controls, status colours and dark mode, says which dates it shows, and is
  in Indonesian when the panel is.
- Requires Admin `^0.8.31`. The calendar now has a stylesheet: run `php artisan sunrice:assets`
  after updating.

## 0.1.0 (2026-11-21)

Needs Sunrice Commerce 0.4 (`sunrice/commerce` `^0.4`) and Sunrice Commerce Multi-locations 0.1
(`sunrice/commerce-multi-locations` `^0.1`), both from Packagist.

### Changed: branches are now the store's locations

Rental branches move to `sunrice/commerce-multi-locations`: the places dresses are picked up at are
the store's locations (Locations → Locations), which also hold stock of products for sale, ship
deliveries and offer pickup.

- Requires `sunrice/commerce-multi-locations`. Add its plugin before this one:
  `->plugin(MultiLocationsPlugin::make())->plugin(RentalPlugin::make())`.
- `php artisan migrate` turns each branch into the location with its code (made as a pickup point,
  keeping its id when free), points units and moves at it, and drops `commerce_rental_branches`.
  Rental lines in carts and orders keep working.
- The storefront, emails and rental screens say "location" ("lokasi"). Set
  `commerce-rental.location_term` to keep another word, e.g. `['id' => 'cabang', 'en' => 'branch']`.
- Rentals → Branches is gone (use Locations → Locations); permissions `rental.branches.*` go with it,
  give staff `locations.locations.*` instead.
- A delivery of dresses from two locations is refused by the locations package (its
  `errors.one_location` message); couriers quote from the location (its address, postal code, map
  point and phone).
- Names: `Unit::location()`, `location_id`, `RentalPeriod::$locationId`, `Availability::atLocations()`,
  `BookingForm::$locations`, the view `commerce-rental::order-locations`. Still accepted: cart lines
  with `rental.branch`, the form field and query parameter `branch`, `?rent_branch=`, a `branch`
  column in unit imports, and `$form->branches` / the availability JSON's `branches` for themes.
