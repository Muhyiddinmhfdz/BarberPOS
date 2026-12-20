import { useEffect } from 'react';

export default function Modal({ show, onClose, children, maxWidth = 'max-w-lg' }) {
    useEffect(() => {
        if (!show) return;
        const onKey = (e) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [show, onClose]);

    if (!show) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
            <div className="absolute inset-0 bg-slate-900/60" onClick={onClose} />
            <div className={`relative w-full ${maxWidth} rounded-xl bg-white shadow-xl`}>{children}</div>
        </div>
    );
}
