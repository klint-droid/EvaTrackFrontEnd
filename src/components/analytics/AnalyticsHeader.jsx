import React from "react";
import { Download } from "lucide-react";

export default function AnalyticsHeader({
    isPersonnel,
    assignedCenter,
    loading,
    onOpenBdrrmcModal
}) {
    return (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left">
            <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
                    Reports & Analytics
                </h1>
                <p className="text-xs sm:text-sm font-normal text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                    {isPersonnel && assignedCenter
                        ? `Real-time demographic tracking, evacuation trends, and utilization metrics for ${assignedCenter.name || "your assigned center"}.`
                        : 'Real-time demographic tracking, evacuation intake trends, and center utilization indices across all locations.'
                    }
                </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
                <button
                    type="button"
                    onClick={onOpenBdrrmcModal}
                    disabled={loading}
                    className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors disabled:opacity-50 cursor-pointer"
                >
                    <Download size={14} />
                    Export Reports
                </button>
            </div>
        </div>
    );
}

