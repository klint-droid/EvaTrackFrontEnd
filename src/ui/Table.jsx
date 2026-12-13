import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  ChevronUp,
  Minus,
  Check,
  MoreVertical,
} from "lucide-react";

/**
 * Jira-style crisp Checkbox component.
 * Supports checked state, indeterminate state, and accessibility.
 */
export function Checkbox({ checked, indeterminate, onChange, ariaLabel, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = !!indeterminate;
  }, [indeterminate]);

  return (
    <button
      ref={ref}
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? "mixed" : checked}
      aria-label={ariaLabel || "Select row"}
      onClick={(e) => {
        e.stopPropagation();
        onChange?.(e);
      }}
      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-[#1D2125] ${
        checked || indeterminate
          ? "border-blue-600 bg-blue-600 dark:border-[#579DFF] dark:bg-[#579DFF]"
          : "border-slate-300 bg-white hover:border-slate-400 dark:border-[#596773] dark:bg-[#22272B] dark:hover:border-[#8C9BAB]"
      } ${className}`}
    >
      {indeterminate ? (
        <Minus size={11} strokeWidth={3} className="text-white dark:text-[#1D2125]" />
      ) : checked ? (
        <Check size={11} strokeWidth={3} className="text-white dark:text-[#1D2125]" />
      ) : null}
    </button>
  );
}

/**
 * StatusBadge component with colored dot indicator and subtle pill background.
 */
export function StatusBadge({ value, label, type, color, className = "" }) {
  const text = label || value || type || "";
  const textLower = String(text).toLowerCase();

  let bgClass = "bg-slate-100 text-slate-600 dark:bg-[#282E33] dark:text-[#B6C2CF] border border-slate-200/80 dark:border-[#38414A]";
  let dotClass = "bg-slate-400 dark:bg-[#8C9BAB]";

  const isGreen =
    color === "green" ||
    ["active", "approved", "resolved", "delivered", "evacuated", "low"].includes(textLower);
  const isRed =
    color === "red" ||
    ["inactive", "rejected", "critical", "failed", "cancelled", "closed", "high"].includes(textLower);
  const isBlue =
    color === "blue" ||
    ["super admin", "admin", "evac personnel", "resource", "open", "in_progress", "pending"].includes(textLower);
  const isAmber =
    color === "orange" ||
    color === "yellow" ||
    ["medium", "acknowledged", "scheduled", "unverified"].includes(textLower);

  if (isGreen) {
    bgClass = "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/50";
    dotClass = "bg-emerald-500";
  } else if (isRed) {
    bgClass = "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/50";
    dotClass = "bg-rose-500";
  } else if (isBlue) {
    bgClass = "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/50";
    dotClass = "bg-blue-500";
  } else if (isAmber) {
    bgClass = "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/50";
    dotClass = "bg-amber-500";
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[4px] px-2 py-0.5 text-[11px] font-semibold ${bgClass} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
      {text}
    </span>
  );
}

/**
 * SortableHeader button component for column headers.
 */
export function SortableHeader({ label, direction, onClick, className = "" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-[#9FADBC] dark:hover:text-[#DEE4EA] transition-colors ${className}`}
    >
      {label}
      {direction === "asc" ? (
        <ChevronUp size={13} className="text-slate-700 dark:text-[#DEE4EA]" />
      ) : direction === "desc" ? (
        <ChevronDown size={13} className="text-slate-700 dark:text-[#DEE4EA]" />
      ) : (
        <ChevronDown size={13} className="text-slate-400 dark:text-[#596773]" />
      )}
    </button>
  );
}

/**
 * RowMenu dropdown component for table row actions.
 */
export function RowMenu({ actions = [], onDelete, onEdit, onDuplicate, onView, className = "" }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, right: 0, openUpwards: false });
  const ref = useRef(null);
  const buttonRef = useRef(null);
  const menuPortalRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function handleClick(e) {
      if (
        ref.current && !ref.current.contains(e.target) &&
        menuPortalRef.current && !menuPortalRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    }
    const handleScroll = (e) => {
      if (menuPortalRef.current && menuPortalRef.current.contains(e.target)) return;
      setOpen(false);
    };

    document.addEventListener("mousedown", handleClick);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleScroll);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleScroll);
    };
  }, [open]);

  const handleToggle = (e) => {
    e.stopPropagation();
    if (!open && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;

      const openUp = spaceBelow < 190 && spaceAbove > spaceBelow;

      setCoords({
        openUpwards: openUp,
        top: openUp ? undefined : rect.bottom + 4,
        bottom: openUp ? window.innerHeight - rect.top + 4 : undefined,
        right: Math.max(12, window.innerWidth - rect.right),
      });
    }
    setOpen((o) => !o);
  };

  const defaultActions = [];
  if (onView) defaultActions.push({ label: "View Details", onClick: onView });
  if (onEdit) defaultActions.push({ label: "Edit", onClick: onEdit });
  if (onDuplicate) defaultActions.push({ label: "Duplicate", onClick: onDuplicate });
  if (onDelete) defaultActions.push({ label: "Delete", danger: true, onClick: onDelete });

  const allActions = [...defaultActions, ...actions];

  if (allActions.length === 0) return null;

  return (
    <div className={`relative inline-block text-left ${className}`} ref={ref}>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        aria-label="Row actions"
        className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:text-[#8C9BAB] dark:hover:bg-[#38414A] dark:hover:text-[#DEE4EA] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer transition-colors"
      >
        <MoreVertical size={15} />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuPortalRef}
            style={{
              position: "fixed",
              top: coords.top !== undefined ? `${coords.top}px` : "auto",
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : "auto",
              right: `${coords.right}px`,
            }}
            className="z-[9999] w-44 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-2xl dark:border-[#38414A] dark:bg-[#282E33] animate-in fade-in zoom-in-95 duration-100 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            {allActions.map((action, idx) => (
              <button
                key={idx}
                type="button"
                disabled={action.disabled}
                className={`block w-full px-3.5 py-2 text-left text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                  action.danger
                    ? "text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    : "text-slate-700 hover:bg-slate-100 dark:text-[#B6C2CF] dark:hover:bg-[#38414A] dark:hover:text-white"
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                  action.onClick?.();
                }}
              >
                {action.label}
              </button>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
}

/**
 * Main Table container — Jira-style bordered grid table.
 * Uses border-separate + border-spacing-0 so sticky headers keep crisp hairline borders during scroll.
 * Pass `scrollHeight` when using Table standalone outside TableLayout.
 */
export function Table({ children, className = "", scrollHeight = "", ...props }) {
  const tableEl = (
    <table
      className={`w-full min-w-[780px] border-separate border-spacing-0 text-left text-xs text-slate-700 dark:text-[#B6C2CF] bg-white dark:bg-[#1D2125] ${className}`}
      {...props}
    >
      {children}
    </table>
  );

  if (scrollHeight) {
    return (
      <div className={`w-full overflow-auto jira-table-scroll ${scrollHeight}`}>
        {tableEl}
      </div>
    );
  }

  return tableEl;
}

/**
 * Sticky Jira-style TableHeader container.
 */
export function TableHeader({ children, className = "", ...props }) {
  return (
    <thead
      className={`sticky top-0 z-20 bg-slate-50 dark:bg-[#22272B] ${className}`}
      {...props}
    >
      {children}
    </thead>
  );
}

/**
 * Jira-style TableRow component with crisp hover and blue selection highlight.
 */
export function TableRow({ children, className = "", isSelected, ...props }) {
  return (
    <tr
      className={`text-xs transition-colors ${
        isSelected
          ? "bg-blue-50/85 dark:bg-[#1C2B41] hover:bg-blue-100/70 dark:hover:bg-[#223550]"
          : "bg-white dark:bg-[#1D2125] hover:bg-slate-50/90 dark:hover:bg-[#22272B]"
      } ${className}`}
      {...props}
    >
      {children}
    </tr>
  );
}

/**
 * Clean Jira-style TableHead component (per-column filters removed).
 */
export function TableHead({
  children,
  className = "",
  sortable,
  direction,
  onSort,
  // Legacy filter props safely ignored so callers never break
  filterable: _filterable,
  filterValue: _filterValue,
  onFilterChange: _onFilterChange,
  filterOptions: _filterOptions,
  filterPlaceholder: _filterPlaceholder,
  ...props
}) {
  return (
    <th
      className={`px-3 py-2.5 text-left text-xs font-semibold text-slate-600 dark:text-[#9FADBC] whitespace-nowrap border-b border-r border-slate-200 dark:border-[#38414A] last:border-r-0 bg-slate-50 dark:bg-[#22272B] select-none ${className}`}
      {...props}
    >
      {sortable ? (
        <SortableHeader label={children} direction={direction} onClick={onSort} />
      ) : (
        children
      )}
    </th>
  );
}

/**
 * Jira-style bordered TableCell component.
 */
export function TableCell({ children, className = "", isBold, ...props }) {
  return (
    <td
      className={`px-3 py-2.5 text-xs whitespace-nowrap border-b border-r border-slate-200/80 dark:border-[#2C333A] last:border-r-0 align-middle ${
        isBold
          ? "font-semibold text-slate-900 dark:text-[#DEE4EA]"
          : "text-slate-600 dark:text-[#B6C2CF]"
      } ${className}`}
      {...props}
    >
      {children}
    </td>
  );
}

export default Table;
