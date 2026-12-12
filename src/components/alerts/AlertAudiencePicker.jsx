import { useState, useEffect, useRef } from 'react';
import { ChevronDown, Users, MapPin, UserX } from 'lucide-react';

export default function AlertAudiencePicker({
    centers,
    selectedTargets,
    onChangeTargets,
}) {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const toggleTarget = (opt) => {
        if (opt.type === 'not_evacuated') {
            onChangeTargets([{ type: 'not_evacuated', id: 'not_evacuated' }]);
            return;
        }

        if (opt.type === 'all') {
            onChangeTargets([{ type: 'all', id: 'all' }]);
            return;
        }

        const isAlreadySelected = selectedTargets.some(
            (t) => t.type === 'center' && String(t.id) === String(opt.id)
        );

        if (isAlreadySelected) {
            const remaining = selectedTargets.filter(
                (t) => !(t.type === 'center' && String(t.id) === String(opt.id))
            );
            onChangeTargets(
                remaining.length > 0
                    ? remaining
                    : [{ type: 'not_evacuated', id: 'not_evacuated' }]
            );
        } else {
            const filtered = selectedTargets.filter(
                (t) => t.type !== 'all' && t.type !== 'not_evacuated'
            );
            onChangeTargets([...filtered, { type: 'center', id: opt.id }]);
        }
    };

    const isNotEvacuatedSelected = selectedTargets.some((t) => t.type === 'not_evacuated');
    const isAllSelected = selectedTargets.some((t) => t.type === 'all');
    const selectedCenterCount = selectedTargets.filter((t) => t.type === 'center').length;

    let targetSummaryLabel = 'Non-Evacuated Only';
    if (isNotEvacuatedSelected) {
        targetSummaryLabel = 'Non-Evacuated Only';
    } else if (isAllSelected) {
        targetSummaryLabel = 'All Registered Public';
    } else if (selectedCenterCount === 1) {
        const c = centers.find(
            (center) => String(center.evacuation_center_id) === String(selectedTargets[0]?.id)
        );
        targetSummaryLabel = c?.name || '1 Center Selected';
    } else {
        targetSummaryLabel = `${selectedCenterCount} Centers Selected`;
    }

    return (
        <div className="space-y-2 flex flex-col relative" ref={dropdownRef}>
            <div className="flex items-center justify-between">
                <label className="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <span>Target Audience</span>
                    <span className="text-red-500">*</span>
                </label>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {isNotEvacuatedSelected
                        ? 'Non-Evacuated Only'
                        : isAllSelected
                        ? 'All Registered Citizens'
                        : `${selectedCenterCount} Center(s) Selected`}
                </span>
            </div>

            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                className={`w-full min-h-[52px] px-4 py-2.5 bg-white dark:bg-slate-900 border rounded-[2px] flex items-center justify-between text-left transition-all ${
                    isOpen
                        ? 'border-blue-500 ring-2 ring-blue-500/15'
                        : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
            >
                <div className="flex items-center gap-3 min-w-0 pr-2">
                    <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isNotEvacuatedSelected
                                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
                                : isAllSelected
                                ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400'
                                : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                        }`}
                    >
                        {isNotEvacuatedSelected ? (
                            <UserX size={17} />
                        ) : isAllSelected ? (
                            <Users size={17} />
                        ) : (
                            <MapPin size={17} />
                        )}
                    </div>
                    <div className="min-w-0">
                        <span className="text-sm font-bold text-slate-800 dark:text-slate-100 block truncate">
                            {targetSummaryLabel}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate font-medium">
                            {isNotEvacuatedSelected
                                ? 'Broadcast will reach only households that have NOT yet evacuated.'
                                : isAllSelected
                                ? 'Broadcast will reach all citizens and evacuation units.'
                                : `Alert targeted specifically to ${selectedCenterCount} designated evacuation center(s).`}
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                    {!isAllSelected && !isNotEvacuatedSelected && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                            {selectedCenterCount}
                        </span>
                    )}
                    <ChevronDown
                        size={18}
                        className={`text-slate-400 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-blue-600' : ''
                        }`}
                    />
                </div>
            </button>

            {isOpen && (
                <div className="absolute top-[72px] left-0 right-0 z-50 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-[2px] shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                    <div className="p-1.5 border-b border-slate-100 dark:border-slate-800 space-y-1">
                        <button
                            type="button"
                            onClick={() => toggleTarget({ type: 'not_evacuated', id: 'not_evacuated' })}
                            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left text-xs font-bold transition-all ${
                                isNotEvacuatedSelected
                                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                            }`}
                        >
                            <div className="flex items-center gap-2.5">
                                <input
                                    type="checkbox"
                                    checked={isNotEvacuatedSelected}
                                    onChange={() => {}}
                                    className="w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                                />
                                <div className="flex items-center gap-1.5">
                                    <UserX size={14} className="text-amber-600 dark:text-amber-400" />
                                    <span>Non-Evacuated Only</span>
                                </div>
                            </div>
                            <span className="text-[10px] text-amber-600/80 dark:text-amber-400 font-medium">
                                Households not in centers
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => toggleTarget({ type: 'all', id: 'all' })}
                            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left text-xs font-bold transition-all ${
                                isAllSelected
                                    ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                            }`}
                        >
                            <div className="flex items-center gap-2.5">
                                <input
                                    type="checkbox"
                                    checked={isAllSelected}
                                    onChange={() => {}}
                                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                />
                                <div className="flex items-center gap-1.5">
                                    <Users size={14} className="text-blue-600 dark:text-blue-400" />
                                    <span>All Registered Public</span>
                                </div>
                            </div>
                            <span className="text-[10px] text-slate-400 font-medium">Broadcast to all</span>
                        </button>
                    </div>

                    <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-400">
                        <span>Evacuation Centers</span>
                        <span>{centers.length} Centers</span>
                    </div>

                    <div className="max-h-52 overflow-y-auto p-1.5 space-y-0.5">
                        {centers.map((c) => {
                            const isSelected = selectedTargets.some(
                                (t) => t.type === 'center' && String(t.id) === String(c.evacuation_center_id)
                            );
                            return (
                                <button
                                    key={c.evacuation_center_id}
                                    type="button"
                                    onClick={() =>
                                        toggleTarget({ type: 'center', id: c.evacuation_center_id })
                                    }
                                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs transition-all ${
                                        isSelected
                                            ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold'
                                            : 'text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                    }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={isSelected}
                                        onChange={() => {}}
                                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                    />
                                    <span className="truncate">{c.name}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
