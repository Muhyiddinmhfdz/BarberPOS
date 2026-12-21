<?php

use App\Enums\OutletRole;
use App\Models\Attendance;
use App\Models\Barber;
use App\Models\BarberFace;
use App\Models\Outlet;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/** Vektor wajah palsu: orang berbeda = acak berbeda; orang sama = vektor dasar + sedikit noise. */
function faceVector(int $seed, float $noise = 0.0): array
{
    mt_srand($seed);
    $base = array_map(fn () => mt_rand(-300, 300) / 1000, range(1, 128));
    mt_srand();

    return array_map(fn ($v) => round($v + (mt_rand(-1000, 1000) / 1000) * $noise, 5), $base);
}

function jpegDataUrl(): string
{
    $img = imagecreatetruecolor(32, 32);
    ob_start();
    imagejpeg($img);

    return 'data:image/jpeg;base64,'.base64_encode(ob_get_clean());
}

beforeEach(function () {
    Storage::fake('local');
    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner, attributes: ['settings' => ['attendance_lat' => -7.5666, 'attendance_lng' => 110.8166, 'attendance_radius' => 100]]);
    $this->cashier = User::factory()->create();
    $this->outlet->users()->attach($this->cashier, ['role' => OutletRole::Cashier->value, 'is_active' => true]);
    $this->as = fn (?User $user = null) => actingInOutlet($user ?? $this->owner, $this->outlet);

    $this->budi = Barber::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Budi', 'is_active' => true]);
    $this->andi = Barber::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Andi', 'is_active' => true]);

    $this->enroll = fn (Barber $b, int $seed, array $extra = []) => ($this->as)()->postJson(route('barbers.face.store', $b), [
        'descriptors' => [faceVector($seed, 0.01), faceVector($seed, 0.01), faceVector($seed, 0.01)], 'consent' => true, ...$extra,
    ]);
    $this->scan = fn (string $mode, array $descriptor, array $extra = [], ?User $user = null) => ($this->as)($user ?? $this->cashier)->postJson(route('attendance.scan'), [
        'mode' => $mode, 'descriptor' => $descriptor, 'photo' => jpegDataUrl(),
        'latitude' => -7.5667, 'longitude' => 110.8167, 'accuracy' => 15, ...$extra,
    ]);
});

test('enrolling a face needs consent and at least 3 samples; barbers list shows it', function () {
    ($this->enroll)($this->budi, 1, ['consent' => false])->assertUnprocessable()->assertJsonValidationErrors('consent');
    ($this->as)()->postJson(route('barbers.face.store', $this->budi), ['descriptors' => [faceVector(1)], 'consent' => true])
        ->assertUnprocessable()->assertJsonValidationErrors('descriptors');
    ($this->as)()->postJson(route('barbers.face.store', $this->budi), ['descriptors' => [[1, 2], [3], [4]], 'consent' => true])
        ->assertUnprocessable();

    ($this->enroll)($this->budi, 1)->assertOk()->assertJsonPath('data.face_samples', 3);
    ($this->enroll)($this->budi, 1)->assertOk(); // daftar ulang mengganti sampel lama
    expect(BarberFace::withoutGlobalScopes()->where('barber_id', $this->budi->id)->count())->toBe(3)
        ->and(BarberFace::withoutGlobalScopes()->first()->consent_at)->not->toBeNull();

    ($this->as)()->get(route('barbers.index'))->assertInertia(fn ($p) => $p
        ->where('items.data', fn ($rows) => collect($rows)->firstWhere('name', 'Budi')['face_samples'] === 3 && collect($rows)->firstWhere('name', 'Andi')['face_samples'] === 0));

    ($this->as)()->deleteJson(route('barbers.face.destroy', $this->budi))->assertOk();
    expect(BarberFace::withoutGlobalScopes()->count())->toBe(0);
});

test('kiosk: check in, duplicate check in, check out, duplicate check out', function () {
    ($this->enroll)($this->budi, 1)->assertOk();
    ($this->enroll)($this->andi, 2)->assertOk();

    ($this->scan)('out', faceVector(1, 0.01))->assertStatus(409)->assertJsonPath('message', 'Budi belum absen masuk hari ini.');

    ($this->scan)('in', faceVector(1, 0.01))->assertCreated()->assertJsonPath('data.barber', 'Budi')->assertJsonPath('data.mode', 'in')
        ->assertJsonCount(1, 'today');
    $a = Attendance::withoutGlobalScopes()->sole();
    expect($a->barber_id)->toBe($this->budi->id)
        ->and($a->check_in_distance)->toBeLessThan(30)
        ->and($a->check_in_by)->toBe($this->cashier->id)
        ->and($a->work_date->toDateString())->toBe(now(config('pos.timezone'))->toDateString());
    Storage::disk('local')->assertExists($a->check_in_photo);

    ($this->scan)('in', faceVector(1, 0.01))->assertStatus(409)->assertJsonPath('message', fn ($m) => str_contains($m, 'sudah absen masuk'));
    expect(Storage::disk('local')->allFiles())->toHaveCount(1); // foto scan yang ditolak tidak disimpan

    $this->travel(8)->hours();
    ($this->scan)('out', faceVector(1, 0.01))->assertOk()->assertJsonPath('data.mode', 'out')->assertJsonPath('data.minutes', 480);
    ($this->scan)('out', faceVector(1, 0.01))->assertStatus(409)->assertJsonPath('message', fn ($m) => str_contains($m, 'sudah absen pulang'));

    // Andi tetap terpisah.
    ($this->scan)('in', faceVector(2, 0.01))->assertCreated()->assertJsonPath('data.barber', 'Andi');
});

test('night shift can check out the next day', function () {
    ($this->enroll)($this->budi, 1)->assertOk();
    $this->travelTo(now(config('pos.timezone'))->setTime(21, 0)->utc());
    ($this->scan)('in', faceVector(1, 0.01))->assertCreated();
    $this->travel(5)->hours();
    ($this->scan)('out', faceVector(1, 0.01))->assertOk()->assertJsonPath('data.minutes', 300);
    expect(Attendance::withoutGlobalScopes()->count())->toBe(1);
});

test('unknown, ambiguous or inactive faces are rejected', function () {
    ($this->scan)('in', faceVector(1))->assertUnprocessable()->assertJsonPath('errors.face.0', fn ($m) => str_contains($m, 'Belum ada wajah'));

    ($this->enroll)($this->budi, 1)->assertOk();
    ($this->scan)('in', faceVector(99))->assertUnprocessable()->assertJsonPath('errors.face.0', fn ($m) => str_contains($m, 'tidak dikenali'));

    // Dua kapster dengan wajah (hampir) sama → ragu, ditolak.
    ($this->enroll)($this->andi, 1)->assertOk();
    ($this->scan)('in', faceVector(1, 0.01))->assertUnprocessable()->assertJsonPath('errors.face.0', fn ($m) => str_contains($m, 'lebih dari satu'));

    // Kapster nonaktif tidak bisa absen.
    $this->andi->forceFill(['is_active' => false])->save();
    $this->budi->forceFill(['is_active' => false])->save();
    ($this->scan)('in', faceVector(1, 0.01))->assertUnprocessable()->assertJsonValidationErrors('face');
    expect(Attendance::withoutGlobalScopes()->count())->toBe(0)->and(Storage::disk('local')->allFiles())->toBeEmpty();
});

test('scan is only accepted near the outlet and when the outlet location is set', function () {
    ($this->enroll)($this->budi, 1)->assertOk();

    // ± 1,1 km dari outlet.
    ($this->scan)('in', faceVector(1, 0.01), ['latitude' => -7.5766])->assertUnprocessable()
        ->assertJsonPath('errors.location.0', fn ($m) => str_contains($m, 'dari outlet'));
    ($this->scan)('in', faceVector(1, 0.01), ['latitude' => null])->assertUnprocessable()->assertJsonValidationErrors('latitude');
    ($this->scan)('in', faceVector(1, 0.01), ['photo' => 'data:image/png;base64,AAAA'])->assertUnprocessable()->assertJsonValidationErrors('photo');
    ($this->scan)('in', faceVector(1, 0.01), ['photo' => 'data:image/jpeg;base64,'.base64_encode('bukan gambar')])->assertUnprocessable()->assertJsonValidationErrors('photo');

    $this->outlet->forceFill(['settings' => []])->save();
    ($this->scan)('in', faceVector(1, 0.01))->assertUnprocessable()->assertJsonPath('errors.location.0', fn ($m) => str_contains($m, 'belum diatur'));
    expect(Attendance::withoutGlobalScopes()->count())->toBe(0);
});

test('faces from another outlet are never matched', function () {
    $other = Outlet::factory()->create();
    $stranger = Barber::factory()->create(['outlet_id' => $other->id, 'is_active' => true]);
    DB::table('barber_faces')->insert(['outlet_id' => $other->id, 'barber_id' => $stranger->id, 'descriptor' => json_encode(faceVector(5)), 'consent_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
    ($this->enroll)($this->budi, 1)->assertOk();

    ($this->scan)('in', faceVector(5, 0.01))->assertUnprocessable()->assertJsonValidationErrors('face');
    ($this->as)()->postJson(route('barbers.face.store', $stranger), ['descriptors' => [faceVector(5), faceVector(5), faceVector(5)], 'consent' => true])->assertNotFound();
});

test('cashier can use the kiosk but not the recap, photos or enrollment', function () {
    ($this->enroll)($this->budi, 1)->assertOk();
    ($this->as)($this->cashier)->get(route('attendance.kiosk'))->assertOk()->assertInertia(fn ($p) => $p
        ->component('Attendance/Kiosk')->where('enrolled', 1)->where('location.radius', 100));
    ($this->scan)('in', faceVector(1, 0.01))->assertCreated();
    $a = Attendance::withoutGlobalScopes()->sole();

    ($this->as)($this->cashier)->get(route('attendances.index'))->assertForbidden();
    ($this->as)($this->cashier)->get(route('attendances.photo', [$a->id, 'in']))->assertForbidden();
    ($this->as)($this->cashier)->deleteJson(route('attendances.destroy', $a->id))->assertForbidden();
    ($this->as)($this->cashier)->postJson(route('barbers.face.store', $this->budi), [])->assertForbidden();

    ($this->as)()->get(route('attendances.index'))->assertOk()->assertInertia(fn ($p) => $p
        ->component('Attendance/Index')->has('items.data', 1)->where('items.data.0.barber', 'Budi')->where('items.data.0.out', null)
        ->where('stats.0.value', '1 / 2')->where('locationSet', true));
    ($this->as)()->get(route('attendances.photo', [$a->id, 'in']))->assertOk();
    ($this->as)()->get(route('attendances.photo', [$a->id, 'out']))->assertNotFound();

    ($this->as)()->deleteJson(route('attendances.destroy', $a->id))->assertOk();
    expect(Attendance::withoutGlobalScopes()->count())->toBe(0)->and(Storage::disk('local')->allFiles())->toBeEmpty();
});

test('owner sets the attendance location in settings', function () {
    $payload = fn (array $extra) => ['name' => $this->outlet->name, 'commission_base' => 'net', ...$extra];
    ($this->as)()->putJson(route('settings.update'), $payload(['attendance_lat' => '-7,5700', 'attendance_lng' => 110.82, 'attendance_radius' => 150]))
        ->assertOk()->assertJsonPath('data.attendance_radius', 150);
    expect((float) $this->outlet->fresh()->setting('attendance_lat'))->toBe(-7.57);

    ($this->as)()->putJson(route('settings.update'), $payload(['attendance_lat' => 120, 'attendance_lng' => 110, 'attendance_radius' => 5]))
        ->assertUnprocessable()->assertJsonValidationErrors(['attendance_lat', 'attendance_radius']);
    ($this->as)()->putJson(route('settings.update'), $payload(['attendance_lat' => -7.5, 'attendance_lng' => null]))
        ->assertUnprocessable()->assertJsonValidationErrors('attendance_lng');
});
