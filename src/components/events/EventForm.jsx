import { useEffect, useState, useMemo } from 'react';
import { 
    X, Wind, Activity, Droplets, Mountain, Flame, 
    MoreHorizontal, AlertTriangle, Megaphone, ArrowLeft 
} from 'lucide-react';
import Button from '../../ui/Button';
import API from '../../api';
import { createEvent } from '../../api/events/createEvent';
import { getDisasterTypes } from '../../api/events/getDisasterTypes';
import AutoSaveIndicator from '../ui/AutoSaveIndicator';
import DiscardChangesModal from '../ui/DiscardChangesModal';
import FormPopup from '../ui/FormPopup';
import { loadSavedDraft, useAutoSaveForm } from '../../hooks/useAutoSaveForm';
import { useFormExitGuard } from '../../hooks/useFormExitGuard';
import { validateRequiredText, hasErrors } from '../../utils/formValidation';

const EVENT_DRAFT_KEY = 'declare_disaster_event';
const INITIAL_EVENT_DRAFT = { form: { name: '', type_id: '' }, selectedScopes: [] };

const getIconForType = (typeName) => {
    const lower = (typeName || '').toLowerCase();
    if (lower.includes('typhoon') || lower.includes('storm')) return Wind;
    if (lower.includes('earthquake')) return Activity;
    if (lower.includes('flood')) return Droplets;
    if (lower.includes('volcan')) return Mountain;
    if (lower.includes('fire')) return Flame;
    return MoreHorizontal;
};

export default function EventForm({ onClose, onCreated }) {
    const initial = useMemo(() => loadSavedDraft(EVENT_DRAFT_KEY, INITIAL_EVENT_DRAFT), []);
    const [form, setForm] = useState({ name: '', type_id: '', ...(initial.data?.form || {}) });
    const [disasterTypes, setDisasterTypes] = useState([]);
    const [availableScopes, setAvailableScopes] = useState([]);
    const [selectedScopes, setSelectedScopes] = useState(
        Array.isArray(initial.data?.selectedScopes) ? initial.data.selectedScopes : []
    );
    const [typesLoading, setTypesLoading] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [touched, setTouched] = useState({});

    const validationErrors = useMemo(
        () => ({
            type_id: !form.type_id ? 'Select an event category.' : null,
            name: validateRequiredText(form.name, 'Event name', { min: 2, max: 100 }),
        }),
        [form.type_id, form.name]
    );
    const isFormValid = !hasErrors(validationErrors);

    const draftData = useMemo(() => ({ form, selectedScopes }), [form, selectedScopes]);
    const { saveStatus, clearDraft } = useAutoSaveForm({
        storageKey: EVENT_DRAFT_KEY,
        data: draftData,
        enabled: !loading,
        initialRestored: initial.restored,
        isEmpty: (d) =>
            !String(d.form?.name || '').trim() &&
            !d.form?.type_id &&
            (!Array.isArray(d.selectedScopes) || d.selectedScopes.length === 0),
    });

    const isDirty = Boolean(
        String(form.name || '').trim() ||
        form.type_id ||
        (Array.isArray(selectedScopes) && selectedScopes.length > 0)
    );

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
            clearDraft();
            setForm({ name: '', type_id: '' });
            setSelectedScopes([]);
            setTouched({});
            setError(null);
        },
        onExit: onClose,
    });
    
    useEffect(() => {
        const fetchTypes = async () => {
            try {
                const [typeRes, brgyRes] = await Promise.all([
                    getDisasterTypes(), 
                    API.get('/api/barangays')
                ]);
                setDisasterTypes(typeRes.data || []);
                
                const mambaling = (brgyRes.data || []).find(b => b.barangay_name.toLowerCase().includes('mambaling'));
                if (mambaling) {
                    const sitiosRes = await API.get(`/api/barangays/${mambaling.barangay_id}/sitios`);
                    const fetchedSitios = sitiosRes.data || [];
                    const scopes = [
                        { id: `brgy-${mambaling.barangay_id}`, name: `Brgy. ${mambaling.barangay_name}` },
                        ...fetchedSitios.map(s => ({ id: `sitio-${s.sitio_id}`, name: `Sitio ${s.sitio_name}` }))
                    ];
                    setAvailableScopes(scopes);
                } else {
                    setAvailableScopes([]);
                }
            } catch (err) {
                setError(err.response?.data?.message || 'Failed to load options.');
            } finally {
                setTypesLoading(false);
            }
        };
        fetchTypes();
    }, []);

    const handleSubmit = async (e) => {
        e?.preventDefault();
        setTouched({ type_id: true, name: true });
        if (!isFormValid) {
            const firstErr = Object.values(validationErrors).find(Boolean);
            setError(firstErr || 'Please complete all required fields.');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            await createEvent({ ...form, name: form.name.trim() });
            clearDraft();
            if (onCreated) onCreated();
            if (onClose) onClose();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to create event.');
            setLoading(false);
        }
    };

    const handleAddScope = (e) => {
        const val = e.target.value;
        if (!val) return;
        const scope = availableScopes.find(s => s.id === val);
        if (scope && !selectedScopes.find(s => s.id === scope.id)) {
            setSelectedScopes([...selectedScopes, scope]);
        }
        e.target.value = "";
    };

    const handleRemoveScope = (id) => {
        setSelectedScopes(selectedScopes.filter(s => s.id !== id));
    };

    return (
        <FormPopup isOpen={true} maxWidth="max-w-4xl">
            <form
                onSubmit={handleSubmit}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2px] shadow-2xl w-full max-h-[92vh] flex flex-col overflow-hidden text-left"
            >
                {/* Header */}
                <div className="px-6 sm:px-8 py-5 border-b border-slate-200/80 dark:border-slate-800 flex items-start justify-between gap-4 shrink-0">
                    <div>
                        <h2 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Declare Official Disaster Event</h2>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">
                            Formalize crisis response and activate barangay-level command protocols.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={requestExit}
                        disabled={loading}
                        aria-label="Close form"
                        className="p-2 text-slate-400 hover:text-slate-600 dark:text-slate-300 rounded-[2px] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 disabled:opacity-50"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 space-y-8">
                    {error && (
                        <div className="bg-red-50 text-red-600 p-4 rounded-[2px] text-sm font-semibold border border-red-200 flex items-center gap-3">
                            <AlertTriangle size={18} />
                            {error}
                        </div>
                    )}

                    {/* 1. EVENT CATEGORY */}
                    <div className="space-y-3">
                        <label className="text-xs font-black text-slate-500 dark:text-slate-400 tracking-widest uppercase">
                            1. Event Category <span className="text-rose-500">*</span>
                        </label>
                        {typesLoading ? (
                            <div className="text-sm text-slate-400">Loading categories...</div>
                        ) : (
                            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                                {disasterTypes.map(type => {
                                    const isSelected = form.type_id === type.type_id;
                                    const Icon = getIconForType(type.type_name);
                                    return (
                                        <button
                                            key={type.type_id}
                                            type="button"
                                            onClick={() => setForm({ ...form, type_id: type.type_id })}
                                            className={`flex flex-col items-center justify-center py-5 rounded-[2px] border-2 transition-all ${
                                                isSelected 
                                                    ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-xs dark:shadow-none' 
                                                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300'
                                            }`}
                                        >
                                            <Icon size={28} className={`mb-3 ${isSelected ? 'text-blue-600' : 'text-slate-400'}`} strokeWidth={1.5} />
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-center px-1 break-words line-clamp-1">{type.type_name}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* 2. EVENT NAME */}
                        <div className="space-y-2">
                            <label className="text-xs font-black text-slate-500 dark:text-slate-400 tracking-widest uppercase">
                                2. Event Name <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                maxLength={100}
                                placeholder="e.g., Typhoon Aghon - May 2024"
                                value={form.name}
                                onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                                onChange={e => {
                                    setForm({ ...form, name: e.target.value });
                                    setTouched((t) => ({ ...t, name: true }));
                                }}
                                className={`w-full bg-slate-50 dark:bg-slate-800 border rounded-[2px] px-4 py-3 text-sm font-semibold outline-none text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:ring-2 transition-all ${
                                    touched.name && validationErrors.name
                                        ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/15'
                                        : 'border-slate-300 dark:border-slate-700 focus:border-blue-500 focus:ring-blue-500/15'
                                }`}
                            />
                            {touched.name && validationErrors.name && (
                                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{validationErrors.name}</p>
                            )}
                        </div>

                        {/* 3. GEOGRAPHIC SCOPE */}
                        <div className="space-y-2">
                            <label className="text-xs font-black text-slate-500 dark:text-slate-400 tracking-widest uppercase">
                                3. Geographic Scope <span className="text-[10px] font-normal lowercase text-slate-400">(optional)</span>
                            </label>
                            <div className="w-full border border-slate-300 dark:border-slate-700 rounded-[2px] p-3 min-h-[52px] bg-white dark:bg-slate-900 transition-all focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15">
                                <div className="flex flex-wrap gap-2 mb-2">
                                    {selectedScopes.map(scope => (
                                        <span key={scope.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-700 text-xs font-bold rounded-[2px] border border-blue-200">
                                            {scope.name}
                                            <button type="button" onClick={() => handleRemoveScope(scope.id)} className="hover:text-red-500 transition-colors">
                                                <X size={14} strokeWidth={3} />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                                <select 
                                    onChange={handleAddScope} 
                                    className="w-full text-sm font-medium outline-none text-slate-600 dark:text-slate-300 bg-transparent cursor-pointer"
                                    defaultValue=""
                                >
                                    <option value="" disabled>Add Territory +</option>
                                    {availableScopes.map(s => (
                                        <option key={s.id} value={s.id}>{s.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* CRITICAL WARNING */}
                    <div className="border-l-4 border-red-500 bg-white dark:bg-slate-900 shadow-xs dark:shadow-none ring-1 ring-slate-200 dark:ring-slate-800 p-5 rounded-[2px]">
                        <div className="flex gap-4">
                            <AlertTriangle size={24} className="text-red-500 shrink-0 mt-0.5" />
                            <div>
                                <h4 className="text-xs font-bold text-red-600 uppercase tracking-widest mb-1.5">Critical Action Warning</h4>
                                <p className="text-[13px] text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                                    This action will trigger automatic notifications to all barangay officials, emergency response teams, and local evacuation coordinators. Official data reporting windows will be initialized upon declaration.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer (Auto-save indicator replaces Save as Draft button) */}
                <div className="px-6 sm:px-8 py-4 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 shrink-0 flex flex-wrap items-center justify-between gap-3">
                    <AutoSaveIndicator status={saveStatus} />
                    <div className="flex items-center gap-3 ml-auto">
                        <button
                            type="button"
                            onClick={requestExit}
                            disabled={loading}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-[2px] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                            <ArrowLeft size={14} />
                            <span>Back</span>
                        </button>
                        <Button
                            type="submit"
                            variant="danger"
                            size="md"
                            leftIcon={<Megaphone size={16} strokeWidth={2.5} />}
                            isLoading={loading}
                            disabled={typesLoading || !isFormValid}
                            className="rounded-[2px] shadow-sm"
                        >
                            Declare Event
                        </Button>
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
