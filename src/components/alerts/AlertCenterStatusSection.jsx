import React from 'react';
import { Building2, Users, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';

const STATUS_STYLES = {
    available: {
        badge: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60',
        bar: 'bg-emerald-500',
        icon: CheckCircle2,
    },
    near_full: {
        badge: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60',
        bar: 'bg-amber-500',
        icon: AlertTriangle,
    },
    full: {
        badge: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60',
        bar: 'bg-rose-500',
        icon: XCircle,
    },
    inactive: {
        badge: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
        bar: 'bg-slate-400',
        icon: XCircle,
    },
};

/**
 * Clean, scannable Evacuation Center Status section used in both
 * Alert Creation (selectable) and Alert Details (read-only).
 */
export default function AlertCenterStatusSection({
    centers = [],
    selectable = false,
    selectedIds = [],
    onToggleCenter,
    onSelectAll,
    title = 'Evacuation Center Status',
    compact = false,
}) {
    if (!centers || centers.length === 0) return null;

    const allSelected = selectable && centers.length > 0 && centers.every((c) => selectedIds.includes(String(c.id)));

    return (
        <section className="border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#141b29]/80 rounded-[2px] overflow-hidden">
            {/* Section Header */}
            <div className="px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#0f1623]/90 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                    <Building2 size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 truncate">
                        {title}
                    </h4>
                    <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-[2px] bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/60">
                        {selectable ? `${selectedIds.length} / ${centers.length}` : centers.length}
                    </span>
                </div>

                {selectable && onSelectAll && (
                    <button
                        type="button"
                        onClick={() => onSelectAll(!allSelected)}
                        className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                    >
                        {allSelected ? 'Deselect All' : 'Select All'}
                    </button>
                )}
            </div>

            {/* Center Cards Grid / List */}
            <div className={`p-3 ${compact ? 'space-y-2' : 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'} max-h-64 overflow-y-auto`}>
                {centers.map((center) => {
                    const style = STATUS_STYLES[center.statusKey] || STATUS_STYLES.available;
                    const StatusIcon = style.icon;
                    const isChecked = !selectable || selectedIds.includes(String(center.id));
                    const hasNumericCounts = center.occupancy !== null && center.capacity !== null;

                    return (
                        <div
                            key={center.id}
                            onClick={selectable && onToggleCenter ? () => onToggleCenter(String(center.id)) : undefined}
                            className={`p-3 bg-white dark:bg-[#0f1623] border rounded-[2px] transition-all text-left ${
                                selectable ? 'cursor-pointer' : ''
                            } ${
                                isChecked
                                    ? 'border-slate-200 dark:border-slate-700/80 shadow-2xs'
                                    : 'border-slate-200/60 dark:border-slate-800 opacity-55'
                            }`}
                        >
                            {/* Top Row: Name + Status Badge */}
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-2 min-w-0">
                                    {selectable && (
                                        <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={() => {}}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onToggleCenter?.(String(center.id));
                                            }}
                                            className="mt-0.5 w-3.5 h-3.5 rounded-[2px] border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
                                        />
                                    )}
                                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-snug break-words">
                                        {center.name}
                                    </p>
                                </div>
                                <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded-[2px] border shrink-0 ${style.badge}`}
                                >
                                    <StatusIcon size={10} />
                                    <span>{center.statusLabel}</span>
                                </span>
                            </div>

                            {/* Metrics Row */}
                            <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                <div className="flex items-center gap-1.5 font-medium">
                                    <Users size={11} className="text-slate-400 shrink-0" />
                                    {hasNumericCounts ? (
                                        <span>
                                            Occupancy:{' '}
                                            <strong className="text-slate-800 dark:text-slate-100 font-mono">
                                                {center.occupancy} / {center.capacity}
                                            </strong>
                                        </span>
                                    ) : center.pct !== null ? (
                                        <span>
                                            Occupancy:{' '}
                                            <strong className="text-slate-800 dark:text-slate-100 font-mono">
                                                {center.pct}%
                                            </strong>
                                        </span>
                                    ) : (
                                        <span>Status recorded</span>
                                    )}
                                </div>

                                {center.available !== null && (
                                    <span className="font-semibold text-slate-700 dark:text-slate-200 font-mono">
                                        {center.available} available
                                    </span>
                                )}
                            </div>

                            {/* Progress Bar */}
                            {center.pct !== null && (
                                <div className="mt-2 h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-[2px] overflow-hidden">
                                    <div
                                        className={`h-full transition-all duration-300 ${style.bar}`}
                                        style={{ width: `${Math.min(100, Math.max(0, center.pct))}%` }}
                                    />
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
