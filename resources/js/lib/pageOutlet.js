/**
 * Outlet yang sedang TAMPIL di tab ini. Outlet aktif disimpan per login, jadi bisa berganti dari tab lain;
 * setiap perubahan data menyertakan outlet ini dan server menolak jika berbeda (EnsureOutletSelected).
 */
let current = null;

export const setPageOutlet = (id) => (current = id ?? null);

export const outletHeader = () => (current ? { 'X-Outlet-Id': String(current) } : {});
