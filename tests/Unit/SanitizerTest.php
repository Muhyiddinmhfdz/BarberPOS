<?php

use App\Support\Sanitizer;

test('text strips tags, control characters and extra spaces', function () {
    expect(Sanitizer::text("  <script>alert(1)</script>Potong   <b>Rambut</b>\u{200B}\x07 "))->toBe('alert(1)Potong Rambut')
        ->and(Sanitizer::text('   '))->toBeNull()
        ->and(Sanitizer::text(['inject']))->toBeNull()
        ->and(Sanitizer::text(null))->toBeNull();
});

test('multiline keeps line breaks but limits empty lines', function () {
    expect(Sanitizer::multiline("Baris 1  \r\n\r\n\r\n\r\n  <i>Baris</i>   2\t"))->toBe("Baris 1\n\nBaris 2");
});

test('phone keeps digits and converts +62 to 0', function () {
    expect(Sanitizer::phone('+62 812-3456-7890'))->toBe('081234567890')
        ->and(Sanitizer::phone('62812 3456 7890'))->toBe('081234567890')
        ->and(Sanitizer::phone('0271-000000'))->toBe('0271000000')
        ->and(Sanitizer::phone('abc'))->toBeNull();
});

test('integer reads formatted money and keeps negative sign for validation', function () {
    expect(Sanitizer::integer('Rp 35.000'))->toBe(35000)
        ->and(Sanitizer::integer(25000))->toBe(25000)
        ->and(Sanitizer::integer('30 menit'))->toBe(30)
        ->and(Sanitizer::integer('-1'))->toBe(-1)
        ->and(Sanitizer::integer('abc'))->toBeNull()
        ->and(Sanitizer::integer(['1']))->toBeNull();
});

test('decimal accepts comma as separator', function () {
    expect(Sanitizer::decimal('40,5'))->toBe('40.5')
        ->and(Sanitizer::decimal('40 %'))->toBe('40')
        ->and(Sanitizer::decimal(12.5))->toBe('12.5');
});

test('email is lowercased and trimmed', function () {
    expect(Sanitizer::email('  Budi@Mail.COM '))->toBe('budi@mail.com');
});

test('apply only touches listed fields that were sent', function () {
    expect(Sanitizer::apply(['name' => ' <b>A</b> ', 'other' => '<x>'], ['name' => 'text', 'price' => 'integer', 'is_active' => 'boolean']))
        ->toBe(['name' => 'A', 'is_active' => false]);
});

test('digits keeps only numbers and leading zeros', function () {
    expect(Sanitizer::digits(' 0123-456 789 '))->toBe('0123456789')
        ->and(Sanitizer::digits('abc'))->toBeNull()
        ->and(Sanitizer::digits(null))->toBeNull();
});

test('each sanitizes every row of a list and leaves non-lists alone', function () {
    expect(Sanitizer::each([['amount' => 'Rp 5.000', 'x' => 'drop'], 'bad'], ['amount' => 'integer']))
        ->toBe([['amount' => 5000], 'bad'])
        ->and(Sanitizer::each('hack', ['amount' => 'integer']))->toBe('hack')
        ->and(Sanitizer::each(['a' => ['amount' => 1]], ['amount' => 'integer']))->toBe(['a' => ['amount' => 1]]);
});
