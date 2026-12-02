import React from "react";
import { Clock, RotateCcw } from "lucide-react";
import { Select } from "../../ui/Select";

export const DEFAULT_RANGE = "7d";

const formatShortDate = (value) => {
    if (!value) return "";
    const parsed = new Date(String(value).replace(" ", "T"));
    if (Number.isNaN(parsed.getTime())) return "";
    return parsed.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
};

export default function AnalyticsFilters({
    isPersonnel,
    selectedEventId,
    onEventChange,
    events = [],
    selectedCenterId,
    setSelectedCenterId,
    centers = [],
    assignedCenter,
    range,
    setRange,
    defaultEventId = "all",
    defaultRange = DEFAULT_RANGE,
}) {
    const selectedEvent = events.find((e) => e.event_id === selectedEventId) || null;
    const isEndedEvent = Boolean(selectedEvent && !selectedEvent.is_active);
    const hasSelectedEvent = selectedEventId && selectedEventId !== "all";

    const rangeOptions = [
        {
            value: "24h",
            label: "24 Hours",
            title: isEndedEvent ? "Final 24 hours of this event" : "Last 24 hours",
        },
        {
            value: "3d",
            label: "3 Days",
            title: isEndedEvent ? "Final 3 days of this event" : "Last 3 days",
        },
        {
            value: "7d",
            label: "7 Days",
            title: isEndedEvent ? "Final 7 days of this event" : "Last 7 days",
        },
        {
            value: "all",
            label: hasSelectedEvent ? "Full Duration" : "All Time",
            title: hasSelectedEvent ? "Entire duration of the selected disaster event" : "All recorded history",
        },
    ];

    const hasNonDefaultFilter = Boolean(
        selectedEventId !== defaultEventId ||
        range !== defaultRange ||
        (!isPersonnel && selectedCenterId !== "all")
    );

    const handleResetToDefault = () => {
        onEventChange(defaultEventId, defaultRange);
        if (!isPersonnel) {
            setSelectedCenterId("all");
        }
    };

    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs flex flex-col xl:flex-row xl:items-end justify-between gap-4 transition-colors text-left">
            {/* Left Group: Disaster Event + Evacuation Center */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 w-full xl:w-auto flex-wrap">
                {/* Disaster Event Selector */}
                <div className="flex flex-col gap-1 min-w-[230px]">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        Disaster Event
                    </span>
                    <Select
                        value={selectedEventId}
                        onChange={(e) => onEventChange(e.target.value)}
                        options={[
                            { value: "all", label: "🌐 All Disaster Events" },
                            ...events.map((evt) => {
                                const startedLabel = formatShortDate(evt.started_at);
                                const statusTag = evt.is_active
                                    ? "Active"
                                    : startedLabel
                                    ? `Ended • ${startedLabel}`
                                    : "Ended";
                                return {
                                    value: evt.event_id,
                                    label: `${evt.is_active ? "🔴 " : ""}${evt.name} (${statusTag})`,
                                };
                            }),
                        ]}
                    />
                </div>

                {/* Evacuation Center Selector */}
                <div className="flex flex-col gap-1 min-w-[220px]">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        Evacuation Center
                    </span>
                    {!isPersonnel ? (
                        <Select
                            value={selectedCenterId}
                            onChange={(e) => setSelectedCenterId(e.target.value)}
                            options={[
                                { value: "all", label: "🏢 All Evacuation Centers" },
                                ...centers.map((center) => ({
                                    value: center.evacuation_center_id,
                                    label: center.name,
                                })),
                            ]}
                        />
                    ) : (
                        <span className="px-3 py-2 bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 text-blue-700 dark:text-blue-400 text-xs font-semibold rounded-lg inline-block truncate">
                            🏠 {assignedCenter?.name || "Assigned Center"}
                        </span>
                    )}
                </div>
            </div>

            {/* Right Group: Time Window Presets & Reset */}
            <div className="flex flex-col sm:flex-row sm:items-end gap-3 w-full xl:w-auto justify-start xl:justify-end flex-wrap">
                <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                        <Clock size={11} />
                        Time Window
                    </span>
                    <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200/80 dark:border-slate-700/80 flex-wrap">
                        {rangeOptions.map((option) => {
                            const isActive = range === option.value;
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    title={option.title}
                                    onClick={() => setRange(option.value)}
                                    aria-pressed={isActive}
                                    className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                                        isActive
                                            ? "bg-blue-600 text-white shadow-xs"
                                            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                    }`}
                                >
                                    {option.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Reset to default */}
                {hasNonDefaultFilter && (
                    <button
                        type="button"
                        onClick={handleResetToDefault}
                        title="Reset filters to default"
                        className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors border border-blue-200 dark:border-blue-900/50 cursor-pointer shrink-0"
                    >
                        <RotateCcw size={13} />
                        <span>Reset</span>
                    </button>
                )}
            </div>
        </div>
    );
}
