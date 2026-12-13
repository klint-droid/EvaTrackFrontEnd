import React from "react";
import { Download, Plus, RefreshCw } from "lucide-react";
import { BulkActionBar } from "./BulkActionBar";

export const TableLayout = ({
  title,
  badgeText,
  subtitle,
  description,
  actions,
  stats,
  tabs,
  children,
  pagination,
  selectedCount = 0,
  totalSelectableCount,
  onSelectAll,
  onClearSelection,
  onDeleteSelected,
  deleteSelectedLabel = "Delete",
  bulkActions = [],
  onExport,
  onAdd,
  addLabel = "Create",
  fixedHeight = true,
  heightClass = "",
  footerSummary,
  onRefresh,
  isRefreshing = false,
  className = "",
}) => {
  const desc = subtitle || description;
  const showHeader =
    title ||
    badgeText ||
    desc ||
    actions ||
    onExport ||
    onAdd;

  const resolvedHeightClass = fixedHeight
    ? heightClass ||
      (stats
        ? "h-[calc(100vh-14.5rem)] min-h-[360px]"
        : "h-[calc(100vh-9.5rem)] min-h-[400px]")
    : "";

  const showFallbackFooter = !pagination && (footerSummary || onRefresh);

  return (
    <div className={`space-y-3.5 ${className}`}>
      {/* Optional Stats Cards Section outside main table frame */}
      {stats && <div>{stats}</div>}

      {/* Main Jira-Style Fixed-Height Table Container */}
      <div
        className={`mx-auto w-full rounded-lg border border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125] shadow-xs flex flex-col overflow-hidden relative transition-colors ${resolvedHeightClass}`}
      >
        {/* Pinned Header Section */}
        {showHeader && (
          <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125] px-4 sm:px-5 py-3">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2">
                {title && (
                  <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-[#DEE4EA] leading-tight truncate">
                    {title}
                  </h1>
                )}
                {badgeText && (
                  <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-600 dark:bg-[#1C2B41] dark:text-[#579DFF] shrink-0">
                    {badgeText}
                  </span>
                )}
              </div>
              {desc && (
                <p className="text-xs text-slate-500 dark:text-[#8C9BAB] leading-tight truncate">
                  {desc}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onExport && (
                <button
                  type="button"
                  onClick={onExport}
                  className="inline-flex items-center gap-1.5 rounded border border-slate-200 dark:border-[#38414A] bg-white dark:bg-[#22272B] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#B6C2CF] hover:bg-slate-50 dark:hover:bg-[#2C333A] transition-colors cursor-pointer"
                >
                  <Download size={14} />
                  <span>Export</span>
                </button>
              )}

              {onAdd && (
                <button
                  type="button"
                  onClick={onAdd}
                  className="inline-flex items-center gap-1.5 rounded bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
                >
                  <Plus size={14} />
                  <span>{addLabel}</span>
                </button>
              )}

              {actions}
            </div>
          </div>
        )}

        {/* Pinned Tabs Section */}
        {tabs && (
          <div className="shrink-0 border-b border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125] px-4">
            {tabs}
          </div>
        )}

        {/* Internally Scrollable Table Viewport (only table contents scroll) */}
        <div
          className={
            fixedHeight
              ? "flex-1 min-h-0 overflow-auto jira-table-scroll"
              : "flex-1 overflow-x-auto jira-table-scroll"
          }
        >
          {children}
        </div>

        {/* Jira-Style Floating Bulk Selection Pill Bar */}
        {selectedCount > 0 && (
          <BulkActionBar
            selectedCount={selectedCount}
            totalCount={totalSelectableCount}
            onSelectAll={onSelectAll}
            onClear={onClearSelection}
            onDelete={onDeleteSelected}
            deleteLabel={deleteSelectedLabel}
            actions={bulkActions}
          />
        )}

        {/* Pinned Footer / Pagination Bar */}
        {pagination ? (
          pagination
        ) : showFallbackFooter ? (
          <div className="shrink-0 grid grid-cols-3 items-center gap-2 border-t border-slate-200 dark:border-[#2C333A] bg-slate-50/95 dark:bg-[#1D2125] px-4 py-2 text-xs">
            <div className="flex items-center justify-start">
              {onAdd && (
                <button
                  type="button"
                  onClick={onAdd}
                  className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#9FADBC] dark:hover:bg-[#2C333A] dark:hover:text-[#DEE4EA] transition-colors cursor-pointer"
                >
                  <Plus size={14} />
                  <span>{addLabel}</span>
                </button>
              )}
            </div>
            <div className="flex items-center justify-center gap-2">
              {footerSummary && (
                <span className="text-xs font-medium text-slate-500 dark:text-[#9FADBC] tabular-nums">
                  {footerSummary}
                </span>
              )}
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
            <div />
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default TableLayout;
