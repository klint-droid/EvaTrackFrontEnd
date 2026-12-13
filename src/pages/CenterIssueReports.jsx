import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  AlertCircle, CheckCircle2, Plus, Kanban, List as ListIcon,
  Search, SlidersHorizontal, Building2, Wrench, HeartPulse, Shield, 
  FileWarning, RefreshCw, AlertTriangle, MapPin, ChevronDown, X, History, Globe, Calendar
} from 'lucide-react';
import IssuesKanbanBoard from '../components/centerIssueReports/IssuesKanbanBoard';
import IssuesListView from '../components/centerIssueReports/IssuesListView';
import ReportForm from '../components/centerIssueReports/ReportForm';
import ViewDetailsModal from '../components/centerIssueReports/ViewDetailsModal';
import WorkspaceTabs from '../components/ui/WorkspaceTabs';
import EventLogView, { resolveItemEvent } from '../components/ui/EventLogView';
import WorkspaceSummaryView from '../components/ui/WorkspaceSummaryView';
import { useCenterIssueReports } from '../hooks/useCenterIssueReports';
import { useUserStore } from '../store/useUserStore';

const AVATAR_COLORS = [
  'bg-cyan-600', 'bg-blue-600', 'bg-indigo-600',
  'bg-purple-600', 'bg-emerald-600', 'bg-amber-600'
];

export default function CenterIssueReports() {
  const user = useUserStore((state) => state.user);
  const isPersonnel = useUserStore((state) => state.isPersonnel());

  const {
    centers,
    loading,
    saving,
    modalOpen, setModalOpen,
    editingReport,
    form, setForm,
    search, setSearch,
    categoryFilter, setCategoryFilter,
    statusFilter, setStatusFilter,
    activeEvents,
    selectedEventId, setSelectedEventId,
    message,
    canCreate, canUpdateStatus, canChooseCenter,
    displayedReports,
    fetchReports, openCreateModal, openEditModal, handleSubmit,
    handleStatusChange, handleDelete, canModifyReport,
    viewingReport, setViewingReport
  } = useCenterIssueReports();

  const [viewMode, setViewMode] = useState(() => localStorage.getItem('cir_view_mode') || 'kanban');
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedCenterFilter, setSelectedCenterFilter] = useState('all');
  const [quickFilter, setQuickFilter] = useState('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [centerOpen, setCenterOpen] = useState(false);
  const [selectedUserFilter, setSelectedUserFilter] = useState('all');
  const filterRef = useRef(null);
  const centerRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('cir_view_mode', viewMode);
  }, [viewMode]);

  // Deep-link support: open specific issue modal/drawer when navigated from a mention notification
  useEffect(() => {
    const openId = searchParams.get('open');
    if (!openId || displayedReports.length === 0) return;
    const match = displayedReports.find((r) => String(r.report_id) === String(openId));
    if (match) {
      setViewingReport(match);
      const next = new URLSearchParams(searchParams);
      next.delete('open');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, displayedReports, setViewingReport, setSearchParams]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false);
      if (centerRef.current && !centerRef.current.contains(e.target)) setCenterOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Unique reporters for avatar bubbles
  const uniqueReporters = Array.from(
    new Map(
      displayedReports
        .filter(r => (r.reporter || r.reported_by_user))
        .map(r => {
          const rep = r.reporter || r.reported_by_user;
          const uid = String(rep.user_id || r.reported_by);
          const name = rep.name || `${rep.first_name || ''} ${rep.last_name || ''}`.trim() || 'Officer';
          return [
            uid,
            {
              id: uid,
              name,
              initials: (rep.first_name?.[0] || rep.name?.[0] || 'U').toUpperCase()
            }
          ];
        })
    ).values()
  );

  // Filtered reports calculation
  const filteredReports = displayedReports.filter((rep) => {
    // Search filter
    if (search.trim()) {
      const q = search.toLowerCase();
      const title = (rep.title || '').toLowerCase();
      const desc = (rep.description || '').toLowerCase();
      const id = (rep.report_id || '').toLowerCase();
      const centerName = (rep.center?.name || '').toLowerCase();
      if (!title.includes(q) && !desc.includes(q) && !id.includes(q) && !centerName.includes(q)) {
        return false;
      }
    }

    // Center Filter
    if (selectedCenterFilter !== 'all') {
      const centerId = rep.evacuation_center_id || rep.center?.evacuation_center_id;
      if (String(centerId) !== String(selectedCenterFilter)) return false;
    }

    // User / Reporter Filter
    if (selectedUserFilter !== 'all') {
      const uid = String(rep.reporter?.user_id || rep.reported_by_user?.user_id || rep.reported_by || '');
      if (uid !== selectedUserFilter) return false;
    }

    // Quick Filters
    if (quickFilter === 'facility') return rep.category === 'facility_issue';
    if (quickFilter === 'health') return rep.category === 'health_issue';
    if (quickFilter === 'safety') return rep.category === 'safety_issue';
    if (quickFilter === 'incident') return rep.category === 'incident';
    if (quickFilter === 'other') return rep.category === 'other';

    return true;
  });

  const totalEntries = filteredReports.length;

  const getStatusClass = (status) => {
    switch (status) {
      case 'open':        return 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      case 'in_progress': return 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'resolved':    return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'closed':      return 'bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800';
      default:            return 'bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800';
    }
  };

  const activeViewingReport = viewingReport;
  const isListDrawerOpen = Boolean(activeViewingReport && viewMode !== 'kanban');

  // Option B: Center Issues Board clears Resolved/Closed issues from ended events,
  // while keeping Open / In Progress facility hazards visible (tagged as Carried Over) until fixed.
  const currentActiveEvent = activeEvents.find((e) => !e.ended_at) || null;
  const boardReports = filteredReports
    .map((r) => {
      const statusKey = String(typeof r.status === 'object' ? r.status?.status_key : r.status || 'open').toLowerCase();
      const matchedEvent = resolveItemEvent(r, activeEvents);
      const isInActiveEvent = Boolean(
        currentActiveEvent && matchedEvent && String(matchedEvent.event_id) === String(currentActiveEvent.event_id)
      );
      const isUnresolved = statusKey === 'open' || statusKey === 'in_progress';
      if (!isInActiveEvent && !isUnresolved) return null;

      return {
        ...r,
        _carriedOverFrom: !isInActiveEvent && isUnresolved
          ? (matchedEvent?.name || 'Previous Period')
          : null,
      };
    })
    .filter(Boolean);

  const carriedOverCount = boardReports.filter((r) => Boolean(r._carriedOverFrom)).length;

  return (
    <div className="flex items-start font-sans text-left relative">
      {/* ─── Left Column: Main Content (shifts left only when List/Event Log drawer is open) ─── */}
      <div
        className={`flex-1 min-w-0 p-4 sm:p-5 space-y-4 transition-all duration-300 ${
          isListDrawerOpen ? 'max-w-none' : 'max-w-6xl mx-auto'
        }`}
      >

      {/* ─── Top Header Card with Jira Underline Workspace Tabs ─── */}
      <div className="bg-white dark:bg-[#1D2125] rounded-lg border border-slate-200 dark:border-[#2C333A] px-5 pt-4 pb-3.5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          
          {/* Title & Subtitle */}
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-[#DEE4EA] tracking-tight">
                Center Issue Reports
              </h1>
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 dark:bg-[#1C2B41] text-blue-700 dark:text-[#579DFF]">
                {totalEntries} Total
              </span>
            </div>

            {/* Subtitle & Role Scope info */}
            <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 dark:text-[#8C9BAB] font-medium">
              {isPersonnel && user?.assigned_center ? (
                <span className="flex items-center gap-1.5 text-blue-600 dark:text-[#579DFF] font-bold">
                  <MapPin size={13} />
                  Station: {user.assigned_center.name}
                </span>
              ) : (
                <span>Track, triage, and resolve evacuation center facility, health, and safety incidents</span>
              )}
            </div>
          </div>

          {/* Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            {canCreate && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all active:scale-[0.98] cursor-pointer"
              >
                <Plus size={14} />
                <span>Report Issue</span>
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
            { key: 'summary', label: 'Summary', icon: Globe },
            { key: 'kanban', label: 'Board', icon: Kanban },
            { key: 'list', label: 'List', icon: ListIcon },
            { key: 'event_log', label: 'Event Log', icon: History },
          ]}
        />

        {/* ─── Center Issues Filter Toolbar ─── */}
        <div className="mt-3 flex flex-wrap items-center gap-2">

          {/* Search Input (hidden in Summary view) */}
          {viewMode !== 'summary' && (
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search issues"
                className="h-8 pl-8 pr-8 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500 w-40 sm:w-52 transition-all"
              />
              {search && (
                <button type="button" onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                  <X size={12} />
                </button>
              )}
            </div>
          )}

          {/* Reporter Avatar Bubbles */}
          {uniqueReporters.length > 0 && (
            <div className="flex items-center -space-x-1.5">
              <button
                type="button"
                onClick={() => setSelectedUserFilter('all')}
                title="All Reporters"
                className={`w-7 h-7 rounded-full text-[9px] font-black border-2 z-10 flex items-center justify-center transition-all ${
                  selectedUserFilter === 'all'
                    ? 'border-blue-500 bg-blue-600 text-white scale-105'
                    : 'border-white dark:border-slate-900 bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:scale-105'
                }`}
              >
                ALL
              </button>
              {uniqueReporters.slice(0, 5).map((r, idx) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedUserFilter(selectedUserFilter === r.id ? 'all' : r.id)}
                  title={`Filter by: ${r.name}`}
                  className={`w-7 h-7 rounded-full text-[10px] font-black border-2 flex items-center justify-center text-white transition-all ${AVATAR_COLORS[idx % AVATAR_COLORS.length]} ${
                    selectedUserFilter === r.id
                      ? 'border-blue-400 scale-110 z-20 shadow-md'
                      : 'border-white dark:border-slate-900 opacity-90 hover:opacity-100 hover:scale-105'
                  }`}
                >
                  {r.initials}
                </button>
              ))}
            </div>
          )}

          {/* Filter Dropdown Button (By Event in Summary view; By Category in Board/List/Event Log) */}
          <div className="relative" ref={filterRef}>
            {viewMode === 'summary' ? (
              <>
                <button
                  type="button"
                  onClick={() => setFilterOpen(prev => !prev)}
                  className={`h-8 inline-flex items-center gap-1.5 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                    selectedEventId !== 'all'
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <SlidersHorizontal size={13} />
                  <span className="max-w-[140px] truncate">
                    {selectedEventId !== 'all'
                      ? (activeEvents.find(e => String(e.event_id) === String(selectedEventId))?.name || 'Event')
                      : 'Filter'}
                  </span>
                  {selectedEventId !== 'all' && (
                    <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[9px] font-black flex items-center justify-center shrink-0">1</span>
                  )}
                  <ChevronDown size={12} className={`transition-transform shrink-0 ${filterOpen ? 'rotate-180' : ''}`} />
                </button>

                {filterOpen && (
                  <div className="absolute top-full left-0 mt-1.5 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 p-2 animate-in fade-in zoom-in-95 duration-150 max-h-72 overflow-y-auto jira-table-scroll">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-2 py-1 mb-1">By Event</p>
                    <button
                      type="button"
                      onClick={() => { setSelectedEventId('all'); setFilterOpen(false); }}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-all text-left cursor-pointer ${
                        selectedEventId === 'all'
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-black'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Calendar size={12} className="text-slate-400 shrink-0" />
                      <span>All Events</span>
                      {selectedEventId === 'all' && <span className="ml-auto text-blue-500">✓</span>}
                    </button>
                    {[...activeEvents]
                      .sort((a, b) => {
                        const aAct = !a.ended_at ? 1 : 0;
                        const bAct = !b.ended_at ? 1 : 0;
                        if (aAct !== bAct) return bAct - aAct;
                        return new Date(b.started_at || 0).getTime() - new Date(a.started_at || 0).getTime();
                      })
                      .map((evt) => {
                        const isSelected = String(selectedEventId) === String(evt.event_id);
                        const startLabel = evt.started_at
                          ? new Date(evt.started_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
                          : '';
                        return (
                          <button
                            key={evt.event_id}
                            type="button"
                            onClick={() => { setSelectedEventId(String(evt.event_id)); setFilterOpen(false); }}
                            className={`w-full flex items-center gap-2 px-3 py-2 text-xs rounded-lg transition-all text-left cursor-pointer ${
                              isSelected
                                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${!evt.ended_at ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate leading-tight">{evt.name}</p>
                              <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                {startLabel}{!evt.ended_at ? ' · Active' : ' · Ended'}
                              </p>
                            </div>
                            {isSelected && <span className="ml-auto text-blue-500 shrink-0">✓</span>}
                          </button>
                        );
                      })}
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setFilterOpen(prev => !prev)}
                  className={`h-8 inline-flex items-center gap-1.5 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                    quickFilter !== 'all'
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <SlidersHorizontal size={13} />
                  <span>Filter</span>
                  {quickFilter !== 'all' && (
                    <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[9px] font-black flex items-center justify-center">1</span>
                  )}
                  <ChevronDown size={12} className={`transition-transform ${filterOpen ? 'rotate-180' : ''}`} />
                </button>

                {/* Filter Dropdown Panel */}
                {filterOpen && (
                  <div className="absolute top-full left-0 mt-1.5 w-52 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 p-2 animate-in fade-in zoom-in-95 duration-150">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-2 py-1 mb-1">By Category</p>

                    {[
                      { key: 'all',      label: 'All Issues',      cls: 'text-slate-600 dark:text-slate-300' },
                      { key: 'facility', label: '🔧 Facility',      cls: 'text-blue-600 dark:text-blue-400' },
                      { key: 'health',   label: '❤️ Health',        cls: 'text-emerald-600 dark:text-emerald-400' },
                      { key: 'safety',   label: '🛡️ Safety',        cls: 'text-orange-600 dark:text-orange-400' },
                      { key: 'incident', label: '⚠️ Incident',      cls: 'text-rose-600 dark:text-rose-400' },
                      { key: 'other',    label: '📌 Other',         cls: 'text-amber-600 dark:text-amber-400' },
                    ].map(opt => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => { setQuickFilter(opt.key); setFilterOpen(false); }}
                        className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-all text-left cursor-pointer ${
                          quickFilter === opt.key
                            ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-black'
                            : `hover:bg-slate-50 dark:hover:bg-slate-800 ${opt.cls}`
                        }`}
                      >
                        <span>{opt.label}</span>
                        {quickFilter === opt.key && <span className="ml-auto text-blue-500">✓</span>}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* By Center Dropdown Button (For Admins) */}
          {canChooseCenter && centers?.length > 0 && (
            <div className="relative" ref={centerRef}>
              <button
                type="button"
                onClick={() => setCenterOpen(prev => !prev)}
                className={`h-8 inline-flex items-center gap-1.5 px-3 text-xs font-bold rounded-lg border transition-all ${
                  selectedCenterFilter !== 'all'
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
                title="Filter by evacuation center"
              >
                <Building2 size={13} />
                <span>By Center</span>
                {selectedCenterFilter !== 'all' && (
                  <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[9px] font-black flex items-center justify-center">1</span>
                )}
                <ChevronDown size={12} className={`transition-transform ${centerOpen ? 'rotate-180' : ''}`} />
              </button>

              {centerOpen && (
                <div className="absolute top-full left-0 mt-1.5 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 p-2 animate-in fade-in zoom-in-95 duration-150">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-2 py-1 mb-1">Evacuation Center</p>
                  {[{ evacuation_center_id: 'all', name: 'All Centers' }, ...centers].map(c => (
                    <button
                      key={c.evacuation_center_id}
                      type="button"
                      onClick={() => { setSelectedCenterFilter(String(c.evacuation_center_id)); setCenterOpen(false); }}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-all text-left ${
                        String(selectedCenterFilter) === String(c.evacuation_center_id)
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-black'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <MapPin size={12} className="text-slate-400 flex-shrink-0" />
                      <span className="truncate">{c.name}</span>
                      {String(selectedCenterFilter) === String(c.evacuation_center_id) && <span className="ml-auto text-blue-500">✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Active filter badge */}
          {(quickFilter !== 'all' || selectedUserFilter !== 'all' || selectedCenterFilter !== 'all' || selectedEventId !== 'all') && (
            <button
              type="button"
              onClick={() => { 
                setQuickFilter('all'); 
                setSelectedUserFilter('all'); 
                setSelectedCenterFilter('all'); 
                setSelectedEventId('all');
                setSearch(''); 
              }}
              className="h-8 inline-flex items-center gap-1 px-2.5 text-xs font-bold rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition-all cursor-pointer"
            >
              <X size={12} />
              <span>Clear filters</span>
            </button>
          )}
        </div>
      </div>

      {/* ─── MAIN CONTENT VIEW (SUMMARY / BOARD / LIST / EVENT LOG) ─── */}
      {viewMode === 'summary' ? (
        <div className="animate-in fade-in duration-200">
          {(() => {
            const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
            const getStatusKey = (r) => String(typeof r.status === 'object' ? r.status?.status_key : r.status || 'open').toLowerCase();
            const isWithin7d = (d) => d && new Date(d).getTime() >= sevenDaysAgo;
            const relTime = (d) => {
              if (!d) return '—';
              const diff = (Date.now() - new Date(d).getTime()) / 1000;
              if (diff < 60) return 'Just now';
              if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
              if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
              return `${Math.floor(diff / 86400)}d ago`;
            };

            const resolved7d = filteredReports.filter(r => ['resolved', 'closed'].includes(getStatusKey(r)) && isWithin7d(r.updated_at || r.created_at)).length;
            const updated7d = filteredReports.filter(r => isWithin7d(r.updated_at || r.created_at)).length;
            const reported7d = filteredReports.filter(r => isWithin7d(r.created_at)).length;
            const openActive = filteredReports.filter(r => ['open', 'in_progress'].includes(getStatusKey(r))).length;

            const statusSeries = [
              { name: 'Open', value: filteredReports.filter(r => getStatusKey(r) === 'open').length, color: '#F5CD47' },
              { name: 'In Progress', value: filteredReports.filter(r => getStatusKey(r) === 'in_progress').length, color: '#579DFF' },
              { name: 'Resolved', value: filteredReports.filter(r => getStatusKey(r) === 'resolved').length, color: '#4BCE97' },
              { name: 'Closed', value: filteredReports.filter(r => getStatusKey(r) === 'closed').length, color: '#8C9BAB' },
            ];

            const categoryLabels = {
              facility_issue: { label: 'Facility', color: '#579DFF' },
              safety_issue: { label: 'Safety', color: '#FEA362' },
              health_issue: { label: 'Health', color: '#4BCE97' },
              incident: { label: 'Incident', color: '#F87168' },
              other: { label: 'Other', color: '#9F8FEF' },
            };

            const categoryCounts = {};
            const centerCounts = {};
            filteredReports.forEach((r) => {
              const catKey = r.category || 'other';
              categoryCounts[catKey] = (categoryCounts[catKey] || 0) + 1;
              const cName = r.center?.name || 'Unspecified Center';
              centerCounts[cName] = (centerCounts[cName] || 0) + 1;
            });

            const categoryRows = Object.entries(categoryCounts)
              .sort((a, b) => b[1] - a[1])
              .map(([key, count]) => ({
                label: categoryLabels[key]?.label || key,
                count,
                color: categoryLabels[key]?.color || '#579DFF',
              }));

            const centerPalette = ['#579DFF', '#4BCE97', '#9F8FEF', '#F5CD47', '#F87168'];
            const centerRows = Object.entries(centerCounts)
              .sort((a, b) => b[1] - a[1])
              .map(([label, count], i) => ({ label, count, color: centerPalette[i % centerPalette.length] }));

            const recentItems = [...filteredReports]
              .sort((a, b) => new Date(b.updated_at || b.created_at || 0).getTime() - new Date(a.updated_at || a.created_at || 0).getTime())
              .slice(0, 5)
              .map((r) => {
                const st = getStatusKey(r);
                return {
                  id: r.report_id,
                  code: r.report_id,
                  title: r.title || 'Issue Report',
                  subtitle: `${r.center?.name || 'Unspecified Center'} · ${categoryLabels[r.category]?.label || 'Other'}`,
                  statusLabel: st.replace('_', ' '),
                  statusClass: getStatusClass(st),
                  timeAgo: relTime(r.updated_at || r.created_at),
                  raw: r,
                };
              });

            return (
              <WorkspaceSummaryView
                loading={loading}
                totalCount={filteredReports.length}
                totalLabel="Total issues"
                metrics={[
                  { key: 'resolved', value: resolved7d, label: 'resolved', sublabel: 'in the last 7 days', iconType: 'completed' },
                  { key: 'updated', value: updated7d, label: 'updated', sublabel: 'in the last 7 days', iconType: 'updated' },
                  { key: 'reported', value: reported7d, label: 'reported', sublabel: 'in the last 7 days', iconType: 'created' },
                  { key: 'open', value: openActive, label: 'active', sublabel: 'open or in progress', iconType: 'pending' },
                ]}
                statusSeries={statusSeries}
                breakdownTitle="Issues by category"
                breakdownSubtitle="Distribution across facility, safety, health, and incident reports"
                breakdownRows={categoryRows}
                secondaryBreakdownTitle="Issues by evacuation center"
                secondaryBreakdownSubtitle="Active and historical reports per center"
                secondaryBreakdownRows={centerRows}
                recentItems={recentItems}
                onViewAll={() => setViewMode('list')}
                onSelectItem={(report) => setViewingReport(report)}
              />
            );
          })()}
        </div>
      ) : viewMode === 'kanban' ? (
        <div className="animate-in fade-in duration-200 space-y-3">
          {!currentActiveEvent && boardReports.length === 0 && !loading ? (
            <div className="rounded-lg border border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125] px-6 py-16 text-center shadow-xs">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-[#1C3329] border border-emerald-200 dark:border-emerald-900/50 flex items-center justify-center mx-auto mb-3.5 text-emerald-600 dark:text-[#7EE2B8]">
                <CheckCircle2 size={22} />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#DEE4EA]">
                All Clear — No Active Event or Unresolved Issues
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#8C9BAB] max-w-md mx-auto mt-1.5 leading-relaxed">
                Resolved and closed issues from ended events are archived automatically. You can review past incidents anytime in the Event Log, List, or Summary.
              </p>
              <div className="mt-5 flex items-center justify-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setViewMode('event_log')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
                >
                  <History size={14} />
                  <span>Open Event Log</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-[#38414A] bg-white dark:bg-[#22272B] text-slate-700 dark:text-[#B6C2CF] hover:bg-slate-50 dark:hover:bg-[#2C333A] transition-colors cursor-pointer"
                >
                  <ListIcon size={14} />
                  <span>View All in List ({filteredReports.length})</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {currentActiveEvent ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-[#1C3329]/50 px-3.5 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                    <span className="font-bold text-emerald-800 dark:text-[#7EE2B8] truncate">
                      Active Event: {currentActiveEvent.name}
                    </span>
                    {carriedOverCount > 0 && (
                      <span className="text-amber-700 dark:text-[#F5CD47] font-semibold">
                        · +{carriedOverCount} carried-over unresolved
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewMode('event_log')}
                    className="text-[11px] font-semibold text-emerald-700 dark:text-[#7EE2B8] hover:underline shrink-0 cursor-pointer"
                  >
                    View past events →
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/70 dark:bg-[#332E1B]/50 px-3.5 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertTriangle size={13} className="text-amber-600 dark:text-[#F5CD47] shrink-0" />
                    <span className="font-semibold text-amber-900 dark:text-[#F5CD47] truncate">
                      No active event — showing {carriedOverCount} unresolved {carriedOverCount === 1 ? 'issue' : 'issues'} carried over until fixed
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewMode('event_log')}
                    className="text-[11px] font-semibold text-amber-800 dark:text-[#F5CD47] hover:underline shrink-0 cursor-pointer"
                  >
                    View archived issues →
                  </button>
                </div>
              )}

              <IssuesKanbanBoard
                reports={boardReports}
                loading={loading}
                canUpdateStatus={canUpdateStatus}
                canCreate={canCreate}
                openCreateModal={openCreateModal}
                handleStatusChange={handleStatusChange}
                handleDelete={handleDelete}
                viewingReport={activeViewingReport}
                setViewingReport={setViewingReport}
              />
            </>
          )}
        </div>
      ) : viewMode === 'event_log' ? (
        <div className="animate-in fade-in duration-200">
          <EventLogView
            events={activeEvents}
            items={filteredReports}
            loading={loading}
            singularLabel="issue"
            pluralLabel="issues"
            canCreate={canCreate}
            onCreate={openCreateModal}
            createLabel="Report Issue"
            getStatusCounters={(groupItems) => {
              const getKey = (r) => String(typeof r.status === 'object' ? r.status?.status_key : r.status || 'open').toLowerCase();
              const open = groupItems.filter((r) => getKey(r) === 'open').length;
              const inProgress = groupItems.filter((r) => getKey(r) === 'in_progress').length;
              const resolved = groupItems.filter((r) => ['resolved', 'closed'].includes(getKey(r))).length;
              return [
                { label: 'Open', count: open, tone: 'neutral' },
                { label: 'In Progress', count: inProgress, tone: 'blue' },
                { label: 'Resolved / Closed', count: resolved, tone: 'green' },
              ];
            }}
            renderTable={(groupItems) => (
              <IssuesListView
                reports={groupItems}
                loading={false}
                getStatusClass={getStatusClass}
                viewingReport={activeViewingReport}
                setViewingReport={setViewingReport}
                embedded
              />
            )}
          />
        </div>
      ) : (
        <div className="animate-in fade-in duration-200">
          <IssuesListView
            reports={filteredReports}
            events={activeEvents}
            loading={loading}
            canUpdateStatus={canUpdateStatus}
            handleStatusChange={handleStatusChange}
            handleDelete={handleDelete}
            getStatusClass={getStatusClass}
            viewingReport={activeViewingReport}
            setViewingReport={setViewingReport}
          />
        </div>
      )}
      </div>

      {/* ─── View & Update Details (Modal in Kanban Board, Side Drawer in List Mode) ─── */}
      <ViewDetailsModal
        report={activeViewingReport}
        onClose={() => setViewingReport(null)}
        canUpdateStatus={canUpdateStatus}
        handleStatusChange={handleStatusChange}
        handleDelete={handleDelete}
        openEditModal={(report) => {
          setViewingReport(null);
          openEditModal(report);
        }}
        presentation={viewMode === 'kanban' ? 'modal' : 'drawer'}
      />

      {/* ─── Create / Edit Issue Pop-up Form ─── */}
      <ReportForm
        modalOpen={modalOpen}
        setModalOpen={setModalOpen}
        editingReport={editingReport}
        form={form}
        setForm={setForm}
        canChooseCenter={canChooseCenter}
        centers={centers}
        handleSubmit={handleSubmit}
        saving={saving}
      />
    </div>
  );
}