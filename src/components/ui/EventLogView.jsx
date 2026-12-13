import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Calendar, Plus, Inbox } from "lucide-react";

const formatShortDate = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

const formatEventDateRange = (startedAt, endedAt) => {
  const start = startedAt ? new Date(startedAt) : null;
  const end = endedAt ? new Date(endedAt) : null;
  if (!start || Number.isNaN(start.getTime())) return "Date not recorded";

  const sameYear = end && !Number.isNaN(end.getTime()) && start.getFullYear() === end.getFullYear();
  const startLabel = start.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });

  if (!end || Number.isNaN(end.getTime())) {
    return `${startLabel} – Ongoing`;
  }

  const endLabel = end.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return `${startLabel} – ${endLabel}`;
};

/**
 * Resolves the matching disaster event for an item (request or issue) by explicit event_id
 * or by checking whether item.created_at falls within [started_at, ended_at ?? Infinity].
 */
export function resolveItemEvent(item, events = []) {
  if (!item || !events?.length) return null;

  if (item.event_id) {
    const direct = events.find((e) => String(e.event_id) === String(item.event_id));
    if (direct) return direct;
  }

  if (item.created_at) {
    const itemTime = new Date(item.created_at).getTime();
    if (!Number.isNaN(itemTime)) {
      const sorted = [...events].sort((a, b) => {
        const aActive = !a.ended_at ? 1 : 0;
        const bActive = !b.ended_at ? 1 : 0;
        if (aActive !== bActive) return bActive - aActive;
        return new Date(b.started_at || 0).getTime() - new Date(a.started_at || 0).getTime();
      });

      return (
        sorted.find((evt) => {
          const start = evt.started_at ? new Date(evt.started_at).getTime() : null;
          const end = evt.ended_at ? new Date(evt.ended_at).getTime() : Infinity;
          if (start === null || Number.isNaN(start)) return false;
          return itemTime >= start && itemTime <= end;
        }) || null
      );
    }
  }

  return null;
}

/**
 * Groups items (resource requests or center issues) into disaster events by:
 * 1) Explicit event_id match if available
 * 2) Timestamp window [started_at, ended_at ?? Infinity]
 * 3) Fallback "General Operations (No Event)" bucket so no items are lost.
 */
function groupItemsByEvents(events = [], items = []) {
  const sortedEvents = [...events].sort((a, b) => {
    // Active events (ended_at == null) first, then newest started_at descending
    const aActive = !a.ended_at ? 1 : 0;
    const bActive = !b.ended_at ? 1 : 0;
    if (aActive !== bActive) return bActive - aActive;
    return new Date(b.started_at || 0).getTime() - new Date(a.started_at || 0).getTime();
  });

  const groups = sortedEvents.map((evt) => ({
    key: String(evt.event_id),
    event: evt,
    name: evt.name || `Event #${evt.event_id}`,
    dateRange: formatEventDateRange(evt.started_at, evt.ended_at),
    isActive: !evt.ended_at,
    isFallback: false,
    items: [],
  }));

  const unassigned = [];

  for (const item of items) {
    let matchedGroup = null;

    // 1. Direct event_id match if present
    if (item.event_id) {
      matchedGroup = groups.find((g) => g.key === String(item.event_id)) || null;
    }

    // 2. Match by item created_at inside event window
    if (!matchedGroup && item.created_at) {
      const itemTime = new Date(item.created_at).getTime();
      if (!Number.isNaN(itemTime)) {
        matchedGroup =
          groups.find((g) => {
            const start = g.event.started_at ? new Date(g.event.started_at).getTime() : null;
            const end = g.event.ended_at ? new Date(g.event.ended_at).getTime() : Infinity;
            if (start === null || Number.isNaN(start)) return false;
            return itemTime >= start && itemTime <= end;
          }) || null;
      }
    }

    if (matchedGroup) {
      matchedGroup.items.push(item);
    } else {
      unassigned.push(item);
    }
  }

  // Sort items inside each group newest first
  groups.forEach((g) => {
    g.items.sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
  });

  if (unassigned.length > 0 || groups.length === 0) {
    unassigned.sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
    groups.push({
      key: "__general__",
      event: null,
      name: "General Operations",
      dateRange: "Recorded outside an active disaster event",
      isActive: false,
      isFallback: true,
      items: unassigned,
    });
  }

  return groups;
}

const COUNTER_STYLES = {
  neutral:
    "bg-slate-200/80 text-slate-700 dark:bg-[#38414A] dark:text-[#B6C2CF]",
  blue:
    "bg-blue-100 text-blue-700 dark:bg-[#1C2B41] dark:text-[#579DFF]",
  green:
    "bg-emerald-100 text-emerald-700 dark:bg-[#1C3329] dark:text-[#7EE2B8]",
  amber:
    "bg-amber-100 text-amber-800 dark:bg-[#332E1B] dark:text-[#F5CD47]",
  red:
    "bg-rose-100 text-rose-700 dark:bg-[#42221F] dark:text-[#F87168]",
};

/**
 * Jira Backlog-style Event Log view:
 * Collapsible event sections with event name, date range, item count,
 * compact status counter pills, and a Jira-style bordered table inside each event.
 */
export default function EventLogView({
  events = [],
  items = [],
  loading = false,
  singularLabel = "item",
  pluralLabel = "items",
  getStatusCounters,
  renderTable,
  canCreate = false,
  onCreate,
  createLabel = "Create",
  heightClass = "h-[calc(100vh-16.5rem)] min-h-[380px]",
}) {
  const groups = useMemo(() => groupItemsByEvents(events, items), [events, items]);

  // Expand all groups by default (users can collapse/expand individual events)
  const [collapsedMap, setCollapsedMap] = useState({});

  const toggleGroup = (key) => {
    setCollapsedMap((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (loading) {
    return (
      <div
        className={`${heightClass} rounded-lg border border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125] p-6 space-y-3 overflow-hidden`}
      >
        {[...Array(3)].map((_, idx) => (
          <div
            key={idx}
            className="rounded-lg border border-slate-200 dark:border-[#2C333A] bg-slate-50/70 dark:bg-[#22272B] p-4 animate-pulse space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-4 w-56 rounded bg-slate-200 dark:bg-[#38414A]" />
              <div className="flex gap-1.5">
                <div className="h-5 w-6 rounded bg-slate-200 dark:bg-[#38414A]" />
                <div className="h-5 w-6 rounded bg-slate-200 dark:bg-[#38414A]" />
                <div className="h-5 w-6 rounded bg-slate-200 dark:bg-[#38414A]" />
              </div>
            </div>
            <div className="h-10 w-full rounded bg-slate-100 dark:bg-[#1D2125]" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={`${heightClass} overflow-y-auto jira-table-scroll space-y-3 pr-0.5`}>
      {groups.map((group) => {
        const isCollapsed = Boolean(collapsedMap[group.key]);
        const count = group.items.length;
        const counters = getStatusCounters ? getStatusCounters(group.items) : [];

        return (
          <section
            key={group.key}
            className="rounded-lg border border-slate-200 dark:border-[#2C333A] bg-slate-50/60 dark:bg-[#1D2125] overflow-hidden shadow-xs"
          >
            {/* Jira Backlog-Style Event Header */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => toggleGroup(group.key)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  toggleGroup(group.key);
                }
              }}
              className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 dark:bg-[#22272B] hover:bg-slate-100/80 dark:hover:bg-[#282E33] transition-colors cursor-pointer select-none"
            >
              {/* Left: Chevron + Event Name + Dates + Count */}
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="text-slate-500 dark:text-[#9FADBC] shrink-0">
                  {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                </span>

                <span className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-[#DEE4EA] truncate">
                  {group.name}
                </span>

                {group.isActive && (
                  <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-emerald-100 text-emerald-700 dark:bg-[#1C3329] dark:text-[#7EE2B8]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Active
                  </span>
                )}

                <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-[#8C9BAB]">
                  <Calendar size={11} className="shrink-0 opacity-75" />
                  <span>{group.dateRange}</span>
                </span>

                <span className="text-xs text-slate-400 dark:text-[#8C9BAB] tabular-nums">
                  ({count} {count === 1 ? singularLabel : pluralLabel})
                </span>
              </div>

              {/* Right: Jira-Style Status Counter Pills + Event State */}
              <div className="flex items-center gap-2 shrink-0">
                {counters.length > 0 && (
                  <div className="flex items-center gap-1">
                    {counters.map((c, idx) => (
                      <span
                        key={idx}
                        title={`${c.label}: ${c.count}`}
                        className={`inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded text-[11px] font-bold tabular-nums ${
                          COUNTER_STYLES[c.tone] || COUNTER_STYLES.neutral
                        }`}
                      >
                        {c.count}
                      </span>
                    ))}
                  </div>
                )}

                {!group.isFallback && !group.isActive && (
                  <span className="rounded border border-slate-200 dark:border-[#38414A] bg-white dark:bg-[#282E33] px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:text-[#9FADBC]">
                    Ended
                  </span>
                )}
              </div>
            </div>

            {/* Expanded Event Table Content */}
            {!isCollapsed && (
              <div className="border-t border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125]">
                {count === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-slate-400 dark:text-[#8C9BAB] flex items-center justify-center gap-2">
                    <Inbox size={14} className="opacity-70" />
                    <span>No {pluralLabel} recorded during this event.</span>
                  </div>
                ) : (
                  <div className="overflow-x-auto jira-table-scroll">
                    {renderTable(group.items, group)}
                  </div>
                )}

                {/* Jira-Style "+ Create" Footer Row inside active event (or fallback if no active event) */}
                {canCreate && onCreate && (group.isActive || (group.isFallback && !groups.some((g) => g.isActive))) && (
                  <div className="border-t border-slate-200/80 dark:border-[#2C333A] bg-slate-50/70 dark:bg-[#1D2125] px-2.5 py-1.5">
                    <button
                      type="button"
                      onClick={onCreate}
                      className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#9FADBC] dark:hover:bg-[#2C333A] dark:hover:text-[#DEE4EA] transition-colors cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>{createLabel}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
