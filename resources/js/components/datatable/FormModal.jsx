import { useForm } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import Icon from '../Icon';
import Modal from '../Modal';
import { Button } from '../ui';

/**
 * Modal tambah/edit data master.
 *
 * item = null  -> tambah baru (POST {resource}.store)
 * item = {...} -> edit (PUT {resource}.update)
 *
 * Validasi tetap di server (FormRequest); error tampil di bawah tiap isian tanpa menutup modal.
 */
export default function FormModal({ show, item, resource, singular, defaults, fields, onClose }) {
    const editing = Boolean(item);
    const form = useForm(defaults(item));
    const firstInput = useRef(null);
    const addAnother = useRef(false);

    // Isi ulang form setiap modal dibuka untuk data yang berbeda.
    useEffect(() => {
        if (!show) return;
        form.setDefaults(defaults(item));
        form.setData(defaults(item));
        form.clearErrors();
        setTimeout(() => firstInput.current?.focus(), 50);
    }, [show, item?.id]);

    const close = () => {
        if (form.processing) return;
        if (form.isDirty && !window.confirm('Perubahan belum disimpan. Tutup tanpa menyimpan?')) return;
        onClose();
    };

    const submit = (e) => {
        e?.preventDefault();
        const options = {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                if (addAnother.current) {
                    form.setData(defaults(null));
                    form.setDefaults(defaults(null));
                    firstInput.current?.focus();
                } else {
                    onClose();
                }
                addAnother.current = false;
            },
            onError: () => (addAnother.current = false),
        };

        editing ? form.put(route(`${resource}.update`, item.id), options) : form.post(route(`${resource}.store`), options);
    };

    const saveAndAddAnother = () => {
        addAnother.current = true;
        submit();
    };

    return (
        <Modal show={show} onClose={close} maxWidth="max-w-2xl">
            <form onSubmit={submit} className="flex max-h-[90vh] flex-col">
                <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900">{editing ? `Edit ${singular}` : `Tambah ${singular}`}</h2>
                        <p className="mt-0.5 text-sm text-slate-500">
                            {editing ? (
                                <>
                                    Mengubah data <b className="text-slate-700">{item.name}</b>
                                </>
                            ) : (
                                `Data akan disimpan untuk outlet aktif.`
                            )}
                        </p>
                    </div>
                    <button type="button" onClick={close} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Tutup">
                        <Icon name="x" className="h-5 w-5" />
                    </button>
                </div>

                <div className="overflow-y-auto px-6 py-5">
                    <div className="grid gap-5 sm:grid-cols-2">{fields({ ...form, firstInput })}</div>
                </div>

                <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4 sm:flex-row sm:items-center sm:justify-end">
                    <Button variant="secondary" onClick={close} disabled={form.processing}>
                        Batal
                    </Button>
                    {!editing && (
                        <Button variant="secondary" onClick={saveAndAddAnother} disabled={form.processing}>
                            Simpan & tambah lagi
                        </Button>
                    )}
                    <Button type="submit" disabled={form.processing}>
                        {form.processing ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Simpan'}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
