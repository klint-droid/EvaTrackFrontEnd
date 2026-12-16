import { useState, useEffect, useMemo } from 'react';
import { X, Shield, ArrowLeft, Building2, Check } from 'lucide-react';
import FormPopup from '../ui/FormPopup';
import { sendAlert } from '../../api/alerts/sendAlert';
import { getCenters } from '../../api/evacuation/getCenters';
import AlertAudiencePicker from './AlertAudiencePicker';
import AlertChannelSelector from './AlertChannelSelector';
import AlertSchedulePanel from './AlertSchedulePanel';
import AlertCenterStatusSection from './AlertCenterStatusSection';
import AutoSaveIndicator from '../ui/AutoSaveIndicator';
import DiscardChangesModal from '../ui/DiscardChangesModal';
import { loadSavedDraft, useAutoSaveForm } from '../../hooks/useAutoSaveForm';
import { useFormExitGuard } from '../../hooks/useFormExitGuard';
import {
    computeCenterStatusMeta,
    composeAlertPayloadMessage,
} from '../../utils/alertMessageParser';
import {
    validateRequiredText,
    validatePositiveInteger,
    validateFutureDateTime,
    hasErrors,
} from '../../utils/formValidation';

const DRAFT_KEY = 'create_official_alert';

const INITIAL_DRAFT = {
    form: {
        message: '',
        scheduled_at: '',
        is_recurring: false,
        recurrence_type: 'daily',
        recurrence_interval_value: 3,
        recurrence_interval_unit: 'hours',
        recurrence_end_at: '',
    },
    channels: {
        sms: true,
        push: true,
        inApp: true,
    },
    selectedTargets: [{ type: 'not_evacuated', id: 'not_evacuated' }],
    isScheduled: false,
    includeCenterStatus: false,
    selectedCenterIds: null, // null = all active centers once loaded
};

export default function CreateAlertForm({ onClose, onSent }) {
    const initial = useMemo(() => loadSavedDraft(DRAFT_KEY, INITIAL_DRAFT), []);

    const [form, setForm] = useState({ ...INITIAL_DRAFT.form, ...(initial.data?.form || {}) });
    const [channels, setChannels] = useState({ ...INITIAL_DRAFT.channels, ...(initial.data?.channels || {}) });
    const [selectedTargets, setSelectedTargets] = useState(
        Array.isArray(initial.data?.selectedTargets) && initial.data.selectedTargets.length > 0
            ? initial.data.selectedTargets
            : INITIAL_DRAFT.selectedTargets
    );
    const [isScheduled, setIsScheduled] = useState(Boolean(initial.data?.isScheduled));
    const [includeCenterStatus, setIncludeCenterStatus] = useState(Boolean(initial.data?.includeCenterStatus));
    const [selectedCenterIds, setSelectedCenterIds] = useState(
        Array.isArray(initial.data?.selectedCenterIds) ? initial.data.selectedCenterIds : null
    );

    const [centers, setCenters] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [touched, setTouched] = useState({});

    const draftPayload = useMemo(
        () => ({
            form,
            channels,
            selectedTargets,
            isScheduled,
            includeCenterStatus,
            selectedCenterIds,
        }),
        [form, channels, selectedTargets, isScheduled, includeCenterStatus, selectedCenterIds]
    );

    const { saveStatus, clearDraft } = useAutoSaveForm({
        storageKey: DRAFT_KEY,
        data: draftPayload,
        enabled: !loading,
        initialRestored: initial.restored,
        isEmpty: (d) =>
            !String(d.form?.message || '').trim() &&
            !d.includeCenterStatus &&
            !d.isScheduled &&
            !d.form?.is_recurring,
    });

    const isDirty = useMemo(() => {
        const hasMessage = Boolean(String(form.message || '').trim());
        const targetsChanged =
            JSON.stringify(selectedTargets) !== JSON.stringify(INITIAL_DRAFT.selectedTargets);
        const channelsChanged =
            channels.sms !== INITIAL_DRAFT.channels.sms ||
            channels.push !== INITIAL_DRAFT.channels.push ||
            channels.inApp !== INITIAL_DRAFT.channels.inApp;
        return Boolean(
            hasMessage ||
            includeCenterStatus ||
            isScheduled ||
            form.is_recurring ||
            targetsChanged ||
            channelsChanged
        );
    }, [form.message, form.is_recurring, includeCenterStatus, isScheduled, selectedTargets, channels]);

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
            setForm({ ...INITIAL_DRAFT.form });
            setChannels({ ...INITIAL_DRAFT.channels });
            setSelectedTargets(INITIAL_DRAFT.selectedTargets);
            setIsScheduled(false);
            setIncludeCenterStatus(false);
            setSelectedCenterIds(null);
            setTouched({});
            setError(null);
        },
        onExit: onClose,
    });

    useEffect(() => {
        getCenters().then((res) => {
            const list = Array.isArray(res) ? res : (res?.data ?? []);
            setCenters(list);
        });
    }, []);

    // Active evacuation centers (exclude disabled/inactive shelters from status attachment)
    const activeCenters = useMemo(
        () =>
            centers.filter(
                (c) => String(c.status || 'active').toLowerCase() !== 'inactive'
            ),
        [centers]
    );

    const formattedCenters = useMemo(
        () => activeCenters.map((c) => computeCenterStatusMeta(c)),
        [activeCenters]
    );

    const effectiveSelectedCenterIds = useMemo(() => {
        if (Array.isArray(selectedCenterIds)) {
            const validIds = new Set(formattedCenters.map((c) => String(c.id)));
            return selectedCenterIds.filter((id) => validIds.has(String(id)));
        }
        return formattedCenters.map((c) => String(c.id));
    }, [selectedCenterIds, formattedCenters]);

    const handleToggleIncludeCenterStatus = () => {
        if (!includeCenterStatus && activeCenters.length === 0) {
            setError('No active evacuation centers found to include status.');
            return;
        }
        setError(null);
        setIncludeCenterStatus((prev) => {
            const next = !prev;
            if (next && selectedCenterIds === null) {
                setSelectedCenterIds(formattedCenters.map((c) => String(c.id)));
            }
            return next;
        });
    };

    const handleToggleCenterId = (id) => {
        const strId = String(id);
        setSelectedCenterIds((prev) => {
            const base = Array.isArray(prev) ? prev : formattedCenters.map((c) => String(c.id));
            return base.includes(strId) ? base.filter((x) => x !== strId) : [...base, strId];
        });
    };

    const handleSelectAllCenters = (selectAll) => {
        setSelectedCenterIds(selectAll ? formattedCenters.map((c) => String(c.id)) : []);
    };

    const validationErrors = useMemo(() => {
        const errs = {
            message: validateRequiredText(form.message, 'Alert message', { max: 500 }),
            targets: selectedTargets.length === 0 ? 'Select at least one target audience.' : null,
            channels: !channels.sms && !channels.push ? 'Select at least one delivery channel (SMS or Push).' : null,
            centerStatus:
                includeCenterStatus && effectiveSelectedCenterIds.length === 0
                    ? 'Select at least one evacuation center or turn off "Include Center Status".'
                    : null,
            scheduled_at: isScheduled
                ? validateFutureDateTime(form.scheduled_at, 'Scheduled date & time', { required: true })
                : null,
            recurrence_end_at: form.is_recurring
                ? validateFutureDateTime(form.recurrence_end_at, 'Recurrence end date & time', {
                      required: true,
                      afterValue: isScheduled ? form.scheduled_at : null,
                  })
                : null,
            recurrence_interval_value:
                form.is_recurring && form.recurrence_type === 'custom'
                    ? validatePositiveInteger(form.recurrence_interval_value, 'Repeat interval', { min: 1, max: 10000 })
                    : null,
        };
        return errs;
    }, [
        form.message,
        form.scheduled_at,
        form.is_recurring,
        form.recurrence_type,
        form.recurrence_interval_value,
        form.recurrence_end_at,
        selectedTargets,
        channels.sms,
        channels.push,
        includeCenterStatus,
        effectiveSelectedCenterIds,
        isScheduled,
    ]);

    const isFormValid = !hasErrors(validationErrors);

    const handleSubmit = async (e) => {
        e?.preventDefault();
        setTouched({
            message: true,
            targets: true,
            channels: true,
            centerStatus: true,
            scheduled_at: true,
            recurrence_end_at: true,
            recurrence_interval_value: true,
        });

        if (!isFormValid) {
            const firstErr = Object.values(validationErrors).find(Boolean);
            setError(firstErr || 'Please complete all required fields with valid values.');
            return;
        }

        const channelVal =
            channels.sms && !channels.push
                ? 'sms'
                : !channels.sms && channels.push
                ? 'push'
                : 'both';

        const chosenCenters = activeCenters.filter((c) =>
            effectiveSelectedCenterIds.includes(String(c.evacuation_center_id))
        );
        const finalMessage = composeAlertPayloadMessage(
            form.message,
            includeCenterStatus,
            chosenCenters
        );

        setLoading(true);
        setError(null);

        try {
            const promises = selectedTargets.map((target) => {
                let targetFilter = 'all';
                let centerId;

                if (target.type === 'not_evacuated') {
                    targetFilter = 'not_evacuated';
                } else if (target.type === 'center') {
                    targetFilter = 'all';
                    centerId = target.id;
                }

                const payload = {
                    message: finalMessage,
                    channel: channelVal,
                    target_filter: targetFilter,
                    evacuation_center_id: centerId,
                };

                if (isScheduled && form.scheduled_at) {
                    payload.scheduled_at = form.scheduled_at;
                }

                if (form.is_recurring) {
                    payload.is_recurring = true;
                    payload.recurrence_type = form.recurrence_type;
                    payload.recurrence_end_at = form.recurrence_end_at;
                    if (form.recurrence_type === 'custom') {
                        const val = Math.max(1, parseInt(form.recurrence_interval_value, 10) || 1);
                        const unit = form.recurrence_interval_unit || 'hours';
                        const multipliers = { minutes: 1, hours: 60, days: 1440, weeks: 10080 };
                        const minutes = val * (multipliers[unit] || 60);

                        payload.recurrence_interval_value = val;
                        payload.recurrence_interval_unit = unit;
                        payload.recurrence_interval_minutes = minutes;
                    }
                }

                return sendAlert(payload);
            });

            const results = await Promise.all(promises);
            clearDraft();
            onSent(results);
            onClose();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to send alert(s).');
            setLoading(false);
        }
    };

    return (
        <FormPopup isOpen={true} maxWidth="max-w-3xl">
            {/* Pop-up Form Container (subtle 2px border radius — distinct from rounded-2xl modal dialogs) */}
            <form
                onSubmit={handleSubmit}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2px] shadow-2xl w-full max-h-[92vh] flex flex-col overflow-hidden text-left"
            >
                {/* Header */}
                <div className="px-6 sm:px-8 py-5 border-b border-slate-200/80 dark:border-slate-800 flex items-start justify-between gap-4 bg-white dark:bg-slate-900 shrink-0">
                    <div className="min-w-0">
                        <h2 className="text-xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
                            Create Official Alert
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">
                            Compose an emergency directive, optionally attach structured evacuation center status, and configure broadcast delivery.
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

                {/* Scrollable Form Body (2px border radius on all form containers & fields) */}
                <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 space-y-6 bg-white dark:bg-slate-900">
                    {error && (
                        <div className="bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 p-3.5 rounded-[2px] text-xs sm:text-sm font-semibold border border-rose-200 dark:border-rose-900/60">
                            {error}
                        </div>
                    )}

                    {/* 1. Primary Alert Message */}
                    <div className="space-y-2.5 p-4 sm:p-5 bg-slate-50/60 dark:bg-slate-950/30 border border-slate-200 dark:border-slate-800 rounded-[2px]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <label
                                htmlFor="alert-message-input"
                                className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1"
                            >
                                <span>Alert Message</span>
                                <span className="text-rose-500">*</span>
                            </label>
                            <button
                                type="button"
                                onClick={handleToggleIncludeCenterStatus}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-[2px] border transition-all ${
                                    includeCenterStatus
                                        ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                                        : 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                                }`}
                            >
                                {includeCenterStatus ? <Check size={13} /> : <Building2 size={13} />}
                                <span>{includeCenterStatus ? 'Center Status Included' : 'Include Center Status'}</span>
                            </button>
                        </div>

                        <textarea
                            id="alert-message-input"
                            rows={4}
                            value={form.message}
                            onBlur={() => setTouched((t) => ({ ...t, message: true }))}
                            onChange={(e) => {
                                setForm({ ...form, message: e.target.value.slice(0, 500) });
                                setTouched((t) => ({ ...t, message: true }));
                                if (error) setError(null);
                            }}
                            placeholder="Enter official directive or situational update..."
                            className={`w-full p-3.5 bg-white dark:bg-slate-900 border rounded-[2px] text-sm outline-none focus:ring-2 transition-all resize-y text-slate-800 dark:text-slate-100 font-medium placeholder-slate-400 ${
                                touched.message && validationErrors.message
                                    ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/15'
                                    : 'border-slate-300 dark:border-slate-700 focus:border-blue-500 focus:ring-blue-500/15'
                            }`}
                        />

                        {touched.message && validationErrors.message && (
                            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                {validationErrors.message}
                            </p>
                        )}

                        <div className="flex justify-between items-center text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                            <span>Event details and portal link are attached automatically on dispatch.</span>
                            <span className="font-mono">{form.message.length} / 500</span>
                        </div>
                    </div>

                    {/* 2. Separated Structured Evacuation Center Status Section */}
                    {includeCenterStatus && (
                        <div className="space-y-1.5">
                            <AlertCenterStatusSection
                                centers={formattedCenters}
                                selectable
                                selectedIds={effectiveSelectedCenterIds}
                                onToggleCenter={handleToggleCenterId}
                                onSelectAll={handleSelectAllCenters}
                                title="Evacuation Center Status (Attached Separately)"
                            />
                            {validationErrors.centerStatus && (
                                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                    {validationErrors.centerStatus}
                                </p>
                            )}
                        </div>
                    )}

                    {/* 3. Audience & Delivery Channels */}
                    <div className="space-y-5 p-4 sm:p-5 bg-slate-50/60 dark:bg-slate-950/30 border border-slate-200 dark:border-slate-800 rounded-[2px]">
                        <div className="space-y-1.5">
                            <AlertAudiencePicker
                                centers={activeCenters}
                                selectedTargets={selectedTargets}
                                onChangeTargets={setSelectedTargets}
                            />
                            {validationErrors.targets && (
                                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                    {validationErrors.targets}
                                </p>
                            )}
                        </div>

                        <div className="border-t border-slate-200/70 dark:border-slate-800 pt-5 space-y-1.5">
                            <AlertChannelSelector
                                channels={channels}
                                onChangeChannels={setChannels}
                            />
                            {validationErrors.channels && (
                                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                    {validationErrors.channels}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* 4. Schedule & Recurrence */}
                    <div className="p-4 sm:p-5 bg-slate-50/60 dark:bg-slate-950/30 border border-slate-200 dark:border-slate-800 rounded-[2px] space-y-2">
                        <AlertSchedulePanel
                            form={form}
                            setForm={setForm}
                            isScheduled={isScheduled}
                            setIsScheduled={setIsScheduled}
                        />
                        {(validationErrors.scheduled_at || validationErrors.recurrence_end_at || validationErrors.recurrence_interval_value) && (
                            <div className="space-y-1 pt-1">
                                {validationErrors.scheduled_at && (
                                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                        {validationErrors.scheduled_at}
                                    </p>
                                )}
                                {validationErrors.recurrence_interval_value && (
                                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                        {validationErrors.recurrence_interval_value}
                                    </p>
                                )}
                                {validationErrors.recurrence_end_at && (
                                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                        {validationErrors.recurrence_end_at}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer: Auto-save status on left, Back + Submit on right (No Save Draft button) */}
                <div className="px-6 sm:px-8 py-4 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/95 shrink-0 flex flex-wrap items-center justify-between gap-3">
                    <AutoSaveIndicator status={saveStatus} />

                    <div className="flex items-center gap-3 ml-auto">
                        <button
                            type="button"
                            onClick={requestExit}
                            disabled={loading}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-[2px] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
                        >
                            <ArrowLeft size={14} />
                            <span>Back</span>
                        </button>
                        <button
                            type="submit"
                            disabled={loading || !isFormValid}
                            className="inline-flex items-center gap-2 px-5 py-2 bg-blue-600 text-white text-xs sm:text-sm font-bold rounded-[2px] shadow-sm hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <Shield size={15} strokeWidth={2.5} />
                            <span>{loading ? 'Broadcasting...' : 'Confirm & Broadcast'}</span>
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
