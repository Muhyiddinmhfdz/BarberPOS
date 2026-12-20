import { useEffect, useRef, useState } from 'react';

/** Dropdown sederhana: klik pemicu untuk buka, klik di luar / Escape untuk tutup. */
export default function Dropdown({ trigger, children, align = 'right', width = 'w-56' }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        if (!open) return;

        const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
        const onKey = (e) => e.key === 'Escape' && setOpen(false);

        document.addEventListener('mousedown', onClick);
        document.addEventListener('keydown', onKey);

        return () => {
            document.removeEventListener('mousedown', onClick);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    return (
        <div ref={ref} className="relative">
            <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
            {open && (
                <div
                    className={`absolute z-50 mt-2 ${width} ${align === 'left' ? 'left-0' : 'right-0'} overflow-hidden rounded-xl bg-white py-1 shadow-lg ring-1 ring-slate-200`}
                    onClick={() => setOpen(false)}
                >
                    {children}
                </div>
            )}
        </div>
    );
}
