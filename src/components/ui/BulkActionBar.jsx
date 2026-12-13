import React from "react";
import { CheckSquare, Copy, Printer, Trash2, X } from "lucide-react";

/**
 * Jira-style floating bulk selection pill bar.
 * Anchors inside a relative table container (or fixed at bottom when `floatingFixed` is true).
 */
export const BulkActionBar = ({
  selectedCount = 0,
  totalCount,
  onSelectAll,
  onClear,
  onDuplicate,
  onPrint,
  onDelete,
  deleteLabel = "Delete",
  actions = [],
  floatingFixed = false,
  className = "",
}) => {
  if (!selectedCount || selectedCount <= 0) return null;

  const showSelectAll =
    typeof onSelectAll === "function" &&
    (totalCount === undefined || selectedCount < totalCount);

  return (
    <div
      className={`${
        floatingFixed
          ? "fixed bottom-6 left-1/2 -translate-x-1/2 z-50"
          : "absolute bottom-12 left-1/2 -translate-x-1/2 z-30"
      } max-w-[calc(100%-1.5rem)] bg-white text-slate-800 border border-slate-200/90 dark:border-[#38414A] shadow-[0_8px_28px_rgba(9,30,66,0.28)] rounded-lg px-3 py-2 flex items-center gap-2 whitespace-nowrap animate-in slide-in-from-bottom-3 fade-in duration-150 ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Selected count pill */}
      <div className="flex items-center gap-2 pl-1 pr-2">
        <span className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded bg-slate-100 text-slate-700 text-xs font-bold tabular-nums">
          {selectedCount}
        </span>
        <span className="text-xs font-medium text-slate-700">selected</span>
      </div>

      {/* Select all */}
      {showSelectAll && (
        <button
          type="button"
          onClick={onSelectAll}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded transition-colors cursor-pointer"
        >
          <CheckSquare size={14} className="text-slate-500" />
          <span>Select all</span>
        </button>
      )}

      {(onDuplicate || onPrint || onDelete || actions.length > 0) && (
        <span className="h-4 w-px bg-slate-200 mx-0.5 shrink-0" />
      )}

      {/* Action buttons */}
      <div className="flex items-center gap-1">
        {actions.map((action, idx) => {
          const Icon = action.icon;
          return (
            <button
              key={idx}
              type="button"
              disabled={action.disabled}
              onClick={action.onClick}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                action.danger
                  ? "text-rose-600 hover:bg-rose-50"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              {Icon && <Icon size={14} />}
              <span>{action.label}</span>
            </button>
          );
        })}

        {onDuplicate && (
          <button
            type="button"
            onClick={onDuplicate}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded transition-colors cursor-pointer"
          >
            <Copy size={14} />
            <span>Duplicate</span>
          </button>
        )}

        {onPrint && (
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded transition-colors cursor-pointer"
          >
            <Printer size={14} />
            <span>Print</span>
          </button>
        )}

        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
          >
            <Trash2 size={14} />
            <span>{deleteLabel}</span>
          </button>
        )}
      </div>

      {/* Divider + Clear button */}
      {onClear && (
        <>
          <span className="h-4 w-px bg-slate-200 mx-0.5 shrink-0" />
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear selection"
            className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </>
      )}
    </div>
  );
};

export default BulkActionBar;
