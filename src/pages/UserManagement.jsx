import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  User,
  Users,
  MapPin,
  Eye,
  Edit3,
  Archive,
  RotateCcw,
  Plus,
  Search,
  X,
  Globe,
  History,
  SlidersHorizontal,
  Building2,
  ChevronDown,
} from "lucide-react";
import AlertConfirmModal from "../components/AlertConfirmModal";
import UserTable from "../components/userManagement/UserTable";
import UserDetailsDrawer from "../components/userManagement/UserDetailsDrawer";
import UserForm from "../components/userManagement/UserForm";
import { useUserManagement } from "../hooks/useUserManagement";
import { Pagination } from "../components/ui/Pagination";
import { BulkActionBar } from "../components/ui/BulkActionBar";
import WorkspaceTabs from "../components/ui/WorkspaceTabs";
import WorkspaceSummaryView from "../components/ui/WorkspaceSummaryView";
import EventLogView from "../components/ui/EventLogView";
import { Table, TableHeader, TableRow, TableHead, TableCell } from "../ui/Table";

const ASSIGNMENT_STATUS_BADGES = {
  active:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#1C3329] dark:text-[#7EE2B8] dark:border-emerald-800/60",
  transferred:
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-[#1C2B41] dark:text-[#579DFF] dark:border-blue-800/60",
  completed:
    "bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#282E33] dark:text-[#9FADBC] dark:border-[#38414A]",
};

const formatDateTime = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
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

const UserManagement = () => {
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [viewingUserId, setViewingUserId] = useState(null);
  const [viewMode, setViewMode] = useState(() => localStorage.getItem("um_view_mode") || "active");
  const [summaryCenterFilter, setSummaryCenterFilter] = useState("all");
  const [centerFilterOpen, setCenterFilterOpen] = useState(false);
  const [logSearch, setLogSearch] = useState("");
  const centerFilterRef = useRef(null);

  const {
    users,
    centers,
    events,
    assignmentLogs,
    assignmentLogsLoading,
    pagination,
    editingUser,
    setEditingUser,
    showCreateModal,
    setShowCreateModal,
    assigningUserId,
    loading,

    statusTab,
    setStatusTab,
    activeCount,
    archivedCount,

    deleteConfirmState,
    setDeleteConfirmState,
    restoreConfirmState,
    setRestoreConfirmState,
    createConfirmState,
    setCreateConfirmState,
    updateConfirmState,
    setUpdateConfirmState,
    assignConfirmState,
    setAssignConfirmState,

    search,
    setSearch,

    newUser,
    setNewUser,
    roleOptions,

    isSuperAdminUser,

    canEdit,
    canDelete,
    canRestore,
    canAssign,

    fetchUsers,
    triggerCreateUser,
    handleCreateUser,
    triggerUpdateUser,
    handleUpdateUser,
    triggerDeleteUser,
    handleDeleteUser,
    triggerRestoreUser,
    handleRestoreUser,
    triggerAssignCenter,
    handleAssignCenter,

    getRoleBadge,
    getRoleLabel,
    formatPhone,

    totalUsers,
    personnelCount,
    adminCount,
    assignedCount,
  } = useUserManagement();

  useEffect(() => {
    localStorage.setItem("um_view_mode", viewMode);
  }, [viewMode]);

  // Keep backend statusTab synced when switching to active/archived/summary tabs
  useEffect(() => {
    if (viewMode === "archived" && statusTab !== "archived") {
      setStatusTab("archived");
    } else if ((viewMode === "active" || viewMode === "summary") && statusTab !== "active") {
      setStatusTab("active");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  useEffect(() => {
    const handler = (e) => {
      if (centerFilterRef.current && !centerFilterRef.current.contains(e.target)) {
        setCenterFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleTabChange = (nextMode) => {
    setViewMode(nextMode);
    setSelectedUsers([]);
    setViewingUserId(null);
    if (nextMode === "active" || nextMode === "summary") {
      setStatusTab("active");
    } else if (nextMode === "archived") {
      setStatusTab("archived");
    }
  };

  // Single source of truth: derive open drawer user directly from live users list
  const viewingUserFresh =
    viewingUserId != null
      ? users.find((u) => String(u.user_id) === String(viewingUserId)) ?? null
      : null;

  const setViewingUser = (userOrId) => {
    if (userOrId == null) {
      setViewingUserId(null);
    } else if (typeof userOrId === "object") {
      setViewingUserId(userOrId.user_id ?? null);
    } else {
      setViewingUserId(userOrId);
    }
  };

  const getDisplayName = (u) => {
    if (!u) return "this personnel";
    const full = `${u.first_name || ""} ${u.last_name || ""}`.trim();
    return full || u.name || "this personnel";
  };

  const assigningUser =
    users.find((u) => String(u.user_id) === String(assignConfirmState.userId)) ||
    (viewingUserFresh && String(viewingUserFresh.user_id) === String(assignConfirmState.userId)
      ? viewingUserFresh
      : null);
  const assigningUserName = getDisplayName(assigningUser);
  const assigningCenter = centers.find(
    (c) => String(c.evacuation_center_id) === String(assignConfirmState.centerId)
  );
  const assigningCenterName = assigningCenter?.name || "";

  const deletingUser =
    users.find((u) => String(u.user_id) === String(deleteConfirmState.userId)) ||
    (viewingUserFresh && String(viewingUserFresh.user_id) === String(deleteConfirmState.userId)
      ? viewingUserFresh
      : null);
  const deletingUserName = deletingUser ? getDisplayName(deletingUser) : null;

  const restoringUser =
    users.find((u) => String(u.user_id) === String(restoreConfirmState.userId)) ||
    (viewingUserFresh && String(viewingUserFresh.user_id) === String(restoreConfirmState.userId)
      ? viewingUserFresh
      : null);
  const restoringUserName = restoringUser ? getDisplayName(restoringUser) : null;

  const isArchivedTab = viewMode === "archived";

  const newUserCenter = centers.find(
    (c) => String(c.evacuation_center_id) === String(newUser.assigned_center_id)
  );
  const editingUserCenter = centers.find(
    (c) => String(c.evacuation_center_id) === String(editingUser?.assigned_center_id)
  );

  const perPage = pagination.per_page || 10;
  const currentPage = pagination.current_page || 1;
  const totalPages = pagination.last_page || Math.ceil(users.length / perPage) || 1;
  const totalEntries = pagination.total || users.length;

  const singleSelectedUser =
    selectedUsers.length === 1
      ? users.find((u) => String(u.user_id) === String(selectedUsers[0]))
      : null;

  const bulkActions = [];
  if (singleSelectedUser) {
    bulkActions.push({
      label: "View",
      icon: Eye,
      onClick: () => setViewingUser(singleSelectedUser),
    });
    if (!isArchivedTab && canEdit(singleSelectedUser)) {
      bulkActions.push({
        label: "Edit",
        icon: Edit3,
        onClick: () => setEditingUser(singleSelectedUser),
      });
    }
    if (!isArchivedTab && canDelete(singleSelectedUser)) {
      bulkActions.push({
        label: "Archive",
        icon: Archive,
        danger: true,
        onClick: () => triggerDeleteUser(singleSelectedUser.user_id),
      });
    }
    if (isArchivedTab && canRestore && canRestore(singleSelectedUser)) {
      bulkActions.push({
        label: "Restore",
        icon: RotateCcw,
        onClick: () => triggerRestoreUser(singleSelectedUser.user_id),
      });
    }
  }

  // Filtered assignment logs for the Assignment Log tab
  const filteredAssignmentLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return assignmentLogs;
    return assignmentLogs.filter((entry) => {
      const hay = `${entry.user_name || ""} ${entry.user_id || ""} ${entry.center_name || ""} ${entry.event_name || ""} ${entry.assigned_by_name || ""} ${entry.status || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [assignmentLogs, logSearch]);

  // Summary analytics computed from live users + assignment logs (filtered by selected center if set)
  const summaryData = useMemo(() => {
    const scopedUsers =
      summaryCenterFilter === "all"
        ? users
        : users.filter((u) => String(u.assigned_center_id || "") === String(summaryCenterFilter));

    const scopedLogs =
      summaryCenterFilter === "all"
        ? assignmentLogs
        : assignmentLogs.filter(
            (l) => String(l.evacuation_center_id || "") === String(summaryCenterFilter)
          );

    const admins = scopedUsers.filter((u) => u.role === "evac_admin" || u.role === "super_admin").length;
    const personnel = scopedUsers.filter((u) => u.role === "evac_personnel").length;
    const assigned = scopedUsers.filter((u) => u.role === "evac_personnel" && u.assigned_center_id).length;
    const unassigned = Math.max(0, personnel - assigned);

    const centerCounts = {};
    centers.forEach((c) => {
      centerCounts[c.name] = 0;
    });
    scopedUsers.forEach((u) => {
      if (u.role !== "evac_personnel" || !u.assigned_center_id) return;
      const c = centers.find((x) => String(x.evacuation_center_id) === String(u.assigned_center_id));
      const label = c?.name || `Center ${u.assigned_center_id}`;
      centerCounts[label] = (centerCounts[label] || 0) + 1;
    });

    const palette = ["#579DFF", "#4BCE97", "#9F8FEF", "#F5CD47", "#F87168", "#6CC3E0"];
    const centerRows = Object.entries(centerCounts)
      .filter(([, count]) => count > 0 || summaryCenterFilter === "all")
      .sort((a, b) => b[1] - a[1])
      .map(([label, count], i) => ({
        label,
        count,
        color: palette[i % palette.length],
      }));

    const roleRows = [
      { label: "Assigned Personnel", count: assigned, color: "#4BCE97" },
      { label: "Unassigned Personnel", count: unassigned, color: "#F5CD47" },
      { label: "Administrators", count: admins, color: "#579DFF" },
      ...(summaryCenterFilter === "all"
        ? [{ label: "Archived Accounts", count: archivedCount, color: "#8C9BAB" }]
        : []),
    ];

    const recentItems = scopedLogs.slice(0, 5).map((log) => {
      const st = String(log.status || "active").toLowerCase();
      return {
        id: log.assignment_id,
        code: log.user_id,
        title: log.user_name,
        subtitle: `${log.center_name}${log.event_name ? ` · ${log.event_name}` : ""}`,
        statusLabel: st,
        statusClass: ASSIGNMENT_STATUS_BADGES[st] || ASSIGNMENT_STATUS_BADGES.completed,
        timeAgo: formatRelative(log.assigned_at || log.created_at),
        raw: log,
      };
    });

    return {
      total: summaryCenterFilter === "all" ? activeCount || totalUsers : scopedUsers.length,
      metrics: [
        {
          key: "total",
          value: summaryCenterFilter === "all" ? activeCount || totalUsers : scopedUsers.length,
          label: "active users",
          sublabel: summaryCenterFilter === "all" ? `${archivedCount} archived accounts` : "in selected station",
          iconType: "created",
        },
        {
          key: "admins",
          value: summaryCenterFilter === "all" ? adminCount : admins,
          label: (summaryCenterFilter === "all" ? adminCount : admins) === 1 ? "administrator" : "administrators",
          sublabel: "system & center admins",
          iconType: "updated",
        },
        {
          key: "personnel",
          value: summaryCenterFilter === "all" ? personnelCount : personnel,
          label: "field personnel",
          sublabel: `${unassigned} currently unassigned`,
          iconType: "pending",
        },
        {
          key: "assigned",
          value: summaryCenterFilter === "all" ? assignedCount : assigned,
          label: "assigned",
          sublabel: `across ${centers.length} registered centers`,
          iconType: "completed",
        },
      ],
      statusSeries: [
        { name: "Assigned Personnel", value: assigned, color: "#4BCE97" },
        { name: "Unassigned Personnel", value: unassigned, color: "#F5CD47" },
        { name: "Administrators", value: admins, color: "#579DFF" },
        ...(summaryCenterFilter === "all"
          ? [{ name: "Archived", value: archivedCount, color: "#8C9BAB" }]
          : []),
      ],
      centerRows,
      roleRows,
      recentItems,
    };
  }, [users, centers, assignmentLogs, summaryCenterFilter, activeCount, archivedCount, totalUsers, adminCount, personnelCount, assignedCount]);

  return (
    <div className="flex items-start font-sans text-left relative">
      {/* ─── Left Column: Main Content (shifts left when detail panel is open) ─── */}
      <div
        className={`flex-1 min-w-0 p-4 sm:p-5 space-y-4 transition-all duration-300 ${
          viewingUserFresh ? "max-w-none" : "max-w-6xl mx-auto"
        }`}
      >
        {/* ─── Top Header Card with Jira Underline Workspace Tabs ─── */}
        <div className="bg-white dark:bg-[#1D2125] rounded-lg border border-slate-200 dark:border-[#2C333A] px-5 pt-4 pb-3.5 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-[#DEE4EA] tracking-tight">
                  User Management
                </h1>
                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 dark:bg-[#1C2B41] text-blue-700 dark:text-[#579DFF]">
                  {isArchivedTab ? `${archivedCount} Archived` : `${activeCount} Active`}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8C9BAB] font-medium">
                Manage system accounts, roles, station assignments, and archived personnel
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isSuperAdminUser && !isArchivedTab && (
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all active:scale-[0.98] cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Add Personnel</span>
                </button>
              )}
            </div>
          </div>

          {/* ─── Jira-Style Underline View Tabs ─── */}
          <WorkspaceTabs
            className="mt-3 -mx-5 px-5"
            activeKey={viewMode}
            onChange={handleTabChange}
            tabs={[
              { key: "summary", label: "Summary", icon: Globe },
              { key: "active", label: "Active Personnel", icon: Users },
              { key: "archived", label: "Archived", icon: Archive },
              { key: "assignment_log", label: "Assignment Log", icon: History },
            ]}
          />

          {/* ─── Contextual Filter Toolbar ─── */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {/* Search Input (Active, Archived, Assignment Log — hidden in Summary) */}
            {viewMode !== "summary" && (
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={viewMode === "assignment_log" ? logSearch : search}
                  onChange={(e) =>
                    viewMode === "assignment_log"
                      ? setLogSearch(e.target.value)
                      : setSearch(e.target.value)
                  }
                  placeholder={
                    viewMode === "assignment_log"
                      ? "Search personnel, center, or event..."
                      : viewMode === "archived"
                      ? "Search archived personnel..."
                      : "Search personnel by name or contact..."
                  }
                  className="h-8 pl-8 pr-8 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500 w-52 sm:w-64 transition-all"
                />
                {(viewMode === "assignment_log" ? logSearch : search) && (
                  <button
                    type="button"
                    onClick={() => (viewMode === "assignment_log" ? setLogSearch("") : setSearch(""))}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            )}

            {/* By Center Filter Dropdown (Summary view) */}
            {viewMode === "summary" && centers.length > 0 && (
              <div className="relative" ref={centerFilterRef}>
                <button
                  type="button"
                  onClick={() => setCenterFilterOpen((prev) => !prev)}
                  className={`h-8 inline-flex items-center gap-1.5 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                    summaryCenterFilter !== "all"
                      ? "border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400"
                      : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                  }`}
                >
                  <SlidersHorizontal size={13} />
                  <span className="max-w-[160px] truncate">
                    {summaryCenterFilter !== "all"
                      ? centers.find((c) => String(c.evacuation_center_id) === String(summaryCenterFilter))?.name ||
                        "By Center"
                      : "Filter"}
                  </span>
                  {summaryCenterFilter !== "all" && (
                    <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[9px] font-black flex items-center justify-center shrink-0">
                      1
                    </span>
                  )}
                  <ChevronDown
                    size={12}
                    className={`transition-transform shrink-0 ${centerFilterOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {centerFilterOpen && (
                  <div className="absolute top-full left-0 mt-1.5 w-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 p-2 animate-in fade-in zoom-in-95 duration-150 max-h-72 overflow-y-auto jira-table-scroll">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-2 py-1 mb-1">
                      By Evacuation Center
                    </p>
                    {[{ evacuation_center_id: "all", name: "All Centers" }, ...centers].map((c) => {
                      const isSel = String(summaryCenterFilter) === String(c.evacuation_center_id);
                      return (
                        <button
                          key={c.evacuation_center_id}
                          type="button"
                          onClick={() => {
                            setSummaryCenterFilter(String(c.evacuation_center_id));
                            setCenterFilterOpen(false);
                          }}
                          className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-all text-left cursor-pointer ${
                            isSel
                              ? "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-black"
                              : "hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          <Building2 size={12} className="text-slate-400 shrink-0" />
                          <span className="truncate">{c.name}</span>
                          {isSel && <span className="ml-auto text-blue-500 shrink-0">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Clear Filters */}
            {((viewMode === "summary" && summaryCenterFilter !== "all") ||
              (viewMode === "assignment_log" && logSearch) ||
              ((viewMode === "active" || viewMode === "archived") && search)) && (
              <button
                type="button"
                onClick={() => {
                  setSummaryCenterFilter("all");
                  setLogSearch("");
                  setSearch("");
                }}
                className="h-8 inline-flex items-center gap-1 px-2.5 text-xs font-bold rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition-all cursor-pointer"
              >
                <X size={12} />
                <span>Clear filters</span>
              </button>
            )}
          </div>
        </div>

        {/* ─── MAIN CONTENT VIEW (SUMMARY / ACTIVE / ARCHIVED / ASSIGNMENT LOG) ─── */}
        {viewMode === "summary" ? (
          <div className="animate-in fade-in duration-200">
            <WorkspaceSummaryView
              loading={loading}
              totalCount={summaryData.total}
              totalLabel="Active users"
              metrics={summaryData.metrics}
              statusSeries={summaryData.statusSeries}
              breakdownTitle="Station coverage by center"
              breakdownSubtitle="Active personnel currently assigned to each evacuation center"
              breakdownRows={summaryData.centerRows}
              secondaryBreakdownTitle="Workforce breakdown"
              secondaryBreakdownSubtitle="Distribution across roles and assignment status"
              secondaryBreakdownRows={summaryData.roleRows}
              recentItems={summaryData.recentItems}
              onViewAll={() => handleTabChange("assignment_log")}
              onSelectItem={(log) => {
                const match = users.find((u) => String(u.user_id) === String(log.user_id));
                if (match) setViewingUser(match);
              }}
            />
          </div>
        ) : viewMode === "assignment_log" ? (
          <div className="animate-in fade-in duration-200">
            <EventLogView
              events={events}
              items={filteredAssignmentLogs}
              loading={assignmentLogsLoading}
              singularLabel="assignment"
              pluralLabel="assignments"
              heightClass="h-[calc(100vh-17.5rem)] min-h-[380px]"
              getStatusCounters={(groupItems) => {
                const getKey = (r) => String(r.status || "active").toLowerCase();
                return [
                  {
                    label: "Active",
                    count: groupItems.filter((r) => getKey(r) === "active").length,
                    tone: "green",
                  },
                  {
                    label: "Transferred",
                    count: groupItems.filter((r) => getKey(r) === "transferred").length,
                    tone: "blue",
                  },
                  {
                    label: "Completed",
                    count: groupItems.filter((r) => getKey(r) === "completed").length,
                    tone: "neutral",
                  },
                ];
              }}
              renderTable={(groupItems) => (
                <Table>
                  <TableHeader>
                    <tr>
                      <TableHead>Personnel</TableHead>
                      <TableHead>Evacuation Center</TableHead>
                      <TableHead className="w-28 text-center">Status</TableHead>
                      <TableHead className="w-32">Assigned At</TableHead>
                      <TableHead className="w-32">Relieved At</TableHead>
                      <TableHead className="w-36">Assigned By</TableHead>
                    </tr>
                  </TableHeader>
                  <tbody>
                    {groupItems.map((entry) => {
                      const st = String(entry.status || "active").toLowerCase();
                      const initials = (entry.user_name || "?").charAt(0).toUpperCase();
                      const matchUser = users.find((u) => String(u.user_id) === String(entry.user_id));
                      const isRowSelected =
                        viewingUserFresh && String(viewingUserFresh.user_id) === String(entry.user_id);

                      return (
                        <TableRow
                          key={entry.assignment_id}
                          isSelected={Boolean(isRowSelected)}
                          onClick={matchUser ? () => setViewingUser(matchUser) : undefined}
                          className={matchUser ? "cursor-pointer" : ""}
                        >
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-blue-600 dark:bg-[#0C66E4] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                                {initials}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-900 dark:text-[#DEE4EA] truncate">
                                  {entry.user_name}
                                </p>
                                <p className="text-[10px] font-mono text-slate-400 dark:text-[#8C9BAB] leading-none mt-0.5">
                                  {entry.user_id}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-[#B6C2CF] max-w-[220px]">
                              <MapPin size={12} className="text-blue-400 shrink-0" />
                              <span className="truncate">{entry.center_name}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <span
                              className={`inline-block whitespace-nowrap px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border ${
                                ASSIGNMENT_STATUS_BADGES[st] || ASSIGNMENT_STATUS_BADGES.completed
                              }`}
                            >
                              {st}
                            </span>
                          </TableCell>
                          <TableCell className="text-xs text-slate-600 dark:text-[#B6C2CF] tabular-nums">
                            {formatDateTime(entry.assigned_at)}
                          </TableCell>
                          <TableCell className="text-xs text-slate-500 dark:text-[#8C9BAB] tabular-nums">
                            {entry.relieved_at ? formatDateTime(entry.relieved_at) : "Ongoing"}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600 dark:text-[#B6C2CF] truncate max-w-[140px]">
                            {entry.assigned_by_name || "System"}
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
          /* ─── FIXED-HEIGHT JIRA GRID TABLE (ACTIVE PERSONNEL / ARCHIVED) ─── */
          <div className="h-[calc(100vh-17.5rem)] min-h-[380px] bg-white dark:bg-[#1D2125] rounded-lg border border-slate-200 dark:border-[#2C333A] flex flex-col overflow-hidden relative shadow-xs animate-in fade-in duration-200">
            <div className="flex-1 min-h-0 overflow-auto jira-table-scroll">
              <UserTable
                users={users}
                loading={loading}
                centers={centers}
                pagination={pagination}
                fetchUsers={fetchUsers}
                isArchivedTab={isArchivedTab}
                canEdit={canEdit}
                canDelete={canDelete}
                canRestore={canRestore}
                canAssign={canAssign}
                setEditingUser={setEditingUser}
                triggerDeleteUser={triggerDeleteUser}
                triggerRestoreUser={triggerRestoreUser}
                triggerAssignCenter={triggerAssignCenter}
                assigningUserId={assigningUserId}
                formatPhone={formatPhone}
                getRoleBadge={getRoleBadge}
                getRoleLabel={getRoleLabel}
                selectedUsers={selectedUsers}
                setSelectedUsers={setSelectedUsers}
                viewingUser={viewingUserFresh}
                onView={(user) => setViewingUser(user)}
              />
            </div>

            {selectedUsers.length > 0 && (
              <BulkActionBar
                selectedCount={selectedUsers.length}
                totalCount={users.length}
                onSelectAll={() => setSelectedUsers(users.map((u) => u.user_id))}
                onClear={() => setSelectedUsers([])}
                actions={bulkActions}
              />
            )}

            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalEntries={totalEntries}
              perPage={perPage}
              onPageChange={(page) => fetchUsers(page, search)}
              onRefresh={() => fetchUsers(currentPage, search)}
              isRefreshing={loading}
              onCreate={isSuperAdminUser && !isArchivedTab ? () => setShowCreateModal(true) : undefined}
              createLabel="Add Personnel"
            />
          </div>
        )}
      </div>

      {/* ─── View & Update Details Inline Side Panel ─── */}
      <UserDetailsDrawer
        user={viewingUserFresh}
        centers={centers}
        onClose={() => setViewingUser(null)}
        canEdit={canEdit}
        canDelete={canDelete}
        canRestore={canRestore}
        canAssign={canAssign}
        onEdit={(user) => setEditingUser(user)}
        onDelete={(id) => {
          setViewingUser(null);
          triggerDeleteUser(id);
        }}
        onRestore={(id) => {
          setViewingUser(null);
          triggerRestoreUser(id);
        }}
        triggerAssignCenter={triggerAssignCenter}
        assigningUserId={assigningUserId}
        assignConfirmOpen={assignConfirmState.isOpen}
        getRoleLabel={getRoleLabel}
        formatPhone={formatPhone}
      />

      {/* ─── Create Personnel Pop-up Form ─── */}
      <UserForm
        isOpen={showCreateModal}
        isEditMode={false}
        onClose={() => setShowCreateModal(false)}
        formData={newUser}
        setFormData={setNewUser}
        roleOptions={roleOptions}
        isSuperAdminUser={isSuperAdminUser}
        centers={centers}
        onConfirm={triggerCreateUser}
      />

      {/* ─── Edit Personnel Pop-up Form ─── */}
      <UserForm
        isOpen={!!editingUser}
        isEditMode={true}
        onClose={() => setEditingUser(null)}
        formData={editingUser || {}}
        setFormData={setEditingUser}
        roleOptions={roleOptions}
        isSuperAdminUser={isSuperAdminUser}
        centers={centers}
        onConfirm={triggerUpdateUser}
      />

      {/* ─── Archive Confirmation ─── */}
      <AlertConfirmModal
        isOpen={deleteConfirmState.isOpen}
        title="Archive Personnel Account"
        subtitle="Revoke access while preserving audit history"
        message={
          <>
            Are you sure you want to archive{" "}
            <span className="font-black text-slate-900 dark:text-white">
              {deletingUserName || "this personnel"}
            </span>
            &apos;s account? They will be logged out immediately and unassigned from any evacuation center, while all historical records remain intact. You can restore this account anytime from the <strong>Archived</strong> tab.
          </>
        }
        confirmText="Archive Account"
        cancelText="Cancel"
        type="warning"
        isLoading={deleteConfirmState.isLoading}
        onConfirm={handleDeleteUser}
        onClose={() => setDeleteConfirmState({ isOpen: false, userId: null, isLoading: false })}
      />

      {/* ─── Restore Confirmation ─── */}
      <AlertConfirmModal
        isOpen={restoreConfirmState.isOpen}
        title="Restore Personnel Account"
        subtitle="Re-activate archived account"
        message={
          <>
            Are you sure you want to restore{" "}
            <span className="font-black text-slate-900 dark:text-white">
              {restoringUserName || "this personnel"}
            </span>
            &apos;s account? They will regain system login access and appear under <strong>Active Personnel</strong>.
          </>
        }
        confirmText="Restore Account"
        cancelText="Cancel"
        type="success"
        isLoading={restoreConfirmState.isLoading}
        onConfirm={handleRestoreUser}
        onClose={() => setRestoreConfirmState({ isOpen: false, userId: null, isLoading: false })}
      />

      {/* ─── Create Confirmation ─── */}
      <AlertConfirmModal
        isOpen={createConfirmState.isOpen}
        title="Register Personnel"
        subtitle="Confirm new personnel registration"
        message={
          <>
            Are you sure you want to register{" "}
            <span className="font-black text-slate-900 dark:text-white">
              {newUser.first_name} {newUser.last_name}
            </span>{" "}
            as{" "}
            <span className="font-black text-blue-600 dark:text-blue-400">
              {getRoleLabel(newUser.role)}
            </span>
            {newUserCenter && newUser.role !== "super_admin" ? (
              <>
                {" "}and assign to{" "}
                <span className="font-black text-emerald-600 dark:text-emerald-400">
                  {newUserCenter.name}
                </span>
              </>
            ) : null}
            ?
          </>
        }
        confirmText="Register Personnel"
        cancelText="Cancel"
        type="success"
        isLoading={createConfirmState.isLoading}
        onConfirm={handleCreateUser}
        onClose={() => setCreateConfirmState({ isOpen: false, isLoading: false })}
      />

      {/* ─── Update Confirmation ─── */}
      <AlertConfirmModal
        isOpen={updateConfirmState.isOpen}
        title="Apply Personnel Changes"
        subtitle="Confirm updates to personnel profile"
        message={
          <>
            Are you sure you want to apply these changes to{" "}
            <span className="font-black text-slate-900 dark:text-white">
              {editingUser?.first_name} {editingUser?.last_name}
            </span>
            {editingUserCenter && editingUser?.role !== "super_admin" ? (
              <>
                {" "}(assigned to{" "}
                <span className="font-black text-blue-600 dark:text-blue-400">
                  {editingUserCenter.name}
                </span>
                )
              </>
            ) : null}
            ?
          </>
        }
        confirmText="Apply Changes"
        cancelText="Cancel"
        type="info"
        isLoading={updateConfirmState.isLoading}
        onConfirm={handleUpdateUser}
        onClose={() => setUpdateConfirmState({ isOpen: false, isLoading: false })}
      />

      {/* ─── Assign Center Confirmation ─── */}
      <AlertConfirmModal
        isOpen={assignConfirmState.isOpen}
        title={assigningCenterName ? "Assign Evacuation Center" : "Unassign Evacuation Center"}
        subtitle={
          assigningCenterName
            ? "Confirm station assignment for this personnel"
            : "Remove current station assignment"
        }
        message={
          assigningCenterName ? (
            <>
              Are you sure you want to assign{" "}
              <span className="font-black text-slate-900 dark:text-white">
                {assigningUserName}
              </span>{" "}
              to{" "}
              <span className="font-black text-blue-600 dark:text-blue-400">
                {assigningCenterName}
              </span>
              ?
            </>
          ) : (
            <>
              Are you sure you want to unassign{" "}
              <span className="font-black text-slate-900 dark:text-white">
                {assigningUserName}
              </span>{" "}
              from their current evacuation center?
            </>
          )
        }
        confirmText={assigningCenterName ? "Confirm Assignment" : "Unassign Station"}
        cancelText="Cancel"
        type="info"
        isLoading={assignConfirmState.isLoading}
        onConfirm={handleAssignCenter}
        onClose={() =>
          setAssignConfirmState({ isOpen: false, userId: null, centerId: null, isLoading: false })
        }
      >
        <div className="grid grid-cols-1 gap-2.5 pt-1">
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#141b29] border border-slate-200/80 dark:border-[#1e2a3d]">
            <div className="flex items-center gap-2 min-w-0">
              <User size={14} className="text-slate-400 flex-shrink-0" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Personnel
              </span>
            </div>
            <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate ml-2">
              {assigningUserName}
            </span>
          </div>

          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-800/40">
            <div className="flex items-center gap-2 min-w-0">
              <MapPin size={14} className="text-blue-500 flex-shrink-0" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Evacuation Center
              </span>
            </div>
            <span className="text-xs font-extrabold text-blue-700 dark:text-blue-300 truncate ml-2">
              {assigningCenterName || "Unassigned"}
            </span>
          </div>
        </div>
      </AlertConfirmModal>
    </div>
  );
};

export default UserManagement;
