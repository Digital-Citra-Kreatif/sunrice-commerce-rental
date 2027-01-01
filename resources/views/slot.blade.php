{{-- The selected rental variant in Commerce's buying block. --}}
@php($form = \Sunrice\CommerceRental\BookingForm::forProduct($product->product, $default->id))
@if ($form && $form->locations)
    @include('commerce-rental::booking', ['form' => $form])
@else
    <p role="status">{{ __('commerce-rental::rental.form.not_rentable') }}</p>
@endif
