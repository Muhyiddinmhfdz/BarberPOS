import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

// Modal yang sedang terbuka, urut dari bawah ke atas. Esc hanya menutup modal paling atas
// (mis. modal pilih diskon di atas modal Bayar).
const stack = [];

export default function Modal({ show, onClose, children, maxWidth = 'max-w-lg' }) {
    const id = useRef(Symbol('modal'));
    const close = useRef(onClose);
    close.current = onClose;

    useEffect(() => {
        if (!show) return;
        const me = id.current;
        stack.push(me);
        const onKey = (e) => e.key === 'Escape' && stack[stack.length - 1] === me && close.current();
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            stack.splice(stack.indexOf(me), 1);
        };
    }, [show]);

    if (!show) return null;

    // Dirender langsung di <body>: modal di dalam modal (mis. tambah pelanggan di modal Bayar)
    // tidak menjadi <form> di dalam <form>, dan submit-nya tidak ikut memicu form di luarnya.
    return createPortal(
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" onSubmit={(e) => e.stopPropagation()}>
            <div className="absolute inset-0 bg-slate-900/60" onClick={onClose} />
            <div className={`relative w-full ${maxWidth} rounded-xl bg-white shadow-xl`}>{children}</div>
        </div>,
        document.body,
    );
}
