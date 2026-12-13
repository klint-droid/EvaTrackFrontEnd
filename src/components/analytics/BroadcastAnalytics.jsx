import React from "react";
import {
    Radio,
    Send,
    Users,
    CheckCircle2,
    AlertTriangle,
    Smartphone,
    MessageSquare,
    Clock,
    Repeat,
} from "lucide-react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";

const DISPATCH_STATUS_COLORS = {
    sent: "#10b981",      // Emerald
    delivered: "#059669", // Dark Emerald
    failed: "#ef4444",    // Rose
    pending: "#f59e0b",   // Amber
    scheduled: "#3b82f6", // Blue
    cancelled: "#64748b", // Slate
};

const formatDateTime = (value) => {
    if (!value) return "—";
    const parsed = new Date(String(value).replace(" ", "T"));
    if (Number.isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
};

export default function BroadcastAnalytics({ analytics }) {
    const broadcasts = analytics?.broadcasts || {};
    const summary = broadcasts.summary || {
        total_broadcasts: 0,
        recurring_broadcasts: 0,
        scheduled_broadcasts: 0,
        households_reached: 0,
        total_dispatches: 0,
        sent_count: 0,
        failed_count: 0,
        pending_count: 0,
        delivery_rate_pct: 0,
    };
    const channelPerformance = broadcasts.channel_performance || [];
    const statusDist = broadcasts.status_distribution || [];
    const audienceDist = broadcasts.audience_distribution || [];
    const coverage = broadcasts.coverage || {
        total_households: 0,
        sms_reachable: 0,
        push_reachable: 0,
        sms_coverage_pct: 0,
        push_coverage_pct: 0,
    };
    const recentBroadcasts = broadcasts.recent_broadcasts || [];

    const totalLogs = statusDist.reduce((acc, item) => acc + (item.count || 0), 0);

    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-xs transition-colors text-left space-y-6">
            {/* Section Header */}
            <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-indigo-50 dark:bg-indigo-950/40 rounded-lg text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/50">
                        <Radio size={18} />
                    </div>
                    <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-tight">
                            Emergency Broadcasts &amp; Alert Delivery
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            SMS &amp; Push gateway reliability, household reachability coverage, and recent advisory logs
                        </p>
                    </div>
                </div>

                {/* Delivery Rate KPI Badge */}
                <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 px-3.5 py-1.5 rounded-xl">
                    <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                            Delivery Rate
                        </span>
                        <p className="text-sm font-black text-indigo-600 dark:text-indigo-400">
                            {summary.delivery_rate_pct}% delivered
                        </p>
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 border-l border-slate-200 dark:border-slate-700 pl-3">
                        {summary.sent_count} / {summary.sent_count + summary.failed_count} Sent
                    </div>
                </div>
            </div>

            {/* 4 Mini KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4">
                    <div className="flex items-center justify-between text-slate-400 mb-1.5">
                        <span className="text-[10px] font-black uppercase tracking-wider">Advisories Sent</span>
                        <Send size={14} className="text-indigo-500" />
                    </div>
                    <p className="text-2xl font-black text-slate-900 dark:text-white leading-none">
                        {summary.total_broadcasts}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                        {summary.recurring_broadcasts} recurring • {summary.scheduled_broadcasts} scheduled
                    </p>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4">
                    <div className="flex items-center justify-between text-slate-400 mb-1.5">
                        <span className="text-[10px] font-black uppercase tracking-wider">Households Reached</span>
                        <Users size={14} className="text-blue-500" />
                    </div>
                    <p className="text-2xl font-black text-slate-900 dark:text-white leading-none">
                        {summary.households_reached}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                        Unique families notified in scope
                    </p>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4">
                    <div className="flex items-center justify-between text-slate-400 mb-1.5">
                        <span className="text-[10px] font-black uppercase tracking-wider">Dispatches Sent</span>
                        <CheckCircle2 size={14} className="text-emerald-500" />
                    </div>
                    <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 leading-none">
                        {summary.sent_count}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                        Out of {summary.total_dispatches} total attempts
                    </p>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4">
                    <div className="flex items-center justify-between text-slate-400 mb-1.5">
                        <span className="text-[10px] font-black uppercase tracking-wider">Failed Dispatches</span>
                        <AlertTriangle
                            size={14}
                            className={summary.failed_count > 0 ? "text-rose-500" : "text-slate-400"}
                        />
                    </div>
                    <p
                        className={`text-2xl font-black leading-none ${
                            summary.failed_count > 0
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-slate-900 dark:text-white"
                        }`}
                    >
                        {summary.failed_count}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                        {summary.pending_count} pending / queued
                    </p>
                </div>
            </div>

            {/* Middle Grid: Channel Performance & Coverage vs. Dispatch Status */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left: SMS vs. Push Channel Reliability + Barangay Coverage */}
                <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 p-5 rounded-xl flex flex-col justify-between gap-5">
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Channel Reliability (SMS vs. Push)
                            </h4>
                            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                                {summary.total_dispatches} Attempts
                            </span>
                        </div>

                        <div className="space-y-3.5">
                            {channelPerformance.map((ch) => {
                                const isSms = ch.channel_key === "sms";
                                const sentPct = ch.total > 0 ? Math.round((ch.sent / ch.total) * 100) : 0;
                                const failedPct = ch.total > 0 ? Math.round((ch.failed / ch.total) * 100) : 0;

                                return (
                                    <div
                                        key={ch.channel_key}
                                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 rounded-xl space-y-2"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                {isSms ? (
                                                    <MessageSquare size={14} className="text-blue-500" />
                                                ) : (
                                                    <Smartphone size={14} className="text-indigo-500" />
                                                )}
                                                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                                                    {ch.channel_label}
                                                </span>
                                            </div>
                                            <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 font-mono">
                                                {ch.success_rate_pct}%
                                            </span>
                                        </div>

                                        <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
                                            {sentPct > 0 && (
                                                <div
                                                    className="h-full bg-emerald-500 transition-all duration-500"
                                                    style={{ width: `${sentPct}%` }}
                                                    title={`Sent: ${ch.sent}`}
                                                />
                                            )}
                                            {failedPct > 0 && (
                                                <div
                                                    className="h-full bg-rose-500 transition-all duration-500"
                                                    style={{ width: `${failedPct}%` }}
                                                    title={`Failed: ${ch.failed}`}
                                                />
                                            )}
                                        </div>

                                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                                            <span>
                                                Sent: <strong className="text-emerald-600 dark:text-emerald-400">{ch.sent}</strong>
                                                {" · "}
                                                Failed: <strong className="text-rose-600 dark:text-rose-400">{ch.failed}</strong>
                                            </span>
                                            <span className="font-mono font-semibold">{ch.total} total</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Barangay Household Reachability Coverage */}
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                        <div className="flex items-center justify-between">
                            <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Household Reachability Coverage
                            </h5>
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                {coverage.total_households} Registered HH
                            </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 rounded-lg">
                                <div className="flex items-center justify-between mb-1">
                                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">SMS Ready</span>
                                    <span className="font-mono font-extrabold text-blue-600 dark:text-blue-400">
                                        {coverage.sms_coverage_pct}%
                                    </span>
                                </div>
                                <p className="text-[10px] text-slate-400">
                                    {coverage.sms_reachable} / {coverage.total_households} with mobile #
                                </p>
                            </div>
                            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 rounded-lg">
                                <div className="flex items-center justify-between mb-1">
                                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Push Ready</span>
                                    <span className="font-mono font-extrabold text-indigo-600 dark:text-indigo-400">
                                        {coverage.push_coverage_pct}%
                                    </span>
                                </div>
                                <p className="text-[10px] text-slate-400">
                                    {coverage.push_reachable} / {coverage.total_households} with app device
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right: Dispatch Status Donut + Audience Targeting Breakdown */}
                <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 p-5 rounded-xl flex flex-col justify-between gap-4">
                    <div>
                        <div className="flex items-center justify-between mb-3">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Dispatch Status Breakdown
                            </h4>
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                Total: {totalLogs}
                            </span>
                        </div>
                        <div className="h-44 flex items-center justify-center">
                            {statusDist.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={statusDist}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={50}
                                            outerRadius={70}
                                            paddingAngle={4}
                                            dataKey="count"
                                            nameKey="status_label"
                                        >
                                            {statusDist.map((entry, idx) => (
                                                <Cell
                                                    key={`broadcast-cell-${idx}`}
                                                    fill={DISPATCH_STATUS_COLORS[entry.status_key] || "#64748b"}
                                                />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            contentStyle={{
                                                backgroundColor: "#ffffff",
                                                borderColor: "#e2e8f0",
                                                borderRadius: "10px",
                                                color: "#1e293b",
                                                fontSize: "12px",
                                            }}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            ) : (
                                <p className="text-xs text-slate-400 italic">No broadcast dispatches in this window</p>
                            )}
                        </div>

                        {statusDist.length > 0 && (
                            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                                {statusDist.map((item) => {
                                    const pct = totalLogs > 0 ? Math.round((item.count / totalLogs) * 100) : 0;
                                    return (
                                        <div
                                            key={item.status_key}
                                            className="flex items-center justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 rounded-lg shadow-xs"
                                        >
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <div
                                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                                    style={{ backgroundColor: DISPATCH_STATUS_COLORS[item.status_key] || "#64748b" }}
                                                />
                                                <div className="min-w-0">
                                                    <span className="text-slate-700 dark:text-slate-200 font-bold block truncate text-[11px]">
                                                        {item.status_label}
                                                    </span>
                                                    <span className="text-[10px] text-slate-400">{pct}%</span>
                                                </div>
                                            </div>
                                            <span className="font-extrabold text-slate-900 dark:text-slate-100 text-xs ml-1">
                                                {item.count}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Audience Targeting Pills */}
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                            Target Audience Split
                        </span>
                        {audienceDist.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                                {audienceDist.map((aud) => (
                                    <span
                                        key={aud.target_key}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                                    >
                                        <span>{aud.target_label}</span>
                                        <span className="px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 font-extrabold font-mono text-[10px]">
                                            {aud.count}
                                        </span>
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-slate-400 italic">No advisories targeted in this scope</p>
                        )}
                    </div>
                </div>
            </div>

            {/* Bottom: Top 5 Recent Broadcasts Delivery Log */}
            <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Recent Advisories Delivery Summary
                    </h4>
                    <span className="text-[11px] font-semibold text-slate-400">
                        Latest {recentBroadcasts.length}
                    </span>
                </div>

                {recentBroadcasts.length > 0 ? (
                    <div className="max-h-[340px] overflow-auto jira-table-scroll">
                        <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-xs bg-white dark:bg-[#1D2125]">
                            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#22272B]">
                                <tr>
                                    <th className="px-3 py-2.5 text-xs font-semibold text-slate-600 dark:text-[#9FADBC] border-b border-r border-slate-200 dark:border-[#38414A]">Advisory Message</th>
                                    <th className="px-3 py-2.5 text-xs font-semibold text-slate-600 dark:text-[#9FADBC] border-b border-r border-slate-200 dark:border-[#38414A]">Channel</th>
                                    <th className="px-3 py-2.5 text-xs font-semibold text-slate-600 dark:text-[#9FADBC] border-b border-r border-slate-200 dark:border-[#38414A]">Target</th>
                                    <th className="px-3 py-2.5 text-xs font-semibold text-slate-600 dark:text-[#9FADBC] border-b border-r border-slate-200 dark:border-[#38414A] text-center">Delivery</th>
                                    <th className="px-3 py-2.5 text-xs font-semibold text-slate-600 dark:text-[#9FADBC] border-b border-slate-200 dark:border-[#38414A] text-right">Dispatched</th>
                                </tr>
                            </thead>
                            <tbody>
                                {recentBroadcasts.map((item) => (
                                    <tr key={item.notif_id} className="hover:bg-slate-50/90 dark:hover:bg-[#22272B] transition-colors">
                                        <td className="px-3 py-2.5 max-w-xs border-b border-r border-slate-200/80 dark:border-[#2C333A]">
                                            <div className="flex items-center gap-1.5">
                                                <span className="font-semibold text-slate-800 dark:text-[#DEE4EA] truncate" title={item.message}>
                                                    {item.message || "—"}
                                                </span>
                                                {item.is_recurring && (
                                                    <Repeat size={11} className="text-indigo-500 shrink-0" title="Recurring advisory" />
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-3 py-2.5 whitespace-nowrap border-b border-r border-slate-200/80 dark:border-[#2C333A]">
                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-blue-50 dark:bg-[#1C2B41] text-blue-700 dark:text-[#579DFF] border border-blue-200/60 dark:border-blue-900/50">
                                                {item.channel === "both" ? "SMS + Push" : item.channel.toUpperCase()}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-600 dark:text-[#B6C2CF] font-medium border-b border-r border-slate-200/80 dark:border-[#2C333A]">
                                            {item.target_label}
                                        </td>
                                        <td className="px-3 py-2.5 whitespace-nowrap text-center font-mono border-b border-r border-slate-200/80 dark:border-[#2C333A]">
                                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                                {item.sent_count} sent
                                            </span>
                                            {item.failed_count > 0 && (
                                                <span className="text-rose-600 dark:text-rose-400 font-bold ml-1.5">
                                                    / {item.failed_count} failed
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2.5 whitespace-nowrap text-right text-slate-500 dark:text-[#8C9BAB] border-b border-slate-200/80 dark:border-[#2C333A]">
                                            <span className="inline-flex items-center gap-1">
                                                <Clock size={11} />
                                                {formatDateTime(item.sent_at)}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="px-4 py-8 text-center text-xs text-slate-400 italic">
                        No emergency broadcasts recorded for the selected event or time window.
                    </div>
                )}
            </div>
        </div>
    );
}
