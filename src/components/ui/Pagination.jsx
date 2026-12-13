import React from "react";
import { ChevronLeft, ChevronRight, Plus, RefreshCw } from "lucide-react";

/**
 * Jira-style compact sticky table footer / pagination bar.
 */
export const Pagination = ({
  page,
  currentPage = 1,
  totalPages = 1,
  totalEntries,
  total,
  startItem,
  endItem,
  perPage = 10,
  onPageChange,
  onPrev,
  onNext,
  onRefresh,
  isRefreshing = false,
  onCreate,
  createLabel = "Create",
  className = "",
}) => {
  const activePage = page !== undefined ? page : currentPage;
  const count = totalEntries !== undefined ? totalEntries : total !== undefined ? total : 0;

  const calculatedStart =
    startItem !== undefined
      ? startItem
      : count === 0
      ? 0
      : (activePage - 1) * perPage + 1;
  const calculatedEnd =
    endItem !== undefined
      ? endItem
      : Math.min(activePage * perPage, count);

  const handlePrev = () => {
    if (onPrev) {
      onPrev();
    } else if (onPageChange && activePage > 1) {
      onPageChange(activePage - 1);
    }
  };

  const handleNext = () => {
    if (onNext) {
      onNext();
    } else if (onPageChange && activePage < totalPages) {
      onPageChange(activePage + 1);
    }
  };

  const countLabel =
    count === 0
      ? "0 of 0"
      : totalPages <= 1
      ? `${count} of ${count}`
      : `${calculatedStart}–${calculatedEnd} of ${count}`;

  return (
    <div
      className={`shrink-0 grid grid-cols-3 items-center gap-2 border-t border-slate-200 dark:border-[#2C333A] bg-slate-50/95 dark:bg-[#1D2125] px-4 py-2 text-xs transition-colors ${className}`}
    >
      {/* Left: optional + Create button or Page indicator */}
      <div className="flex items-center justify-start">
        {onCreate ? (
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#9FADBC] dark:hover:bg-[#2C333A] dark:hover:text-[#DEE4EA] transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>{createLabel}</span>
          </button>
        ) : (
          <span className="text-[11px] font-medium text-slate-400 dark:text-[#8C9BAB] tabular-nums">
            Page {activePage} of {Math.max(1, totalPages)}
          </span>
        )}
      </div>

      {/* Center: Jira-style "19 of 19 ↻" counter + refresh */}
      <div className="flex items-center justify-center gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-[#9FADBC] tabular-nums">
          {countLabel}
        </span>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            title="Refresh list"
            aria-label="Refresh list"
            className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 dark:text-[#8C9BAB] dark:hover:text-[#DEE4EA] dark:hover:bg-[#2C333A] transition-colors cursor-pointer"
          >
            <RefreshCw size={13} className={isRefreshing ? "animate-spin" : ""} />
          </button>
        )}
      </div>

      {/* Right: Compact Previous / Next buttons */}
      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={handlePrev}
          disabled={activePage <= 1}
          className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-[#38414A] bg-white dark:bg-[#22272B] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-[#B6C2CF] transition-colors hover:bg-slate-100 dark:hover:bg-[#2C333A] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft size={13} />
          <span className="hidden sm:inline">Previous</span>
        </button>
        <button
          type="button"
          onClick={handleNext}
          disabled={activePage >= totalPages}
          className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-[#38414A] bg-white dark:bg-[#22272B] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-[#B6C2CF] transition-colors hover:bg-slate-100 dark:hover:bg-[#2C333A] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight size={13} />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
