import React from "react";
import {
  CheckCircle2,
  FileEdit,
  PlusSquare,
  Clock,
  ArrowRight,
  Building2,
  Inbox,
} from "lucide-react";
import { PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer } from "recharts";

const METRIC_ICON_MAP = {
  completed: {
    icon: CheckCircle2,
    wrap: "bg-emerald-50 text-emerald-600 dark:bg-[#1C3329] dark:text-[#7EE2B8]",
  },
  updated: {
    icon: FileEdit,
    wrap: "bg-blue-50 text-blue-600 dark:bg-[#1C2B41] dark:text-[#579DFF]",
  },
  created: {
    icon: PlusSquare,
    wrap: "bg-indigo-50 text-indigo-600 dark:bg-[#23203B] dark:text-[#B8ACF6]",
  },
  pending: {
    icon: Clock,
    wrap: "bg-amber-50 text-amber-600 dark:bg-[#332E1B] dark:text-[#F5CD47]",
  },
};

/**
 * Jira-style Workspace Summary analytics view.
 * Renders 4 KPI cards, a Status Overview donut chart, category/center breakdown bars,
 * and a recent activity feed inside a fixed-viewport scrollable container.
 */
export default function WorkspaceSummaryView({
  loading = false,
  totalCount = 0,
  totalLabel = "Total items",
  metrics = [], // [{ key, value, label, sublabel, iconType }]
  statusSeries = [], // [{ name, value, color }]
  breakdownTitle = "Breakdown by Center",
  breakdownSubtitle = "Distribution across active evacuation centers",
  breakdownRows = [], // [{ label, count, color }]
  secondaryBreakdownTitle = "",
  secondaryBreakdownSubtitle = "",
  secondaryBreakdownRows = [], // [{ label, count, color }]
  recentItems = [], // [{ id, code, title, subtitle, statusLabel, statusClass, timeAgo, raw }]
  onViewAll,
  onSelectItem,
  heightClass = "h-[calc(100vh-17.5rem)] min-h-[380px]",
}) {
  if (loading) {
    return (
      <div className={`${heightClass} overflow-y-auto jira-table-scroll space-y-4 pr-0.5`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="rounded-lg border border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125] p-4 animate-pulse flex items-center gap-3.5"
            >
              <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-[#282E33]" />
              <div className="space-y-2 flex-1">
                <div className="h-4 w-24 rounded bg-slate-200 dark:bg-[#38414A]" />
                <div className="h-3 w-32 rounded bg-slate-100 dark:bg-[#282E33]" />
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-64 rounded-lg border border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125] animate-pulse" />
          <div className="h-64 rounded-lg border border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125] animate-pulse" />
        </div>
      </div>
    );
  }

  const nonZeroStatus = statusSeries.filter((s) => s.value > 0);
  const maxBreakdown = Math.max(1, ...breakdownRows.map((r) => r.count));
  const maxSecondary = Math.max(1, ...secondaryBreakdownRows.map((r) => r.count));

  return (
    <div className={`${heightClass} overflow-y-auto jira-table-scroll space-y-4 pr-0.5`}>
      {/* ─── Row 1: 4 Jira-Style Compact KPI Cards ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {metrics.map((m) => {
          const cfg = METRIC_ICON_MAP[m.iconType] || METRIC_ICON_MAP.updated;
          const Icon = cfg.icon;
          return (
            <div
              key={m.key}
              className="rounded-lg border border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125] px-4 py-3.5 flex items-center gap-3.5 shadow-xs transition-colors hover:border-slate-300 dark:hover:border-[#38414A]"
            >
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${cfg.wrap}`}
              >
                <Icon size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-[#DEE4EA] leading-tight truncate tabular-nums">
                  {m.value} {m.label}
                </p>
                <p className="text-xs text-slate-500 dark:text-[#8C9BAB] mt-0.5 truncate">
                  {m.sublabel}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* ─── Row 2: Status Overview Donut + Breakdown Bars ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Status Overview Card */}
        <div className="rounded-lg border border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125] p-5 shadow-xs flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-[#DEE4EA]">
                Status overview
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#8C9BAB] mt-0.5">
                Get a snapshot of the current status breakdown.{" "}
                {onViewAll && (
                  <button
                    type="button"
                    onClick={onViewAll}
                    className="text-blue-600 dark:text-[#579DFF] hover:underline font-medium cursor-pointer"
                  >
                    View all items
                  </button>
                )}
              </p>
            </div>
          </div>

          {totalCount === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-slate-400 dark:text-[#8C9BAB] text-xs gap-1.5">
              <Inbox size={22} className="opacity-70" />
              <span>No records to summarize yet.</span>
            </div>
          ) : (
            <div className="mt-4 flex flex-col sm:flex-row items-center gap-5 flex-1">
              {/* Donut Chart with Centered Total */}
              <div className="relative w-44 h-44 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={nonZeroStatus}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={nonZeroStatus.length > 1 ? 2 : 0}
                      stroke="none"
                    >
                      {nonZeroStatus.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      contentStyle={{
                        borderRadius: "8px",
                        border: "1px solid #38414A",
                        backgroundColor: "#22272B",
                        color: "#DEE4EA",
                        fontSize: "12px",
                        padding: "6px 10px",
                      }}
                      itemStyle={{ color: "#DEE4EA" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-extrabold text-slate-900 dark:text-[#DEE4EA] leading-none tabular-nums">
                    {totalCount}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-[#8C9BAB] mt-1">
                    {totalLabel}
                  </span>
                </div>
              </div>

              {/* Status Legend */}
              <div className="flex-1 w-full space-y-2.5">
                {statusSeries.map((item) => {
                  const pct = totalCount > 0 ? Math.round((item.value / totalCount) * 100) : 0;
                  return (
                    <div
                      key={item.name}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-[3px] shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="font-medium text-slate-700 dark:text-[#B6C2CF] truncate">
                          {item.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                        <span className="font-bold text-slate-900 dark:text-[#DEE4EA]">
                          {item.value}
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-[#8C9BAB] w-9 text-right">
                          {pct}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Breakdown by Category / Center Card */}
        <div className="rounded-lg border border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125] p-5 shadow-xs flex flex-col">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-[#DEE4EA]">
              {breakdownTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#8C9BAB] mt-0.5">
              {breakdownSubtitle}
            </p>
          </div>

          {breakdownRows.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-slate-400 dark:text-[#8C9BAB] text-xs gap-1.5">
              <Building2 size={22} className="opacity-70" />
              <span>No breakdown data available.</span>
            </div>
          ) : (
            <div className="mt-4 space-y-3 flex-1">
              {breakdownRows.slice(0, 6).map((row) => {
                const widthPct = row.count > 0 ? Math.max(4, Math.round((row.count / maxBreakdown) * 100)) : 0;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-700 dark:text-[#B6C2CF] truncate">
                        {row.label}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-[#DEE4EA] tabular-nums shrink-0">
                        {row.count}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#282E33] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: row.color || "#579DFF",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ─── Row 3: Optional Secondary Breakdown + Recent Activity ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {secondaryBreakdownRows.length > 0 && (
          <div className="rounded-lg border border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125] p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-[#DEE4EA]">
              {secondaryBreakdownTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#8C9BAB] mt-0.5">
              {secondaryBreakdownSubtitle}
            </p>
            <div className="mt-4 space-y-3">
              {secondaryBreakdownRows.slice(0, 5).map((row) => {
                const widthPct = row.count > 0 ? Math.max(4, Math.round((row.count / maxSecondary) * 100)) : 0;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-700 dark:text-[#B6C2CF] truncate">
                        {row.label}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-[#DEE4EA] tabular-nums shrink-0">
                        {row.count}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#282E33] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: row.color || "#579DFF",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Recent Activity Card */}
        <div
          className={`rounded-lg border border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125] p-5 shadow-xs ${
            secondaryBreakdownRows.length === 0 ? "lg:col-span-2" : ""
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-[#DEE4EA]">
                Recent activity
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#8C9BAB] mt-0.5">
                Latest updates across evacuation centers
              </p>
            </div>
            {onViewAll && (
              <button
                type="button"
                onClick={onViewAll}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-[#579DFF] hover:underline cursor-pointer"
              >
                <span>View all</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>

          {recentItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 dark:text-[#8C9BAB]">
              No recent activity recorded.
            </div>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-[#2C333A]">
              {recentItems.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  onClick={() => onSelectItem?.(item.raw)}
                  className="py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-[#22272B] -mx-2 px-2 rounded transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-semibold text-blue-600 dark:text-[#579DFF] shrink-0">
                        {item.code}
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-[#DEE4EA] truncate">
                        {item.title}
                      </span>
                    </div>
                    {item.subtitle && (
                      <p className="text-[11px] text-slate-500 dark:text-[#8C9BAB] truncate mt-0.5">
                        {item.subtitle}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`whitespace-nowrap px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border ${item.statusClass}`}
                    >
                      {item.statusLabel}
                    </span>
                    <span className="text-[11px] text-slate-400 dark:text-[#8C9BAB] tabular-nums w-14 text-right">
                      {item.timeAgo}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
