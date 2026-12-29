<?php

namespace App\Http\Controllers\Concerns;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * Pembacaan filter DataTable server-side yang aman (whitelist) + helper tanggal outlet.
 * Dipakai halaman daftar non-master (stok, pembelian, kas, laporan).
 */
trait ListsRecords
{
    /** @var list<int> */
    protected array $perPageOptions = [10, 20, 50, 100];

    protected function perPage(Request $request): int
    {
        return in_array((int) $request->query('per_page'), $this->perPageOptions, true) ? (int) $request->query('per_page') : 20;
    }

    protected function searchTerm(Request $request): string
    {
        return mb_substr(trim((string) $request->query('search', '')), 0, 100);
    }

    /** "YYYY-MM-DD" yang valid atau null. */
    protected function dateParam(Request $request, string $key): ?string
    {
        $value = (string) $request->query($key);

        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) && Carbon::hasFormat($value, 'Y-m-d') ? $value : null;
    }

    protected function idParam(Request $request, string $key): ?int
    {
        return ctype_digit((string) $request->query($key)) ? (int) $request->query($key) : null;
    }

    /** @param  list<string>  $allowed */
    protected function choice(Request $request, string $key, array $allowed): ?string
    {
        return in_array($request->query($key), $allowed, true) ? $request->query($key) : null;
    }

    /**
     * @param  list<string>  $sortable
     * @return array{0: string, 1: string}
     */
    protected function sorting(Request $request, array $sortable, string $default, string $defaultDirection = 'desc'): array
    {
        $sort = in_array($request->query('sort'), $sortable, true) ? $request->query('sort') : $default;
        $direction = $request->has('sort')
            ? ($request->query('direction') === 'asc' ? 'asc' : 'desc')
            : $defaultDirection;

        return [$sort, $direction];
    }

    /** Awal hari (zona waktu outlet) untuk tanggal "YYYY-MM-DD". */
    protected function localDay(string $ymd): Carbon
    {
        return Carbon::createFromFormat('Y-m-d', $ymd, config('pos.timezone'))->startOfDay();
    }

    /** Batasi kolom timestamp (UTC) ke rentang tanggal lokal [from, to]. */
    protected function whereLocalDates(Builder $query, string $column, ?string $from, ?string $to): Builder
    {
        return $query
            ->when($from, fn (Builder $q) => $q->where($column, '>=', $this->localDay($from)->utc()))
            ->when($to, fn (Builder $q) => $q->where($column, '<', $this->localDay($to)->addDay()->utc()));
    }

    protected function paginate(Builder $query, int $perPage, callable $row): LengthAwarePaginator
    {
        return $query->paginate($perPage)->onEachSide(1)->withQueryString()->through($row);
    }

    protected function rupiah(int|float $value): string
    {
        return 'Rp '.number_format((int) round($value), 0, ',', '.');
    }

    protected function periodLabel(?string $from, ?string $to): string
    {
        $fmt = fn (string $d) => Carbon::parse($d)->locale('id')->translatedFormat('j F Y');

        return match (true) {
            $from && $to && $from === $to => $fmt($from),
            $from && $to => $fmt($from).' – '.$fmt($to),
            (bool) $from => 'Sejak '.$fmt($from),
            (bool) $to => 'Sampai '.$fmt($to),
            default => 'Semua waktu',
        };
    }
}
