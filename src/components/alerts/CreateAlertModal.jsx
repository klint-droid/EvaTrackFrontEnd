import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Shield } from 'lucide-react';
import { sendAlert } from '../../api/alerts/sendAlert';
import { getCenters } from '../../api/evacuation/getCenters';
import { getEvents } from '../../api/events/getEvents';
import AlertAudiencePicker from './AlertAudiencePicker';
import AlertChannelSelector from './AlertChannelSelector';
import AlertSchedulePanel from './AlertSchedulePanel';
import AlertMobilePreview from './AlertMobilePreview';

const INITIAL_FORM = {
    message: '',
    scheduled_at: '',
    is_recurring: false,
    recurrence_type: 'daily',
    recurrence_interval_value: 3,
    recurrence_interval_unit: 'hours',
    recurrence_end_at: '',
};

export default function CreateAlertModal({ onClose, onSent }) {
    const [form, setForm] = useState(INITIAL_FORM);
    const [channels, setChannels] = useState({
        sms: true,
        push: true,
        inApp: true,
    });
    const [selectedTargets, setSelectedTargets] = useState([
        { type: 'not_evacuated', id: 'not_evacuated' },
    ]);
    const [isScheduled, setIsScheduled] = useState(false);

    const [centers, setCenters] = useState([]);
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        getCenters().then((res) => setCenters(Array.isArray(res) ? res : (res?.data ?? [])));
        getEvents().then((res) => setEvents((res.data || []).filter((e) => !e.ended_at)));
    }, []);

    const appendCenterStatus = () => {
        if (!centers || centers.length === 0) {
            setError('No evacuation centers found to include status.');
            return;
        }

        const statusList = centers
            .map((c) => {
                const capacity = Number(c.capacity) || 1;
                const current = Number(c.current_occupancy) || 0;
                const pct = Math.min(100, Math.round((current / capacity) * 100));
                const statusDesc = pct >= 100 ? 'FULL' : pct >= 80 ? 'near full' : 'space available';
                return `${c.name} (${pct}% occupied, ${statusDesc})`;
            })
            .join(', ');

        const statusText = `CENTER STATUS: ${statusList}.`;

        setForm((prev) => {
            const currentMsg = (prev.message || '').trim();
            if (currentMsg.includes(statusText)) {
                return prev;
            }
            const combined = currentMsg ? `${currentMsg}\n\n${statusText}` : statusText;
            return { ...prev, message: combined.slice(0, 500) };
        });
        setError(null);
    };

    const handleSubmit = async () => {
        if (!form.message) {
            setError('Alert message is required.');
            return;
        }

        if (!channels.sms && !channels.push) {
            setError('Please select at least one delivery channel (SMS or Push).');
            return;
        }

        const channelVal =
            channels.sms && !channels.push
                ? 'sms'
                : !channels.sms && channels.push
                ? 'push'
                : 'both';

        if (isScheduled && !form.scheduled_at) {
            setError('Please pick a date and time for the scheduled broadcast.');
            return;
        }

        if (form.is_recurring && !form.recurrence_end_at) {
            setError('Please choose when the recurring alert should stop repeating.');
            return;
        }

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
                    message: form.message,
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

            await Promise.all(promises);
            onSent();
            onClose();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to send alert(s).');
            setLoading(false);
        }
    };

    return createPortal(
        <div className="fixed inset-0 w-screen h-screen flex justify-center items-center z-[9999] p-4 sm:p-8">
            <div
                className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-300"
                onClick={onClose}
            />

            <div className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-5xl h-full max-h-[85vh] flex flex-col md:flex-row overflow-hidden animate-in zoom-in-95 duration-300">
                {/* LEFT PANE - Form */}
                <div className="flex-1 flex flex-col h-full bg-white dark:bg-slate-900 relative z-10 border-r border-slate-200 dark:border-slate-700">
                    <div className="px-8 py-6 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between bg-white dark:bg-slate-900 shrink-0">
                        <div>
                            <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
                                Create Official Alert
                            </h2>
                            <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">
                                Broadcast an emergency notification to defined sectors.
                            </p>
                        </div>
                        <button
                            onClick={onClose}
                            className="p-2 text-slate-400 hover:text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto px-8 py-6 space-y-8 bg-white dark:bg-slate-900 text-left">
                        {error && (
                            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-semibold border border-red-100">
                                {error}
                            </div>
                        )}

                        {/* Message */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center gap-1">
                                    Alert Message <span className="text-red-500">*</span>
                                </label>
                                <button
                                    type="button"
                                    onClick={appendCenterStatus}
                                    className="inline-flex items-center px-3 py-1.5 text-xs font-bold rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-all shadow-sm"
                                    title="Append live occupancy status of all evacuation centers to current message"
                                >
                                    Include Center Status
                                </button>
                            </div>
                            <textarea
                                rows={5}
                                value={form.message}
                                onChange={(e) => setForm({ ...form, message: e.target.value.slice(0, 500) })}
                                placeholder="Enter official directive or situational update..."
                                className="w-full p-4 bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all resize-none text-slate-700 dark:text-slate-200 font-medium placeholder-slate-400"
                            />
                            <div className="flex justify-between items-center text-xs text-slate-500 dark:text-slate-400 font-medium px-1">
                                <span>Structured Event, Center &amp; URL link are automatically attached.</span>
                                <span className="font-mono">{form.message.length} / 500</span>
                            </div>
                        </div>

                        <AlertAudiencePicker
                            centers={centers}
                            selectedTargets={selectedTargets}
                            onChangeTargets={setSelectedTargets}
                        />

                        <AlertChannelSelector
                            channels={channels}
                            onChangeChannels={setChannels}
                        />

                        <AlertSchedulePanel
                            form={form}
                            setForm={setForm}
                            isScheduled={isScheduled}
                            setIsScheduled={setIsScheduled}
                        />
                    </div>

                    <div className="px-8 py-5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 flex items-center justify-end gap-4">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-6 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl hover:bg-slate-50 dark:bg-slate-800/50 hover:text-slate-900 dark:text-slate-50 transition-all"
                        >
                            Save Draft
                        </button>
                        <button
                            onClick={handleSubmit}
                            disabled={loading || !form.message}
                            className="px-6 py-2.5 bg-blue-600 text-white text-sm font-bold rounded-xl shadow-md dark:shadow-none shadow-blue-600/20 hover:bg-blue-700 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <Shield size={16} strokeWidth={2.5} />
                            {loading ? 'Processing...' : 'Confirm & Broadcast'}
                        </button>
                    </div>
                </div>

                {/* RIGHT PANE - Mobile Preview */}
                <AlertMobilePreview
                    message={form.message}
                    centers={centers}
                    events={events}
                    selectedTargets={selectedTargets}
                />
            </div>
        </div>,
        document.body
    );
}
