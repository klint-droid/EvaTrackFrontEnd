import { Shield } from 'lucide-react';

export default function AlertMobilePreview({
    message,
    centers,
    events,
    selectedTargets,
}) {
    const isNotEvacuatedSelected = selectedTargets.some((t) => t.type === 'not_evacuated');
    const selectedCenters = centers.filter((c) =>
        selectedTargets.some(
            (t) => t.type === 'center' && String(t.id) === String(c.evacuation_center_id)
        )
    );
    const targetCenter = selectedCenters[0] || null;
    const targetEvent = events[0] || null;

    const computedUrl =
        selectedCenters.length === 1 && targetCenter
            ? `http://100.73.14.100:5173/evacuation-centers/${targetCenter.evacuation_center_id}`
            : `http://100.73.14.100:5173/public`;

    const nowStr = new Date().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
    });

    return (
        <div className="w-[360px] lg:w-[420px] shrink-0 bg-slate-50 dark:bg-slate-800/50 flex flex-col relative hidden md:flex">
            <div className="pt-10 pb-4 text-center">
                <h3 className="text-xs font-black text-slate-600 dark:text-slate-300 capitalize tracking-wide">
                    Mobile Preview
                </h3>
            </div>

            <div className="flex-1 flex items-center justify-center p-6 pb-12">
                <div className="w-[280px] h-[560px] bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl border-[12px] border-slate-900 overflow-hidden relative flex flex-col">
                    <div className="bg-black text-white px-5 py-1.5 flex justify-between items-center text-[10px] font-medium absolute top-0 w-full z-20">
                        <span>12:00</span>
                        <div className="flex items-center gap-1.5">
                            <div className="w-2.5 h-2.5 bg-white dark:bg-slate-900 rounded-sm" />
                            <div className="w-2.5 h-2.5 bg-white dark:bg-slate-900 rounded-full" />
                        </div>
                    </div>

                    <div className="flex-1 bg-slate-50 dark:bg-slate-800/50 pt-10 p-4">
                        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm dark:shadow-none border border-slate-200 dark:border-slate-700 p-4 relative overflow-hidden flex flex-col gap-2 mt-2">
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500" />

                            <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                                <Shield size={14} strokeWidth={2.5} />
                                <span className="text-[10px] font-black uppercase tracking-wider">
                                    Emergency Alert
                                </span>
                            </div>

                            <p className="text-xs text-slate-700 dark:text-slate-200 font-medium leading-relaxed break-words whitespace-pre-wrap">
                                {message || (
                                    <span className="text-slate-400">
                                        Enter official directive or situational update...
                                    </span>
                                )}
                            </p>

                            <div className="mt-1 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-1 text-[10px]">
                                <span className="font-extrabold text-slate-700 dark:text-slate-200">
                                    As of {nowStr} Announcement
                                </span>
                                <span className="font-bold text-slate-500">
                                    Event:{' '}
                                    <span className="text-slate-800 dark:text-slate-100 font-extrabold">
                                        {targetEvent?.name || 'General Emergency Alert'}
                                    </span>
                                </span>
                                <span className="font-bold text-slate-500">
                                    {selectedCenters.length === 1 ? 'Center: ' : 'Centers: '}
                                    <span className="text-slate-800 dark:text-slate-100 font-extrabold">
                                        {selectedCenters.length > 0
                                            ? selectedCenters.length === 1
                                                ? targetCenter?.name || 'Assigned Center'
                                                : `${selectedCenters.length} Centers Selected`
                                            : isNotEvacuatedSelected
                                            ? 'All Evacuation Centers (Public Direct)'
                                            : 'All Evacuation Centers'}
                                    </span>
                                </span>
                                <a
                                    href={computedUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-bold text-blue-600 underline truncate block mt-0.5 hover:text-blue-700"
                                >
                                    {computedUrl}
                                </a>
                            </div>

                            <p className="text-[9px] font-bold text-slate-400 text-right mt-2">
                                Just now
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="absolute bottom-6 w-full text-center">
                <p className="text-xs text-slate-400 font-medium">Preview is approximate.</p>
            </div>
        </div>
    );
}
