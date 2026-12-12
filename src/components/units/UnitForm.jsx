import { useState, useEffect, useMemo } from 'react';
import { X, AlertCircle, Home, Users, Check, Loader2, ArrowLeft } from 'lucide-react';
import { getAccommodationTypes } from '../../api/units/getAccommodationTypes';
import { createUnit } from '../../api/units/createUnit';
import { updateUnit } from '../../api/units/updateUnit';
import AutoSaveIndicator from '../ui/AutoSaveIndicator';
import DiscardChangesModal from '../ui/DiscardChangesModal';
import FormPopup from '../ui/FormPopup';
import { loadSavedDraft, useAutoSaveForm } from '../../hooks/useAutoSaveForm';
import { useFormExitGuard, serializeFormState } from '../../hooks/useFormExitGuard';
import { validateRequiredText, validatePositiveInteger, hasErrors } from '../../utils/formValidation';

export default function UnitForm({ centerId, unit, onClose, onSaved, units, centerCapacity }) {
    const draftKey = `add_unit_${centerId || 'default'}`;
    const initialDraft = useMemo(
        () => (unit ? { data: null, restored: false } : loadSavedDraft(draftKey, { name: '', type_id: '', max_capacity: '' })),
        [unit, draftKey]
    );
    const [types, setTypes] = useState([]);
    const [form, setForm] = useState({
        name: unit?.name ?? initialDraft.data?.name ?? '',
        type_id: unit?.type_id ?? initialDraft.data?.type_id ?? '',
        max_capacity: unit?.max_capacity ?? initialDraft.data?.max_capacity ?? '',
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [touched, setTouched] = useState({});

    const { saveStatus, clearDraft } = useAutoSaveForm({
        storageKey: draftKey,
        data: form,
        enabled: !unit && !loading,
        initialRestored: initialDraft.restored,
        isEmpty: (d) => !String(d.name || '').trim() && !d.type_id && !String(d.max_capacity || '').trim(),
    });

    const editBaseline = useMemo(
        () =>
            unit
                ? serializeFormState({
                      name: unit.name ?? '',
                      type_id: String(unit.type_id ?? ''),
                      max_capacity: String(unit.max_capacity ?? ''),
                  })
                : null,
        [unit]
    );

    const isDirty = useMemo(() => {
        if (unit) {
            return (
                serializeFormState({
                    name: form.name ?? '',
                    type_id: String(form.type_id ?? ''),
                    max_capacity: String(form.max_capacity ?? ''),
                }) !== editBaseline
            );
        }
        return Boolean(
            String(form.name || '').trim() ||
            form.type_id ||
            String(form.max_capacity || '').trim()
        );
    }, [unit, form, editBaseline]);

    const {
        showConfirm: showDiscardConfirm,
        requestExit,
        continueEditing,
        confirmDiscard,
    } = useFormExitGuard({
        isOpen: true,
        isDirty,
        disabled: loading,
        onDiscard: () => {
            if (!unit) {
                clearDraft();
            }
            setForm({
                name: unit?.name ?? '',
                type_id: unit?.type_id ?? '',
                max_capacity: unit?.max_capacity ?? '',
            });
            setTouched({});
            setError(null);
        },
        onExit: onClose,
    });

    useEffect(() => {
        getAccommodationTypes()
            .then(res => {
                const list = Array.isArray(res) ? res : (res?.data || []);
                setTypes(list);
            })
            .catch(err => {
                console.error('Failed to load accommodation types:', err);
            });
    }, []);

    const getTotalWithoutCurrent = () => {
        return (units || [])
            .filter(u => u.unit_id !== unit?.unit_id && u.status !== 'inactive' && !u.deleted_at)
            .reduce((sum, u) => sum + (Number(u.max_capacity) || 0), 0);
    };

    const existingTotal = useMemo(() => getTotalWithoutCurrent(), [units, unit]);
    const remainingCapacity = Math.max(0, Number(centerCapacity || 0) - existingTotal);

    const validationErrors = useMemo(() => {
        const capErr = validatePositiveInteger(form.max_capacity, 'Max capacity', { min: 1, max: 100000 });
        let capacityError = capErr;
        if (!capacityError && centerCapacity) {
            const capNum = Number(form.max_capacity);
            if (capNum > Number(centerCapacity)) {
                capacityError = `Unit capacity (${capNum}) cannot exceed center capacity (${centerCapacity}).`;
            } else if (existingTotal + capNum > Number(centerCapacity)) {
                capacityError = `Exceeds center capacity (${centerCapacity}). Remaining available: ${remainingCapacity}.`;
            }
        }
        return {
            name: validateRequiredText(form.name, 'Unit name', { min: 1, max: 100 }),
            type_id: !form.type_id ? 'Select a unit type.' : null,
            max_capacity: capacityError,
        };
    }, [form.name, form.type_id, form.max_capacity, centerCapacity, existingTotal, remainingCapacity]);

    const isFormValid = !hasErrors(validationErrors);

    const handleSubmit = async (e) => {
        e?.preventDefault();
        setTouched({ name: true, type_id: true, max_capacity: true });
        if (!isFormValid) {
            const firstErr = Object.values(validationErrors).find(Boolean);
            setError(firstErr || 'Please complete all required fields.');
            return;
        }

        const newCapacity = Number(form.max_capacity);

        setLoading(true);
        setError(null);
        try {
            const payload = {
                name: form.name.trim(),
                type_id: Number(form.type_id),
                max_capacity: newCapacity,
            };
            let savedUnit = null;
            if (unit) {
                const res = await updateUnit(centerId, unit.unit_id, payload);
                const selectedType = types.find(t => Number(t.type_id) === Number(payload.type_id));
                savedUnit = {
                    ...unit,
                    ...payload,
                    ...(res?.data || {}),
                    ...(selectedType ? { type: selectedType } : {}),
                };
            } else {
                const res = await createUnit(centerId, payload);
                savedUnit = res?.data || null;
                clearDraft();
            }
            onSaved(savedUnit);
            onClose();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to save unit.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <FormPopup isOpen={true} maxWidth="max-w-md">
            <form
                onSubmit={handleSubmit}
                className="bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#1e2a3d] rounded-[2px] shadow-2xl w-full max-h-[92vh] flex flex-col overflow-hidden text-left font-sans"
            >

                {/* Header */}
                <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-slate-200/80 dark:border-[#1e2a3d] shrink-0">
                    <div>
                        <h2 className="text-base font-black text-slate-900 dark:text-white">
                            {unit ? 'Edit Accommodation Unit' : 'Add Accommodation Unit'}
                        </h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                            Configure the room or unit details and capacity limit
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={requestExit}
                        aria-label="Close form"
                        className="p-1.5 rounded-[2px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1e2a3d] transition-colors shrink-0"
                    >
                        <X size={16} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 space-y-5 overflow-y-auto flex-1">
                    {error && (
                        <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-[2px] flex items-start gap-2.5">
                            <AlertCircle className="text-rose-500 flex-shrink-0 mt-0.5" size={15} />
                            <p className="text-xs font-semibold text-rose-600 dark:text-rose-300">{error}</p>
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1">
                            <Home size={11} /> Unit Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            maxLength={100}
                            className={`w-full px-3 py-2 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
                                touched.name && validationErrors.name
                                    ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/15'
                                    : 'border-slate-300 dark:border-[#263047] focus:border-blue-500 focus:ring-blue-500/15'
                            }`}
                            placeholder="e.g. Room A, Tent 1"
                            value={form.name}
                            onBlur={() => setTouched(t => ({ ...t, name: true }))}
                            onChange={e => {
                                setForm({ ...form, name: e.target.value });
                                setTouched(t => ({ ...t, name: true }));
                            }}
                        />
                        {touched.name && validationErrors.name && (
                            <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validationErrors.name}</p>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                                Unit Type <span className="text-rose-500">*</span>
                            </label>
                            <select
                                className={`w-full px-3 py-2 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 transition-all cursor-pointer ${
                                    touched.type_id && validationErrors.type_id
                                        ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/15'
                                        : 'border-slate-300 dark:border-[#263047] focus:border-blue-500 focus:ring-blue-500/15'
                                }`}
                                value={form.type_id}
                                onBlur={() => setTouched(t => ({ ...t, type_id: true }))}
                                onChange={e => {
                                    setForm({ ...form, type_id: e.target.value });
                                    setTouched(t => ({ ...t, type_id: true }));
                                }}
                            >
                                <option value="">Select type...</option>
                                {types.map(t => (
                                    <option key={t.type_id} value={t.type_id}>{t.type_label}</option>
                                ))}
                            </select>
                            {touched.type_id && validationErrors.type_id && (
                                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validationErrors.type_id}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1">
                                    <Users size={11} /> Max Capacity <span className="text-rose-500">*</span>
                                </label>
                                <span className="text-[10px] font-semibold text-slate-400">
                                    Avail: {remainingCapacity} / {centerCapacity}
                                </span>
                            </div>
                            <input
                                type="number"
                                min="1"
                                max={remainingCapacity || centerCapacity}
                                step="1"
                                className={`w-full px-3 py-2 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
                                    touched.max_capacity && validationErrors.max_capacity
                                        ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/15'
                                        : 'border-slate-300 dark:border-[#263047] focus:border-blue-500 focus:ring-blue-500/15'
                                }`}
                                placeholder="e.g. 20"
                                value={form.max_capacity}
                                onBlur={() => setTouched(t => ({ ...t, max_capacity: true }))}
                                onChange={e => {
                                    setForm({ ...form, max_capacity: e.target.value });
                                    setTouched(t => ({ ...t, max_capacity: true }));
                                }}
                            />
                            {touched.max_capacity && validationErrors.max_capacity && (
                                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validationErrors.max_capacity}</p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 px-6 py-4 border-t border-slate-200/80 dark:border-[#1e2a3d] bg-slate-50/60 dark:bg-[#141b29]/60 shrink-0">
                    <div>{!unit && <AutoSaveIndicator status={saveStatus} />}</div>
                    <div className="flex items-center gap-2.5 ml-auto">
                        <button
                            type="button"
                            onClick={requestExit}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-[#1e2a3d] border border-slate-300 dark:border-[#263047] hover:bg-slate-100 dark:hover:bg-[#263047] rounded-[2px] transition-all"
                        >
                            <ArrowLeft size={13} />
                            <span>Back</span>
                        </button>
                        <button
                            type="submit"
                            disabled={loading || !isFormValid}
                            className="flex items-center gap-2 px-5 py-2 text-xs font-bold rounded-[2px] bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                            <span>{unit ? 'Save Changes' : 'Create Unit'}</span>
                        </button>
                    </div>
                </div>
            </form>
            <DiscardChangesModal
                isOpen={showDiscardConfirm}
                onContinueEditing={continueEditing}
                onDiscardChanges={confirmDiscard}
            />
        </FormPopup>
    );
}
