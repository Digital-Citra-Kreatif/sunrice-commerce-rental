<?php

declare(strict_types=1);

namespace Sunrice\CommerceRental;

use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * What rental locations are called: config commerce-rental.location_term
 * (a word, or one per language), else "location" in the language's words.
 * Strings take it as :location (or :Location, capitalised).
 */
final class Wording
{
    /** The word in the current language (or $locale's), lowercase: "location", "cabang". */
    public static function location(?string $locale = null): string
    {
        $locale ??= app()->getLocale();
        $term = config('commerce-rental.location_term');
        if (is_array($term)) {
            $term = $term[$locale] ?? $term[config('app.fallback_locale', 'en')] ?? null;
        }

        return is_string($term) && trim($term) !== '' ? trim($term) : (string) __('commerce-rental::rental.term', [], $locale);
    }

    /**
     * As a label of the rental screens: "Location", "Branch". In English, as
     * all their labels: the panel says it in the reader's language (a JSON
     * translation) after its lists are put together.
     */
    public static function label(): string
    {
        return Str::ucfirst(self::location('en'));
    }

    /** A stored day as staff read it: "29 Dec 2026", "29 Des 2026". */
    public static function day(?string $date): string
    {
        return $date === null ? '' : Carbon::parse($date)->translatedFormat('j M Y');
    }

    /** The first and last day in the current language: "29 Dec – 2 Jan 2027". */
    public static function days(CarbonInterface $from, CarbonInterface $to): string
    {
        return $from->translatedFormat('j M').' – '.$to->translatedFormat('j M Y');
    }

    /**
     * A rental string with the word filled in.
     *
     * @param  array<string, mixed>  $replace
     */
    public static function trans(string $key, array $replace = []): string
    {
        return (string) __($key, ['location' => self::location(), ...$replace]);
    }

    /** @param  array<string, mixed>  $replace */
    public static function choice(string $key, int $count, array $replace = []): string
    {
        return trans_choice($key, $count, ['location' => self::location(), ...$replace]);
    }
}
