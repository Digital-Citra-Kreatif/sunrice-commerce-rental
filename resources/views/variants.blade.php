<div class="commerce-picker">
    <strong>{{ collect($product->options)->pluck('name')->implode(' · ') }}</strong>
    <div>
        @foreach ($product->variants as $row)
            <a href="{{ url()->query($product->url() ?? request()->url(), ['variant' => $row['uid']]) }}"
               class="commerce-button commerce-button--{{ $row['id'] === $default?->id ? 'primary' : 'secondary' }}"
               @if ($row['id'] === $default?->id) aria-current="page" @endif>
                {{ $row['title'] }} · {{ $rentalVariants->contains($row['id']) ? __('commerce-rental::rental.form.rent') : __('commerce-rental::rental.form.buy') }}
            </a>
        @endforeach
    </div>
</div>
