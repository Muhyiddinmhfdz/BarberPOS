import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';
import { cx } from './ui';
import { MONTHS, WEEKDAYS, monthKey, parseYmd, rangeLabel, shiftDays, shortDate, toYmd } from '../lib/date';

/*
 * Datepicker tanpa library: kalender bulanan (Senin di kiri), bahasa Indonesia.
 * - <DatePicker value onChange />            satu tanggal
 * - <DateRangePicker from to onChange />     rentang (klik tanggal awal lalu tanggal akhir) + pilihan cepat
 * Nilai selalu string "YYYY-MM-DD" atau null.
 */

/**
 * Popover di bawah tombol, dirender ke <body> (position: fixed) supaya tidak terpotong
 * oleh kartu tabel yang overflow-hidden. Tutup saat klik di luar / Esc.
 * Rata kanan jika mepet tepi kanan layar; muncul di atas tombol jika ruang bawah kurang.
 */
function usePopover() {
    const [open, setOpen] = useState(false);
    const [style, setStyle] = useState({ top: 0, left: 0, visibility: 'hidden' });
    const rootRef = useRef(null);
    const panelRef = useRef(null);

    useLayoutEffect(() => {
        if (!open) return undefined;
        const place = () => {
            if (!rootRef.current || !panelRef.current) return;
            const r = rootRef.current.getBoundingClientRect();
            const { offsetWidth: w, offsetHeight: h } = panelRef.current;
            const left = Math.max(8, r.left + w > window.innerWidth - 8 ? r.right - w : r.left);
            const below = r.bottom + 8 + h <= window.innerHeight || r.top - 8 - h < 0;
            setStyle({ top: below ? r.bottom + 8 : r.top - 8 - h, left, visibility: 'visible' });
        };
        place();
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true);
        return () => {
            window.removeEventListener('resize', place);
            window.removeEventListener('scroll', place, true);
            setStyle((s) => ({ ...s, visibility: 'hidden' }));
        };
    }, [open]);

    useEffect(() => {
        if (!open) return undefined;
        const inside = (t) => rootRef.current?.contains(t) || panelRef.current?.contains(t);
        const onDown = (e) => !inside(e.target) && setOpen(false);
        const onKey = (e) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey, true);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey, true);
        };
    }, [open]);

    /** Render isi popover ke <body>. Fungsi biasa (bukan komponen) agar isinya tidak di-mount ulang tiap render. */
    const panel = (className, children) =>
        createPortal(
            <div ref={panelRef} style={{ position: 'fixed', ...style }} className={cx('z-[60] rounded-xl bg-white shadow-xl ring-1 ring-slate-200', className)}>
                {children}
            </div>,
            document.body,
        );

    return { open, setOpen, rootRef, panel };
}

function Trigger({ active, label, placeholder, onClick, onClear, open, prefix }) {
    return (
        <div
            className={cx(
                'flex items-center rounded-lg border text-sm shadow-sm transition',
                active ? 'border-amber-400 bg-amber-50 text-amber-900' : 'border-slate-300 bg-white text-slate-600',
                open && 'ring-2 ring-amber-500/30',
            )}
        >
            <button type="button" onClick={onClick} className="flex items-center gap-2 py-2 pl-3 pr-2 text-left" aria-expanded={open}>
                <Icon name="calendar" className="h-4 w-4 text-slate-400" />
                {prefix && <span className="text-slate-500">{prefix}</span>}
                <span className={cx('whitespace-nowrap', active ? 'font-medium' : 'text-slate-500')}>{label || placeholder}</span>
            </button>
            {active && onClear ? (
                <button type="button" onClick={onClear} className="mr-1 rounded p-1 text-amber-700 hover:bg-amber-100" aria-label="Hapus tanggal">
                    <Icon name="x" className="h-3.5 w-3.5" />
                </button>
            ) : (
                <Icon name="chevron-down" className="mr-2.5 h-4 w-4 text-slate-400" />
            )}
        </div>
    );
}

/**
 * Grid kalender satu bulan.
 * selected: { from, to } ; hover: tanggal yang sedang disorot (preview rentang).
 */
function Calendar({ month, onMonth, from, to, hover, onHover, onPick, min, max }) {
    const [y, m] = month;
    const first = new Date(Date.UTC(y, m, 1)).getUTCDay(); // 0 = Minggu
    const offset = (first + 6) % 7; // Senin = 0
    const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const cells = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => toYmd(y, m, i + 1))];

    // Rentang yang disorot: dari 'from' ke 'to', atau ke tanggal yang sedang di-hover saat memilih.
    const end = to ?? (from && hover) ?? null;
    const [lo, hi] = from && end ? [from, end].sort() : [from, from];

    const prevDisabled = min && monthKey(y, m) <= min.slice(0, 7);
    const nextDisabled = max && monthKey(y, m) >= max.slice(0, 7);

    return (
        <div className="w-[17.5rem] select-none" onMouseLeave={() => onHover?.(null)}>
            <div className="mb-2 flex items-center justify-between">
                <button
                    type="button"
                    onClick={() => onMonth([y, m - 1])}
                    disabled={prevDisabled}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                    aria-label="Bulan sebelumnya"
                >
                    <Icon name="chevron-left" className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-1 text-sm font-semibold text-slate-900">
                    <select
                        value={m}
                        onChange={(e) => onMonth([y, Number(e.target.value)])}
                        className="rounded-md border-0 py-0.5 pl-1 pr-6 text-sm font-semibold focus:ring-amber-500"
                        aria-label="Bulan"
                    >
                        {MONTHS.map((name, i) => (
                            <option key={name} value={i}>
                                {name}
                            </option>
                        ))}
                    </select>
                    <input
                        type="number"
                        value={y}
                        onChange={(e) => {
                            const year = Number(e.target.value);
                            if (year >= 2000 && year <= 2100) onMonth([year, m]);
                        }}
                        className="w-[4.5rem] rounded-md border-0 px-1 py-0.5 text-sm font-semibold focus:ring-amber-500"
                        aria-label="Tahun"
                    />
                </div>
                <button
                    type="button"
                    onClick={() => onMonth([y, m + 1])}
                    disabled={nextDisabled}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                    aria-label="Bulan berikutnya"
                >
                    <Icon name="chevron-right" className="h-4 w-4" />
                </button>
            </div>

            <div className="grid grid-cols-7 text-center text-[11px] font-semibold uppercase text-slate-400">
                {WEEKDAYS.map((d) => (
                    <div key={d} className="py-1">
                        {d}
                    </div>
                ))}
            </div>
            <div className="grid grid-cols-7">
                {cells.map((ymd, i) => {
                    if (!ymd) return <div key={`e${i}`} />;
                    const disabled = (min && ymd < min) || (max && ymd > max);
                    const isEdge = ymd === lo || ymd === hi;
                    const inRange = lo && hi && ymd > lo && ymd < hi;
                    const isToday = ymd === max;
                    return (
                        <div
                            key={ymd}
                            className={cx(
                                'py-0.5',
                                inRange && 'bg-amber-50',
                                ymd === lo && hi !== lo && 'rounded-l-full bg-amber-50',
                                ymd === hi && hi !== lo && 'rounded-r-full bg-amber-50',
                            )}
                        >
                            <button
                                type="button"
                                disabled={disabled}
                                onClick={() => onPick(ymd)}
                                onMouseEnter={() => onHover?.(ymd)}
                                className={cx(
                                    'mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm transition',
                                    isEdge ? 'bg-slate-900 font-semibold text-white' : inRange ? 'text-amber-900 hover:bg-amber-100' : 'text-slate-700 hover:bg-slate-100',
                                    isToday && !isEdge && 'font-semibold text-amber-600 ring-1 ring-amber-300',
                                    disabled && 'cursor-not-allowed text-slate-300 hover:bg-transparent',
                                )}
                            >
                                {parseYmd(ymd)[2]}
                            </button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

const monthOf = (ymd) => parseYmd(ymd).slice(0, 2);

/** Satu tanggal. */
export function DatePicker({ value, onChange, label, placeholder = 'Pilih tanggal', min, max, today, clearable = true }) {
    const { open, setOpen, rootRef, panel } = usePopover();
    const [month, setMonth] = useState(() => monthOf(value ?? today ?? max ?? new Date().toISOString().slice(0, 10)));

    const toggle = () => {
        if (!open) setMonth(monthOf(value ?? today ?? max ?? new Date().toISOString().slice(0, 10)));
        setOpen(!open);
    };
    const pick = (ymd) => {
        onChange(ymd);
        setOpen(false);
    };
    const shortcut = today ?? max;

    return (
        <div ref={rootRef} className="relative">
            <Trigger
                active={!!value}
                prefix={label}
                label={value && shortDate(value)}
                placeholder={placeholder}
                open={open}
                onClick={toggle}
                onClear={clearable ? () => onChange(null) : null}
            />
            {open &&
                panel(
                    'p-3',
                    <>
                        <Calendar month={month} onMonth={([y, m]) => setMonth(monthOf(toYmd(y, m, 1)))} from={value} to={value} onPick={pick} min={min} max={max} />
                        {shortcut && (
                            <div className="mt-2 flex justify-between border-t border-slate-100 pt-2 text-xs font-semibold">
                                <button type="button" onClick={() => pick(shortcut)} className="rounded-md px-2 py-1 text-amber-700 hover:bg-amber-50">
                                    Hari ini
                                </button>
                                <button type="button" onClick={() => pick(shiftDays(shortcut, -1))} className="rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100">
                                    Kemarin
                                </button>
                                {clearable && (
                                    <button type="button" onClick={() => pick(null)} className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100">
                                        Hapus
                                    </button>
                                )}
                            </div>
                        )}
                    </>,
                )}
        </div>
    );
}

/**
 * Rentang tanggal. onChange({ from, to }); keduanya null = semua waktu.
 * presets: [{ label, from, to }] (lihat datePresets di lib/date.js).
 */
export function DateRangePicker({ from, to, onChange, label, placeholder = 'Semua tanggal', presets = [], min, max }) {
    const { open, setOpen, rootRef, panel } = usePopover();
    const [draft, setDraft] = useState({ from: null, to: null }); // pilihan yang sedang dibuat
    const [hover, setHover] = useState(null);
    const anchor = to ?? from ?? max ?? new Date().toISOString().slice(0, 10);
    const [month, setMonth] = useState(() => monthOf(anchor));

    const active = presets.find((p) => (p.from ?? null) === (from ?? null) && (p.to ?? null) === (to ?? null));
    const hasValue = !!(from || to);
    const text = hasValue ? (active ? active.label : rangeLabel(from, to)) : null;

    const toggle = () => {
        if (!open) {
            setDraft({ from: from ?? null, to: to ?? null });
            setMonth(monthOf(anchor));
        }
        setOpen(!open);
    };

    const apply = (range) => {
        onChange(range);
        setOpen(false);
    };

    // Klik pertama = tanggal awal, klik kedua = tanggal akhir (otomatis ditukar jika terbalik).
    const pick = (ymd) => {
        if (!draft.from || draft.to) {
            setDraft({ from: ymd, to: null });
            return;
        }
        const [a, b] = [draft.from, ymd].sort();
        apply({ from: a, to: b });
    };

    const picking = draft.from && !draft.to;

    return (
        <div ref={rootRef} className="relative">
            <Trigger active={hasValue} prefix={label} label={text} placeholder={placeholder} open={open} onClick={toggle} onClear={() => onChange({ from: null, to: null })} />
            {open &&
                panel(
                    'flex max-w-[calc(100vw-1rem)] flex-col overflow-hidden sm:flex-row',
                    <>
                        {presets.length > 0 && (
                            <div className="flex gap-1 overflow-x-auto border-b border-slate-100 bg-slate-50 p-2 sm:w-40 sm:flex-col sm:border-b-0 sm:border-r">
                                {presets.map((p) => (
                                    <button
                                        key={p.label}
                                        type="button"
                                        onClick={() => apply({ from: p.from, to: p.to })}
                                        className={cx(
                                            'whitespace-nowrap rounded-lg px-3 py-1.5 text-left text-sm transition',
                                            active === p ? 'bg-slate-900 font-semibold text-white' : 'text-slate-600 hover:bg-white hover:text-slate-900',
                                        )}
                                    >
                                        {p.label}
                                    </button>
                                ))}
                            </div>
                        )}
                        <div className="p-3">
                            <Calendar
                                month={month}
                                onMonth={([y, m]) => setMonth(monthOf(toYmd(y, m, 1)))}
                                from={draft.from}
                                to={draft.to}
                                hover={picking ? hover : null}
                                onHover={setHover}
                                onPick={pick}
                                min={min}
                                max={max}
                            />
                            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
                                <span className="text-slate-500">
                                    {picking ? (
                                        <>
                                            Dari <b className="text-slate-800">{shortDate(draft.from)}</b> — pilih tanggal akhir
                                        </>
                                    ) : (
                                        'Klik tanggal awal, lalu tanggal akhir'
                                    )}
                                </span>
                                {picking && (
                                    <button
                                        type="button"
                                        onClick={() => apply({ from: draft.from, to: draft.from })}
                                        className="whitespace-nowrap rounded-md px-2 py-1 font-semibold text-amber-700 hover:bg-amber-50"
                                    >
                                        Satu hari saja
                                    </button>
                                )}
                            </div>
                        </div>
                    </>,
                )}
        </div>
    );
}
