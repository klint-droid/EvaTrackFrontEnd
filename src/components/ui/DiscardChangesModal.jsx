import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle } from "lucide-react";

/**
 * Confirmation modal shown when a user attempts to leave a form with unsaved progress.
 * - Matches EvaTrack's rounded-2xl modal dialog style (distinct from 2px FormPopup containers).
 * - Backdrop click and Escape key dismissal are strictly disabled; users must choose
 *   an explicit action ("Continue Editing" or "Discard Changes").
 */
export default function DiscardChangesModal({
  isOpen,
  onContinueEditing,
  onDiscardChanges,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const blockEscape = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", blockEscape, true);
    return () => window.removeEventListener("keydown", blockEscape, true);
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100000] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="discard-changes-title"
      aria-describedby="discard-changes-message"
    >
      {/* Dimmed backdrop — clicking outside intentionally does NOT dismiss */}
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150" />

      {/* Modal dialog card */}
      <div className="relative bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#1e2a3d] rounded-2xl shadow-2xl w-full max-w-md animate-in fade-in zoom-in-95 duration-150 overflow-hidden text-left font-sans">
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100 dark:border-[#1e2a3d]">
          <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center shrink-0">
            <AlertTriangle size={18} />
          </div>
          <div className="min-w-0">
            <h2
              id="discard-changes-title"
              className="text-base font-black text-slate-900 dark:text-white tracking-tight"
            >
              Discard Changes?
            </h2>
          </div>
        </div>

        {/* Body */}
        <div className="p-5">
          <p
            id="discard-changes-message"
            className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium leading-relaxed"
          >
            You have unsaved form progress. Are you sure you want to leave? Your changes will be discarded if you continue.
          </p>
        </div>

        {/* Footer — explicit actions only */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-slate-100 dark:border-[#1e2a3d] bg-slate-50/70 dark:bg-slate-800/30">
          <button
            type="button"
            onClick={onContinueEditing}
            className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1e2a3d] border border-slate-300 dark:border-[#263047] hover:bg-slate-100 dark:hover:bg-[#263047] rounded-lg transition-all cursor-pointer"
          >
            Continue Editing
          </button>
          <button
            type="button"
            onClick={onDiscardChanges}
            className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-sm shadow-rose-600/20 transition-all cursor-pointer"
          >
            Discard Changes
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
