import { Clock, RefreshCw, Calendar, Check, Info } from 'lucide-react';

const formatLocalDateTime = (date) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const RECURRENCE_OPTIONS = [
    { key: 'hourly', label: 'Every 1 Hour', sub: 'Urgent notices' },
    { key: 'daily', label: 'Every Day', sub: 'Daily briefing' },
    { key: 'weekly', label: 'Every Week', sub: 'Weekly advisory' },
    { key: 'custom', label: 'Custom', sub: 'Set own interval' },
];

const CUSTOM_INTERVAL_PRESETS = [
    { val: 30, unit: 'minutes', label: '30 Mins' },
    { val: 2, unit: 'hours', label: '2 Hours' },
    { val: 3, unit: 'hours', label: '3 Hours' },
    { val: 6, unit: 'hours', label: '6 Hours' },
    { val: 12, unit: 'hours', label: '12 Hours' },
    { val: 2, unit: 'days', label: '2 Days' },
];

const END_PRESETS = [
    { hours: 24, label: '+24 Hours' },
    { hours: 72, label: '+3 Days' },
    { hours: 168, label: '+7 Days (1 Week)' },
];

export default function AlertSchedulePanel({
    form,
    setForm,
    isScheduled,
    setIsScheduled,
}) {
    const setEndPreset = (hours) => {
        const base = isScheduled && form.scheduled_at ? new Date(form.scheduled_at) : new Date();
        const target = new Date(base.getTime() + hours * 3600 * 1000);
        setForm((prev) => ({ ...prev, recurrence_end_at: formatLocalDateTime(target) }));
    };

    const toggleRecurring = (checked) => {
        if (checked && !form.recurrence_end_at) {
            const base = isScheduled && form.scheduled_at ? new Date(form.scheduled_at) : new Date();
            const target = new Date(base.getTime() + 72 * 3600 * 1000); // default +3 days
            setForm((prev) => ({
                ...prev,
                is_recurring: true,
                recurrence_end_at: formatLocalDateTime(target),
            }));
        } else {
            setForm((prev) => ({ ...prev, is_recurring: checked }));
        }
    };

    const toggleScheduleMode = (mode) => {
        if (mode === 'later') {
            setIsScheduled(true);
            if (!form.scheduled_at) {
                const nextHour = new Date(Date.now() + 3600 * 1000);
                nextHour.setMinutes(0, 0, 0);
                setForm((prev) => ({ ...prev, scheduled_at: formatLocalDateTime(nextHour) }));
            }
        } else {
            setIsScheduled(false);
            setForm((prev) => ({ ...prev, scheduled_at: '' }));
        }
    };

    const getPlainScheduleSummary = () => {
        if (!isScheduled && !form.is_recurring) {
            return 'Sends immediately once confirmed. Does not repeat.';
        }

        const parts = [];
        if (isScheduled && form.scheduled_at) {
            const d = new Date(form.scheduled_at);
            const dateStr = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
            const timeStr = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true });
            parts.push(`First alert will send on ${dateStr} at ${timeStr}`);
        } else {
            parts.push('First alert will send immediately now');
        }

        if (form.is_recurring) {
            let freq = 'periodically';
            if (form.recurrence_type === 'hourly') freq = 'every 1 hour';
            else if (form.recurrence_type === 'daily') freq = 'every day';
            else if (form.recurrence_type === 'weekly') freq = 'every week';
            else if (form.recurrence_type === 'custom') {
                const val = form.recurrence_interval_value || 1;
                const unit = form.recurrence_interval_unit || 'hours';
                const singularUnit = unit.replace(/s$/, '');
                freq = `every ${val} ${val === 1 ? singularUnit : unit}`;
            }

            parts.push(`then repeat ${freq}`);

            if (form.recurrence_end_at) {
                const endD = new Date(form.recurrence_end_at);
                const endDateStr = endD.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                const endTimeStr = endD.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true });
                parts.push(`until ${endDateStr} at ${endTimeStr}`);
            }
        }

        return parts.join(', ') + '.';
    };

    return (
        <div className="pt-6 border-t border-slate-100 dark:border-slate-800 space-y-5">
            <div>
                <h4 className="text-sm font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <Clock size={16} className="text-blue-600 dark:text-blue-400" />
                    <span>When should this alert send?</span>
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    Choose whether to broadcast right now or pick an exact time in the future.
                </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <button
                    type="button"
                    onClick={() => toggleScheduleMode('now')}
                    className={`p-3 rounded-xl border-2 text-left transition-all ${
                        !isScheduled
                            ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 text-blue-900 dark:text-blue-100'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">Send Immediately</span>
                        {!isScheduled && <Check size={14} className="text-blue-600" />}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                        Broadcasts right now upon clicking confirm
                    </p>
                </button>

                <button
                    type="button"
                    onClick={() => toggleScheduleMode('later')}
                    className={`p-3 rounded-xl border-2 text-left transition-all ${
                        isScheduled
                            ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 text-blue-900 dark:text-blue-100'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">Schedule for Later</span>
                        {isScheduled && <Check size={14} className="text-blue-600" />}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                        Set a specific date and time to broadcast
                    </p>
                </button>
            </div>

            {isScheduled && (
                <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2 animate-in slide-in-from-top-2">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        <Calendar size={14} className="text-blue-600" />
                        <span>Pick Date and Time for First Broadcast:</span>
                    </label>
                    <input
                        type="datetime-local"
                        value={form.scheduled_at}
                        onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })}
                        className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-800 dark:text-slate-100"
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        The alert will automatically be dispatched when this date and time arrives.
                    </p>
                </div>
            )}

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors">
                    <input
                        type="checkbox"
                        checked={form.is_recurring}
                        onChange={(e) => toggleRecurring(e.target.checked)}
                        className="w-4 h-4 mt-0.5 rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-600 cursor-pointer shrink-0"
                    />
                    <div className="flex-1">
                        <div className="flex items-center gap-2">
                            <RefreshCw size={14} className="text-blue-600" />
                            <span className="text-sm font-black text-slate-800 dark:text-slate-100">
                                Repeat this alert automatically
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                            Re-send this message on a recurring schedule (e.g. daily updates or hourly reminders).
                        </p>
                    </div>
                </label>

                {form.is_recurring && (
                    <div className="mt-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-4 animate-in slide-in-from-top-2">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between">
                                <span>How often should it repeat?</span>
                                <span className="text-[10px] text-slate-400 font-medium">
                                    Choose a preset or set custom interval
                                </span>
                            </label>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {RECURRENCE_OPTIONS.map((opt) => (
                                    <button
                                        key={opt.key}
                                        type="button"
                                        onClick={() => setForm({ ...form, recurrence_type: opt.key })}
                                        className={`p-2.5 rounded-lg border text-center transition-all ${
                                            form.recurrence_type === opt.key
                                                ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                        }`}
                                    >
                                        <div className="text-xs font-black">{opt.label}</div>
                                        <div
                                            className={`text-[10px] mt-0.5 ${
                                                form.recurrence_type === opt.key ? 'text-blue-100' : 'text-slate-400'
                                            }`}
                                        >
                                            {opt.sub}
                                        </div>
                                    </button>
                                ))}
                            </div>

                            {form.recurrence_type === 'custom' && (
                                <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2.5 animate-in slide-in-from-top-1">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                        <div>
                                            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                                                Custom Repeat Interval:
                                            </div>
                                            <div className="text-[11px] text-slate-400">
                                                Set exactly how many minutes, hours, or days between broadcasts
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="number"
                                                min="1"
                                                max="999"
                                                value={form.recurrence_interval_value}
                                                onChange={(e) => {
                                                    const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                                                    setForm({ ...form, recurrence_interval_value: val });
                                                }}
                                                className="w-20 p-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-bold text-center text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                            />
                                            <select
                                                value={form.recurrence_interval_unit}
                                                onChange={(e) =>
                                                    setForm({ ...form, recurrence_interval_unit: e.target.value })
                                                }
                                                className="p-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-semibold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                            >
                                                <option value="minutes">Minutes</option>
                                                <option value="hours">Hours</option>
                                                <option value="days">Days</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <span className="text-[10px] text-slate-400 font-semibold mr-1">
                                            Quick Presets:
                                        </span>
                                        {CUSTOM_INTERVAL_PRESETS.map((preset) => {
                                            const isSelected =
                                                form.recurrence_interval_value === preset.val &&
                                                form.recurrence_interval_unit === preset.unit;
                                            return (
                                                <button
                                                    key={`${preset.val}-${preset.unit}`}
                                                    type="button"
                                                    onClick={() =>
                                                        setForm({
                                                            ...form,
                                                            recurrence_interval_value: preset.val,
                                                            recurrence_interval_unit: preset.unit,
                                                        })
                                                    }
                                                    className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border transition-all ${
                                                        isSelected
                                                            ? 'bg-blue-600 border-blue-600 text-white'
                                                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                                                    }`}
                                                >
                                                    {preset.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {form.recurrence_type === 'hourly' && (
                                <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium pt-0.5">
                                    ℹ Hourly alerts repeat every 1 hour from the first broadcast.
                                </p>
                            )}
                            {form.recurrence_type === 'daily' && (
                                <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium pt-0.5">
                                    ℹ Daily alerts repeat at{' '}
                                    {isScheduled && form.scheduled_at
                                        ? new Date(form.scheduled_at).toLocaleTimeString([], {
                                              hour: 'numeric',
                                              minute: '2-digit',
                                              hour12: true,
                                          })
                                        : 'this same time each day'}
                                    .
                                </p>
                            )}
                            {form.recurrence_type === 'weekly' && (
                                <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium pt-0.5">
                                    ℹ Weekly alerts repeat once every 7 days at{' '}
                                    {isScheduled && form.scheduled_at
                                        ? new Date(form.scheduled_at).toLocaleTimeString([], {
                                              hour: 'numeric',
                                              minute: '2-digit',
                                              hour12: true,
                                          })
                                        : 'this same time'}
                                    .
                                </p>
                            )}
                            {form.recurrence_type === 'custom' && (
                                <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium pt-0.5">
                                    ℹ Custom alert will repeat every {form.recurrence_interval_value}{' '}
                                    {form.recurrence_interval_value === 1
                                        ? form.recurrence_interval_unit.replace(/s$/, '')
                                        : form.recurrence_interval_unit}{' '}
                                    until the stop date.
                                </p>
                            )}
                        </div>

                        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                                    When should it stop repeating?
                                </label>
                                <span className="text-[10px] text-slate-400 font-medium">End date &amp; time</span>
                            </div>

                            <div className="flex gap-2">
                                {END_PRESETS.map((preset) => (
                                    <button
                                        key={preset.hours}
                                        type="button"
                                        onClick={() => setEndPreset(preset.hours)}
                                        className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                    >
                                        {preset.label}
                                    </button>
                                ))}
                            </div>

                            <input
                                type="datetime-local"
                                value={form.recurrence_end_at}
                                onChange={(e) => setForm({ ...form, recurrence_end_at: e.target.value })}
                                className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-800 dark:text-slate-100"
                            />
                        </div>

                        <div className="p-3 bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-lg flex items-start gap-2.5">
                            <Info size={16} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                            <div className="text-xs text-blue-900 dark:text-blue-200 font-medium">
                                <span className="font-bold">Schedule Summary: </span>
                                {getPlainScheduleSummary()}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
