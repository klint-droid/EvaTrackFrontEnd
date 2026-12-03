import React, { useState, useEffect, useRef } from "react";
import { AlertCircle, AlertTriangle } from "lucide-react";
import API from "../api";
import { exportAnalyticsData } from "../api/evacuationRecords/exportAnalyticsData";

// Extracted Components
import AnalyticsHeader from "../components/analytics/AnalyticsHeader";
import AnalyticsFilters, { DEFAULT_RANGE } from "../components/analytics/AnalyticsFilters";
import AnalyticsKPIs from "../components/analytics/AnalyticsKPIs";
import EvacuationTrendsChart from "../components/analytics/EvacuationTrendsChart";
import DemographicPanel from "../components/analytics/DemographicPanel";
import CenterPerformance from "../components/analytics/CenterPerformance";
import ResourceRequestsAnalytics from "../components/analytics/ResourceRequestsAnalytics";
import CenterIssuesAnalytics from "../components/analytics/CenterIssuesAnalytics";
import BroadcastAnalytics from "../components/analytics/BroadcastAnalytics";
import { useUserStore } from "../store/useUserStore";
import { useAlert } from "../context/AlertContext";

// Module-level cache to persist analytics data across route navigation
let analyticsCache = null;
let analyticsCacheTime = 0;
const CACHE_DURATION = 30000; // 30 seconds cache expiration

export const clearAnalyticsCache = () => {
    analyticsCache = null;
    analyticsCacheTime = 0;
};

const resolveDefaultEventAndRange = (eventsList = []) => {
    const activeEvent = eventsList.find((evt) => evt.is_active);
    if (activeEvent) {
        return { eventId: activeEvent.event_id, range: "all" };
    }
    if (eventsList.length > 0) {
        return { eventId: eventsList[0].event_id, range: "all" };
    }
    return { eventId: "all", range: DEFAULT_RANGE };
};

export default function Analytics() {
    // Derive role context from Zustand for UI branching
    const storedUser = useUserStore((state) => state.user) || {};
    const isPersonnel = storedUser?.role === "evac_personnel";
    const assignedCenter = storedUser?.assigned_center; // { id, name } or null

    const [analytics, setAnalytics] = useState(analyticsCache?.data || null);
    const [loading, setLoading] = useState(!analyticsCache);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const { showAlert } = useAlert();

    const initialCenterId = isPersonnel
        ? (assignedCenter?.evacuation_center_id || assignedCenter?.id || storedUser?.assigned_center_id || "all")
        : (analyticsCache?.selectedCenterId || "all");

    const [events, setEvents] = useState(analyticsCache?.events || []);
    const [eventsLoaded, setEventsLoaded] = useState(Boolean(analyticsCache?.eventsLoaded));
    const [selectedEventId, setSelectedEventId] = useState(analyticsCache?.selectedEventId || "all");
    const [selectedCenterId, setSelectedCenterId] = useState(initialCenterId);
    const [range, setRange] = useState(
        ["24h", "3d", "7d", "all"].includes(analyticsCache?.range)
            ? analyticsCache.range
            : DEFAULT_RANGE
    );
    const [centers, setCenters] = useState(analyticsCache?.centers || []);

    const defaultSelection = resolveDefaultEventAndRange(events);

    // Export Dropdown State
    const [exportDropdown, setExportDropdown] = useState(false);
    const [exporting, setExporting] = useState(false);
    const exportRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (exportRef.current && !exportRef.current.contains(e.target)) {
                setExportDropdown(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleEventChange = (nextEventId, explicitRange = null) => {
        setSelectedEventId(nextEventId);
        if (explicitRange) {
            setRange(explicitRange);
        } else if (nextEventId !== "all") {
            setRange("all");
        }
    };

    const handleExport = async (pathType, format) => {
        setExporting(true);
        setExportDropdown(false);
        try {
            await exportAnalyticsData(pathType, {
                event_id: selectedEventId,
                center_id: selectedCenterId,
                range: range,
                format: format,
            });
        } catch (err) {
            console.error("Export failed:", err);
            showAlert("Export failed: " + (err.response?.data?.message || err.message || "Unknown error"), "Export Error", "danger");
        } finally {
            setExporting(false);
        }
    };

    // Fetch list of centers for dropdown (Admin only)
    const fetchCenters = async () => {
        try {
            const res = await API.get("/api/evacuation-centers");
            const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
            setCenters(data);
            if (analyticsCache) analyticsCache.centers = data;
        } catch (err) {
            console.error("Failed to load evacuation centers:", err);
        }
    };

    // Fetch list of declared disaster events for dropdown
    const fetchEvents = async () => {
        try {
            const res = await API.get("/api/analytics/events-list");
            const list = Array.isArray(res.data?.events) ? res.data.events : [];
            setEvents(list);
            if (!analyticsCache) {
                const defaults = resolveDefaultEventAndRange(list);
                setSelectedEventId(defaults.eventId);
                setRange(defaults.range);
            }
            if (analyticsCache) {
                analyticsCache.events = list;
                analyticsCache.eventsLoaded = true;
            }
        } catch (err) {
            console.error("Failed to load disaster events:", err);
        } finally {
            setEventsLoaded(true);
        }
    };

    // Fetch the dashboard statistics (scoped by disaster event, evacuation center, and time window)
    const fetchAnalytics = async (isRefresh = false, forceLoading = false) => {
        if (isRefresh) {
            setRefreshing(true);
        } else if (!analyticsCache || forceLoading) {
            setLoading(true);
        }

        try {
            let queryParams = `event_id=${encodeURIComponent(selectedEventId || "all")}`;
            if (selectedCenterId && selectedCenterId !== "all") {
                queryParams += `&center_id=${encodeURIComponent(selectedCenterId)}`;
            }
            if (range) {
                queryParams += `&range=${encodeURIComponent(range)}`;
            }

            const res = await API.get(`/api/analytics/dashboard?${queryParams}`);
            if (res.data && res.data.success) {
                const data = res.data.data;
                setAnalytics(data);
                setError(null);
                analyticsCache = {
                    data,
                    centers: analyticsCache?.centers || centers,
                    events: analyticsCache?.events || events,
                    eventsLoaded: true,
                    selectedEventId,
                    selectedCenterId,
                    range,
                };
                analyticsCacheTime = Date.now();
            }
        } catch (err) {
            console.error("Failed to fetch analytics:", err);
            setError("Error downloading real-time evacuation trend data.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        if (!isPersonnel && !analyticsCache?.centers?.length) {
            fetchCenters();
        }
        if (!analyticsCache?.eventsLoaded) {
            fetchEvents();
        }
    }, []);

    useEffect(() => {
        if (!eventsLoaded) return;

        const now = Date.now();
        const isCacheExpired = !analyticsCacheTime || (now - analyticsCacheTime > CACHE_DURATION);
        const paramsChanged = analyticsCache && (
            analyticsCache.selectedEventId !== selectedEventId ||
            analyticsCache.selectedCenterId !== selectedCenterId ||
            analyticsCache.range !== range
        );

        if (isCacheExpired || paramsChanged || !analyticsCache) {
            fetchAnalytics(false, !analyticsCache || paramsChanged);
        }
    }, [eventsLoaded, selectedEventId, selectedCenterId, range]);

    const handleRefresh = () => {
        analyticsCache = null;
        fetchAnalytics(true, true);
    };

    return (
        <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-500 text-left">

            {/* ── HEADER COMMAND SECTION ── */}
            <AnalyticsHeader
                isPersonnel={isPersonnel}
                assignedCenter={assignedCenter}
                exportDropdown={exportDropdown}
                setExportDropdown={setExportDropdown}
                exporting={exporting}
                loading={loading}
                refreshing={refreshing}
                handleExport={handleExport}
                exportRef={exportRef}
                handleRefresh={handleRefresh}
            />

            {/* ── FILTER COMMAND BAR ── */}
            <AnalyticsFilters
                isPersonnel={isPersonnel}
                selectedEventId={selectedEventId}
                onEventChange={handleEventChange}
                events={events}
                selectedCenterId={selectedCenterId}
                setSelectedCenterId={setSelectedCenterId}
                centers={centers}
                assignedCenter={assignedCenter}
                range={range}
                setRange={setRange}
                defaultEventId={defaultSelection.eventId}
                defaultRange={defaultSelection.range}
            />

            {error && (
                <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 rounded-xl flex items-center gap-3 text-xs font-semibold">
                    <AlertCircle size={18} className="flex-shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {loading ? (
                /* ── LOADING SKELETON STATE ── */
                <div className="space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {[1, 2, 3, 4].map((i) => (
                            <div key={i} className="h-28 bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
                        ))}
                    </div>
                    <div className="h-80 bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="h-72 bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
                        <div className="h-72 bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
                    </div>
                </div>
            ) : analytics ? (
                <div className="space-y-6">
                    {/* ── 1. KPI WIDGETS PANEL ── */}
                    <AnalyticsKPIs analytics={analytics} isPersonnel={isPersonnel} />

                    {/* ── 2. EVACUATION INTAKE TRENDS CHART ── */}
                    <EvacuationTrendsChart analytics={analytics} />

                    {/* ── 3. DEMOGRAPHIC INTELLIGENCE PANEL ── */}
                    <DemographicPanel analytics={analytics} />

                    {/* ── 4. CENTER PERFORMANCE & OCCUPANCY UTILIZATION ── */}
                    <CenterPerformance analytics={analytics} isPersonnel={isPersonnel} />

                    {/* ── 5. LOGISTICS & RESOURCE REQUESTS ANALYTICS ── */}
                    <ResourceRequestsAnalytics analytics={analytics} />

                    {/* ── 6. CENTER CONDITION & ISSUE HEALTH ── */}
                    <CenterIssuesAnalytics analytics={analytics} />

                    {/* ── 7. EMERGENCY BROADCASTS & ALERT DELIVERY ── */}
                    <BroadcastAnalytics analytics={analytics} />

                </div>
            ) : (
                <div className="h-[50vh] flex flex-col items-center justify-center text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs p-6">
                    <AlertTriangle size={40} className="text-amber-500 mb-2" />
                    <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">No Analytics Data Available</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm text-center">Unable to construct metrics for the selected scope or server response was empty.</p>
                </div>
            )}

        </div>
    );
}
