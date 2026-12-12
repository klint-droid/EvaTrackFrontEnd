import React from 'react';
import { CloudCheck, Loader2, AlertCircle } from 'lucide-react';

/**
 * Subtle Google Forms-style automatic save indicator.
 * Renders Saving..., All changes saved, or Unable to save.
 */
export default function AutoSaveIndicator({ status = 'idle', className = '' }) {
    if (status === 'idle') return null;

    if (status === 'saving') {
        return (
            <span
                role="status"
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 select-none ${className}`}
            >
                <Loader2 size={13} className="animate-spin text-blue-500 shrink-0" />
                <span>Saving...</span>
            </span>
        );
    }

    if (status === 'saved') {
        return (
            <span
                role="status"
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 select-none ${className}`}
            >
                <CloudCheck size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>All changes saved</span>
            </span>
        );
    }

    if (status === 'error') {
        return (
            <span
                role="status"
                aria-live="assertive"
                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400 select-none ${className}`}
            >
                <AlertCircle size={13} className="shrink-0" />
                <span>Unable to save</span>
            </span>
        );
    }

    return null;
}
