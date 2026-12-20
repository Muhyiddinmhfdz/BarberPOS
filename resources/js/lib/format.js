/* Format angka untuk tampilan (Rupiah, persen). */
const rupiah = new Intl.NumberFormat('id-ID');

export const formatRupiah = (value) => `Rp ${rupiah.format(Number(value) || 0)}`;

export const formatNumber = (value) => rupiah.format(Number(value) || 0);

export const formatPercent = (value) => `${Number(value || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;
