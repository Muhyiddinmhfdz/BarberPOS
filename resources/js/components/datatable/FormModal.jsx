import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { http } from '../../lib/http';
import { sanitize } from '../../lib/sanitize';
import Icon from '../Icon';
import Modal from '../Modal';
import { toast } from '../Toast';
import { Button } from '../ui';

/** Data tabel yang dimuat ulang dari server setelah ada perubahan. */
export const TABLE_PROPS = ['items', 'stats', 'trashedCount'];

/**
 * Modal tambah/edit data master. Data dikirim pakai JavaScript (fetch JSON):
 *
 * item = null  -> POST {resource}.store
 * item = {...} -> PUT  {resource}.update
 *
 * Input dibersihkan di browser (sanitize), lalu dibersihkan & divalidasi lagi di server.
 * Error validasi (422) tampil di bawah tiap isian; error lain tampil sebagai notifikasi.
 *
 * Di luar halaman tabel (mis. POS): reloadTable={false}, addAnother={false},
 * onSaved(data) menerima data yang baru disimpan,
 * submitWith(payload) menggantikan pengiriman ke server (mis. simpan di perangkat saat offline).
 */
export default function FormModal({
    show,
    item,
    resource,
    singular,
    defaults,
    fields,
    onClose,
    onSaved,
    submitWith,
    reloadTable = true,
    addAnother: allowAddAnother = true,
    maxWidth = 'max-w-2xl',
}) {
    const editing = Boolean(item);
    const [data, setDataState] = useState(() => defaults(item));
    const [initial, setInitial] = useState(() => defaults(item));
    const [errors, setErrors] = useState({});
    const [failure, setFailure] = useState(null);
    const [processing, setProcessing] = useState(false);
    const firstInput = useRef(null);

    const isDirty = JSON.stringify(data) !== JSON.stringify(initial);

    const reset = (source) => {
        const values = defaults(source);
        setDataState(values);
        setInitial(values);
        setErrors({});
        setFailure(null);
    };

    // Isi ulang form setiap modal dibuka untuk data yang berbeda.
    useEffect(() => {
        if (!show) return;
        reset(item);
        setTimeout(() => firstInput.current?.focus(), 50);
    }, [show, item?.id]);

    const setData = (key, value) => {
        setDataState((d) => ({ ...d, [key]: value }));
        // Hapus tanda merah begitu isian diperbaiki.
        setErrors((e) => (e[key] ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== key)) : e));
    };

    const close = () => {
        if (processing) return;
        if (isDirty && !window.confirm('Perubahan belum disimpan. Tutup tanpa menyimpan?')) return;
        onClose();
    };

    const save = async (addAnother = false) => {
        if (processing) return;
        setProcessing(true);
        setErrors({});
        setFailure(null);

        try {
            const payload = sanitize(data);
            const result = submitWith
                ? await submitWith(payload)
                : editing
                  ? await http.put(route(`${resource}.update`, item.id), payload)
                  : await http.post(route(`${resource}.store`), payload);

            toast.success(result.message);
            if (reloadTable) router.reload({ only: TABLE_PROPS });
            onSaved?.(result.data);

            if (addAnother) {
                reset(null);
                firstInput.current?.focus();
            } else {
                onClose();
            }
        } catch (error) {
            if (error.isValidation) {
                setErrors(error.errors);
                // Fokus ke isian pertama yang salah.
                setTimeout(() => document.querySelector('[data-form-modal] [aria-invalid="true"], [data-form-modal] .text-red-600')?.scrollIntoView({ block: 'center' }), 0);
            } else {
                setFailure(error.message ?? 'Terjadi kesalahan. Silakan coba lagi.');
            }
        } finally {
            setProcessing(false);
        }
    };

    const submit = (e) => {
        e.preventDefault();
        save(false);
    };

    return (
        <Modal show={show} onClose={close} maxWidth={maxWidth}>
            <form onSubmit={submit} className="flex max-h-[90dvh] flex-col" data-form-modal noValidate>
                <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900">{editing ? `Edit ${singular}` : `Tambah ${singular}`}</h2>
                        <p className="mt-0.5 text-sm text-slate-500">
                            {editing ? (
                                <>
                                    Mengubah data <b className="text-slate-700">{item.name}</b>
                                </>
                            ) : (
                                'Data akan disimpan untuk outlet aktif.'
                            )}
                        </p>
                    </div>
                    <button type="button" onClick={close} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Tutup">
                        <Icon name="x" className="h-5 w-5" />
                    </button>
                </div>

                <div className="overflow-y-auto px-6 py-5">
                    {failure && (
                        <div role="alert" className="mb-5 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                            <Icon name="alert" className="mt-0.5 h-4 w-4 text-red-600" />
                            <p className="flex-1">{failure}</p>
                        </div>
                    )}
                    <div className="grid gap-5 sm:grid-cols-2">{fields({ data, setData, errors, processing, firstInput })}</div>
                </div>

                <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4 sm:flex-row sm:items-center sm:justify-end">
                    <Button variant="secondary" onClick={close} disabled={processing}>
                        Batal
                    </Button>
                    {!editing && allowAddAnother && (
                        <Button variant="secondary" onClick={() => save(true)} disabled={processing}>
                            Simpan & tambah lagi
                        </Button>
                    )}
                    <Button type="submit" disabled={processing}>
                        {processing ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Simpan'}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
