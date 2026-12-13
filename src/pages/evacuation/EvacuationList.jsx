import { useEffect, useState, useRef, useMemo } from "react";
import {
  Home, Users, Search, Plus, RefreshCw,
  DoorOpen, AlertCircle, LayoutGrid, List as ListIcon, Map as MapIcon,
  Globe, History, SlidersHorizontal, Calendar, ChevronDown, X
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import { getCenters }          from "../../api/evacuation/getCenters";
import { toggleCenterStatus }  from "../../api/evacuation/deleteCenter";
import { createCenter }        from "../../api/evacuation/createCenter";
import { updateCenter }        from "../../api/evacuation/updateCenter";
import { getEvents }           from "../../api/events/getEvents";
import { can, getAssignedCenterId } from "../../utils/roles";

import CenterForm, { CENTER_FORM_DRAFT_KEY } from "../../components/evacuation/CenterForm";
import { removeSavedDraft } from "../../hooks/useAutoSaveForm";
import AssignPersonnelModal from "../../components/evacuation/AssignPersonnelModal";
import AlertConfirmModal from "../../components/AlertConfirmModal";
import { useAlert } from "../../context/AlertContext";

import { Table, TableHeader, TableRow, TableHead, TableCell, RowMenu } from "../../ui/Table";
import WorkspaceTabs from "../../components/ui/WorkspaceTabs";
import WorkspaceSummaryView from "../../components/ui/WorkspaceSummaryView";
import EventLogView from "../../components/ui/EventLogView";
import EvacuationCenterCard from "../../components/evacuation/EvacuationCenterCard";
import EvacuationCenterMap from "../../components/evacuation/EvacuationCenterMap";
import CenterDetailsDrawer from "../../components/evacuation/CenterDetailsDrawer";

export default function EvacuationList() {
  const navigate = useNavigate();
  const [centers, setCenters]                 = useState([]);
  const [events, setEvents]                   = useState([]);
  const [loading, setLoading]                 = useState(true);
  const [eventsLoading, setEventsLoading]     = useState(true);
  const [search, setSearch]                   = useState("");
  const [viewMode, setViewMode]               = useState(() => localStorage.getItem("ec_view_mode") || "split");
  const [selectedEventId, setSelectedEventId] = useState("all");
  const [eventFilterOpen, setEventFilterOpen] = useState(false);
  const [focusedCenterId, setFocusedCenterId] = useState(null);
  const [mobileTab, setMobileTab]             = useState("list"); // 'list' | 'map'
  const [modalOpen, setModalOpen]             = useState(false);
  const [assigningCenter, setAssigningCenter] = useState(null);
  const [statusConfirmState, setStatusConfirmState] = useState({ isOpen: false, center: null, targetStatus: null, isLoading: false });
  const [saveConfirmState, setSaveConfirmState]     = useState({ isOpen: false, formData: null, isLoading: false });
  const [selected, setSelected]               = useState(null);
  const [viewingCenterId, setViewingCenterId] = useState(null);
  const [viewingEventContext, setViewingEventContext] = useState(null);
  const eventFilterRef = useRef(null);
  const { showAlert } = useAlert();

  // Derive live center object for the side drawer so updates stay in sync immediately
  const viewingCenter = useMemo(() => {
    if (!viewingCenterId) return null;
    return centers.find((c) => String(c.evacuation_center_id) === String(viewingCenterId)) || null;
  }, [centers, viewingCenterId]);

  const openCenterDrawer = (centerOrId, eventCtx = null) => {
    const id = typeof centerOrId === "object" ? centerOrId?.evacuation_center_id : centerOrId;
    if (!id) return;
    setViewingCenterId(String(id));
    setViewingEventContext(eventCtx);
  };

  const closeCenterDrawer = () => {
    setViewingCenterId(null);
    setViewingEventContext(null);
  };

  const canCreate = can('centers:manage');
  const canEdit   = can('centers:manage');
  const canDelete = can('centers:manage');

  useEffect(() => {
    localStorage.setItem("ec_view_mode", viewMode);
  }, [viewMode]);

  useEffect(() => {
    const handler = (e) => {
      if (eventFilterRef.current && !eventFilterRef.current.contains(e.target)) {
        setEventFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    fetchCenters();
    fetchEvents();
  }, []);

  const fetchCenters = async () => {
    setLoading(true);
    try {
      const res = await getCenters();
      setCenters(Array.isArray(res) ? res : (res?.data ?? []));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchEvents = async () => {
    setEventsLoading(true);
    try {
      const res = await getEvents();
      const list = Array.isArray(res) ? res : (res?.data ?? []);
      setEvents(list);
    } catch (err) {
      console.error(err);
    } finally {
      setEventsLoading(false);
    }
  };

  const triggerSubmit = (form) => {
    setSaveConfirmState({ isOpen: true, formData: form, isLoading: false });
  };

  const handleConfirmSubmit = async () => {
    const { formData } = saveConfirmState;
    if (!formData) return;

    setSaveConfirmState(prev => ({ ...prev, isLoading: true }));
    try {
      if (selected) {
        await updateCenter(selected.evacuation_center_id, formData);
        showAlert("Evacuation Center updated successfully!", "Success", "success");
      } else {
        await createCenter(formData);
        removeSavedDraft(CENTER_FORM_DRAFT_KEY);
        showAlert("Evacuation Center created successfully!", "Success", "success");
      }
      setModalOpen(false);
      setSelected(null);
      setSaveConfirmState({ isOpen: false, formData: null, isLoading: false });
      fetchCenters();
    } catch (err) {
      showAlert(err.response?.data?.message || "Failed to save evacuation center.", "Error", "danger");
      setSaveConfirmState(prev => ({ ...prev, isLoading: false }));
    }
  };

  const triggerToggleStatus = (center) => {
    if (!center) return;
    const isCurrentlyDisabled = String(center.status || "active").toLowerCase() === "inactive";
    const nextStatus = isCurrentlyDisabled ? "active" : "inactive";
    const activeOccupants = Number(center.current_occupancy) || 0;
    const activeHouseholds = Number(center.household_count) || 0;

    if (nextStatus === "inactive" && (activeOccupants > 0 || activeHouseholds > 0)) {
      showAlert(
        `Cannot disable ${center.name} while there are active evacuations (${activeHouseholds} household(s), ${activeOccupants} evacuee(s) currently admitted).`,
        "Active Evacuations Present",
        "warning"
      );
      return;
    }

    setStatusConfirmState({
      isOpen: true,
      center,
      targetStatus: nextStatus,
      isLoading: false,
    });
  };

  const handleConfirmToggleStatus = async () => {
    const { center, targetStatus } = statusConfirmState;
    if (!center) return;

    setStatusConfirmState((prev) => ({ ...prev, isLoading: true }));
    try {
      const res = await toggleCenterStatus(center.evacuation_center_id, targetStatus);
      const updated = res?.data;
      setCenters((prev) =>
        prev.map((c) =>
          String(c.evacuation_center_id) === String(center.evacuation_center_id)
            ? { ...c, ...(updated || {}), status: targetStatus }
            : c
        )
      );
      showAlert(
        res?.message || `Evacuation Center ${targetStatus === "inactive" ? "disabled" : "enabled"} successfully!`,
        "Success",
        "success"
      );
      setStatusConfirmState({ isOpen: false, center: null, targetStatus: null, isLoading: false });
      fetchCenters();
    } catch (err) {
      showAlert(
        err.response?.data?.message || "Failed to update evacuation center status.",
        "Action Not Allowed",
        "warning"
      );
      setStatusConfirmState((prev) => ({ ...prev, isLoading: false }));
    }
  };

  const assignedCenterId = getAssignedCenterId();

  const queryTerm = search.toLowerCase();
  const filteredCenters = centers.filter((c) => {
    const addrStr = (c.osm_address || "").toLowerCase();
    return `${c.name} ${addrStr}`.toLowerCase().includes(queryTerm);
  });

  // Flatten recorded evacuation centers per disaster event for the Event Log view
  const eventRecordedCenterItems = useMemo(() => {
    const rows = [];
    events.forEach((evt) => {
      const recorded = Array.isArray(evt.recorded_centers) ? evt.recorded_centers : [];
      recorded.forEach((rc) => {
        if (queryTerm) {
          const hay = `${rc.name || ""} ${rc.osm_address || ""} ${evt.name || ""}`.toLowerCase();
          if (!hay.includes(queryTerm)) return;
        }
        rows.push({
          ...rc,
          event_id: evt.event_id,
          created_at: rc.last_activity_at || evt.started_at,
        });
      });
    });
    return rows;
  }, [events, queryTerm]);

  const sortedEvents = useMemo(() => {
    return [...events].sort((a, b) => {
      const aAct = !a.ended_at ? 1 : 0;
      const bAct = !b.ended_at ? 1 : 0;
      if (aAct !== bAct) return bAct - aAct;
      return new Date(b.started_at || 0).getTime() - new Date(a.started_at || 0).getTime();
    });
  }, [events]);

  const selectedEventObj = useMemo(() => {
    if (selectedEventId === "all") return null;
    return events.find((e) => String(e.event_id) === String(selectedEventId)) || null;
  }, [events, selectedEventId]);

  const formatDateTime = (iso) => {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  };

  // Summary Tab analytics payload (adapts to "All Events" live centers OR specific selected event's recorded centers)
  const summaryData = useMemo(() => {
    const isEventScoped = Boolean(selectedEventObj);
    const sourceList = isEventScoped
      ? (selectedEventObj.recorded_centers || []).map((rc) => ({
          evacuation_center_id: rc.evacuation_center_id,
          name: rc.name,
          osm_address: rc.osm_address,
          capacity: Number(rc.capacity) || 0,
          current_occupancy: Number(rc.evacuees_count) || 0,
          household_count: Number(rc.households_count) || 0,
          status: rc.status || "active",
          last_activity_at: rc.last_activity_at,
        }))
      : centers.map((c) => ({
          evacuation_center_id: c.evacuation_center_id,
          name: c.name,
          osm_address: c.osm_address,
          capacity: Number(c.capacity) || 0,
          current_occupancy: Number(c.current_occupancy) || 0,
          household_count: Number(c.household_count) || 0,
          status: c.status || "active",
          last_activity_at: c.updated_at,
        }));

    const totalShelters = sourceList.length;
    const activeShelters = sourceList.filter((c) => String(c.status).toLowerCase() !== "inactive").length;
    const totalOccupants = sourceList.reduce((sum, c) => sum + c.current_occupancy, 0);
    const totalCapacity = sourceList.reduce((sum, c) => sum + c.capacity, 0);
    const totalFamilies = sourceList.reduce((sum, c) => sum + c.household_count, 0);

    let accepting = 0;
    let nearFull = 0;
    let full = 0;
    let disabled = 0;

    sourceList.forEach((c) => {
      if (String(c.status).toLowerCase() === "inactive") {
        disabled += 1;
        return;
      }
      const pct = c.capacity > 0 ? (c.current_occupancy / c.capacity) * 100 : 0;
      if (pct >= 90) full += 1;
      else if (pct >= 70) nearFull += 1;
      else accepting += 1;
    });

    const palette = ["#579DFF", "#4BCE97", "#9F8FEF", "#F5CD47", "#F87168", "#6CC3E0"];
    const capacityRows = [...sourceList]
      .sort((a, b) => b.capacity - a.capacity)
      .map((c, i) => ({
        label: c.name,
        count: c.capacity,
        color: palette[i % palette.length],
      }));

    const occupancyRows = [...sourceList]
      .sort((a, b) => b.current_occupancy - a.current_occupancy)
      .map((c, i) => ({
        label: c.name,
        count: c.current_occupancy,
        color: palette[(i + 1) % palette.length],
      }));

    const recentItems = sourceList.slice(0, 6).map((c) => {
      const isDisabled = String(c.status).toLowerCase() === "inactive";
      const pct = c.capacity > 0 ? Math.min(100, Math.round((c.current_occupancy / c.capacity) * 100)) : 0;
      const statusLabel = isDisabled ? "Disabled" : pct >= 90 ? "Full" : pct >= 70 ? "Near Full" : "Accepting";
      const statusClass = isDisabled
        ? "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
        : pct >= 90
        ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800"
        : pct >= 70
        ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800"
        : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800";

      return {
        id: c.evacuation_center_id,
        code: c.evacuation_center_id,
        title: c.name,
        subtitle: `${c.current_occupancy} / ${c.capacity} evacuees · ${c.household_count} ${c.household_count === 1 ? "family" : "families"}`,
        statusLabel,
        statusClass,
        timeAgo: `${pct}%`,
        raw: c,
      };
    });

    return {
      isEventScoped,
      totalShelters,
      metrics: [
        {
          key: "shelters",
          value: isEventScoped ? totalShelters : activeShelters,
          label: isEventScoped ? "centers used" : "active shelters",
          sublabel: isEventScoped ? `during ${selectedEventObj.name}` : `of ${totalShelters} total registered`,
          iconType: "completed",
        },
        {
          key: "occupants",
          value: totalOccupants,
          label: "evacuees",
          sublabel: isEventScoped ? "recorded during event" : "currently sheltered",
          iconType: "updated",
        },
        {
          key: "capacity",
          value: totalCapacity.toLocaleString(),
          label: "capacity",
          sublabel: isEventScoped ? "across utilized centers" : "total shelter capacity",
          iconType: "created",
        },
        {
          key: "families",
          value: totalFamilies,
          label: totalFamilies === 1 ? "family" : "families",
          sublabel: isEventScoped ? "households admitted" : "currently evacuated",
          iconType: "pending",
        },
      ],
      statusSeries: [
        { name: "Accepting (< 70%)", value: accepting, color: "#4BCE97" },
        { name: "Near Capacity (70–89%)", value: nearFull, color: "#F5CD47" },
        { name: "Full (≥ 90%)", value: full, color: "#F87168" },
        { name: "Disabled", value: disabled, color: "#8C9BAB" },
      ],
      capacityRows,
      occupancyRows,
      recentItems,
    };
  }, [centers, selectedEventObj]);

  return (
    <div className="flex items-start font-sans text-left relative">
      {/* ─── Left Column: Main Content (shifts left when inline details drawer is open) ─── */}
      <div
        className={`flex-1 min-w-0 p-4 sm:p-5 space-y-4 transition-all duration-300 ${
          viewingCenter ? "max-w-none" : "max-w-6xl mx-auto"
        }`}
      >
      {/* ─── Top Header Card with Jira Underline Workspace Tabs (matching Resource Requests) ─── */}
      <div className="bg-white dark:bg-[#1D2125] rounded-lg border border-slate-200 dark:border-[#2C333A] px-5 pt-4 pb-3.5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Title & Subtitle */}
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-[#DEE4EA] tracking-tight">
                Evacuation Centers
              </h1>
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 dark:bg-[#1C2B41] text-blue-700 dark:text-[#579DFF]">
                {centers.length} Shelters
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8C9BAB] font-medium">
              Real-time shelter capacity, occupancy monitoring, and evacuation unit management
            </p>
          </div>

          {/* Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            {canCreate && (
              <button
                type="button"
                onClick={() => { setSelected(null); setModalOpen(true); }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all active:scale-[0.98] cursor-pointer"
              >
                <Plus size={14} />
                <span>Add Center</span>
              </button>
            )}
          </div>
        </div>

        {/* ─── Jira-Style Underline View Tabs ─── */}
        <WorkspaceTabs
          className="mt-3 -mx-5 px-5"
          activeKey={viewMode}
          onChange={setViewMode}
          tabs={[
            { key: "summary", label: "Summary", icon: Globe },
            { key: "split", label: "Map & List", icon: LayoutGrid },
            { key: "table", label: "List", icon: ListIcon },
            { key: "event_log", label: "Event Log", icon: History },
          ]}
        />

        {/* ─── Contextual Filter Toolbar ─── */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {/* Search Input (Map & List, List, and Event Log — hidden in Summary) */}
          {viewMode !== "summary" && (
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  viewMode === "event_log"
                    ? "Search centers or events..."
                    : "Search shelters by name or street..."
                }
                className="h-8 pl-8 pr-8 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500 w-52 sm:w-64 transition-all"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          )}

            {/* Filter By Event Dropdown (Summary view) */}
            {viewMode === "summary" && (
              <div className="relative" ref={eventFilterRef}>
                <button
                  type="button"
                  onClick={() => setEventFilterOpen((prev) => !prev)}
                  className={`h-8 inline-flex items-center gap-1.5 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                    selectedEventId !== "all"
                      ? "border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400"
                      : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                  }`}
                >
                  <SlidersHorizontal size={13} />
                  <span className="max-w-[160px] truncate">
                    {selectedEventObj ? selectedEventObj.name : "Filter"}
                  </span>
                  {selectedEventId !== "all" && (
                    <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[9px] font-black flex items-center justify-center shrink-0">
                      1
                    </span>
                  )}
                  <ChevronDown size={12} className={`transition-transform shrink-0 ${eventFilterOpen ? "rotate-180" : ""}`} />
                </button>

                {eventFilterOpen && (
                  <div className="absolute top-full left-0 mt-1.5 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 p-2 animate-in fade-in zoom-in-95 duration-150 max-h-72 overflow-y-auto jira-table-scroll">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-2 py-1 mb-1">
                      By Event
                    </p>
                    <button
                      type="button"
                      onClick={() => { setSelectedEventId("all"); setEventFilterOpen(false); }}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-all text-left cursor-pointer ${
                        selectedEventId === "all"
                          ? "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-black"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      <Calendar size={12} className="text-slate-400 shrink-0" />
                      <span>All Shelters (Live)</span>
                      {selectedEventId === "all" && <span className="ml-auto text-blue-500">✓</span>}
                    </button>
                    {sortedEvents.map((evt) => {
                      const isSelected = String(selectedEventId) === String(evt.event_id);
                      const recordedCount = evt.recorded_centers?.length || 0;
                      return (
                        <button
                          key={evt.event_id}
                          type="button"
                          onClick={() => { setSelectedEventId(String(evt.event_id)); setEventFilterOpen(false); }}
                          className={`w-full flex items-center gap-2 px-3 py-2 text-xs rounded-lg transition-all text-left cursor-pointer ${
                            isSelected
                              ? "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold"
                              : "hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${!evt.ended_at ? "bg-emerald-500" : "bg-slate-400"}`} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate leading-tight">{evt.name}</p>
                            <p className="text-[10px] text-slate-400 truncate mt-0.5">
                              {formatDateTime(evt.started_at)} · {recordedCount} {recordedCount === 1 ? "center" : "centers"}
                            </p>
                          </div>
                          {isSelected && <span className="ml-auto text-blue-500 shrink-0">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Clear Filters */}
            {((viewMode === "summary" && selectedEventId !== "all") || (viewMode !== "summary" && search)) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedEventId("all");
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

      {/* ─── MAIN VIEW AREA (SUMMARY / MAP & LIST / LIST / EVENT LOG) ─── */}
      {viewMode === "summary" ? (
        <div className="animate-in fade-in duration-200">
          <WorkspaceSummaryView
            loading={loading || eventsLoading}
            totalCount={summaryData.totalShelters}
            totalLabel={summaryData.isEventScoped ? "Recorded centers" : "Total shelters"}
            metrics={summaryData.metrics}
            statusSeries={summaryData.statusSeries}
            breakdownTitle={summaryData.isEventScoped ? "Evacuees recorded by center" : "Shelter capacity by center"}
            breakdownSubtitle={
              summaryData.isEventScoped
                ? `Total evacuees sheltered per center during ${selectedEventObj?.name}`
                : "Maximum registered bed capacity per evacuation center"
            }
            breakdownRows={summaryData.isEventScoped ? summaryData.occupancyRows : summaryData.capacityRows}
            secondaryBreakdownTitle={summaryData.isEventScoped ? "Capacity of utilized centers" : "Current occupancy by center"}
            secondaryBreakdownSubtitle={
              summaryData.isEventScoped
                ? "Registered capacity of centers with records in this event"
                : "Live evacuee headcount per center"
            }
            secondaryBreakdownRows={summaryData.isEventScoped ? summaryData.capacityRows : summaryData.occupancyRows}
            recentItems={summaryData.recentItems}
            onViewAll={() => setViewMode("table")}
            onSelectItem={(c) => openCenterDrawer(c.evacuation_center_id)}
          />
        </div>
      ) : viewMode === "split" ? (
        /* ─── TWO-COLUMN SPLIT VIEW (LIST + INTERACTIVE MAP) ─── */
        <div className="rounded-lg border border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125] overflow-hidden shadow-xs animate-in fade-in duration-200">
          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[600px]">
            {/* Mobile Tab Switcher (< lg screens) */}
            <div className="lg:hidden col-span-1 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex">
              <button
                type="button"
                onClick={() => setMobileTab("list")}
                className={`flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                  mobileTab === "list"
                    ? "border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20"
                    : "border-transparent text-slate-500 dark:text-slate-400"
                }`}
              >
                <LayoutGrid size={13} />
                <span>Shelters ({filteredCenters.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab("map")}
                className={`flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                  mobileTab === "map"
                    ? "border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20"
                    : "border-transparent text-slate-500 dark:text-slate-400"
                }`}
              >
                <MapIcon size={13} />
                <span>Interactive Map</span>
              </button>
            </div>

            {/* LEFT COLUMN: Scrollable Cards */}
            <div
              className={`lg:col-span-5 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-[#2C333A] bg-slate-50/40 dark:bg-[#1D2125] ${
                mobileTab === "map" ? "hidden lg:flex" : "flex"
              }`}
            >
              <div className="flex-1 overflow-y-auto max-h-[600px] p-3 space-y-3 jira-table-scroll">
                {loading ? (
                  [...Array(4)].map((_, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-slate-200/80 dark:border-[#2C333A] p-4 bg-white dark:bg-[#22272B] animate-pulse space-y-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
                        <div className="space-y-1 flex-1">
                          <div className="w-32 h-3 bg-slate-200 dark:bg-slate-800 rounded" />
                          <div className="w-48 h-2.5 bg-slate-100 dark:bg-slate-800 rounded" />
                        </div>
                      </div>
                      <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full" />
                    </div>
                  ))
                ) : filteredCenters.length === 0 ? (
                  <div className="py-16 text-center space-y-2">
                    <AlertCircle size={28} className="mx-auto text-slate-300 dark:text-slate-600" />
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      No shelters match your search.
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Try adjusting the search query above.
                    </p>
                  </div>
                ) : (
                  filteredCenters.map((center) => {
                    const isAssigned =
                      assignedCenterId &&
                      String(center.evacuation_center_id) === String(assignedCenterId);
                    const isFocused =
                      String(center.evacuation_center_id) === String(focusedCenterId);

                    return (
                      <EvacuationCenterCard
                        key={center.evacuation_center_id}
                        center={center}
                        isAssigned={isAssigned}
                        isFocused={isFocused}
                        isSelected={String(viewingCenterId) === String(center.evacuation_center_id)}
                        onFocus={(id) => setFocusedCenterId(id)}
                        onSelect={(c) => openCenterDrawer(c)}
                        onNavigate={(id) => navigate(`/evacuation-centers/${id}`)}
                        canEdit={canEdit}
                        canDelete={canDelete}
                        onEdit={(c) => {
                          setSelected(c);
                          setModalOpen(true);
                        }}
                        onToggleStatus={(c) => triggerToggleStatus(c)}
                        onAssignPersonnel={(c) => setAssigningCenter(c)}
                      />
                    );
                  })
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: Interactive Leaflet Map */}
            <div
              className={`lg:col-span-7 h-[540px] lg:h-auto min-h-[540px] p-3 bg-slate-50/20 dark:bg-[#161A1D] ${
                mobileTab === "list" ? "hidden lg:block" : "block"
              }`}
            >
              <EvacuationCenterMap
                centers={filteredCenters}
                focusedCenterId={focusedCenterId}
                assignedCenterId={assignedCenterId}
                onSelectCenter={(id) => setFocusedCenterId(id)}
                className="h-full min-h-[520px]"
              />
            </div>
          </div>
        </div>
      ) : viewMode === "event_log" ? (
        /* ─── EVENT LOG VIEW: WHICH EVACUATION CENTERS HAVE RECORDS PER EVENT ─── */
        <div className="animate-in fade-in duration-200">
          <EventLogView
            events={events}
            items={eventRecordedCenterItems}
            loading={eventsLoading}
            singularLabel="center with records"
            pluralLabel="centers with records"
            heightClass="h-[calc(100vh-17.5rem)] min-h-[380px]"
            getStatusCounters={(groupItems) => {
              const centerCount = groupItems.length;
              const hhCount = groupItems.reduce((sum, r) => sum + (Number(r.households_count) || 0), 0);
              const evacCount = groupItems.reduce((sum, r) => sum + (Number(r.evacuees_count) || 0), 0);
              return [
                { label: "Centers with Records", count: centerCount, tone: "neutral" },
                { label: "Households Admitted", count: hhCount, tone: "blue" },
                { label: "Total Evacuees", count: evacCount, tone: "green" },
              ];
            }}
            renderTable={(groupItems, group) => (
              <Table>
                <TableHeader>
                  <tr>
                    <TableHead>Evacuation Center</TableHead>
                    <TableHead className="w-40 text-center">Utilization</TableHead>
                    <TableHead className="w-28 text-center">Evacuees</TableHead>
                    <TableHead className="w-28 text-center">Households</TableHead>
                    <TableHead className="w-24 text-center">Records</TableHead>
                    <TableHead className="w-32 text-right">Last Activity</TableHead>
                    <TableHead className="w-28 text-right">Actions</TableHead>
                  </tr>
                </TableHeader>
                <tbody>
                  {groupItems.map((rc) => {
                    const evacuees = Number(rc.evacuees_count) || 0;
                    const cap = Number(rc.capacity) || 0;
                    const pct = cap > 0 ? Math.min(100, Math.round((evacuees / cap) * 100)) : 0;
                    const isDisabled = String(rc.status || "active").toLowerCase() === "inactive";
                    const isRowSelected = String(viewingCenterId) === String(rc.evacuation_center_id);

                    return (
                      <TableRow
                        key={`${rc.event_id}-${rc.evacuation_center_id}`}
                        isSelected={isRowSelected}
                        onClick={() =>
                          openCenterDrawer(rc.evacuation_center_id, {
                            eventName: group?.name || "Disaster Event",
                            evacuees_count: rc.evacuees_count,
                            households_count: rc.households_count,
                            records_count: rc.records_count,
                          })
                        }
                        className="cursor-pointer group"
                      >
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-md bg-blue-50 dark:bg-[#1C2B41] text-blue-600 dark:text-[#579DFF] flex items-center justify-center shrink-0">
                              <Home size={13} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-[#DEE4EA] truncate group-hover:text-blue-600 dark:group-hover:text-[#579DFF] transition-colors">
                                {rc.name}
                              </p>
                              <p className="text-[10px] text-slate-400 dark:text-[#8C9BAB] truncate max-w-[260px]">
                                {rc.osm_address || rc.evacuation_center_id}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="space-y-1 max-w-[120px] mx-auto">
                            <div className="flex justify-between text-[10px] font-bold text-slate-500 dark:text-[#8C9BAB] tabular-nums">
                              <span>{pct}%</span>
                              <span>{evacuees}/{cap}</span>
                            </div>
                            <div className="h-1.5 w-full bg-slate-100 dark:bg-[#282E33] rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  pct >= 90 ? "bg-rose-500" : pct >= 70 ? "bg-amber-500" : "bg-emerald-500"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-center font-bold text-slate-900 dark:text-[#DEE4EA] tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Users size={12} className="text-blue-500" />
                            {evacuees}
                          </span>
                        </TableCell>
                        <TableCell className="text-center font-bold text-slate-900 dark:text-[#DEE4EA] tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <DoorOpen size={12} className="text-indigo-500" />
                            {rc.households_count ?? 0}
                          </span>
                        </TableCell>
                        <TableCell className="text-center text-xs font-semibold text-slate-600 dark:text-[#B6C2CF] tabular-nums">
                          {rc.records_count ?? 0}
                        </TableCell>
                        <TableCell className="text-right text-xs text-slate-500 dark:text-[#8C9BAB] tabular-nums">
                          {formatDateTime(rc.last_activity_at)}
                        </TableCell>
                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            disabled={isDisabled}
                            onClick={() => navigate(`/evacuation-centers/${rc.evacuation_center_id}`)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-[#1C2B41] dark:hover:bg-[#223550] dark:text-[#579DFF] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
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
        /* ─── FIXED-HEIGHT JIRA GRID LIST VIEW ─── */
        <div className="h-[calc(100vh-17.5rem)] min-h-[380px] bg-white dark:bg-[#1D2125] rounded-lg border border-slate-200 dark:border-[#2C333A] flex flex-col overflow-hidden shadow-xs animate-in fade-in duration-200">
          <div className="flex-1 min-h-0 overflow-auto jira-table-scroll">
            <Table>
              <TableHeader>
                <tr>
                  <TableHead>Evacuation Center</TableHead>
                  <TableHead className="text-center">Occupancy Rate</TableHead>
                  <TableHead className="text-center">Evacuees</TableHead>
                  <TableHead className="text-center">Households</TableHead>
                  <TableHead className="w-32 text-right">Actions</TableHead>
                </tr>
              </TableHeader>
              <tbody>
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <TableRow key={i} className="animate-pulse">
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex-shrink-0" />
                          <div className="space-y-1">
                            <div className="w-36 h-3 bg-slate-200 dark:bg-slate-700 rounded" />
                            <div className="w-24 h-2 bg-slate-100 dark:bg-slate-800 rounded" />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell><div className="w-28 h-2.5 bg-slate-100 dark:bg-slate-800 rounded mx-auto" /></TableCell>
                      <TableCell className="text-center"><div className="w-12 h-3 bg-slate-100 dark:bg-slate-800 rounded mx-auto" /></TableCell>
                      <TableCell className="text-center"><div className="w-8 h-3 bg-slate-100 dark:bg-slate-800 rounded mx-auto" /></TableCell>
                      <TableCell className="text-right"><div className="w-12 h-4 bg-slate-100 dark:bg-slate-800 rounded ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : filteredCenters.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan="5" className="py-14 text-center text-slate-400 text-xs font-medium">
                      No evacuation centers found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredCenters.map((c) => {
                    const current    = Number(c.current_occupancy) || 0;
                    const max        = Number(c.capacity) || 0;
                    const percent    = max ? Math.min(100, (current / max) * 100) : 0;
                    const isAssigned = assignedCenterId && String(c.evacuation_center_id) === String(assignedCenterId);
                    const isDisabled = String(c.status || "active").toLowerCase() === "inactive";
                    const isRowSelected = String(viewingCenterId) === String(c.evacuation_center_id);

                    return (
                      <TableRow
                        key={c.evacuation_center_id}
                        isSelected={isRowSelected}
                        onClick={() => openCenterDrawer(c)}
                        className={
                          isDisabled
                            ? "cursor-pointer opacity-75"
                            : "cursor-pointer group"
                        }
                      >
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <div className={`w-7 h-7 rounded-md flex items-center justify-center border flex-shrink-0 transition-colors ${
                              isAssigned
                                ? "bg-green-600 text-white border-green-600"
                                : "bg-slate-100 dark:bg-[#282E33] text-slate-500 dark:text-[#9FADBC] border-slate-200 dark:border-[#38414A] group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600"
                            }`}>
                              <Home size={14} />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <p className="text-xs font-bold text-slate-900 dark:text-[#DEE4EA] leading-tight group-hover:text-blue-600 dark:group-hover:text-[#579DFF] transition-colors">
                                  {c.name}
                                </p>
                                {isAssigned && (
                                  <span className="px-1.5 py-0.2 text-[8px] font-black uppercase tracking-wider rounded bg-blue-50 dark:bg-[#1C2B41] border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-[#579DFF]">
                                    My Station
                                  </span>
                                )}
                                {isDisabled && (
                                  <span className="px-1.5 py-0.2 text-[8px] font-black uppercase tracking-wider rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                                    Disabled
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-slate-400 dark:text-[#8C9BAB] truncate max-w-[280px] leading-tight">
                                {c.osm_address || "No location address recorded"}
                              </p>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="text-center min-w-[140px]">
                          <div className="space-y-1 max-w-[120px] mx-auto">
                            <div className="flex justify-between text-[10px] font-bold text-slate-500 dark:text-[#8C9BAB]">
                              <span>{Math.round(percent)}%</span>
                              <span>{current}/{max}</span>
                            </div>
                            <div className="h-1.5 w-full bg-slate-100 dark:bg-[#282E33] rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  isDisabled
                                    ? "bg-slate-400"
                                    : percent >= 90
                                    ? "bg-red-500"
                                    : percent >= 70
                                    ? "bg-amber-500"
                                    : "bg-emerald-500"
                                }`}
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Users size={13} className="text-blue-500" />
                            <span className="text-xs font-bold text-slate-800 dark:text-[#DEE4EA]">
                              {current}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            <DoorOpen size={13} className="text-indigo-500" />
                            <span className="text-xs font-bold text-slate-800 dark:text-[#DEE4EA]">
                              {c.household_count ?? 0}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={isDisabled}
                              onClick={() => navigate(`/evacuation-centers/${c.evacuation_center_id}`)}
                              className="inline-flex items-center px-2.5 py-1 rounded text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-[#1C2B41] dark:hover:bg-[#223550] dark:text-[#579DFF] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            >
                              Manage
                            </button>
                            <RowMenu
                              actions={[
                                ...(!isDisabled ? [{ label: "Manage Station", onClick: () => navigate(`/evacuation-centers/${c.evacuation_center_id}`) }] : []),
                                { label: "Quick Details", onClick: () => openCenterDrawer(c) },
                                ...(!isDisabled && canEdit ? [{ label: "Assign Personnel", onClick: () => setAssigningCenter(c) }] : []),
                                ...(canDelete
                                  ? [
                                      {
                                        label: isDisabled ? "Enable Center" : "Disable Center",
                                        danger: !isDisabled,
                                        onClick: () => triggerToggleStatus(c),
                                      },
                                    ]
                                  : []),
                              ]}
                              onEdit={!isDisabled && canEdit ? () => { setSelected(c); setModalOpen(true); } : undefined}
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

          {/* Jira-Style Sticky Footer */}
          <div className="shrink-0 grid grid-cols-3 items-center gap-2 border-t border-slate-200 dark:border-[#2C333A] bg-slate-50/95 dark:bg-[#1D2125] px-4 py-2 text-xs">
            <div className="flex items-center justify-start">
              {canCreate && (
                <button
                  type="button"
                  onClick={() => { setSelected(null); setModalOpen(true); }}
                  className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-[#9FADBC] dark:hover:bg-[#2C333A] dark:hover:text-[#DEE4EA] transition-colors cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Add Center</span>
                </button>
              )}
            </div>
            <div className="flex items-center justify-center gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-[#9FADBC] tabular-nums">
                {filteredCenters.length} of {centers.length}
              </span>
              <button
                type="button"
                onClick={fetchCenters}
                title="Refresh centers"
                aria-label="Refresh centers"
                className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 dark:text-[#8C9BAB] dark:hover:text-[#DEE4EA] dark:hover:bg-[#2C333A] transition-colors cursor-pointer"
              >
                <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              </button>
            </div>
            <div />
          </div>
        </div>
      )}
      </div>

      {/* ─── Inline Side Details Drawer ─── */}
      <CenterDetailsDrawer
        center={viewingCenter}
        eventContext={viewingEventContext}
        isAssigned={Boolean(
          viewingCenter &&
          assignedCenterId &&
          String(viewingCenter.evacuation_center_id) === String(assignedCenterId)
        )}
        onClose={closeCenterDrawer}
        onManage={(id) => navigate(`/evacuation-centers/${id}`)}
        canEdit={canEdit}
        canDelete={canDelete}
        onEdit={(c) => {
          setSelected(c);
          setModalOpen(true);
        }}
        onAssignPersonnel={(c) => setAssigningCenter(c)}
        onToggleStatus={(c) => triggerToggleStatus(c)}
      />

      <CenterForm
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSelected(null);
        }}
        onSubmit={triggerSubmit}
        initialData={selected}
      />

      {assigningCenter && (
        <AssignPersonnelModal
          center={assigningCenter}
          onClose={() => setAssigningCenter(null)}
          onSaved={fetchCenters}
        />
      )}
      <AlertConfirmModal
        isOpen={statusConfirmState.isOpen}
        title={statusConfirmState.targetStatus === "inactive" ? "Disable Evacuation Center" : "Enable Evacuation Center"}
        message={
          statusConfirmState.targetStatus === "inactive"
            ? `Are you sure you want to disable ${statusConfirmState.center?.name || "this evacuation center"}? It will remain in the system for historical and logging purposes, but cannot admit evacuees while disabled.`
            : `Are you sure you want to enable ${statusConfirmState.center?.name || "this evacuation center"} and mark it active for evacuation operations?`
        }
        confirmText={statusConfirmState.targetStatus === "inactive" ? "Disable Center" : "Enable Center"}
        cancelText="Cancel"
        type={statusConfirmState.targetStatus === "inactive" ? "warning" : "success"}
        isLoading={statusConfirmState.isLoading}
        onConfirm={handleConfirmToggleStatus}
        onClose={() => setStatusConfirmState({ isOpen: false, center: null, targetStatus: null, isLoading: false })}
      />
      <AlertConfirmModal
        isOpen={saveConfirmState.isOpen}
        title={selected ? "Apply Changes" : "Register Station"}
        message={selected ? `Are you sure you want to apply these changes to ${selected.name}?` : `Are you sure you want to register ${saveConfirmState.formData?.name}?`}
        confirmText={selected ? "Apply Changes" : "Register"}
        cancelText="Cancel"
        type={selected ? "info" : "success"}
        isLoading={saveConfirmState.isLoading}
        onConfirm={handleConfirmSubmit}
        onClose={() => setSaveConfirmState({ isOpen: false, formData: null, isLoading: false })}
      />
    </div>
  );
}
