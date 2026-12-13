import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  AlertCircle, CheckCircle2, Plus, Inbox, Kanban, List as ListIcon,
  Search, Building2, SlidersHorizontal, Calendar,
  RefreshCw, AlertTriangle, MapPin, Layers, ChevronDown, X, History, Globe
} from 'lucide-react';
import RequestsListView from '../components/resourceRequests/RequestsListView';
import RequestForm from '../components/resourceRequests/RequestForm';
import KanbanBoard from '../components/resourceRequests/KanbanBoard';
import WorkspaceTabs from '../components/ui/WorkspaceTabs';
import EventLogView, { resolveItemEvent } from '../components/ui/EventLogView';
import WorkspaceSummaryView from '../components/ui/WorkspaceSummaryView';
import { useResourceRequests } from '../hooks/useResourceRequests';
import ViewRequestDetailsModal from '../components/resourceRequests/ViewRequestDetailsModal';
import IncomingRequestsModal from '../components/resourceRequests/IncomingRequestsModal';
import { useUserStore } from '../store/useUserStore';

export default function ResourceRequests() {
  const user = useUserStore((state) => state.user);
  const isPersonnel = useUserStore((state) => state.isPersonnel());

  const {
    requests,
    centers,
    resourceTypes,
    activeEvents,
    selectedEventId, setSelectedEventId,
    loading,
    saving,
    modalOpen, setModalOpen,
    showFilters, setShowFilters,
    form, setForm,
    search, setSearch,
    statusFilter, setStatusFilter,
    typeFilter, setTypeFilter,
    message,
    canChooseCenter,
    canUpdateStatus, canCreate,
    displayedRequests,
    pendingCount, acknowledgedCount, deliveredCount,
    openModal, handleSubmit, handleStatusChange, handleDelete, fetchRequests,
    viewingRequest, setViewingRequest
  } = useResourceRequests();

  const [viewMode, setViewMode] = useState(() => localStorage.getItem('rr_view_mode') || 'kanban');
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedCenterFilter, setSelectedCenterFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [incomingModalOpen, setIncomingModalOpen] = useState(false);
  const [centerOpen, setCenterOpen] = useState(false);
  const [eventFilterOpen, setEventFilterOpen] = useState(false);
  const [selectedUserFilter, setSelectedUserFilter] = useState('all');
  const centerRef = useRef(null);
  const eventFilterRef = useRef(null);
  const perPage = 10;

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (centerRef.current && !centerRef.current.contains(e.target)) setCenterOpen(false);
      if (eventFilterRef.current && !eventFilterRef.current.contains(e.target)) setEventFilterOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Unique requesters for avatar bubbles
  const uniqueRequesters = Array.from(
    new Map(
      displayedRequests
        .filter(r => r.requester?.name || r.requester?.first_name)
        .map(r => [
          r.requester?.user_id || r.requested_by,
          {
            id: String(r.requester?.user_id || r.requested_by),
            name: r.requester?.name || `${r.requester?.first_name || ''} ${r.requester?.last_name || ''}`.trim(),
            initials: (r.requester?.first_name?.[0] || r.requester?.name?.[0] || 'U').toUpperCase()
          }
        ])
    ).values()
  );

  const AVATAR_COLORS = [
    'bg-cyan-600', 'bg-blue-600', 'bg-indigo-600',
    'bg-purple-600', 'bg-emerald-600', 'bg-amber-600'
  ];

  useEffect(() => {
    localStorage.setItem('rr_view_mode', viewMode);
  }, [viewMode]);

  // Deep-link support: open specific request modal/drawer when navigated from a mention notification
  useEffect(() => {
    const openId = searchParams.get('open');
    if (!openId || displayedRequests.length === 0) return;
    const match = displayedRequests.find((r) => String(r.request_id) === String(openId));
    if (match) {
      setViewingRequest(match);
      const next = new URLSearchParams(searchParams);
      next.delete('open');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, displayedRequests, setViewingRequest, setSearchParams]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, typeFilter, search, selectedEventId, selectedCenterFilter, selectedUserFilter]);

  // Center-filtered and User-filtered requests
  const filteredRequests = displayedRequests.filter((req) => {
    // Search filter
    if (search.trim()) {
      const q = search.toLowerCase();
      const title = (req.resource_type || '').toLowerCase();
      const desc = (req.description || '').toLowerCase();
      const id = (req.request_id || '').toLowerCase();
      const centerName = (req.center?.name || '').toLowerCase();
      if (!title.includes(q) && !desc.includes(q) && !id.includes(q) && !centerName.includes(q)) {
        return false;
      }
    }

    // Center Filter
    if (selectedCenterFilter !== 'all') {
      const centerId = req.evacuation_center_id || req.center?.evacuation_center_id;
      if (String(centerId) !== String(selectedCenterFilter)) return false;
    }

    // User / Requester Filter
    if (selectedUserFilter !== 'all') {
      const uid = String(req.requester?.user_id || req.requested_by || '');
      if (uid !== selectedUserFilter) return false;
    }

    return true;
  });

  const totalEntries = filteredRequests.length;
  const totalPages = Math.ceil(totalEntries / perPage) || 1;
  const paginatedRequests = filteredRequests.slice((currentPage - 1) * perPage, currentPage * perPage);

  const getStatusClass = (statusKey) => {
    switch (statusKey) {
      case 'pending':      return 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      case 'acknowledged': return 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'approved':     return 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
      case 'rejected':     return 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
      case 'delivered':    return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      default:             return 'bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800';
    }
  };


  const formatDateTime = (value) => {
    if (!value) return '—';
    return new Date(value).toLocaleString();
  };

  const approvedCount = filteredRequests.filter(r => r.status?.status_key === 'approved' || r.status === 'approved').length;
  const rejectedCount = filteredRequests.filter(r => r.status?.status_key === 'rejected' || r.status === 'rejected').length;

  const activeViewingRequest = viewingRequest;
  const isListDrawerOpen = Boolean(activeViewingRequest && viewMode !== 'kanban');

  // Option A: Resource Requests Board strictly scopes to the currently active disaster event.
  // When no event is active, the Board clears while all past records remain in Event Log, List & Summary.
  const currentActiveEvent = activeEvents.find((e) => !e.ended_at) || null;
  const boardRequests = currentActiveEvent
    ? filteredRequests.filter((req) => {
        const evt = resolveItemEvent(req, activeEvents);
        return evt && String(evt.event_id) === String(currentActiveEvent.event_id);
      })
    : [];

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
                Resource Requests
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
                <span>Track, triage, and fulfill emergency supply requests across evacuation centers</span>
              )}
            </div>
          </div>

          {/* Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            {canCreate && (
              <button
                type="button"
                onClick={openModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all active:scale-[0.98] cursor-pointer"
              >
                <Plus size={14} />
                <span>New Request</span>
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
            { key: 'table', label: 'List', icon: ListIcon },
            { key: 'event_log', label: 'Event Log', icon: History },
          ]}
        />

        {/* ─── Resource Requests Filter Toolbar ─── */}
        <div className="mt-3 flex flex-wrap items-center gap-2">

          {/* Search Input (hidden in Summary view) */}
          {viewMode !== 'summary' && (
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search board"
                className="h-8 pl-8 pr-8 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500 w-40 sm:w-52 transition-all"
              />
              {search && (
                <button type="button" onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                  <X size={12} />
                </button>
              )}
            </div>
          )}

          {/* Requester Avatar Bubbles */}
          {uniqueRequesters.length > 0 && (
            <div className="flex items-center -space-x-1.5">
              <button
                type="button"
                onClick={() => setSelectedUserFilter('all')}
                title="All Requesters"
                className={`w-7 h-7 rounded-full text-[9px] font-black border-2 z-10 flex items-center justify-center transition-all ${
                  selectedUserFilter === 'all'
                    ? 'border-blue-500 bg-blue-600 text-white scale-105'
                    : 'border-white dark:border-slate-900 bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:scale-105'
                }`}
              >
                ALL
              </button>
              {uniqueRequesters.slice(0, 5).map((r, idx) => (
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

          {/* Filter By Event Dropdown (Summary view) */}
          {viewMode === 'summary' && (
            <div className="relative" ref={eventFilterRef}>
              <button
                type="button"
                onClick={() => setEventFilterOpen(prev => !prev)}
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
                <ChevronDown size={12} className={`transition-transform shrink-0 ${eventFilterOpen ? 'rotate-180' : ''}`} />
              </button>

              {eventFilterOpen && (
                <div className="absolute top-full left-0 mt-1.5 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 p-2 animate-in fade-in zoom-in-95 duration-150 max-h-72 overflow-y-auto jira-table-scroll">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-2 py-1 mb-1">By Event</p>
                  <button
                    type="button"
                    onClick={() => { setSelectedEventId('all'); setEventFilterOpen(false); }}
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
                          onClick={() => { setSelectedEventId(String(evt.event_id)); setEventFilterOpen(false); }}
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
            </div>
          )}



          {/* By Center Dropdown Button */}
          {canChooseCenter && centers.length > 0 && (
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
                  {[{evacuation_center_id: 'all', name: 'All Centers'}, ...centers].map(c => (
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
          {(selectedUserFilter !== 'all' || selectedCenterFilter !== 'all' || selectedEventId !== 'all' || search) && (
            <button
              type="button"
              onClick={() => { setSelectedUserFilter('all'); setSelectedCenterFilter('all'); setSelectedEventId('all'); setSearch(''); }}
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
            const getStatusKey = (r) => String(r.status?.status_key || r.status || 'pending').toLowerCase();
            const isWithin7d = (d) => d && new Date(d).getTime() >= sevenDaysAgo;
            const relTime = (d) => {
              if (!d) return '—';
              const diff = (Date.now() - new Date(d).getTime()) / 1000;
              if (diff < 60) return 'Just now';
              if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
              if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
              return `${Math.floor(diff / 86400)}d ago`;
            };

            const delivered7d = filteredRequests.filter(r => getStatusKey(r) === 'delivered' && isWithin7d(r.updated_at || r.created_at)).length;
            const updated7d = filteredRequests.filter(r => isWithin7d(r.updated_at || r.created_at)).length;
            const created7d = filteredRequests.filter(r => isWithin7d(r.created_at)).length;
            const pendingTotal = filteredRequests.filter(r => getStatusKey(r) === 'pending').length;

            const statusSeries = [
              { name: 'Pending', value: pendingTotal, color: '#F5CD47' },
              { name: 'Acknowledged', value: filteredRequests.filter(r => getStatusKey(r) === 'acknowledged').length, color: '#579DFF' },
              { name: 'Approved', value: approvedCount, color: '#9F8FEF' },
              { name: 'Delivered', value: filteredRequests.filter(r => getStatusKey(r) === 'delivered').length, color: '#4BCE97' },
              { name: 'Rejected', value: rejectedCount, color: '#F87168' },
            ];

            const centerCounts = {};
            const categoryCounts = {};
            filteredRequests.forEach((r) => {
              const cName = r.center?.name || 'Unspecified Center';
              centerCounts[cName] = (centerCounts[cName] || 0) + 1;
              const cat = r.category || r.type?.category || 'general';
              const catLabel = String(cat).charAt(0).toUpperCase() + String(cat).slice(1);
              categoryCounts[catLabel] = (categoryCounts[catLabel] || 0) + 1;
            });

            const centerPalette = ['#579DFF', '#4BCE97', '#9F8FEF', '#F5CD47', '#F87168', '#6CC3E0'];
            const centerRows = Object.entries(centerCounts)
              .sort((a, b) => b[1] - a[1])
              .map(([label, count], i) => ({ label, count, color: centerPalette[i % centerPalette.length] }));

            const categoryRows = Object.entries(categoryCounts)
              .sort((a, b) => b[1] - a[1])
              .map(([label, count], i) => ({ label, count, color: centerPalette[(i + 2) % centerPalette.length] }));

            const recentItems = [...filteredRequests]
              .sort((a, b) => new Date(b.updated_at || b.created_at || 0).getTime() - new Date(a.updated_at || a.created_at || 0).getTime())
              .slice(0, 5)
              .map((r) => {
                const st = getStatusKey(r);
                return {
                  id: r.request_id,
                  code: r.request_id?.slice(-8) || r.request_id,
                  title: r.resource_type || 'Supply Request',
                  subtitle: `${r.center?.name || 'Unspecified Center'}${r.quantity ? ` · ${r.quantity} ${r.unit || 'units'}` : ''}`,
                  statusLabel: st,
                  statusClass: getStatusClass(st),
                  timeAgo: relTime(r.updated_at || r.created_at),
                  raw: r,
                };
              });

            return (
              <WorkspaceSummaryView
                loading={loading}
                totalCount={filteredRequests.length}
                totalLabel="Total requests"
                metrics={[
                  { key: 'delivered', value: delivered7d, label: 'delivered', sublabel: 'in the last 7 days', iconType: 'completed' },
                  { key: 'updated', value: updated7d, label: 'updated', sublabel: 'in the last 7 days', iconType: 'updated' },
                  { key: 'created', value: created7d, label: 'created', sublabel: 'in the last 7 days', iconType: 'created' },
                  { key: 'pending', value: pendingTotal, label: 'pending', sublabel: 'awaiting dispatch', iconType: 'pending' },
                ]}
                statusSeries={statusSeries}
                breakdownTitle="Requests by evacuation center"
                breakdownSubtitle="Distribution of supply and personnel requests per center"
                breakdownRows={centerRows}
                secondaryBreakdownTitle="Requests by category"
                secondaryBreakdownSubtitle="Breakdown across supply and personnel categories"
                secondaryBreakdownRows={categoryRows}
                recentItems={recentItems}
                onViewAll={() => setViewMode('table')}
                onSelectItem={(req) => setViewingRequest(req)}
              />
            );
          })()}
        </div>
      ) : viewMode === 'kanban' ? (
        <div className="animate-in fade-in duration-200 space-y-3">
          {!currentActiveEvent && !loading ? (
            <div className="rounded-lg border border-slate-200 dark:border-[#2C333A] bg-white dark:bg-[#1D2125] px-6 py-16 text-center shadow-xs">
              <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-[#282E33] border border-slate-200 dark:border-[#38414A] flex items-center justify-center mx-auto mb-3.5 text-slate-400 dark:text-[#8C9BAB]">
                <Kanban size={22} />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#DEE4EA]">
                No Active Disaster Event
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#8C9BAB] max-w-md mx-auto mt-1.5 leading-relaxed">
                The Resource Board clears automatically once a disaster event ends. All previous requests remain preserved in the Event Log, List, and Summary.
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
                  onClick={() => setViewMode('table')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-[#38414A] bg-white dark:bg-[#22272B] text-slate-700 dark:text-[#B6C2CF] hover:bg-slate-50 dark:hover:bg-[#2C333A] transition-colors cursor-pointer"
                >
                  <ListIcon size={14} />
                  <span>View All in List ({filteredRequests.length})</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {currentActiveEvent && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-[#1C3329]/50 px-3.5 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                    <span className="font-bold text-emerald-800 dark:text-[#7EE2B8] truncate">
                      Active Event: {currentActiveEvent.name}
                    </span>
                    <span className="text-emerald-700/70 dark:text-[#7EE2B8]/70 hidden sm:inline">
                      · Showing active event requests only ({boardRequests.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewMode('event_log')}
                    className="text-[11px] font-semibold text-emerald-700 dark:text-[#7EE2B8] hover:underline shrink-0 cursor-pointer"
                  >
                    View past events →
                  </button>
                </div>
              )}
              <KanbanBoard 
                requests={boardRequests}
                loading={loading}
                canUpdateStatus={canUpdateStatus}
                canCreate={canCreate}
                openModal={openModal}
                handleStatusChange={handleStatusChange}
                handleDelete={handleDelete}
                viewingRequest={activeViewingRequest}
                setViewingRequest={setViewingRequest}
              />
            </>
          )}
        </div>
      ) : viewMode === 'event_log' ? (
        <div className="animate-in fade-in duration-200">
          <EventLogView
            events={activeEvents}
            items={filteredRequests}
            loading={loading}
            singularLabel="request"
            pluralLabel="requests"
            canCreate={canCreate}
            onCreate={openModal}
            createLabel="New Request"
            getStatusCounters={(groupItems) => {
              const getKey = (r) => String(r.status?.status_key || r.status || 'pending').toLowerCase();
              const pending = groupItems.filter((r) => getKey(r) === 'pending').length;
              const inFlight = groupItems.filter((r) => ['acknowledged', 'approved'].includes(getKey(r))).length;
              const delivered = groupItems.filter((r) => getKey(r) === 'delivered').length;
              return [
                { label: 'Pending', count: pending, tone: 'neutral' },
                { label: 'Acknowledged / Approved', count: inFlight, tone: 'blue' },
                { label: 'Delivered', count: delivered, tone: 'green' },
              ];
            }}
            renderTable={(groupItems) => (
              <RequestsListView
                requests={groupItems}
                loading={false}
                getStatusClass={getStatusClass}
                viewingRequest={activeViewingRequest}
                setViewingRequest={setViewingRequest}
                embedded
              />
            )}
          />
        </div>
      ) : (
        <div className="animate-in fade-in duration-200">
          <RequestsListView
            requests={filteredRequests}
            events={activeEvents}
            loading={loading}
            canUpdateStatus={canUpdateStatus}
            handleStatusChange={handleStatusChange}
            handleDelete={handleDelete}
            getStatusClass={getStatusClass}
            viewingRequest={activeViewingRequest}
            setViewingRequest={setViewingRequest}
          />
        </div>
      )}
      </div>

      {/* ─── View & Update Details (Modal in Kanban Board, Side Drawer in List Mode) ─── */}
      <ViewRequestDetailsModal 
        request={activeViewingRequest}
        onClose={() => setViewingRequest(null)}
        getStatusClass={getStatusClass}
        canUpdateStatus={canUpdateStatus}
        handleStatusChange={handleStatusChange}
        handleDelete={handleDelete}
        presentation={viewMode === 'kanban' ? 'modal' : 'drawer'}
      />

      {/* ─── Incoming Requests List Modal ─── */}
      <IncomingRequestsModal
        isOpen={incomingModalOpen}
        onClose={() => setIncomingModalOpen(false)}
        requests={requests}
        getStatusClass={getStatusClass}
        onSelectRequest={(req) => {
          setViewingRequest(req);
        }}
      />

      {/* ─── Create Request Pop-up Form ─── */}
      <RequestForm 
        modalOpen={modalOpen}
        setModalOpen={setModalOpen}
        form={form}
        setForm={setForm}
        canChooseCenter={canChooseCenter}
        canUpdateStatus={canUpdateStatus}
        centers={centers}
        resourceTypes={resourceTypes}
        handleSubmit={handleSubmit}
        saving={saving}
      />
    </div>
  );
}