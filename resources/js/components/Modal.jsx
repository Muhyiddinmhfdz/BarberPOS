import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Modal yang sedang terbuka, urut dari bawah ke atas. Esc hanya menutup modal paling atas
// (mis. modal pilih diskon di atas modal Bayar).
const stack = [];
const DURATION = 160; // ms, samakan dengan duration-150 di bawah (+ sedikit jeda)

export default function Modal({ show, onClose, children, maxWidth = 'max-w-lg' }) {
    const id = useRef(Symbol('modal'));
    const close = useRef(onClose);
    close.current = onClose;

    // Animasi: tetap terpasang selama transisi tutup, dengan isi terakhir (props induk bisa sudah null).
    const [mounted, setMounted] = useState(show);
    const [visible, setVisible] = useState(false);
    const lastChildren = useRef(children);
    if (show) lastChildren.current = children;

    useEffect(() => {
        if (show) {
            setMounted(true);
            // Dua frame agar kelas awal (transparan) sempat ter-render sebelum berganti → transisi jalan.
            let inner;
            const outer = requestAnimationFrame(() => (inner = requestAnimationFrame(() => setVisible(true))));
            return () => {
                cancelAnimationFrame(outer);
                cancelAnimationFrame(inner);
            };
        }
        setVisible(false);
        const t = setTimeout(() => setMounted(false), DURATION);
        return () => clearTimeout(t);
    }, [show]);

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

    if (!mounted) return null;

    // Dirender langsung di <body>: modal di dalam modal (mis. tambah pelanggan di modal Bayar)
    // tidak menjadi <form> di dalam <form>, dan submit-nya tidak ikut memicu form di luarnya.
    return createPortal(
        <div className={`fixed inset-0 z-50 flex items-end justify-center p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:items-center sm:p-4 ${show ? '' : 'pointer-events-none'}`} onSubmit={(e) => e.stopPropagation()}>
            <div className={`absolute inset-0 bg-slate-900/60 transition-opacity duration-150 ease-out ${visible ? 'opacity-100' : 'opacity-0'}`} onClick={onClose} />
            <div
                className={`relative w-full ${maxWidth} rounded-xl bg-white shadow-xl transition duration-150 ease-out motion-reduce:transition-none ${
                    visible ? 'translate-y-0 opacity-100 sm:scale-100' : 'translate-y-3 opacity-0 sm:translate-y-0 sm:scale-95'
                }`}
            >
                {show ? children : lastChildren.current}
            </div>
        </div>,
        document.body,
    );
}
