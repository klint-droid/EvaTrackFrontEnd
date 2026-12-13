/* eslint-disable react-refresh/only-export-components */
import {
    ArrowLeft,
    Building2,
    Calendar,
    ChevronDown,
    Edit3,
    Globe,
    History,
    Home,
    List as ListIcon,
    MapPin,
    Search,
    ShieldAlert,
    SlidersHorizontal,
    Users,
    X,
} from "lucide-react";
import { useEffect, useState, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
    validateRequiredText,
    validateOptionalPhone,
    validatePositiveInteger,
    hasErrors,
} from "../utils/formValidation";

import { getCenters } from "../api/evacuation/getCenters";
import { deleteHousehold } from "../api/households/deleteHousehold";
import { getHouseholds } from "../api/households/getHouseholds";
import { getHouseholdSummary } from "../api/households/getHouseholdSummary";
import { getHouseholdEventLogs } from "../api/households/getHouseholdEventLogs";
import { updateHousehold } from "../api/households/updateHousehold";
import { getEvents } from "../api/events/getEvents";
import { useUserStore } from "../store/useUserStore";
import { useAlert } from "../context/AlertContext";
import { Table, TableHeader, TableRow, TableHead, TableCell, RowMenu } from "../ui/Table";
import { Input } from "../ui/Input";
import FormPopup from "../components/ui/FormPopup";
import DiscardChangesModal from "../components/ui/DiscardChangesModal";
import { useFormExitGuard, serializeFormState } from "../hooks/useFormExitGuard";
import { Pagination } from "../components/ui/Pagination";
import WorkspaceTabs from "../components/ui/WorkspaceTabs";
import WorkspaceSummaryView from "../components/ui/WorkspaceSummaryView";
import EventLogView from "../components/ui/EventLogView";
import HouseholdDetailsDrawer from "../components/households/HouseholdDetailsDrawer";
import { clearDashboardCache } from "./Dashboard";
import { clearAnalyticsCache } from "./Analytics";

// Module-level cache to persist households data across route navigation
let householdsCache = null;
let householdsCacheTime = 0;
const CACHE_DURATION = 30000;

export const clearHouseholdsCache = () => {
    householdsCache = null;
    householdsCacheTime = 0;
};

const formatDateShort = (iso) => {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

const formatRelative = (iso) => {
    if (!iso) return "—";
    const diff = (Date.now() - new Date(iso).getTime()) / 1000;
    if (Number.isNaN(diff)) return "—";
    if (diff < 60) return "Just now";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
};

export default function HouseholdManagement() {
    const navigate = useNavigate();
    const { showAlert, showConfirm } = useAlert();

    const [viewMode, setViewMode] = useState(() => localStorage.getItem("hh_view_mode") || "list");
    const [households, setHouseholds] = useState(householdsCache?.households || []);
    const [centers, setCenters] = useState(householdsCache?.centers || []);
    const [events, setEvents] = useState(householdsCache?.events || []);
    const [pagination, setPagination] = useState(householdsCache?.pagination || {});
    const [loading, setLoading] = useState(!householdsCache);
    const [editingHousehold, setEditingHousehold] = useState(null);

    // Inline details drawer state
    const [viewingHousehold, setViewingHousehold] = useState(null);
    const [viewingEventContext, setViewingEventContext] = useState(null);

    // Summary & Event Log states
    const [summaryEventId, setSummaryEventId] = useState("all");
    const [summaryData, setSummaryData] = useState(null);
    const [summaryLoading, setSummaryLoading] = useState(false);
    const [eventLogs, setEventLogs] = useState([]);
    const [eventLogsLoading, setEventLogsLoading] = useState(false);
    const [logSearch, setLogSearch] = useState("");

    // Dropdown popover open states
    const [eventFilterOpen, setEventFilterOpen] = useState(false);
    const [typeFilterOpen, setTypeFilterOpen] = useState(false);
    const [statusFilterOpen, setStatusFilterOpen] = useState(false);
    const [centerFilterOpen, setCenterFilterOpen] = useState(false);

    const eventFilterRef = useRef(null);
    const typeFilterRef = useRef(null);
    const statusFilterRef = useRef(null);
    const centerFilterRef = useRef(null);

    // Quick filters for List & Vulnerable tabs
    const [searchInput, setSearchInput] = useState(householdsCache?.filters?.q || "");
    const [filters, setFilters] = useState(householdsCache?.filters || {
        q: "",
        registration_type: "all",
        status: "",
        center_id: "",
        event_id: "",
    });

    const editErrors = useMemo(() => {
        if (!editingHousehold) return {};
        return {
            household_name: validateRequiredText(editingHousehold.household_name, "Household name", { max: 255 }),
            contact_number: validateOptionalPhone(editingHousehold.contact_number),
            member_count: String(editingHousehold.member_count ?? "").trim()
                ? validatePositiveInteger(editingHousehold.member_count, "Member count", { min: 1, max: 100 })
                : null,
        };
    }, [editingHousehold]);

    const isEditHouseholdValid = editingHousehold ? !hasErrors(editErrors) : false;

    const editHouseholdBaselineRef = useRef(null);
    const editingHouseholdId = editingHousehold?.household_id || null;
    useEffect(() => {
        if (editingHousehold && editingHouseholdId) {
            editHouseholdBaselineRef.current = serializeFormState({
                household_name: editingHousehold.household_name || "",
                contact_number: editingHousehold.contact_number || "",
                member_count: String(editingHousehold.member_count ?? ""),
                street: editingHousehold.address?.street || "",
                purok: editingHousehold.address?.purok || "",
                barangay: editingHousehold.address?.barangay || "",
                city: editingHousehold.address?.city || "",
                province: editingHousehold.address?.province || "",
            });
        } else {
            editHouseholdBaselineRef.current = null;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editingHouseholdId]);

    const isEditHouseholdDirty = useMemo(() => {
        if (!editingHousehold || !editHouseholdBaselineRef.current) return false;
        return (
            serializeFormState({
                household_name: editingHousehold.household_name || "",
                contact_number: editingHousehold.contact_number || "",
                member_count: String(editingHousehold.member_count ?? ""),
                street: editingHousehold.address?.street || "",
                purok: editingHousehold.address?.purok || "",
                barangay: editingHousehold.address?.barangay || "",
                city: editingHousehold.address?.city || "",
                province: editingHousehold.address?.province || "",
            }) !== editHouseholdBaselineRef.current
        );
    }, [editingHousehold]);

    const {
        showConfirm: showEditDiscardConfirm,
        requestExit: requestEditExit,
        continueEditing: continueEditHousehold,
        confirmDiscard: confirmDiscardEditHousehold,
    } = useFormExitGuard({
        isOpen: Boolean(editingHousehold),
        isDirty: isEditHouseholdDirty,
        onDiscard: () => setEditingHousehold(null),
        onExit: () => setEditingHousehold(null),
    });

    const currentUser = useUserStore((state) => state.user);
    const fetchFreshUser = useUserStore((state) => state.fetchFreshUser);
    const isAdminUser = currentUser?.role === "evac_admin" || currentUser?.role === "super_admin";
    const canDeleteHousehold = isAdminUser;

    const isNewHousehold = (h) => {
        if (!h) return false;
        if (h.is_new_registration || h.source === "walk_in" || h.is_manual_new) return true;
        return Boolean(h.household_id?.startsWith("NHH-"));
    };

    useEffect(() => {
        localStorage.setItem("hh_view_mode", viewMode);
    }, [viewMode]);

    // Close dropdown menus on outside click
    useEffect(() => {
        const handler = (e) => {
            if (eventFilterRef.current && !eventFilterRef.current.contains(e.target)) setEventFilterOpen(false);
            if (typeFilterRef.current && !typeFilterRef.current.contains(e.target)) setTypeFilterOpen(false);
            if (statusFilterRef.current && !statusFilterRef.current.contains(e.target)) setStatusFilterOpen(false);
            if (centerFilterRef.current && !centerFilterRef.current.contains(e.target)) setCenterFilterOpen(false);
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, []);

    const fetchHouseholds = async (
        page = 1,
        overrideFilters = null,
        forceLoading = false,
        overrideVulnerable = null
    ) => {
        if (!householdsCache || forceLoading) {
            setLoading(true);
        }
        try {
            const activeFilters = overrideFilters ?? filters;
            const vulnerableFlag =
                overrideVulnerable !== null ? overrideVulnerable : viewMode === "vulnerable";

            const params = {};
            if (activeFilters.q) params.q = activeFilters.q;
            if (activeFilters.status) params.status = activeFilters.status;
            if (activeFilters.center_id) params.center_id = activeFilters.center_id;
            if (activeFilters.event_id) params.event_id = activeFilters.event_id;
            if (activeFilters.registration_type && activeFilters.registration_type !== "all") {
                params.registration_type = activeFilters.registration_type;
            }
            if (vulnerableFlag) params.vulnerable = true;
            if (activeFilters.force_sync) params.force_sync = true;

            const res = await getHouseholds(page, params);
            const householdsList = res.data || [];
            setHouseholds(householdsList);
            setPagination(res);

            householdsCache = {
                households: householdsList,
                pagination: res,
                centers: householdsCache?.centers || centers,
                events: householdsCache?.events || events,
                filters: activeFilters,
                vulnerable: vulnerableFlag,
            };
            householdsCacheTime = Date.now();
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const fetchSummary = async (eventId = summaryEventId) => {
        setSummaryLoading(true);
        try {
            const data = await getHouseholdSummary(eventId);
            setSummaryData(data);
        } catch (err) {
            console.error(err);
        } finally {
            setSummaryLoading(false);
        }
    };

    const fetchEventLogs = async () => {
        setEventLogsLoading(true);
        try {
            const list = await getHouseholdEventLogs();
            setEventLogs(Array.isArray(list) ? list : []);
        } catch (err) {
            console.error(err);
        } finally {
            setEventLogsLoading(false);
        }
    };

    const fetchCenters = async () => {
        try {
            const res = await getCenters();
            const data = Array.isArray(res) ? res : (res?.data ?? []);
            setCenters(data);
            if (householdsCache) householdsCache.centers = data;
        } catch (err) {
            console.error(err);
        }
    };

    const fetchEvents = async () => {
        try {
            const res = await getEvents();
            const list = res.data || [];
            setEvents(list);
            if (householdsCache) householdsCache.events = list;
        } catch (err) {
            console.error(err);
        }
    };

    useEffect(() => {
        fetchFreshUser();
        const now = Date.now();
        const isCacheExpired = !householdsCacheTime || now - householdsCacheTime > CACHE_DURATION;

        if (!householdsCache?.events?.length) fetchEvents();
        if (!householdsCache?.centers?.length) fetchCenters();

        if (isCacheExpired || !householdsCache) {
            fetchHouseholds(1, filters, !householdsCache, viewMode === "vulnerable");
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Fetch Summary / Event Log lazily when switching to those tabs or changing summaryEventId
    useEffect(() => {
        if (viewMode === "summary") {
            fetchSummary(summaryEventId);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [viewMode, summaryEventId]);

    useEffect(() => {
        if (viewMode === "event_log" && eventLogs.length === 0) {
            fetchEventLogs();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [viewMode]);

    // Debounced search on List & Vulnerable tabs
    const searchMountedRef = useRef(false);
    useEffect(() => {
        if (!searchMountedRef.current) {
            searchMountedRef.current = true;
            return;
        }
        const timer = setTimeout(() => {
            if (searchInput !== filters.q) {
                const next = { ...filters, q: searchInput };
                setFilters(next);
                fetchHouseholds(1, next, true);
            }
        }, 300);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchInput]);

    const handleTabChange = (nextMode) => {
        if (nextMode === viewMode) return;
        setViewMode(nextMode);
        setViewingHousehold(null);
        setViewingEventContext(null);
        if (nextMode === "list" || nextMode === "vulnerable") {
            fetchHouseholds(1, filters, true, nextMode === "vulnerable");
        }
    };

    const handleFilterChange = (key, value) => {
        const nextFilters = { ...filters, [key]: value };
        setFilters(nextFilters);
        fetchHouseholds(1, nextFilters, true);
    };

    const handleClearAllFilters = () => {
        const cleared = { q: "", registration_type: "all", status: "", center_id: "", event_id: "" };
        setSearchInput("");
        setFilters(cleared);
        setSummaryEventId("all");
        setLogSearch("");
        if (viewMode === "list" || viewMode === "vulnerable") {
            fetchHouseholds(1, cleared, true);
        }
    };

    const handleUpdate = async () => {
        try {
            const res = await updateHousehold(editingHousehold.household_id, {
                household_name: editingHousehold.household_name,
                contact_number: editingHousehold.contact_number,
                member_count: editingHousehold.member_count,
                barangay: editingHousehold.address?.barangay,
                street: editingHousehold.address?.street,
                purok: editingHousehold.address?.purok,
                city: editingHousehold.address?.city,
                province: editingHousehold.address?.province,
                full_address: editingHousehold.address?.full_address,
            });
            setHouseholds((prev) =>
                prev.map((h) => (h.household_id === editingHousehold.household_id ? res.data : h))
            );
            clearHouseholdsCache();
            clearDashboardCache();
            clearAnalyticsCache();
            setEditingHousehold(null);
            showAlert("Household details updated successfully.", "Household Updated", "success");
        } catch (err) {
            showAlert(err.response?.data?.message || "Update failed.", "Update Error", "danger");
        }
    };

    const handleDelete = async (householdId) => {
        showConfirm(
            "Are you sure you want to delete this household? This action cannot be undone.",
            async () => {
                try {
                    await deleteHousehold(householdId);
                    clearHouseholdsCache();
                    clearDashboardCache();
                    clearAnalyticsCache();
                    if (viewingHousehold?.household_id === householdId) {
                        setViewingHousehold(null);
                    }
                    showAlert(`Household ${householdId} deleted successfully.`, "Household Deleted", "success");
                    fetchHouseholds(pagination.current_page || 1, null, true);
                } catch (err) {
                    showAlert(err.response?.data?.message || "Delete failed.", "Delete Error", "danger");
                }
            },
            "Delete Household",
            "danger",
            "Delete"
        );
    };

    const getEvacuationProgress = (household) => {
        const currentEvac = household.current_evacuation || household.currentEvacuation;
        const latestEvac = household.latest_evacuation || household.latestEvacuation;
        const currentActive = currentEvac && !currentEvac.event?.ended_at ? currentEvac : null;
        const latestActive = latestEvac && !latestEvac.event?.ended_at ? latestEvac : null;
        const isEvacuated =
            currentActive &&
            (currentActive.household_status_id === 2 || currentActive.household_status_id === "2") &&
            Number(currentActive.evacuated_count || 0) > 0;
        const isReturned =
            (!isEvacuated &&
                latestActive &&
                (latestActive.household_status_id === 6 || latestActive.household_status_id === "6")) ||
            (currentActive &&
                (currentActive.household_status_id === 6 || currentActive.household_status_id === "6"));

        const evacuated = isEvacuated ? Number(currentActive.evacuated_count || 0) : 0;
        const total = Math.max(
            Number(household.members_count || 0),
            Number(household.member_count || 0),
            evacuated
        );
        const pct = total > 0 ? Math.min(100, Math.round((evacuated / total) * 100)) : 0;

        if (isReturned) {
            return {
                status: "returned",
                label: "Returned Home",
                evacuated: 0,
                total,
                pct: 100,
                badgeClass:
                    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/50",
                dotClass: "bg-blue-500",
            };
        }

        if (total === 0) {
            return {
                status: "empty",
                label: "No members registered",
                evacuated: 0,
                total: 0,
                pct: 0,
                badgeClass:
                    "bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700",
                dotClass: "bg-slate-400",
            };
        }

        if (isEvacuated) {
            if (evacuated >= total) {
                return {
                    status: "full",
                    label: `${evacuated} of ${total} Evacuated (100%)`,
                    evacuated,
                    total,
                    pct: 100,
                    badgeClass:
                        "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50",
                    dotClass: "bg-emerald-500",
                };
            }
            return {
                status: "partial",
                label: `${evacuated} of ${total} Evacuated (${pct}%)`,
                evacuated,
                total,
                pct,
                badgeClass:
                    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50",
                dotClass: "bg-amber-500",
            };
        }

        return {
            status: "not_evacuated",
            label: `0 of ${total} Evacuated (0%)`,
            evacuated: 0,
            total,
            pct: 0,
            badgeClass:
                "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700",
            dotClass: "bg-slate-400",
        };
    };

    // Derived pagination & header counts
    const backendSummary = pagination.summary || {};
    const totalHouseholdsAll = summaryData?.total_households ?? backendSummary.total_households ?? pagination.total ?? households.length;
    const perPage = pagination.per_page || 15;
    const currentPage = pagination.current_page || 1;
    const tabTotalEntries = pagination.total ?? households.length;
    const totalPages = pagination.last_page || Math.ceil(tabTotalEntries / perPage) || 1;

    const sortedEvents = useMemo(() => {
        return [...events].sort((a, b) => {
            const aAct = !a.ended_at ? 1 : 0;
            const bAct = !b.ended_at ? 1 : 0;
            if (aAct !== bAct) return bAct - aAct;
            return new Date(b.started_at || 0).getTime() - new Date(a.started_at || 0).getTime();
        });
    }, [events]);

    const selectedSummaryEvent = useMemo(() => {
        if (summaryEventId === "all") return null;
        return events.find((e) => String(e.event_id) === String(summaryEventId)) || null;
    }, [events, summaryEventId]);

    const filteredEventLogs = useMemo(() => {
        const q = logSearch.trim().toLowerCase();
        if (!q) return eventLogs;
        return eventLogs.filter((entry) => {
            const hay = `${entry.household_name || ""} ${entry.household_id || ""} ${entry.center_name || ""} ${entry.event_name || ""} ${entry.status_label || ""}`.toLowerCase();
            return hay.includes(q);
        });
    }, [eventLogs, logSearch]);

    // Build Summary view payload
    const summaryViewProps = useMemo(() => {
        const s = summaryData || {};
        const total = s.total_households ?? totalHouseholdsAll;
        const reg = s.registered_households ?? backendSummary.registered_households ?? 0;
        const walkIn = s.new_households ?? backendSummary.new_households ?? 0;
        const evac = s.evacuated_households ?? 0;
        const notEvac = s.not_evacuated ?? Math.max(0, total - evac);
        const members = s.total_members ?? backendSummary.total_members ?? 0;
        const avgSize = total > 0 ? (members / total).toFixed(1) : "0";

        const palette = ["#579DFF", "#4BCE97", "#9F8FEF", "#F5CD47", "#F87168", "#6CC3E0"];
        const vulnColorMap = {
            children: "#579DFF",
            elderly: "#9F8FEF",
            pwd: "#F5CD47",
            pregnant: "#F87168",
            indigenous: "#4BCE97",
        };

        const sitioRows = (s.sitio_breakdown || []).map((row, idx) => ({
            label: row.label,
            count: row.count,
            color: palette[idx % palette.length],
        }));

        const vulnRows = (s.vulnerability_breakdown || []).map((row, idx) => ({
            label: row.label || row.key,
            count: row.count,
            color: vulnColorMap[row.key] || palette[idx % palette.length],
        }));

        const recentItems = (s.recent_activity || []).map((item) => {
            const st = String(item.status_label || "").toLowerCase();
            const statusClass =
                item.household_status_id === 2
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#1C3329] dark:text-[#7EE2B8] dark:border-emerald-800/60"
                    : item.household_status_id === 6
                    ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-[#1C2B41] dark:text-[#579DFF] dark:border-blue-800/60"
                    : st.includes("walk")
                    ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-[#332E1B] dark:text-[#F5CD47] dark:border-amber-800/60"
                    : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#282E33] dark:text-[#9FADBC] dark:border-[#38414A]";

            return {
                id: `${item.household_id}-${item.activity_at}`,
                code: item.household_id,
                title: item.household_name,
                subtitle: `${item.location_label || "Barangay Mambaling"} · ${item.count} ${item.count === 1 ? "member" : "members"}`,
                statusLabel: item.status_label,
                statusClass,
                timeAgo: formatRelative(item.activity_at),
                raw: {
                    household_id: item.household_id,
                    household_name: item.household_name,
                    members_count: item.count,
                },
            };
        });

        return {
            totalCount: total,
            metrics: [
                {
                    key: "households",
                    value: total,
                    label: "households",
                    sublabel: `${reg} registered · ${walkIn} walk-in`,
                    iconType: "created",
                },
                {
                    key: "evacuated",
                    value: evac,
                    label: "evacuated",
                    sublabel: s.is_event_scoped
                        ? `during ${selectedSummaryEvent?.name || "selected event"}`
                        : "currently sheltered",
                    iconType: "completed",
                },
                {
                    key: "not_evacuated",
                    value: notEvac,
                    label: "not evacuated",
                    sublabel: s.returned_home ? `${s.returned_home} returned home` : "at residence",
                    iconType: "pending",
                },
                {
                    key: "members",
                    value: members.toLocaleString(),
                    label: "total members",
                    sublabel: `~${avgSize} members per household`,
                    iconType: "updated",
                },
            ],
            statusSeries: [
                { name: "Fully Evacuated", value: s.evacuated_full ?? 0, color: "#4BCE97" },
                { name: "Partially Evacuated", value: s.evacuated_partial ?? 0, color: "#F5CD47" },
                { name: "Returned Home", value: s.returned_home ?? 0, color: "#579DFF" },
                { name: "Not Evacuated", value: notEvac, color: "#8C9BAB" },
            ],
            sitioRows,
            vulnRows,
            recentItems,
            isEventScoped: Boolean(s.is_event_scoped),
        };
    }, [summaryData, totalHouseholdsAll, backendSummary, selectedSummaryEvent]);

    const hasActiveTableFilters =
        Boolean(filters.q) ||
        filters.registration_type !== "all" ||
        Boolean(filters.status) ||
        Boolean(filters.center_id);

    const openDrawer = (hhObj, eventCtx = null) => {
        if (!hhObj?.household_id) return;
        setViewingHousehold(hhObj);
        setViewingEventContext(eventCtx);
    };

    const typeLabels = {
        all: "All Types",
        registered: "Registered",
        new: "Walk-In / New",
    };

    const statusLabels = {
        "": "By Status",
        evacuated: "Evacuated",
        not_evacuated: "Not Evacuated",
    };

    return (
        <div className="flex items-start font-sans text-left relative">
            {/* ─── Left Column: Main Content (shifts left when inline details drawer is open) ─── */}
            <div
                className={`flex-1 min-w-0 p-4 sm:p-5 space-y-4 transition-all duration-300 ${
                    viewingHousehold ? "max-w-none" : "max-w-6xl mx-auto"
                }`}
            >
                {/* ─── Top Header Card with Jira Underline Workspace Tabs ─── */}
                <div className="bg-white dark:bg-[#1D2125] rounded-lg border border-slate-200 dark:border-[#2C333A] px-5 pt-4 pb-3.5 shadow-xs">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div>
                            <div className="flex items-center gap-2.5">
                                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-[#DEE4EA] tracking-tight">
                                    Households
                                </h1>
                                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 dark:bg-[#1C2B41] text-blue-700 dark:text-[#579DFF]">
                                    {viewMode === "vulnerable"
                                        ? `${tabTotalEntries} Vulnerable`
                                        : `${totalHouseholdsAll} Total`}
                                </span>
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8C9BAB] font-medium">
                                Manage registered family units, vulnerable households, and evacuation history
                            </p>
                        </div>
                    </div>

                    {/* ─── Jira-Style Underline View Tabs (Layout B) ─── */}
                    <WorkspaceTabs
                        className="mt-3 -mx-5 px-5"
                        activeKey={viewMode}
                        onChange={handleTabChange}
                        tabs={[
                            { key: "summary", label: "Summary", icon: Globe },
                            { key: "list", label: "List", icon: ListIcon },
                            { key: "vulnerable", label: "Vulnerable", icon: ShieldAlert },
                            { key: "event_log", label: "Event Log", icon: History },
                        ]}
                    />

                    {/* ─── Contextual Filter Toolbar ─── */}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        {/* Search Input (List, Vulnerable, Event Log — hidden in Summary) */}
                        {viewMode !== "summary" && (
                            <div className="relative">
                                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={viewMode === "event_log" ? logSearch : searchInput}
                                    onChange={(e) =>
                                        viewMode === "event_log"
                                            ? setLogSearch(e.target.value)
                                            : setSearchInput(e.target.value)
                                    }
                                    placeholder={
                                        viewMode === "event_log"
                                            ? "Search households, centers, or events..."
                                            : "Search household, ID, member, or contact..."
                                    }
                                    className="h-8 pl-8 pr-8 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500 w-56 sm:w-72 transition-all"
                                />
                                {(viewMode === "event_log" ? logSearch : searchInput) && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (viewMode === "event_log") {
                                                setLogSearch("");
                                            } else {
                                                setSearchInput("");
                                                handleFilterChange("q", "");
                                            }
                                        }}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                    >
                                        <X size={12} />
                                    </button>
                                )}
                            </div>
                        )}

                        {/* Summary Filter: By Event */}
                        {viewMode === "summary" && (
                            <div className="relative" ref={eventFilterRef}>
                                <button
                                    type="button"
                                    onClick={() => setEventFilterOpen((p) => !p)}
                                    className={`h-8 inline-flex items-center gap-1.5 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                                        summaryEventId !== "all"
                                            ? "border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400"
                                            : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                                    }`}
                                >
                                    <SlidersHorizontal size={13} />
                                    <span className="max-w-[160px] truncate">
                                        {selectedSummaryEvent ? selectedSummaryEvent.name : "Filter"}
                                    </span>
                                    {summaryEventId !== "all" && (
                                        <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[9px] font-black flex items-center justify-center shrink-0">
                                            1
                                        </span>
                                    )}
                                    <ChevronDown
                                        size={12}
                                        className={`transition-transform shrink-0 ${eventFilterOpen ? "rotate-180" : ""}`}
                                    />
                                </button>

                                {eventFilterOpen && (
                                    <div className="absolute top-full left-0 mt-1.5 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 p-2 animate-in fade-in zoom-in-95 duration-150 max-h-72 overflow-y-auto jira-table-scroll">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-2 py-1 mb-1">
                                            By Event
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSummaryEventId("all");
                                                setEventFilterOpen(false);
                                            }}
                                            className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-all text-left cursor-pointer ${
                                                summaryEventId === "all"
                                                    ? "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-black"
                                                    : "hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                                            }`}
                                        >
                                            <Calendar size={12} className="text-slate-400 shrink-0" />
                                            <span>All Households (Live)</span>
                                            {summaryEventId === "all" && <span className="ml-auto text-blue-500">✓</span>}
                                        </button>
                                        {sortedEvents.map((evt) => {
                                            const isSel = String(summaryEventId) === String(evt.event_id);
                                            return (
                                                <button
                                                    key={evt.event_id}
                                                    type="button"
                                                    onClick={() => {
                                                        setSummaryEventId(String(evt.event_id));
                                                        setEventFilterOpen(false);
                                                    }}
                                                    className={`w-full flex items-center gap-2 px-3 py-2 text-xs rounded-lg transition-all text-left cursor-pointer ${
                                                        isSel
                                                            ? "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold"
                                                            : "hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                                                    }`}
                                                >
                                                    <span
                                                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                                            !evt.ended_at ? "bg-emerald-500" : "bg-slate-400"
                                                        }`}
                                                    />
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate leading-tight">{evt.name}</p>
                                                        <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                                            {formatDateShort(evt.started_at)}
                                                            {!evt.ended_at ? " · Active" : " · Ended"}
                                                        </p>
                                                    </div>
                                                    {isSel && <span className="ml-auto text-blue-500 shrink-0">✓</span>}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Quick Filters for List & Vulnerable Tabs: Type, Status, By Center */}
                        {(viewMode === "list" || viewMode === "vulnerable") && (
                            <>
                                {/* Registration Type Dropdown */}
                                <div className="relative" ref={typeFilterRef}>
                                    <button
                                        type="button"
                                        onClick={() => setTypeFilterOpen((p) => !p)}
                                        className={`h-8 inline-flex items-center gap-1.5 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                                            filters.registration_type !== "all"
                                                ? "border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400"
                                                : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                                        }`}
                                    >
                                        <Home size={13} />
                                        <span>{typeLabels[filters.registration_type] || "All Types"}</span>
                                        <ChevronDown
                                            size={12}
                                            className={`transition-transform ${typeFilterOpen ? "rotate-180" : ""}`}
                                        />
                                    </button>
                                    {typeFilterOpen && (
                                        <div className="absolute top-full left-0 mt-1.5 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 p-2 animate-in fade-in zoom-in-95 duration-150">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-2 py-1 mb-1">
                                                Registration Type
                                            </p>
                                            {[
                                                { key: "all", label: "All Households" },
                                                { key: "registered", label: "Registered" },
                                                { key: "new", label: "Walk-In / New" },
                                            ].map((opt) => (
                                                <button
                                                    key={opt.key}
                                                    type="button"
                                                    onClick={() => {
                                                        handleFilterChange("registration_type", opt.key);
                                                        setTypeFilterOpen(false);
                                                    }}
                                                    className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-all text-left cursor-pointer ${
                                                        filters.registration_type === opt.key
                                                            ? "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-black"
                                                            : "hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                                                    }`}
                                                >
                                                    <span>{opt.label}</span>
                                                    {filters.registration_type === opt.key && (
                                                        <span className="ml-auto text-blue-500">✓</span>
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Evacuation Status Dropdown */}
                                <div className="relative" ref={statusFilterRef}>
                                    <button
                                        type="button"
                                        onClick={() => setStatusFilterOpen((p) => !p)}
                                        className={`h-8 inline-flex items-center gap-1.5 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                                            filters.status
                                                ? "border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400"
                                                : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                                        }`}
                                    >
                                        <SlidersHorizontal size={13} />
                                        <span>{statusLabels[filters.status] || "By Status"}</span>
                                        <ChevronDown
                                            size={12}
                                            className={`transition-transform ${statusFilterOpen ? "rotate-180" : ""}`}
                                        />
                                    </button>
                                    {statusFilterOpen && (
                                        <div className="absolute top-full left-0 mt-1.5 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 p-2 animate-in fade-in zoom-in-95 duration-150">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-2 py-1 mb-1">
                                                Evacuation Status
                                            </p>
                                            {[
                                                { key: "", label: "All Statuses" },
                                                { key: "evacuated", label: "Evacuated" },
                                                { key: "not_evacuated", label: "Not Evacuated" },
                                            ].map((opt) => (
                                                <button
                                                    key={opt.key || "all"}
                                                    type="button"
                                                    onClick={() => {
                                                        handleFilterChange("status", opt.key);
                                                        setStatusFilterOpen(false);
                                                    }}
                                                    className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-all text-left cursor-pointer ${
                                                        filters.status === opt.key
                                                            ? "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-black"
                                                            : "hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                                                    }`}
                                                >
                                                    <span>{opt.label}</span>
                                                    {filters.status === opt.key && (
                                                        <span className="ml-auto text-blue-500">✓</span>
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* By Center Dropdown */}
                                {centers.length > 0 && (
                                    <div className="relative" ref={centerFilterRef}>
                                        <button
                                            type="button"
                                            onClick={() => setCenterFilterOpen((p) => !p)}
                                            className={`h-8 inline-flex items-center gap-1.5 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                                                filters.center_id
                                                    ? "border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400"
                                                    : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                                            }`}
                                        >
                                            <Building2 size={13} />
                                            <span className="max-w-[140px] truncate">
                                                {filters.center_id
                                                    ? centers.find((c) => String(c.evacuation_center_id) === String(filters.center_id))?.name ||
                                                      "By Center"
                                                    : "By Center"}
                                            </span>
                                            <ChevronDown
                                                size={12}
                                                className={`transition-transform shrink-0 ${centerFilterOpen ? "rotate-180" : ""}`}
                                            />
                                        </button>
                                        {centerFilterOpen && (
                                            <div className="absolute top-full left-0 mt-1.5 w-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 p-2 animate-in fade-in zoom-in-95 duration-150 max-h-72 overflow-y-auto jira-table-scroll">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-2 py-1 mb-1">
                                                    Evacuation Center
                                                </p>
                                                {[{ evacuation_center_id: "", name: "All Centers" }, ...centers].map((c) => {
                                                    const isSel = String(filters.center_id || "") === String(c.evacuation_center_id);
                                                    return (
                                                        <button
                                                            key={c.evacuation_center_id || "all"}
                                                            type="button"
                                                            onClick={() => {
                                                                handleFilterChange("center_id", String(c.evacuation_center_id));
                                                                setCenterFilterOpen(false);
                                                            }}
                                                            className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-all text-left cursor-pointer ${
                                                                isSel
                                                                    ? "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-black"
                                                                    : "hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                                                            }`}
                                                        >
                                                            <MapPin size={12} className="text-slate-400 shrink-0" />
                                                            <span className="truncate">{c.name}</span>
                                                            {isSel && <span className="ml-auto text-blue-500 shrink-0">✓</span>}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </>
                        )}

                        {/* Clear Filters */}
                        {((viewMode === "summary" && summaryEventId !== "all") ||
                            (viewMode === "event_log" && logSearch) ||
                            ((viewMode === "list" || viewMode === "vulnerable") && hasActiveTableFilters)) && (
                            <button
                                type="button"
                                onClick={handleClearAllFilters}
                                className="h-8 inline-flex items-center gap-1 px-2.5 text-xs font-bold rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition-all cursor-pointer"
                            >
                                <X size={12} />
                                <span>Clear filters</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* ─── MAIN CONTENT AREA (SUMMARY / LIST / VULNERABLE / EVENT LOG) ─── */}
                {viewMode === "summary" ? (
                    <div className="animate-in fade-in duration-200">
                        <WorkspaceSummaryView
                            loading={summaryLoading && !summaryData}
                            totalCount={summaryViewProps.totalCount}
                            totalLabel="Total households"
                            metrics={summaryViewProps.metrics}
                            statusSeries={summaryViewProps.statusSeries}
                            breakdownTitle={
                                summaryViewProps.isEventScoped
                                    ? "Evacuated households by sitio"
                                    : "Households by sitio"
                            }
                            breakdownSubtitle="Top Barangay Mambaling sitios by registered family count"
                            breakdownRows={summaryViewProps.sitioRows}
                            secondaryBreakdownTitle="Vulnerability overview"
                            secondaryBreakdownSubtitle="Tagged vulnerable individuals across households"
                            secondaryBreakdownRows={summaryViewProps.vulnRows}
                            recentItems={summaryViewProps.recentItems}
                            onViewAll={() => handleTabChange("list")}
                            onSelectItem={(item) => openDrawer(item)}
                        />
                    </div>
                ) : viewMode === "event_log" ? (
                    <div className="animate-in fade-in duration-200">
                        <EventLogView
                            events={events}
                            items={filteredEventLogs}
                            loading={eventLogsLoading}
                            singularLabel="household record"
                            pluralLabel="household records"
                            heightClass="h-[calc(100vh-17.5rem)] min-h-[380px]"
                            getStatusCounters={(groupItems) => {
                                const uniqueHh = new Set(groupItems.map((r) => r.household_id)).size;
                                const evacuees = groupItems.reduce((sum, r) => sum + (Number(r.evacuated_count) || 0), 0);
                                const checkedOut = groupItems.filter((r) => Number(r.household_status_id) === 6).length;
                                return [
                                    { label: "Households", count: uniqueHh, tone: "blue" },
                                    { label: "Evacuees", count: evacuees, tone: "green" },
                                    { label: "Checked Out", count: checkedOut, tone: "neutral" },
                                ];
                            }}
                            renderTable={(groupItems, group) => (
                                <Table>
                                    <TableHeader>
                                        <tr>
                                            <TableHead>Household</TableHead>
                                            <TableHead>Evacuation Center / Unit</TableHead>
                                            <TableHead className="w-28 text-center">Evacuees</TableHead>
                                            <TableHead className="w-32 text-center">Status</TableHead>
                                            <TableHead className="w-32">Verified On</TableHead>
                                            <TableHead className="w-28 text-right">Actions</TableHead>
                                        </tr>
                                    </TableHeader>
                                    <tbody>
                                        {groupItems.map((rec) => {
                                            const isCheckedOut = Number(rec.household_status_id) === 6;
                                            const isRowSelected =
                                                viewingHousehold?.household_id === rec.household_id;

                                            return (
                                                <TableRow
                                                    key={rec.evacuation_id}
                                                    isSelected={isRowSelected}
                                                    onClick={() =>
                                                        openDrawer(
                                                            {
                                                                household_id: rec.household_id,
                                                                household_name: rec.household_name,
                                                                contact_number: rec.contact_number,
                                                            },
                                                            {
                                                                eventName: group?.name || rec.event_name || "Disaster Event",
                                                                center_name: rec.center_name,
                                                                evacuated_count: rec.evacuated_count,
                                                                status_label: rec.status_label,
                                                            }
                                                        )
                                                    }
                                                    className="cursor-pointer group"
                                                >
                                                    <TableCell>
                                                        <div className="flex items-center gap-2.5">
                                                            <div className="w-7 h-7 rounded-md bg-blue-50 dark:bg-[#1C2B41] text-blue-600 dark:text-[#579DFF] flex items-center justify-center shrink-0">
                                                                <Home size={13} />
                                                            </div>
                                                            <div>
                                                                <p className="text-xs font-semibold text-slate-900 dark:text-[#DEE4EA] leading-tight">
                                                                    {rec.household_name}
                                                                </p>
                                                                <p className="text-[10px] font-mono text-slate-400 dark:text-[#8C9BAB] mt-0.5">
                                                                    {rec.household_id}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <p className="text-xs font-medium text-slate-700 dark:text-[#B6C2CF] leading-tight">
                                                            {rec.center_name}
                                                        </p>
                                                        <p className="text-[10px] text-slate-400 dark:text-[#8C9BAB] mt-0.5">
                                                            {rec.unit_name || "No unit assigned"}
                                                        </p>
                                                    </TableCell>
                                                    <TableCell className="text-center font-bold text-slate-900 dark:text-[#DEE4EA] tabular-nums">
                                                        <span className="inline-flex items-center gap-1">
                                                            <Users size={12} className="text-blue-500" />
                                                            {rec.evacuated_count}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="text-center">
                                                        <span
                                                            className={`inline-block whitespace-nowrap px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border ${
                                                                isCheckedOut
                                                                    ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-[#1C2B41] dark:text-[#579DFF] dark:border-blue-800/60"
                                                                    : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#1C3329] dark:text-[#7EE2B8] dark:border-emerald-800/60"
                                                            }`}
                                                        >
                                                            {rec.status_label}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="text-xs text-slate-500 dark:text-[#8C9BAB] tabular-nums">
                                                        {formatDateShort(rec.verified_at)}
                                                    </TableCell>
                                                    <TableCell
                                                        className="text-right"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <button
                                                            type="button"
                                                            onClick={() => navigate(`/households/${rec.household_id}`)}
                                                            className="inline-flex items-center px-2.5 py-1 rounded text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-[#1C2B41] dark:hover:bg-[#223550] dark:text-[#579DFF] transition-colors cursor-pointer"
                                                        >
                                                            Manage
                                                        </button>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </tbody>
                                </Table>
                            )}
                        />
                    </div>
                ) : (
                    /* ─── FIXED-HEIGHT JIRA GRID TABLE (LIST & VULNERABLE TABS) ─── */
                    <div className="h-[calc(100vh-17.5rem)] min-h-[380px] bg-white dark:bg-[#1D2125] rounded-lg border border-slate-200 dark:border-[#2C333A] flex flex-col overflow-hidden shadow-xs animate-in fade-in duration-200">
                        <div className="flex-1 min-h-0 overflow-auto jira-table-scroll">
                            <Table>
                                <TableHeader>
                                    <tr>
                                        <TableHead>Household</TableHead>
                                        <TableHead>Contact</TableHead>
                                        <TableHead>Evacuation Progress</TableHead>
                                        <TableHead>Center / Unit</TableHead>
                                        {viewMode === "vulnerable" && (
                                            <TableHead className="w-32 text-center">Vulnerable</TableHead>
                                        )}
                                        <TableHead className="w-32 text-right">Actions</TableHead>
                                    </tr>
                                </TableHeader>
                                <tbody>
                                    {loading ? (
                                        [1, 2, 3, 4, 5].map((i) => (
                                            <TableRow key={i} className="animate-pulse">
                                                <TableCell>
                                                    <div className="flex items-center gap-2.5">
                                                        <div className="w-7 h-7 rounded-md bg-slate-100 dark:bg-slate-800 shrink-0" />
                                                        <div className="space-y-1">
                                                            <div className="w-28 h-3 bg-slate-200 dark:bg-slate-700 rounded" />
                                                            <div className="w-16 h-2 bg-slate-100 dark:bg-slate-800 rounded" />
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="w-24 h-3 bg-slate-100 dark:bg-slate-800 rounded" />
                                                </TableCell>
                                                <TableCell>
                                                    <div className="w-36 h-6 bg-slate-100 dark:bg-slate-800 rounded-full" />
                                                </TableCell>
                                                <TableCell>
                                                    <div className="w-28 h-3 bg-slate-100 dark:bg-slate-800 rounded" />
                                                </TableCell>
                                                {viewMode === "vulnerable" && (
                                                    <TableCell>
                                                        <div className="w-14 h-5 bg-slate-100 dark:bg-slate-800 rounded mx-auto" />
                                                    </TableCell>
                                                )}
                                                <TableCell className="text-right">
                                                    <div className="w-14 h-5 bg-slate-100 dark:bg-slate-800 rounded ml-auto" />
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    ) : households.length === 0 ? (
                                        <TableRow>
                                            <TableCell
                                                colSpan={viewMode === "vulnerable" ? 6 : 5}
                                                className="py-14 text-center"
                                            >
                                                <Home
                                                    className="mx-auto text-slate-300 dark:text-slate-600 mb-2"
                                                    size={28}
                                                />
                                                <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                                                    {viewMode === "vulnerable"
                                                        ? "No vulnerable households match your filters"
                                                        : "No households found"}
                                                </p>
                                                <p className="text-xs text-slate-400 mt-1">
                                                    Try adjusting your search or quick filter selections.
                                                </p>
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        households.map((h) => {
                                            const prog = getEvacuationProgress(h);
                                            const isNew = isNewHousehold(h);
                                            const isRowSelected =
                                                viewingHousehold?.household_id === h.household_id;

                                            return (
                                                <TableRow
                                                    key={h.household_id}
                                                    isSelected={isRowSelected}
                                                    onClick={() => openDrawer(h)}
                                                    className="group cursor-pointer"
                                                >
                                                    <TableCell>
                                                        <div className="flex items-center gap-2.5">
                                                            <div className="w-7 h-7 rounded-md bg-slate-100 dark:bg-[#282E33] flex items-center justify-center text-slate-500 dark:text-[#9FADBC] border border-slate-200 dark:border-[#38414A] shrink-0">
                                                                <Home size={13} />
                                                            </div>
                                                            <div>
                                                                <div className="flex items-center gap-1.5">
                                                                    <p className="text-xs font-semibold text-slate-900 dark:text-[#DEE4EA] leading-tight">
                                                                        {h.household_name}
                                                                    </p>
                                                                    {isNew && (
                                                                        <span className="px-1.5 py-0.2 text-[8px] font-black uppercase tracking-wider rounded bg-emerald-50 text-emerald-700 dark:bg-[#1C3329] dark:text-[#7EE2B8] border border-emerald-200 dark:border-emerald-800/60">
                                                                            Walk-In
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <p className="text-[10px] text-slate-400 dark:text-[#8C9BAB] font-mono leading-none mt-0.5">
                                                                    {h.household_id}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-xs text-slate-600 dark:text-[#B6C2CF] font-mono">
                                                        {h.contact_number || "—"}
                                                    </TableCell>
                                                    <TableCell>
                                                        <span
                                                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${prog.badgeClass}`}
                                                        >
                                                            <span
                                                                className={`w-1.5 h-1.5 rounded-full ${prog.dotClass}`}
                                                            />
                                                            {prog.label}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="text-xs">
                                                        {h.current_evacuation &&
                                                        !h.current_evacuation.event?.ended_at &&
                                                        Number(h.current_evacuation.evacuated_count || 0) > 0 ? (
                                                            <div>
                                                                <p className="font-medium text-slate-700 dark:text-[#DEE4EA] leading-tight">
                                                                    {h.current_evacuation.center?.name || "—"}
                                                                </p>
                                                                <p className="text-[10px] text-slate-400 leading-none mt-0.5">
                                                                    {h.current_evacuation.unit_allocation?.unit?.name ||
                                                                        "No unit assigned"}
                                                                </p>
                                                            </div>
                                                        ) : (h.latest_evacuation || h.latestEvacuation) &&
                                                          !(h.latest_evacuation || h.latestEvacuation).event?.ended_at &&
                                                          ((h.latest_evacuation || h.latestEvacuation)
                                                              .household_status_id === 6 ||
                                                              (h.latest_evacuation || h.latestEvacuation)
                                                                  .household_status_id === "6") ? (
                                                            <div>
                                                                <p className="font-medium text-slate-500 dark:text-slate-400 leading-tight">
                                                                    {(h.latest_evacuation || h.latestEvacuation).center
                                                                        ?.name || "—"}
                                                                </p>
                                                                <span className="inline-block mt-0.5 text-[9px] font-semibold text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                                                                    Checked Out
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            <span className="text-slate-400 text-xs">—</span>
                                                        )}
                                                    </TableCell>
                                                    {viewMode === "vulnerable" && (
                                                        <TableCell className="text-center">
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 dark:bg-[#332E1B] text-amber-700 dark:text-[#F5CD47] border border-amber-200/70 dark:border-amber-800/50 tabular-nums">
                                                                <ShieldAlert size={11} />
                                                                {h.vulnerable_members_count ?? 1}
                                                            </span>
                                                        </TableCell>
                                                    )}
                                                    <TableCell
                                                        className="text-right"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <div className="inline-flex items-center justify-end gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => navigate(`/households/${h.household_id}`)}
                                                                className="inline-flex items-center px-2.5 py-1 rounded text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-[#1C2B41] dark:hover:bg-[#223550] dark:text-[#579DFF] transition-colors cursor-pointer"
                                                            >
                                                                Manage
                                                            </button>
                                                            <RowMenu
                                                                actions={[
                                                                    {
                                                                        label: "Quick Details",
                                                                        onClick: () => openDrawer(h),
                                                                    },
                                                                    {
                                                                        label: "Full Profile",
                                                                        onClick: () =>
                                                                            navigate(`/households/${h.household_id}`),
                                                                    },
                                                                ]}
                                                                onDelete={
                                                                    isNew && canDeleteHousehold
                                                                        ? () => handleDelete(h.household_id)
                                                                        : undefined
                                                                }
                                                            />
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })
                                    )}
                                </tbody>
                            </Table>
                        </div>

                        <Pagination
                            currentPage={currentPage}
                            totalPages={totalPages}
                            totalEntries={tabTotalEntries}
                            perPage={perPage}
                            onPageChange={(page) => fetchHouseholds(page)}
                            onRefresh={() => fetchHouseholds(currentPage, null, true)}
                            isRefreshing={loading}
                        />
                    </div>
                )}
            </div>

            {/* ─── Inline Side Details Drawer ─── */}
            <HouseholdDetailsDrawer
                householdPreview={viewingHousehold}
                eventContext={viewingEventContext}
                onClose={() => {
                    setViewingHousehold(null);
                    setViewingEventContext(null);
                }}
                onViewFullProfile={(id) => navigate(`/households/${id}`)}
                canDelete={canDeleteHousehold}
                onDelete={handleDelete}
                getEvacuationProgress={getEvacuationProgress}
            />

            {/* EDIT HOUSEHOLD POP-UP FORM */}
            <FormPopup isOpen={!!editingHousehold} maxWidth="max-w-2xl">
                {editingHousehold && (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            handleUpdate();
                        }}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2px] shadow-2xl w-full max-h-[92vh] flex flex-col overflow-hidden text-left"
                    >
                        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/40 shrink-0">
                            <div className="flex items-center gap-2">
                                <Edit3 size={16} className="text-blue-600" />
                                <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                                    Edit Household
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={requestEditExit}
                                aria-label="Close form"
                                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-[2px] hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-6 space-y-5 overflow-y-auto flex-1">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Basic Info</p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="sm:col-span-2 space-y-1">
                                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-0.5">
                                        Household Name <span className="text-rose-500">*</span>
                                    </label>
                                    <Input
                                        maxLength={255}
                                        value={editingHousehold.household_name || ""}
                                        onChange={(e) =>
                                            setEditingHousehold({
                                                ...editingHousehold,
                                                household_name: e.target.value,
                                            })
                                        }
                                        error={editErrors.household_name}
                                    />
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-0.5">
                                        Contact Number
                                    </label>
                                    <Input
                                        type="tel"
                                        value={editingHousehold.contact_number || ""}
                                        onChange={(e) =>
                                            setEditingHousehold({
                                                ...editingHousehold,
                                                contact_number: e.target.value,
                                            })
                                        }
                                        error={editErrors.contact_number}
                                    />
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-0.5">
                                        Member Count
                                    </label>
                                    <Input
                                        type="number"
                                        min="1"
                                        max="100"
                                        step="1"
                                        value={editingHousehold.member_count || ""}
                                        onChange={(e) =>
                                            setEditingHousehold({
                                                ...editingHousehold,
                                                member_count: e.target.value,
                                            })
                                        }
                                        error={editErrors.member_count}
                                    />
                                </div>
                            </div>

                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest pt-2">
                                Address
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {[
                                    { key: "street", label: "Street" },
                                    { key: "purok", label: "Purok" },
                                    { key: "barangay", label: "Barangay" },
                                    { key: "city", label: "City" },
                                    { key: "province", label: "Province" },
                                ].map((field) => (
                                    <div key={field.key} className="space-y-1">
                                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-0.5">
                                            {field.label}
                                        </label>
                                        <Input
                                            value={editingHousehold.address?.[field.key] || ""}
                                            onChange={(e) =>
                                                setEditingHousehold({
                                                    ...editingHousehold,
                                                    address: {
                                                        ...editingHousehold.address,
                                                        [field.key]: e.target.value,
                                                    },
                                                })
                                            }
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="px-6 py-4 flex justify-end gap-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 shrink-0">
                            <button
                                type="button"
                                onClick={requestEditExit}
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-[2px] transition-colors"
                            >
                                <ArrowLeft size={13} />
                                <span>Back</span>
                            </button>
                            <button
                                type="submit"
                                disabled={!isEditHouseholdValid}
                                className="px-5 py-2 bg-blue-600 text-white text-xs font-bold rounded-[2px] shadow-xs hover:bg-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Save Changes
                            </button>
                        </div>
                    </form>
                )}
                <DiscardChangesModal
                    isOpen={showEditDiscardConfirm}
                    onContinueEditing={continueEditHousehold}
                    onDiscardChanges={confirmDiscardEditHousehold}
                />
            </FormPopup>
        </div>
    );
}
