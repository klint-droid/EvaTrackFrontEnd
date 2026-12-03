import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2, User, Users, ShieldAlert, Check, UserPlus, UserCheck } from 'lucide-react';
import { getLookups } from '../../api/lookups/getLookups';

const EMPTY_FORM = {
    first_name: '',
    middle_name: '',
    last_name: '',
    birth_date: '',
    gender_id: '',
    relationship_id: '',
    civil_status_id: '',
    vulnerable_group_ids: [],
};

const calculateAgeFromBirthDate = (birthDate) => {
    if (!birthDate) return null;
    const dob = new Date(birthDate);
    if (Number.isNaN(dob.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
        age--;
    }
    return age >= 0 ? age : null;
};

const isSeniorGroup = (v) =>
    Number(v.id) === 1 || /elderly|senior/i.test(`${v.key || ''} ${v.label || ''}`);

const isChildGroup = (v) =>
    Number(v.id) === 2 || /child|minor/i.test(`${v.key || ''} ${v.label || ''}`);

const isPregnantGroup = (v) =>
    Number(v.id) === 4 || /pregnant/i.test(`${v.key || ''} ${v.label || ''}`);

export default function MemberModal({ open, onClose, onSave, editingMember }) {
    const [form, setForm] = useState(EMPTY_FORM);
    const [lookups, setLookups] = useState(null);
    const [loadingLookups, setLoadingLookups] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    // Fetch lookups once on mount
    useEffect(() => {
        const fetchLookups = async () => {
            try {
                const data = await getLookups();
                setLookups(data);
            } catch (err) {
                console.error(err);
            } finally {
                setLoadingLookups(false);
            }
        };

        fetchLookups();
    }, []);

    // Populate form when editing
    useEffect(() => {
        if (editingMember) {
            setForm({
                first_name:          editingMember.first_name || '',
                middle_name:         editingMember.middle_name || '',
                last_name:           editingMember.last_name || '',
                birth_date:          editingMember.birth_date || '',
                gender_id:           editingMember.gender_id || '',
                relationship_id:     editingMember.relationship_id || '',
                civil_status_id:     editingMember.civil_status_id || '',
                vulnerable_group_ids: editingMember.vulnerable_groups?.map(v => v.id) || [],
            });
        } else {
            setForm(EMPTY_FORM);
        }

        setError(null);
    }, [editingMember, open]);

    const computedAge = calculateAgeFromBirthDate(form.birth_date);
    const isSenior = computedAge !== null && computedAge >= 60;
    const isChild = computedAge !== null && computedAge < 18;
    const selectedGender = lookups?.genders?.find((g) => String(g.id) === String(form.gender_id));
    const isMale = selectedGender
        ? /^male$/i.test(String(selectedGender.label || selectedGender.key || '').trim())
        : String(form.gender_id) === '1';

    // Auto-sync Child (<18), Senior (60+), and clear Pregnant when Male
    useEffect(() => {
        const groups = lookups?.vulnerable_groups;
        if (!groups?.length) return;

        const seniorGroup = groups.find(isSeniorGroup);
        const childGroup = groups.find(isChildGroup);
        const pregnantGroup = groups.find(isPregnantGroup);

        setForm(prev => {
            let nextIds = prev.vulnerable_group_ids.filter(
                id =>
                    id !== seniorGroup?.id &&
                    id !== childGroup?.id &&
                    !(isMale && id === pregnantGroup?.id)
            );
            if (isSenior && seniorGroup) nextIds = [...nextIds, seniorGroup.id];
            if (isChild && childGroup) nextIds = [...nextIds, childGroup.id];

            const unchanged =
                nextIds.length === prev.vulnerable_group_ids.length &&
                nextIds.every((id, i) => id === prev.vulnerable_group_ids[i]);
            return unchanged ? prev : { ...prev, vulnerable_group_ids: nextIds };
        });
    }, [form.birth_date, form.gender_id, lookups, isSenior, isChild, isMale]);

    const handleVulnerableToggle = (group) => {
        if (isSeniorGroup(group) || isChildGroup(group)) return;
        if (isMale && isPregnantGroup(group)) return;
        const id = group.id;
        setForm(prev => ({
            ...prev,
            vulnerable_group_ids: prev.vulnerable_group_ids.includes(id)
                ? prev.vulnerable_group_ids.filter(v => v !== id)
                : [...prev.vulnerable_group_ids, id],
        }));
    };

    const handleSubmit = async () => {
        if (!form.first_name || !form.last_name || !form.birth_date) {
            setError('First name, last name, and birth date are required.');
            return;
        }

        setSaving(true);
        setError(null);

        try {
            await onSave(form);
            onClose();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to save member.');
        } finally {
            setSaving(false);
        }
    };

    if (!open) return null;

    return createPortal(
        <div className="fixed inset-0 w-screen h-screen flex justify-center items-center z-[9999] p-4 sm:p-6 overflow-y-auto">
            <div
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
                onClick={onClose}
            />

            <div className="relative bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-2xl lg:max-w-3xl overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-200 dark:border-slate-800 flex flex-col max-h-[90vh] my-auto text-left">

                {/* Header */}
                <div className="px-6 sm:px-7 py-4 sm:py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60 flex items-center justify-center flex-shrink-0">
                            {editingMember ? <UserCheck size={20} /> : <UserPlus size={20} />}
                        </div>
                        <div>
                            <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
                                {editingMember ? 'Edit Household Member' : 'Add Household Member'}
                            </h2>
                            <p className="text-xs text-slate-400 mt-0.5">
                                {editingMember ? 'Update demographic details and vulnerable profile.' : 'Enter personal information and vulnerable status.'}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
                        title="Close modal"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 sm:p-7 space-y-6 overflow-y-auto max-h-[calc(90vh-140px)]">
                    {error && (
                        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 flex-shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    {loadingLookups ? (
                        <div className="flex flex-col items-center justify-center py-12 text-slate-400 gap-2">
                            <Loader2 className="animate-spin text-blue-600" size={28} />
                            <p className="text-xs font-semibold">Loading lookup values...</p>
                        </div>
                    ) : (
                        <>
                            {/* Section 1: Full Name */}
                            <div className="space-y-3">
                                <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                                    <User size={13} className="text-blue-500" />
                                    <span>Personal Information</span>
                                </p>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest px-0.5">
                                            First Name <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="e.g. Juan"
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all"
                                            value={form.first_name}
                                            onChange={e => setForm({ ...form, first_name: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest px-0.5">
                                            Middle Name <span className="text-slate-400 font-normal lowercase">(optional)</span>
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="e.g. Reyes"
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all"
                                            value={form.middle_name}
                                            onChange={e => setForm({ ...form, middle_name: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest px-0.5">
                                            Last Name <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="e.g. Dela Cruz"
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all"
                                            value={form.last_name}
                                            onChange={e => setForm({ ...form, last_name: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Section 2: Demographics & Household Role */}
                            <div className="space-y-3">
                                <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                                    <Users size={13} className="text-blue-500" />
                                    <span>Demographics & Household Role</span>
                                </p>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                                    {/* Birth Date */}
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest px-0.5">
                                            Birth Date <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="date"
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all"
                                            value={form.birth_date}
                                            onChange={e => setForm({ ...form, birth_date: e.target.value })}
                                        />
                                    </div>

                                    {/* Gender Dropdown */}
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest px-0.5">
                                            Gender
                                        </label>
                                        <select
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all cursor-pointer"
                                            value={form.gender_id}
                                            onChange={e => setForm({ ...form, gender_id: Number(e.target.value) })}
                                        >
                                            <option value="">Select gender</option>
                                            {lookups?.genders?.map(g => (
                                                <option key={g.id} value={g.id}>{g.label}</option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Civil Status Dropdown */}
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest px-0.5">
                                            Civil Status
                                        </label>
                                        <select
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all cursor-pointer"
                                            value={form.civil_status_id}
                                            onChange={e => setForm({ ...form, civil_status_id: Number(e.target.value) })}
                                        >
                                            <option value="">Select civil status</option>
                                            {(lookups?.civil_statuses || lookups?.civil_status)?.map(c => (
                                                <option key={c.id} value={c.id}>{c.label}</option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Relationship Dropdown */}
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest px-0.5">
                                            Relation to Head
                                        </label>
                                        <select
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all cursor-pointer"
                                            value={form.relationship_id}
                                            onChange={e => setForm({ ...form, relationship_id: Number(e.target.value) })}
                                        >
                                            <option value="">Select relationship</option>
                                            {lookups?.relationships?.map(r => (
                                                <option key={r.id} value={r.id}>{r.label}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* Section 3: Vulnerable Groups */}
                            <div className="space-y-2.5 pt-1">
                                <div className="flex items-center justify-between">
                                    <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                                        <ShieldAlert size={13} className="text-amber-500" />
                                        <span>Vulnerable Groups / Special Needs</span>
                                    </p>
                                    {form.vulnerable_group_ids.length > 0 && (
                                        <span className="text-[10px] font-extrabold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-800/50">
                                            {form.vulnerable_group_ids.length} selected
                                        </span>
                                    )}
                                </div>

                                <div className="flex flex-wrap gap-2 pt-1">
                                    {lookups?.vulnerable_groups?.map(v => {
                                        const isAgeAuto = isSeniorGroup(v) || isChildGroup(v);
                                        const isDisabledByGender = isMale && isPregnantGroup(v);
                                        const isDisabled = isAgeAuto || isDisabledByGender;
                                        const checked = !isDisabledByGender && form.vulnerable_group_ids.includes(v.id);
                                        return (
                                            <button
                                                key={v.id}
                                                type="button"
                                                disabled={isDisabled}
                                                title={
                                                    isAgeAuto
                                                        ? 'Automatically determined from Birth Date'
                                                        : isDisabledByGender
                                                        ? 'Not applicable for Male'
                                                        : undefined
                                                }
                                                onClick={() => handleVulnerableToggle(v)}
                                                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl border transition-all ${
                                                    isDisabled
                                                        ? checked
                                                            ? 'bg-blue-600/90 text-white border-blue-600 shadow-sm cursor-not-allowed opacity-90'
                                                            : 'bg-slate-100 dark:bg-slate-800/30 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800 cursor-not-allowed opacity-65'
                                                        : checked
                                                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-600/20 cursor-pointer'
                                                        : 'bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 cursor-pointer'
                                                }`}
                                            >
                                                {checked ? (
                                                    <Check size={13} className="stroke-[3]" />
                                                ) : (
                                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                                                )}
                                                <span>{v.label}</span>
                                                {isAgeAuto && (
                                                    <span className="text-[10px] font-semibold opacity-80">(Auto)</span>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 sm:px-7 py-4 bg-slate-50/80 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={saving || loadingLookups}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-600/20 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
                    >
                        {saving && <Loader2 size={14} className="animate-spin" />}
                        <span>{saving ? 'Saving...' : editingMember ? 'Save Changes' : 'Add Member'}</span>
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}