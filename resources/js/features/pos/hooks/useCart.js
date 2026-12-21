import { useEffect, useReducer } from 'react';

const empty = () => ({ lines: [], customer: null, barber_id: '', notes: '' });

let seq = 0;
const key = () => `l${Date.now().toString(36)}${(seq++).toString(36)}`;

function reducer(state, action) {
    switch (action.type) {
        case 'add': {
            const { item, kind } = action;
            // Item yang sama cukup ditambah jumlahnya.
            const existing = state.lines.find((l) => l.type === kind && l.id === item.id);
            if (existing) {
                return { ...state, lines: state.lines.map((l) => (l === existing ? { ...l, quantity: Math.min(999, l.quantity + 1) } : l)) };
            }
            const line = { key: key(), type: kind, id: item.id, name: item.name, price: item.price, quantity: 1 };
            return { ...state, lines: [...state.lines, line] };
        }
        case 'update':
            return { ...state, lines: state.lines.map((l) => (l.key === action.key ? { ...l, ...action.changes } : l)) };
        case 'remove':
            return { ...state, lines: state.lines.filter((l) => l.key !== action.key) };
        case 'set':
            return { ...state, ...action.changes };
        case 'sync': {
            // Katalog dimuat ulang: perbarui nama & harga, buang item yang sudah tidak aktif.
            const find = (l) => (l.type === 'service' ? action.catalog.services : action.catalog.products).find((i) => i.id === l.id);
            const barbers = new Set(action.catalog.barbers.map((b) => b.id));
            const lines = state.lines.filter(find).map((l) => ({ ...l, name: find(l).name, price: find(l).price }));
            return { ...state, lines, barber_id: barbers.has(Number(state.barber_id)) ? state.barber_id : '' };
        }
        case 'clear':
            return empty();
        default:
            return state;
    }
}

/** Keranjang POS, disimpan di perangkat (localStorage) per outlet agar tidak hilang saat refresh. */
export function useCart(outletId, catalog) {
    const storageKey = `barberpos.cart.${outletId}`;

    const [cart, dispatch] = useReducer(reducer, null, () => {
        try {
            const saved = JSON.parse(localStorage.getItem(storageKey));
            // Keranjang versi lama (diskon di keranjang) cukup dibuang field diskonnya.
            if (!saved?.lines) return empty();
            const { discount, ...rest } = saved; // eslint-disable-line no-unused-vars
            return { ...empty(), ...rest, lines: rest.lines.map(({ discount_type, discount_value, ...l }) => l) }; // eslint-disable-line no-unused-vars
        } catch {
            return empty();
        }
    });

    useEffect(() => {
        if (catalog) dispatch({ type: 'sync', catalog });
    }, [catalog]);

    useEffect(() => {
        try {
            localStorage.setItem(storageKey, JSON.stringify(cart));
        } catch {
            // penyimpanan penuh / diblokir: keranjang tetap jalan di memori
        }
    }, [cart, storageKey]);

    return [cart, dispatch];
}
