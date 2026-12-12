/* eslint-disable react-refresh/only-export-components */
import {
    ArrowLeft,
    Edit3,
    Home,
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
import { updateHousehold } from "../api/households/updateHousehold";
import { getEvents } from "../api/events/getEvents";
import { useUserStore } from "../store/useUserStore";
import { useAlert } from "../context/AlertContext";
import { Table, TableHeader, TableRow, TableHead, TableCell, RowMenu } from "../ui/Table";
import { Input } from "../ui/Input";
import FormPopup from "../components/ui/FormPopup";
import DiscardChangesModal from "../components/ui/DiscardChangesModal";
import { useFormExitGuard, serializeFormState } from "../hooks/useFormExitGuard";
import { TableLayout } from "../components/ui/TableLayout";
import { StatCard } from "../components/ui/StatCard";
import { Pagination } from "../components/ui/Pagination";
import { TableTabs } from "../components/ui/TableTabs";
import { clearDashboardCache } from "./Dashboard";
import { clearAnalyticsCache } from "./Analytics";

// Module-level cache to persist households data across route navigation
let householdsCache = null;
let householdsCacheTime = 0;
const CACHE_DURATION = 30000; // 30 seconds cache expiration

export const clearHouseholdsCache = () => {
    householdsCache = null;
    householdsCacheTime = 0;
};

export default function HouseholdManagement() {
    const navigate = useNavigate();
    const { showAlert, showConfirm } = useAlert();

    const [households, setHouseholds] = useState(householdsCache?.households || []);
    const [centers, setCenters] = useState(householdsCache?.centers || []);
    const [events, setEvents] = useState(householdsCache?.events || []);
    const [pagination, setPagination] = useState(householdsCache?.pagination || {});
    const [loading, setLoading] = useState(!householdsCache);
    const [editingHousehold, setEditingHousehold] = useState(null);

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
                household_name: editingHousehold.household_name || '',
                contact_number: editingHousehold.contact_number || '',
                member_count: String(editingHousehold.member_count ?? ''),
                street: editingHousehold.address?.street || '',
                purok: editingHousehold.address?.purok || '',
                barangay: editingHousehold.address?.barangay || '',
                city: editingHousehold.address?.city || '',
                province: editingHousehold.address?.province || '',
            });
        } else {
            editHouseholdBaselineRef.current = null;
        }
        // Snapshot baseline when a household is opened for editing
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editingHouseholdId]);

    const isEditHouseholdDirty = useMemo(() => {
        if (!editingHousehold || !editHouseholdBaselineRef.current) return false;
        return (
            serializeFormState({
                household_name: editingHousehold.household_name || '',
                contact_number: editingHousehold.contact_number || '',
                member_count: String(editingHousehold.member_count ?? ''),
                street: editingHousehold.address?.street || '',
                purok: editingHousehold.address?.purok || '',
                barangay: editingHousehold.address?.barangay || '',
                city: editingHousehold.address?.city || '',
                province: editingHousehold.address?.province || '',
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
    const [activeTab, setActiveTab] = useState("all");

    // Persisted tracking of newly registered household IDs in this session
    const [newHouseholdIds] = useState(() => {
        try {
            const stored = localStorage.getItem("evatrack_new_household_ids");
            return stored ? new Set(JSON.parse(stored)) : new Set();
        } catch {
            return new Set();
        }
    });

    const [filters, setFilters] = useState(householdsCache?.filters || {
        q: '',
        status: '',
        center_id: '',
        event_id: '',
    });

    const currentUser = useUserStore(state => state.user);
    const fetchFreshUser = useUserStore(state => state.fetchFreshUser);
    const isAdminUser = currentUser?.role === 'evac_admin' || currentUser?.role === 'super_admin';


    // Helper: Determine if household is considered a "New Household" vs "Registered Household"
    const isNewHousehold = (h) => {
        if (!h) return false;
        if (newHouseholdIds.has(h.household_id)) return true;
        if (h.is_new_registration || h.source === 'walk_in' || h.is_manual_new) return true;
        const hasNonNhh = households.some(item => item.household_id && !item.household_id.startsWith('NHH-'));
        if (hasNonNhh && h.household_id?.startsWith('NHH-')) {
            return true;
        }
        return false;
    };

    const registeredCount = households.filter(h => !isNewHousehold(h)).length;
    const newCount = households.filter(h => isNewHousehold(h)).length;

    const displayedHouseholds = households.filter(h => {
        if (activeTab === "new") return isNewHousehold(h);
        if (activeTab === "registered") return !isNewHousehold(h);
        return true;
    });

    const canDeleteHousehold = isAdminUser;

    const fetchHouseholds = async (page = 1, overrideFilters = null, forceLoading = false) => {
        if (!householdsCache || forceLoading) {
            setLoading(true);
        }
        try {
            const activeFilters = overrideFilters ?? filters;
            const params = {};
            if (activeFilters.q) params.q = activeFilters.q;
            if (activeFilters.status) params.status = activeFilters.status;
            if (activeFilters.center_id) params.center_id = activeFilters.center_id;
            if (activeFilters.event_id) params.event_id = activeFilters.event_id;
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
            };
            householdsCacheTime = Date.now();
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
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
        const isCacheExpired = !householdsCacheTime || (now - householdsCacheTime > CACHE_DURATION);

        if (!householdsCache?.events?.length) fetchEvents();
        if (!householdsCache?.centers?.length) fetchCenters();

        if (isCacheExpired || !householdsCache) {
            fetchHouseholds(1, filters, !householdsCache);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleFilterChange = (key, value) => {
        const newFilters = { ...filters, [key]: value };
        setFilters(newFilters);
        fetchHouseholds(1, newFilters);
    };

    const handleUpdate = async () => {
        try {
            const res = await updateHousehold(editingHousehold.household_id, {
                household_name: editingHousehold.household_name,
                contact_number: editingHousehold.contact_number,
                member_count:   editingHousehold.member_count,
                barangay:       editingHousehold.address?.barangay,
                street:         editingHousehold.address?.street,
                purok:          editingHousehold.address?.purok,
                city:           editingHousehold.address?.city,
                province:       editingHousehold.address?.province,
                full_address:   editingHousehold.address?.full_address,
            });
            setHouseholds(prev =>
                prev.map(h =>
                    h.household_id === editingHousehold.household_id ? res.data : h
                )
            );
            clearHouseholdsCache();
            clearDashboardCache();
            clearAnalyticsCache();
            setEditingHousehold(null);
        } catch (err) {
            showAlert(err.response?.data?.message || 'Update failed.', 'Update Error', 'danger');
        }
    };

    const handleDelete = async (householdId) => {
        showConfirm(
            'Are you sure you want to delete this household? This action cannot be undone.',
            async () => {
                try{
                    await deleteHousehold(householdId);
                    clearHouseholdsCache();
                    clearDashboardCache();
                    clearAnalyticsCache();
                    fetchHouseholds(pagination.current_page || 1, null, true);
                } catch (err) {
                    showAlert(err.response?.data?.message || 'Delete failed.', 'Delete Error', 'danger');
                }
            },
            'Delete Household',
            'danger',
            'Delete'
        );
    };

    const getEvacuationProgress = (household) => {
        const currentEvac = household.current_evacuation || household.currentEvacuation;
        const latestEvac = household.latest_evacuation || household.latestEvacuation;
        const currentActive = currentEvac && !currentEvac.event?.ended_at ? currentEvac : null;
        const latestActive = latestEvac && !latestEvac.event?.ended_at ? latestEvac : null;
        const isEvacuated = currentActive && (currentActive.household_status_id === 2 || currentActive.household_status_id === "2") && Number(currentActive.evacuated_count || 0) > 0;
        const isReturned = (!isEvacuated && latestActive && (latestActive.household_status_id === 6 || latestActive.household_status_id === "6")) ||
                           (currentActive && (currentActive.household_status_id === 6 || currentActive.household_status_id === "6"));
        
        const evacuated = isEvacuated ? Number(currentActive.evacuated_count || 0) : 0;
        // Accurately resolve total members from actual registered members count, declared count, or evacuated count
        const total = Math.max(
            Number(household.members_count || 0),
            Number(household.member_count || 0),
            evacuated
        );
        const pct = total > 0 ? Math.min(100, Math.round((evacuated / total) * 100)) : 0;

        if (isReturned) {
            return {
                status: 'returned',
                label: 'Returned Home',
                evacuated: 0,
                total,
                pct: 100,
                badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/50',
                dotClass: 'bg-blue-500',
            };
        }

        if (total === 0) {
            return {
                status: 'empty',
                label: 'No members registered',
                evacuated: 0,
                total: 0,
                pct: 0,
                badgeClass: 'bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700',
                dotClass: 'bg-slate-400',
            };
        }

        if (isEvacuated) {
            if (evacuated >= total) {
                return {
                    status: 'full',
                    label: `${evacuated} of ${total} Evacuated (100%)`,
                    evacuated,
                    total,
                    pct: 100,
                    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50',
                    dotClass: 'bg-emerald-500',
                };
            }
            return {
                status: 'partial',
                label: `${evacuated} of ${total} Evacuated (${pct}%)`,
                evacuated,
                total,
                pct,
                badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50',
                dotClass: 'bg-amber-500',
            };
        }

        return {
            status: 'not_evacuated',
            label: `0 of ${total} Evacuated (0%)`,
            evacuated: 0,
            total,
            pct: 0,
            badgeClass: 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700',
            dotClass: 'bg-slate-400',
        };
    };

    // ─── Computed Stats ───
    const totalHouseholds = pagination.total || households.length;
    const evacuatedCount = households.filter(h => {
        const evac = h.current_evacuation || h.currentEvacuation;
        return evac && !evac.event?.ended_at && (evac.household_status_id === 2 || evac.household_status_id === "2");
    }).length;
    const notEvacuatedCount = households.filter(h => {
        const evac = h.current_evacuation || h.currentEvacuation;
        return !evac || Boolean(evac.event?.ended_at) || (evac.household_status_id !== 2 && evac.household_status_id !== "2");
    }).length;
    const totalMembers = households.reduce((sum, h) => {
        const evac = h.current_evacuation || h.currentEvacuation;
        const activeCount = evac && !evac.event?.ended_at ? evac.evacuated_count : null;
        return sum + (activeCount ?? (h.members_count || 0));
    }, 0);

    const perPage = pagination.per_page || 10;
    const currentPage = pagination.current_page || 1;
    const totalPages = pagination.last_page || Math.ceil(households.length / perPage) || 1;

    const stats = (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard title="Total Households" value={totalHouseholds} dotColor="#6366f1" />
            <StatCard title="Evacuated" value={evacuatedCount} dotColor="#10b981" />
            <StatCard title="Not Evacuated" value={notEvacuatedCount} dotColor="#f59e0b" />
            <StatCard title="Total Members" value={totalMembers} dotColor="#ef4444" />
        </div>
    );

    const paginationComponent = (
        <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalEntries={totalHouseholds}
            perPage={perPage}
            onPageChange={(page) => fetchHouseholds(page)}
        />
    );

    const tabs = (
        <TableTabs
            tabs={[
                { key: "all", label: `All Households (${pagination.total || households.length})` },
                { key: "registered", label: `Registered Households (${registeredCount})` },
                { key: "new", label: `New Households (${newCount})` },
            ]}
            activeTab={activeTab}
            onChange={setActiveTab}
        />
    );

    return (
        <div className="min-h-screen font-sans text-left pb-24">
            <TableLayout
                title="Households"
                badgeText={
                    activeTab === "new"
                        ? `${newCount} New`
                        : activeTab === "registered"
                        ? `${registeredCount} Registered`
                        : `${pagination.total || households.length} Total`
                }
                subtitle="Manage registered family units, contact info, and evacuation statuses"
                tabs={tabs}
                stats={stats}
                pagination={paginationComponent}
            >
                <Table>
                    <TableHeader>
                        <tr className="border-b border-slate-100 dark:border-slate-800">
                            <TableHead
                              filterable
                              filterValue={filters.q}
                              onFilterChange={(val) => {
                                const newFilters = { ...filters, q: val };
                                setFilters(newFilters);
                                fetchHouseholds(1, newFilters);
                              }}
                            >
                              Household
                            </TableHead>
                            <TableHead>Contact</TableHead>
                            <TableHead
                              filterable
                              filterValue={filters.status}
                              onFilterChange={(val) => handleFilterChange('status', val)}
                              filterOptions={[
                                { value: "evacuated", label: "Evacuated" },
                                { value: "not_evacuated", label: "Not Evacuated" },
                              ]}
                            >
                              Evacuation Progress
                            </TableHead>
                            <TableHead
                              filterable
                              filterValue={filters.center_id}
                              onFilterChange={(val) => handleFilterChange('center_id', val)}
                              filterOptions={centers.map(c => ({ value: c.evacuation_center_id, label: c.name }))}
                            >
                              Center / Unit
                            </TableHead>
                            {activeTab === 'new' && <TableHead className="text-right">Actions</TableHead>}
                        </tr>
                    </TableHeader>
                    <tbody>
                        {loading ? (
                            [1, 2, 3, 4, 5].map((i) => (
                                <TableRow key={i} className="animate-pulse">
                                    <TableCell>
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex-shrink-0" />
                                            <div className="space-y-1">
                                                <div className="w-28 h-3 bg-slate-200 rounded" />
                                                <div className="w-16 h-2 bg-slate-100 dark:bg-slate-800 rounded" />
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell><div className="w-24 h-3 bg-slate-100 dark:bg-slate-800 rounded" /></TableCell>
                                    <TableCell><div className="w-36 h-6 bg-slate-100 dark:bg-slate-800 rounded-full" /></TableCell>
                                    <TableCell><div className="w-28 h-3 bg-slate-100 dark:bg-slate-800 rounded" /></TableCell>
                                    {activeTab === 'new' && (
                                        <TableCell className="text-right">
                                            <div className="w-12 h-4 bg-slate-100 dark:bg-slate-800 rounded ml-auto" />
                                        </TableCell>
                                    )}
                                </TableRow>
                            ))
                        ) : displayedHouseholds.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={activeTab === 'new' ? 5 : 4} className="py-14 text-center">
                                    <Home className="mx-auto text-slate-300 dark:text-slate-600 mb-2" size={28} />
                                    <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                                        {activeTab === "new"
                                            ? "No new households registered"
                                            : activeTab === "registered"
                                            ? "No registered households found"
                                            : "No households found"}
                                    </p>
                                    <p className="text-xs text-slate-400 mt-1">
                                        {activeTab === "new"
                                            ? "No newly registered family units found."
                                            : "Try adjusting your column filters or search criteria."}
                                    </p>
                                </TableCell>
                            </TableRow>
                        ) : displayedHouseholds.map(h => {
                            const prog = getEvacuationProgress(h);
                            const isNew = isNewHousehold(h);
                            return (
                                <TableRow
                                    key={h.household_id}
                                    onClick={() => navigate(`/households/${h.household_id}`)}
                                    className="group cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                                >
                                    <TableCell>
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 flex-shrink-0">
                                                <Home size={14} />
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-1.5">
                                                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-tight">
                                                        {h.household_name}
                                                    </p>
                                                    {isNew && (
                                                        <span className="px-1.5 py-0.2 text-[8px] font-black uppercase tracking-wider rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                                            New
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[10px] text-slate-400 font-mono leading-none mt-0.5">
                                                    {h.household_id}
                                                </p>
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-xs text-slate-600 dark:text-slate-300">
                                        {h.contact_number || '—'}
                                    </TableCell>
                                    <TableCell>
                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${prog.badgeClass}`}>
                                            <span className={`w-1.5 h-1.5 rounded-full ${prog.dotClass}`} />
                                            {prog.label}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-xs">
                                        {h.current_evacuation && !h.current_evacuation.event?.ended_at && Number(h.current_evacuation.evacuated_count || 0) > 0 ? (
                                            <div>
                                                <p className="font-medium text-slate-700 dark:text-slate-200 leading-tight">
                                                    {h.current_evacuation.center?.name || '—'}
                                                </p>
                                                <p className="text-[10px] text-slate-400 leading-none">
                                                    {h.current_evacuation.unit_allocation?.unit?.name || 'No unit assigned'}
                                                </p>
                                            </div>
                                        ) : (h.latest_evacuation || h.latestEvacuation) &&
                                            !(h.latest_evacuation || h.latestEvacuation).event?.ended_at && (
                                            (h.latest_evacuation || h.latestEvacuation).household_status_id === 6 ||
                                            (h.latest_evacuation || h.latestEvacuation).household_status_id === "6"
                                        ) ? (
                                            <div>
                                                <p className="font-medium text-slate-500 dark:text-slate-400 leading-tight">
                                                    {(h.latest_evacuation || h.latestEvacuation).center?.name || '—'}
                                                </p>
                                                <span className="inline-block mt-0.5 text-[9px] font-semibold text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                                                    Checked Out
                                                </span>
                                            </div>
                                        ) : (
                                            <span className="text-slate-400 text-xs">—</span>
                                        )}
                                    </TableCell>
                                    {activeTab === 'new' && (
                                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                                            <RowMenu
                                                onDelete={canDeleteHousehold ? () => handleDelete(h.household_id) : undefined}
                                            />
                                        </TableCell>
                                    )}
                                </TableRow>
                            );
                        })}
                    </tbody>
                </Table>
            </TableLayout>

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
                            {/* Basic Info */}
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Basic Info</p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="sm:col-span-2 space-y-1">
                                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-0.5">
                                        Household Name <span className="text-rose-500">*</span>
                                    </label>
                                    <Input
                                        maxLength={255}
                                        value={editingHousehold.household_name || ''}
                                        onChange={e => setEditingHousehold({ ...editingHousehold, household_name: e.target.value })}
                                        error={editErrors.household_name}
                                    />
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-0.5">Contact Number</label>
                                    <Input
                                        type="tel"
                                        value={editingHousehold.contact_number || ''}
                                        onChange={e => setEditingHousehold({ ...editingHousehold, contact_number: e.target.value })}
                                        error={editErrors.contact_number}
                                    />
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-0.5">Member Count</label>
                                    <Input
                                        type="number"
                                        min="1"
                                        max="100"
                                        step="1"
                                        value={editingHousehold.member_count || ''}
                                        onChange={e => setEditingHousehold({ ...editingHousehold, member_count: e.target.value })}
                                        error={editErrors.member_count}
                                    />
                                </div>
                            </div>

                            {/* Address */}
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest pt-2">Address</p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {[
                                    { key: 'street', label: 'Street' },
                                    { key: 'purok', label: 'Purok' },
                                    { key: 'barangay', label: 'Barangay' },
                                    { key: 'city', label: 'City' },
                                    { key: 'province', label: 'Province' },
                                ].map(field => (
                                    <div key={field.key} className="space-y-1">
                                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-0.5">
                                            {field.label}
                                        </label>
                                        <Input
                                            value={editingHousehold.address?.[field.key] || ''}
                                            onChange={e => setEditingHousehold({
                                                ...editingHousehold,
                                                address: {
                                                    ...editingHousehold.address,
                                                    [field.key]: e.target.value
                                                }
                                            })}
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
