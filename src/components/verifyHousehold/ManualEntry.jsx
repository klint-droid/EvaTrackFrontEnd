import React, { useMemo, useState, useEffect } from "react";
import {
    X, AlertCircle, UserPlus, Plus, Loader2, Info, Users, Phone, UserCheck,
    Trash2, Calendar, ShieldCheck, ArrowLeft
} from "lucide-react";
import AutoSaveIndicator from "../ui/AutoSaveIndicator";
import DiscardChangesModal from "../ui/DiscardChangesModal";
import FormPopup from "../ui/FormPopup";
import { useFormExitGuard } from "../../hooks/useFormExitGuard";
import {
    getAgeInfo as computeAgeInfo,
    isMaleGender as checkIsMaleGender,
} from "../../utils/memberDemographics";
import {
    validateRequiredText,
    validateOptionalPhone,
    validateBirthDate,
} from "../../utils/formValidation";

export default function ManualEntry({
    isOpen,
    onClose,
    message,
    headName,
    setHeadName,
    householdName,
    setHouseholdName,
    contactNumber,
    setContactNumber,
    walkInMembers = [],
    walkInSaveStatus = "idle",
    onDiscard,
    addWalkInMember,
    removeWalkInMember,
    updateWalkInMember,
    lookups,
    calculateAge,
    handleCreate,
    loading
}) {
    const relationships = lookups?.relationships || [];
    const genders = lookups?.genders || [];
    const [touched, setTouched] = useState({});
    const todayStr = new Date().toISOString().split("T")[0];

    useEffect(() => {
        if (!isOpen) setTouched({});
    }, [isOpen]);

    const validation = useMemo(() => {
        const contactError = validateOptionalPhone(contactNumber);
        const memberErrors = {};
        let hasAnyError = Boolean(contactError) || walkInMembers.length === 0;

        walkInMembers.forEach((m, idx) => {
            const key = m.id || idx;
            const errs = {
                first_name: validateRequiredText(m.first_name, "First name", { max: 100 }),
                last_name: validateRequiredText(m.last_name, "Last name", { max: 100 }),
                birth_date: validateBirthDate(m.birth_date, { required: true }),
            };
            memberErrors[key] = errs;
            if (errs.first_name || errs.last_name || errs.birth_date) {
                hasAnyError = true;
            }
        });

        return { contactError, memberErrors, isValid: !hasAnyError };
    }, [contactNumber, walkInMembers]);

    const isDirty = useMemo(() => {
        if (!isOpen) return false;
        const hasMemberInput =
            Array.isArray(walkInMembers) &&
            (walkInMembers.length > 1 ||
                Boolean(String(walkInMembers[0]?.first_name || "").trim()) ||
                Boolean(String(walkInMembers[0]?.middle_name || "").trim()) ||
                Boolean(String(walkInMembers[0]?.last_name || "").trim()) ||
                Boolean(String(walkInMembers[0]?.birth_date || "").trim()) ||
                Boolean(walkInMembers[0]?.gender_id) ||
                Boolean(walkInMembers[0]?.is_pwd) ||
                Boolean(walkInMembers[0]?.is_pregnant));
        return Boolean(
            String(headName || "").trim() ||
            String(householdName || "").trim() ||
            String(contactNumber || "").trim() ||
            hasMemberInput
        );
    }, [isOpen, headName, householdName, contactNumber, walkInMembers]);

    const {
        showConfirm: showDiscardConfirm,
        requestExit,
        continueEditing,
        confirmDiscard,
    } = useFormExitGuard({
        isOpen: Boolean(isOpen),
        isDirty,
        disabled: Boolean(loading),
        onDiscard: () => {
            onDiscard?.();
            setTouched({});
        },
        onExit: onClose,
    });

    if (!isOpen) return null;

    const getAgeInfo = (birthDate) => computeAgeInfo(birthDate, calculateAge);
    const isMaleGender = (genderId) => checkIsMaleGender(genderId, genders);

    return (
        <FormPopup isOpen={isOpen} maxWidth="max-w-4xl">
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    const allTouched = { contactNumber: true };
                    walkInMembers.forEach((m, idx) => {
                        const key = m.id || idx;
                        allTouched[`${key}_first_name`] = true;
                        allTouched[`${key}_last_name`] = true;
                        allTouched[`${key}_birth_date`] = true;
                    });
                    setTouched(allTouched);
                    if (!validation.isValid) return;
                    handleCreate?.();
                }}
                noValidate
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2px] shadow-2xl max-h-[92vh] flex flex-col overflow-hidden text-left"
            >
                {/* Pop-up Form Header */}
                <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 shrink-0">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight">
                                On-Site Walk-In Registration
                            </h2>
                            <span className="px-2 py-0.5 rounded-[2px] text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200/70 dark:border-blue-800/60">
                                Walk-In Intake Form
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Register arriving walk-in households on the spot and admit them directly
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={requestExit}
                        disabled={loading}
                        aria-label="Close form"
                        className="p-1.5 rounded-[2px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Scrollable Form Body */}
                <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
                {/* Inline Validation Error Banner */}
                {message?.type === "error" && (
                    <div className="flex items-center gap-2.5 p-3.5 rounded-[2px] border bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/60 dark:border-rose-900/60 dark:text-rose-300 text-xs font-semibold">
                        <AlertCircle size={16} className="shrink-0" />
                        <span>{message.text}</span>
                    </div>
                )}

                {/* Informative Walk-In Alert Banner */}
                <div className="flex items-start gap-3 p-3.5 bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/50 rounded-[2px] text-blue-900 dark:text-blue-200 text-xs leading-relaxed">
                    <Info size={16} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                    <p className="text-blue-700 dark:text-blue-300">
                        Add each arriving family member below — your progress is saved automatically while typing, and every added member will be created and marked as <strong>Evacuated</strong> only when you submit.
                    </p>
                </div>

                {/* Household Basic Details Section */}
                <div className="bg-slate-50/70 dark:bg-slate-950/30 border border-slate-200 dark:border-slate-800 rounded-[2px] p-4 sm:p-5 space-y-4">
                    <div className="flex items-center gap-2 pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
                        <UserPlus size={15} className="text-blue-600 dark:text-blue-400" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                            Household Information
                        </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Household / Family Name */}
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                                <UserCheck size={13} className="text-slate-400" />
                                <span>Family / Household Name</span>
                            </label>
                            <input
                                value={householdName}
                                onChange={(e) => setHouseholdName(e.target.value)}
                                placeholder={walkInMembers[0]?.last_name ? `${walkInMembers[0].last_name} Household` : "e.g. Dela Cruz Household"}
                                className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-[2px] text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all"
                            />
                            <p className="text-[10px] text-slate-400">Family identifier for evacuation logs and relief goods</p>
                        </div>

                        {/* Contact Number */}
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                                <Phone size={13} className="text-slate-400" />
                                <span>Contact Number (Optional)</span>
                            </label>
                            <input
                                type="tel"
                                value={contactNumber}
                                onBlur={() => setTouched((t) => ({ ...t, contactNumber: true }))}
                                onChange={(e) => {
                                    setContactNumber(e.target.value);
                                    setTouched((t) => ({ ...t, contactNumber: true }));
                                }}
                                placeholder="e.g. 09171234567"
                                className={`w-full px-3.5 py-2 bg-white dark:bg-slate-900 border rounded-[2px] text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:ring-2 outline-none transition-all font-mono ${
                                    touched.contactNumber && validation.contactError
                                        ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/15"
                                        : "border-slate-300 dark:border-slate-700 focus:ring-blue-500/20 focus:border-blue-600"
                                }`}
                            />
                            {touched.contactNumber && validation.contactError ? (
                                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validation.contactError}</p>
                            ) : (
                                <p className="text-[10px] text-slate-400">For SMS alerts, relief notifications, and status verification</p>
                            )}
                        </div>
                    </div>
                </div>

                    {/* Arriving Members Intake Section */}
                    <div className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-800">
                            <div className="flex items-center gap-2.5">
                                <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                                    <Users size={15} />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                                            Arriving Family Members
                                        </h3>
                                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                            {walkInMembers.length} {walkInMembers.length === 1 ? "Member" : "Members"}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Member Cards List */}
                        <div className="space-y-4">
                            {walkInMembers.map((member, idx) => {
                                const memberKey = member.id || idx;
                                const mErr = validation.memberErrors[memberKey] || {};
                                const ageInfo = getAgeInfo(member.birth_date);
                                const isHead = member.is_household_head || idx === 0;
                                const isMale = isMaleGender(member.gender_id);

                                return (
                                    <div
                                        key={member.id || idx}
                                        className={`rounded-[2px] border p-4 transition-all space-y-3.5 ${
                                            isHead
                                                ? "bg-blue-50/30 dark:bg-blue-950/20 border-blue-200/70 dark:border-blue-900/40 shadow-xs"
                                                : "bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 shadow-xs"
                                        }`}
                                    >
                                        {/* Card Header */}
                                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800/80">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-black tracking-wider uppercase ${
                                                    isHead
                                                        ? "bg-blue-600 text-white"
                                                        : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                                                }`}>
                                                    {isHead ? "Head of Household" : `Family Member #${idx + 1}`}
                                                </span>

                                                {ageInfo && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                                        <span>Age: {ageInfo.age} yrs</span>
                                                        {ageInfo.isSenior && <span className="text-amber-600 font-bold">(Senior)</span>}
                                                        {ageInfo.isChild && <span className="text-blue-600 font-bold">(Child)</span>}
                                                    </span>
                                                )}
                                            </div>

                                            {!isHead && (
                                                <button
                                                    type="button"
                                                    onClick={() => removeWalkInMember(member.id)}
                                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                                                    title="Remove this member"
                                                >
                                                    <Trash2 size={15} />
                                                </button>
                                            )}
                                        </div>

                                        {/* Form Fields Grid */}
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            {/* First Name */}
                                            <div className="space-y-1">
                                                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                                    First Name <strong className="text-rose-500">*</strong>
                                                </label>
                                                <input
                                                    maxLength={100}
                                                    value={member.first_name || ""}
                                                    onBlur={() => setTouched((t) => ({ ...t, [`${memberKey}_first_name`]: true }))}
                                                    onChange={(e) => {
                                                        updateWalkInMember(member.id, "first_name", e.target.value);
                                                        setTouched((t) => ({ ...t, [`${memberKey}_first_name`]: true }));
                                                        if (isHead) {
                                                            setHeadName(`${e.target.value} ${member.last_name || ""}`.trim());
                                                        }
                                                    }}
                                                    placeholder="e.g. Juan"
                                                    className={`w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border rounded-[2px] text-xs font-medium text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 outline-none ${
                                                        touched[`${memberKey}_first_name`] && mErr.first_name
                                                            ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/15"
                                                            : "border-slate-300 dark:border-slate-700 focus:ring-blue-500/20 focus:border-blue-600"
                                                    }`}
                                                />
                                                {touched[`${memberKey}_first_name`] && mErr.first_name && (
                                                    <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">{mErr.first_name}</p>
                                                )}
                                            </div>

                                            {/* Middle Name */}
                                            <div className="space-y-1">
                                                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                                    Middle Name
                                                </label>
                                                <input
                                                    maxLength={100}
                                                    value={member.middle_name || ""}
                                                    onChange={(e) => updateWalkInMember(member.id, "middle_name", e.target.value)}
                                                    placeholder="Optional"
                                                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-[2px] text-xs font-medium text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none"
                                                />
                                            </div>

                                            {/* Last Name */}
                                            <div className="space-y-1">
                                                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                                    Last Name <strong className="text-rose-500">*</strong>
                                                </label>
                                                <input
                                                    maxLength={100}
                                                    value={member.last_name || ""}
                                                    onBlur={() => setTouched((t) => ({ ...t, [`${memberKey}_last_name`]: true }))}
                                                    onChange={(e) => {
                                                        updateWalkInMember(member.id, "last_name", e.target.value);
                                                        setTouched((t) => ({ ...t, [`${memberKey}_last_name`]: true }));
                                                        if (isHead) {
                                                            setHeadName(`${member.first_name || ""} ${e.target.value}`.trim());
                                                        }
                                                    }}
                                                    placeholder="e.g. Dela Cruz"
                                                    className={`w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border rounded-[2px] text-xs font-medium text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 outline-none ${
                                                        touched[`${memberKey}_last_name`] && mErr.last_name
                                                            ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/15"
                                                            : "border-slate-300 dark:border-slate-700 focus:ring-blue-500/20 focus:border-blue-600"
                                                    }`}
                                                />
                                                {touched[`${memberKey}_last_name`] && mErr.last_name && (
                                                    <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">{mErr.last_name}</p>
                                                )}
                                            </div>

                                            {/* Birth Date */}
                                            <div className="space-y-1">
                                                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1">
                                                    <Calendar size={11} className="text-slate-400" />
                                                    <span>Birth Date <strong className="text-rose-500">*</strong></span>
                                                </label>
                                                <input
                                                    type="date"
                                                    max={todayStr}
                                                    value={member.birth_date || ""}
                                                    onBlur={() => setTouched((t) => ({ ...t, [`${memberKey}_birth_date`]: true }))}
                                                    onChange={(e) => {
                                                        updateWalkInMember(member.id, "birth_date", e.target.value);
                                                        setTouched((t) => ({ ...t, [`${memberKey}_birth_date`]: true }));
                                                    }}
                                                    className={`w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border rounded-[2px] text-xs font-medium text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 outline-none cursor-pointer ${
                                                        touched[`${memberKey}_birth_date`] && mErr.birth_date
                                                            ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/15"
                                                            : "border-slate-300 dark:border-slate-700 focus:ring-blue-500/20 focus:border-blue-600"
                                                    }`}
                                                />
                                                {touched[`${memberKey}_birth_date`] && mErr.birth_date && (
                                                    <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">{mErr.birth_date}</p>
                                                )}
                                            </div>

                                            {/* Gender */}
                                            <div className="space-y-1">
                                                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                                    Gender <strong className="text-rose-500">*</strong>
                                                </label>
                                                <select
                                                    value={member.gender_id || ""}
                                                    onChange={(e) => {
                                                        const nextGender = e.target.value;
                                                        updateWalkInMember(member.id, "gender_id", nextGender);
                                                        if (isMaleGender(nextGender) && member.is_pregnant) {
                                                            updateWalkInMember(member.id, "is_pregnant", false);
                                                        }
                                                    }}
                                                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-[2px] text-xs font-medium text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none cursor-pointer"
                                                >
                                                    <option value="">Select Gender</option>
                                                    {genders.length > 0 ? (
                                                        genders.map((g) => (
                                                            <option key={g.id} value={g.id}>
                                                                {g.label}
                                                            </option>
                                                        ))
                                                    ) : (
                                                        <>
                                                            <option value="1">Male</option>
                                                            <option value="2">Female</option>
                                                            <option value="3">Other</option>
                                                        </>
                                                    )}
                                                </select>
                                            </div>

                                            {/* Relationship to Head */}
                                            <div className="space-y-1">
                                                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                                    Relationship to Head <strong className="text-rose-500">*</strong>
                                                </label>
                                                {isHead ? (
                                                    <div className="px-3 py-2 bg-blue-50/80 dark:bg-blue-900/30 border border-blue-200/80 dark:border-blue-800 rounded-[2px] text-xs font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                                                        <ShieldCheck size={14} className="text-blue-500" />
                                                        <span>Head of Household</span>
                                                    </div>
                                                ) : (
                                                    <select
                                                        value={member.relationship_id || ""}
                                                        onChange={(e) => updateWalkInMember(member.id, "relationship_id", e.target.value)}
                                                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-[2px] text-xs font-medium text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none cursor-pointer"
                                                    >
                                                        <option value="">Select Relationship</option>
                                                        {relationships
                                                            .filter((r) => r.id !== 1 && !r.is_head)
                                                            .map((r) => (
                                                                <option key={r.id} value={r.id}>
                                                                    {r.label}
                                                                </option>
                                                            ))}
                                                    </select>
                                                )}
                                            </div>
                                        </div>

                                        {/* Vulnerability & Special Needs Checkboxes */}
                                        <div className="pt-1.5 flex flex-wrap items-center gap-4 text-xs">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                                Vulnerabilities:
                                            </span>

                                            <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-200 font-medium select-none">
                                                <input
                                                    type="checkbox"
                                                    checked={!!member.is_pwd}
                                                    onChange={(e) => updateWalkInMember(member.id, "is_pwd", e.target.checked)}
                                                    className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                                />
                                                <span>PWD</span>
                                            </label>

                                            <label
                                                title={isMale ? "Not applicable for Male" : undefined}
                                                className={`flex items-center gap-1.5 font-medium select-none ${
                                                    isMale
                                                        ? "text-slate-400 dark:text-slate-500 opacity-60 cursor-not-allowed"
                                                        : "text-slate-700 dark:text-slate-200 cursor-pointer"
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={!isMale && !!member.is_pregnant}
                                                    disabled={isMale}
                                                    onChange={(e) => updateWalkInMember(member.id, "is_pregnant", e.target.checked)}
                                                    className={`w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 ${
                                                        isMale ? "cursor-not-allowed" : "cursor-pointer"
                                                    }`}
                                                />
                                                <span>Pregnant</span>
                                            </label>

                                            <label
                                                title="Automatically determined from Birth Date (under 18 years old)"
                                                className={`flex items-center gap-1.5 select-none cursor-not-allowed ${
                                                    ageInfo?.isChild
                                                        ? "text-blue-700 dark:text-blue-300 font-semibold"
                                                        : "text-slate-400 dark:text-slate-500 font-medium opacity-70"
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={!!ageInfo?.isChild}
                                                    disabled
                                                    readOnly
                                                    className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 accent-blue-600 cursor-not-allowed"
                                                />
                                                <span>Child</span>
                                                <span className="text-[10px] font-bold opacity-75">(Auto)</span>
                                            </label>

                                            <label
                                                title="Automatically determined from Birth Date (60 years old and above)"
                                                className={`flex items-center gap-1.5 select-none cursor-not-allowed ${
                                                    ageInfo?.isSenior
                                                        ? "text-amber-700 dark:text-amber-300 font-semibold"
                                                        : "text-slate-400 dark:text-slate-500 font-medium opacity-70"
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={!!ageInfo?.isSenior}
                                                    disabled
                                                    readOnly
                                                    className="w-3.5 h-3.5 rounded border-slate-300 text-amber-600 accent-amber-600 cursor-not-allowed"
                                                />
                                                <span>Senior</span>
                                                <span className="text-[10px] font-bold opacity-75">(Auto)</span>
                                            </label>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Add Member Button */}
                        <button
                            type="button"
                            onClick={addWalkInMember}
                            className="w-full py-2.5 px-4 border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500 rounded-[2px] bg-slate-50/60 hover:bg-blue-50/50 dark:bg-slate-900/40 dark:hover:bg-blue-950/20 text-slate-700 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer group active:scale-[0.99]"
                        >
                            <Plus size={14} />
                            <span>Add Another Family Member</span>
                        </button>
                    </div>
                </div>

                {/* Form Footer */}
                <div className="px-5 sm:px-6 py-4 bg-slate-50/90 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 shrink-0 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-3 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <div className="flex items-center gap-2">
                            <span>Total Arriving Members:</span>
                            <span className="px-2 py-0.5 rounded-[2px] bg-blue-600 text-white text-xs font-black">
                                {walkInMembers.length}
                            </span>
                        </div>
                        <AutoSaveIndicator status={walkInSaveStatus} />
                    </div>

                    <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                        <button
                            type="button"
                            onClick={requestExit}
                            disabled={loading}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-bold transition-colors cursor-pointer"
                        >
                            <ArrowLeft size={13} />
                            <span>Back</span>
                        </button>
                        <button
                            type="submit"
                            disabled={!validation.isValid || loading}
                            className="flex-1 sm:flex-initial px-5 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold text-xs rounded-[2px] shadow-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                        >
                            {loading ? (
                                <Loader2 className="animate-spin" size={15} />
                            ) : (
                                <>
                                    <Plus size={15} />
                                    <span>Create &amp; Admit Household ({walkInMembers.length})</span>
                                </>
                            )}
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
