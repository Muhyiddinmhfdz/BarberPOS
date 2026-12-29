@php($rupiah = fn (int $value) => 'Rp '.number_format($value, 0, ',', '.'))
<!DOCTYPE html>
<html lang="id">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="robots" content="noindex, nofollow">
        <title>{{ $receipt ? 'Struk '.$receipt['outlet']['name'] : 'Struk tidak ditemukan' }}</title>
        @if ($receipt)
            <meta property="og:title" content="Struk {{ $receipt['outlet']['name'] }}">
            <meta property="og:description" content="{{ $receipt['paid_at_local'] }}">
        @endif
        <style>
            * { box-sizing: border-box; margin: 0; }
            body { background: #f1f5f9; color: #0f172a; font: 15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; padding: 24px 16px; }
            main { max-width: 420px; margin: 0 auto; background: #fff; border-radius: 16px; padding: 24px 20px; box-shadow: 0 1px 3px rgb(15 23 42 / .12); overflow-wrap: anywhere; }
            header { text-align: center; }
            header img { max-width: 160px; max-height: 80px; margin-bottom: 12px; }
            h1 { font-size: 20px; line-height: 1.3; }
            .muted { color: #64748b; font-size: 13px; }
            .pre { white-space: pre-line; }
            .void { margin-top: 16px; padding: 10px; border-radius: 10px; background: #fef2f2; color: #b91c1c; text-align: center; font-weight: 700; }
            section { border-top: 1px solid #e2e8f0; margin-top: 16px; padding-top: 16px; }
            .row { display: flex; justify-content: space-between; gap: 16px; }
            .row > :last-child { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
            .row.wrap > :last-child { white-space: normal; }
            .item + .item { margin-top: 12px; }
            .item b { font-weight: 600; }
            .total { margin-top: 8px; font-size: 20px; font-weight: 700; }
            footer { text-align: center; }
            button { display: block; margin: 16px auto 0; padding: 12px 20px; border: 1px solid #cbd5e1; border-radius: 10px; background: #fff; color: #334155; font: inherit; font-weight: 600; cursor: pointer; }
            @media print {
                body { background: #fff; padding: 0; }
                main { box-shadow: none; }
                button { display: none; }
            }
        </style>
    </head>
    <body>
        @if (! $receipt)
            <main>
                <header>
                    <h1>Struk tidak ditemukan</h1>
                    <p class="muted">Periksa lagi link-nya, atau minta outlet mengirim ulang struk Anda.</p>
                </header>
            </main>
        @else
            <main>
                <header>
                    @if ($receipt['outlet']['logo_url'])
                        <img src="{{ $receipt['outlet']['logo_url'] }}" alt="">
                    @endif
                    <h1>{{ $receipt['outlet']['name'] }}</h1>
                    @if ($receipt['outlet']['header'])<p>{{ $receipt['outlet']['header'] }}</p>@endif
                    @if ($receipt['outlet']['address'])<p class="muted pre">{{ $receipt['outlet']['address'] }}</p>@endif
                    @if ($receipt['outlet']['phone'])<p class="muted">Telp. {{ $receipt['outlet']['phone'] }}</p>@endif
                </header>

                @if ($receipt['voided'])
                    <p class="void">BATAL: transaksi ini sudah dibatalkan</p>
                @endif

                <section class="muted">
                    <div class="row wrap"><span>No</span><span>{{ $receipt['number'] }}</span></div>
                    <div class="row"><span>Waktu</span><span>{{ $receipt['paid_at_local'] }}</span></div>
                    @if ($receipt['cashier'])<div class="row wrap"><span>Kasir</span><span>{{ $receipt['cashier'] }}</span></div>@endif
                    @if ($receipt['customer'])<div class="row wrap"><span>Pelanggan</span><span>{{ $receipt['customer'] }}</span></div>@endif
                </section>

                <section>
                    @foreach ($receipt['items'] as $item)
                        <div class="item">
                            <div class="row"><b>{{ $item['name'] }}</b><span>{{ $rupiah($item['subtotal']) }}</span></div>
                            <p class="muted">{{ $item['quantity'] }} × {{ $rupiah($item['price']) }}@if ($item['barber']) · Kapster {{ $item['barber'] }}@endif</p>
                            @if ($item['discount_amount'] > 0)
                                <div class="row muted"><span>{{ $item['discount_name'] ?? 'Diskon' }}</span><span>− {{ $rupiah($item['discount_amount']) }}</span></div>
                            @endif
                        </div>
                    @endforeach
                </section>

                <section>
                    @if ($receipt['subtotal'] !== $receipt['total'])
                        <div class="row"><span>Subtotal</span><span>{{ $rupiah($receipt['subtotal']) }}</span></div>
                    @endif
                    @if ($receipt['item_discount'] > 0)
                        <div class="row"><span>Diskon item</span><span>− {{ $rupiah($receipt['item_discount']) }}</span></div>
                    @endif
                    @if ($receipt['discount_amount'] > 0)
                        <div class="row"><span>{{ $receipt['discount_name'] ?? 'Diskon' }}</span><span>− {{ $rupiah($receipt['discount_amount']) }}</span></div>
                    @endif
                    <div class="row total"><span>Total</span><span>{{ $rupiah($receipt['total']) }}</span></div>
                </section>

                <section class="muted">
                    @foreach ($receipt['payments'] as $payment)
                        <div class="row"><span>{{ $payment['name'] }}</span><span>{{ $rupiah($payment['amount']) }}</span></div>
                    @endforeach
                    @if ($receipt['change_amount'] > 0)
                        <div class="row"><span>Kembalian</span><span>{{ $rupiah($receipt['change_amount']) }}</span></div>
                    @endif
                </section>

                @if ($receipt['footer'])
                    <section><footer class="pre">{{ $receipt['footer'] }}</footer></section>
                @endif
            </main>
            <button type="button" onclick="window.print()">Simpan PDF / cetak</button>
        @endif
    </body>
</html>
