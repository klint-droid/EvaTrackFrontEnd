import React, { useState, useEffect } from 'react';
import {
  X, Package, Users, MapPin, Clock, Activity,
  CheckCircle2, ArrowRight, User, UserCheck, Calendar,
  Droplet, Utensils, HeartPulse, Home, Box, Hash, Trash2, Tag, ChevronDown, ShieldCheck
} from 'lucide-react';
import CommentsSection from '../ui/CommentsSection';
import {
  getResourceRequestComments,
  createResourceRequestComment,
  deleteResourceRequestComment
} from '../../api/resourceRequests/comments';

const STATUS_OPTIONS = [
  { key: 'pending',      label: 'Pending',      color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-400/40', dot: 'bg-amber-500' },
  { key: 'acknowledged', label: 'Acknowledged', color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-400/40', dot: 'bg-blue-500' },
  { key: 'approved',     label: 'Approved',     color: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-400/40', dot: 'bg-indigo-500' },
  { key: 'rejected',     label: 'Rejected',     color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-400/40', dot: 'bg-rose-500' },
  { key: 'delivered',    label: 'Delivered',    color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-400/40', dot: 'bg-emerald-500' },
];

const getResourceIcon = (type = '', size = 15) => {
  const l = type.toLowerCase();
  if (l.includes('water') || l.includes('drink')) return <Droplet size={size} className="text-sky-500" />;
  if (l.includes('food') || l.includes('rice') || l.includes('meal')) return <Utensils size={size} className="text-amber-500" />;
  if (l.includes('med') || l.includes('aid') || l.includes('health')) return <HeartPulse size={size} className="text-rose-500" />;
  if (l.includes('tent') || l.includes('blanket') || l.includes('shelter')) return <Home size={size} className="text-indigo-500" />;
  return <Box size={size} className="text-slate-400" />;
};

const formatDate = (d) => {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
};

const formatTimeAgo = (d) => {
  if (!d) return '';
  const diff = (Date.now() - new Date(d)) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

function Field({ label, icon: Icon, children }) {
  return (
    <div className="space-y-1.5">
      <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
        {Icon && <Icon size={11} />} {label}
      </span>
      <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">{children}</div>
    </div>
  );
}

function ModalDetailRow({ icon: Icon, label, children }) {
  return (
    <div className="grid grid-cols-[118px_1fr] items-start gap-3 py-2.5 text-xs">
      <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-semibold pt-0.5">
        {Icon && <Icon size={13} className="shrink-0 text-slate-400 dark:text-slate-500" />}
        <span>{label}</span>
      </span>
      <div className="min-w-0 font-semibold text-slate-800 dark:text-slate-100">
        {children}
      </div>
    </div>
  );
}

export default function ViewRequestDetailsModal({
  request,
  onClose,
  canUpdateStatus,
  handleStatusChange,
  handleDelete,
  presentation = 'drawer'
}) {
  const serverStatus = request?.status?.status_key || request?.status || 'pending';
  const [pendingStatus, setPendingStatus] = useState(null);
  const [statusChanging, setStatusChanging] = useState(false);

  // Close on Escape when displayed as a centered modal
  useEffect(() => {
    if (!request || presentation !== 'modal') return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [request, presentation, onClose]);

  // Derive active status directly from live request prop; only override while a change is in flight
  const currentStatus =
    pendingStatus && pendingStatus.requestId === request?.request_id
      ? pendingStatus.status
      : serverStatus;

  if (!request) return null;

  const title = (request.resource_type && request.resource_type !== '/')
    ? request.resource_type
    : (request.request_type ? `${request.request_type} Request` : 'Resource Request');

  const shortId = request.request_id?.slice(-8) || request.request_id || '—';
  const statusObj = STATUS_OPTIONS.find(s => s.key === currentStatus) || STATUS_OPTIONS[0];
  const r = request.requester;
  const requesterName = r?.name?.trim()
    || [r?.first_name, r?.last_name].filter(Boolean).join(' ')
    || r?.email?.split('@')[0]
    || 'Unknown Officer';

  const initials = (
    r?.first_name?.[0] ||
    r?.name?.split(' ')?.[0]?.[0] ||
    r?.email?.[0] ||
    'U'
  ).toUpperCase();

  const h = request.handler;
  const handlerName = h?.name?.trim()
    || [h?.first_name, h?.last_name].filter(Boolean).join(' ')
    || h?.email?.split('@')[0]
    || null;

  const handlerInitials = handlerName
    ? (h?.first_name?.[0] || handlerName[0] || 'H').toUpperCase()
    : null;

  const unitLabel = request.unit || request.type?.unit || 'units';
  const categoryLabel = request.category || request.request_type || 'Resource';

  const onStatusSelect = async (newStatus) => {
    setPendingStatus({ requestId: request.request_id, status: newStatus });
    setStatusChanging(true);
    try {
      if (handleStatusChange) await handleStatusChange(request.request_id, newStatus);
    } finally {
      setPendingStatus(null);
      setStatusChanging(false);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════
  // PRESENTATION 1: CENTERED TWO-COLUMN MODAL (KANBAN BOARD MODE)
  // ═══════════════════════════════════════════════════════════════════════
  if (presentation === 'modal') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-3 sm:p-6 animate-in fade-in duration-150"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-modal-title"
      >
        <div
          className="w-full max-w-4xl max-h-[88vh] bg-white dark:bg-[#141923] border border-slate-200 dark:border-[#263042] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
          onClick={(e) => e.stopPropagation()}
        >
          {/* ── Top Breadcrumb Header ── */}
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200/80 dark:border-[#242e40] bg-slate-50/70 dark:bg-[#181f2c]">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                {request.request_type === 'personnel'
                  ? <Users size={14} className="text-blue-500" />
                  : getResourceIcon(request.resource_type, 14)}
                <span className="hidden sm:inline capitalize">{categoryLabel} Request</span>
              </span>
              <span className="text-slate-300 dark:text-slate-600">/</span>
              <span className="font-mono font-bold text-slate-700 dark:text-slate-200 truncate">
                {request.request_id || `RR-${shortId.toUpperCase()}`}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {handleDelete && currentStatus === 'pending' && (
                <button
                  type="button"
                  onClick={() => { onClose(); handleDelete(request.request_id); }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  title="Delete request"
                >
                  <Trash2 size={14} />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-[#242e40] transition-colors cursor-pointer"
                title="Close modal (Esc)"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* ── Two-Column Split Workspace ── */}
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
            {/* LEFT MAIN PANE */}
            <div className="flex-1 min-w-0 lg:overflow-y-auto p-5 sm:p-6 space-y-6">
              {/* Title & Meta */}
              <div className="space-y-2">
                <h2
                  id="request-modal-title"
                  className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white capitalize leading-snug break-words"
                >
                  {title}
                </h2>
                <div className="flex items-center gap-2.5 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                  {request.quantity && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold">
                      <Package size={12} />
                      {Number(request.quantity).toLocaleString()} {unitLabel}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Clock size={12} />
                    Filed {formatTimeAgo(request.created_at)}
                  </span>
                </div>
              </div>

              {/* Description Box */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Description
                </span>
                <div className="rounded-xl bg-slate-50 dark:bg-[#1c2331] border border-slate-200/80 dark:border-[#2a3447] px-4 py-3.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap min-h-[84px]">
                  {request.description || (
                    <span className="italic text-slate-400 dark:text-slate-500">
                      No description provided.
                    </span>
                  )}
                </div>
              </div>

              {/* Comments */}
              <CommentsSection
                entityId={request.request_id}
                queryKeyPrefix="resourceRequestComments"
                fetchComments={getResourceRequestComments}
                createComment={createResourceRequestComment}
                deleteComment={deleteResourceRequestComment}
              />
            </div>

            {/* RIGHT DETAILS SIDEBAR */}
            <div className="w-full lg:w-[325px] xl:w-[345px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-[#242e40] bg-slate-50/60 dark:bg-[#10151f] lg:overflow-y-auto p-5 space-y-4">
              {/* Top Status Bar & Quick Actions */}
              <div className="rounded-xl border border-slate-200 dark:border-[#242e40] bg-white dark:bg-[#171e2b] px-4 py-3 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Status
                  </span>
                  {canUpdateStatus && handleStatusChange ? (
                    <div className="relative">
                      <span className={`pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full ${statusObj.dot}`} />
                      <select
                        value={currentStatus}
                        onChange={(e) => onStatusSelect(e.target.value)}
                        disabled={statusChanging}
                        className={`appearance-none pl-6 pr-7 py-1 text-xs font-bold rounded-lg border cursor-pointer outline-none transition-all ${statusObj.color}`}
                      >
                        {STATUS_OPTIONS.map(s => (
                          <option key={s.key} value={s.key} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={13} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 opacity-75" />
                    </div>
                  ) : (
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-lg border ${statusObj.color}`}>
                      <span className={`w-2 h-2 rounded-full ${statusObj.dot}`} />
                      {statusObj.label}
                    </span>
                  )}
                </div>

                {canUpdateStatus && handleStatusChange && !['delivered', 'rejected'].includes(currentStatus) && (
                  <div className="flex gap-2 flex-wrap">
                    {currentStatus === 'pending' && (
                      <button
                        type="button"
                        onClick={() => onStatusSelect('acknowledged')}
                        disabled={statusChanging}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-all cursor-pointer disabled:opacity-60"
                      >
                        <ArrowRight size={13} /> Acknowledge
                      </button>
                    )}
                    {currentStatus === 'acknowledged' && (
                      <button
                        type="button"
                        onClick={() => onStatusSelect('approved')}
                        disabled={statusChanging}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-all cursor-pointer disabled:opacity-60"
                      >
                        <ArrowRight size={13} /> Approve
                      </button>
                    )}
                    {currentStatus === 'approved' && (
                      <button
                        type="button"
                        onClick={() => onStatusSelect('delivered')}
                        disabled={statusChanging}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-all cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 size={13} /> Mark Delivered
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onStatusSelect('rejected')}
                      disabled={statusChanging}
                      className="px-3 py-2 text-xs font-bold rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all cursor-pointer disabled:opacity-60"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>

              {/* Structured Details Card */}
              <div className="rounded-xl border border-slate-200 dark:border-[#242e40] bg-white dark:bg-[#171e2b] overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-[#242e40]">
                  <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    Details
                  </h3>
                </div>

                <div className="px-4 py-2 divide-y divide-slate-100 dark:divide-[#20293a]">
                  <ModalDetailRow icon={UserCheck} label="Handled By">
                    {handlerName ? (
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                          {handlerInitials}
                        </div>
                        <span className="truncate">{handlerName}</span>
                      </div>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500 font-medium">Unassigned</span>
                    )}
                  </ModalDetailRow>

                  <ModalDetailRow icon={User} label="Requested By">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate">{requesterName}</p>
                        {request.requester?.email && (
                          <p className="text-[10px] text-slate-400 font-normal truncate">{request.requester.email}</p>
                        )}
                      </div>
                    </div>
                  </ModalDetailRow>

                  <ModalDetailRow icon={MapPin} label="Center">
                    <span className="break-words">{request.center?.name || '—'}</span>
                  </ModalDetailRow>

                  <ModalDetailRow icon={Tag} label="Category">
                    <span className="capitalize">{categoryLabel}</span>
                  </ModalDetailRow>

                  <ModalDetailRow icon={Activity} label="Quantity">
                    {request.quantity ? (
                      <span className="font-black text-blue-600 dark:text-blue-400">
                        {Number(request.quantity).toLocaleString()}{' '}
                        <span className="font-semibold text-slate-500 dark:text-slate-400">{unitLabel}</span>
                      </span>
                    ) : (
                      '—'
                    )}
                  </ModalDetailRow>

                  {request.validation_status && (
                    <ModalDetailRow icon={ShieldCheck} label="Validation">
                      <span className="capitalize text-[11px] text-slate-600 dark:text-slate-300">
                        {String(request.validation_status).replace(/_/g, ' ')}
                      </span>
                    </ModalDetailRow>
                  )}

                  <ModalDetailRow icon={Calendar} label="Date Filed">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      {formatDate(request.created_at)}
                    </span>
                  </ModalDetailRow>

                  {request.updated_at && (
                    <ModalDetailRow icon={Clock} label="Updated">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        {formatDate(request.updated_at)}
                      </span>
                    </ModalDetailRow>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // PRESENTATION 2: INLINE RIGHT-SIDE DRAWER (LIST MODE)
  // ═══════════════════════════════════════════════════════════════════════
  return (
    <>
      {/* Mobile-only translucent backdrop */}
      <div
        className="fixed inset-0 top-14 bg-black/20 dark:bg-black/40 z-30 md:hidden transition-opacity duration-200"
        onClick={onClose}
      />

      {/* Inline Right Detail Panel */}
      <aside className="fixed inset-x-0 top-14 bottom-0 z-40 md:sticky md:top-0 md:inset-auto md:h-[calc(100vh-3.5rem)] w-full md:w-[350px] xl:w-[400px] shrink-0 bg-white dark:bg-[#0f1623] border-l border-slate-200 dark:border-[#1e2a3d] shadow-xl md:shadow-none flex flex-col animate-in slide-in-from-right duration-200 overflow-hidden">

        {/* ── Drawer Top Bar ── */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-[#1e2a3d] bg-slate-50/80 dark:bg-[#141b29]/80 backdrop-blur-sm">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-semibold">
            <CheckCircle2 size={14} className="text-blue-500" />
            <span>Resource Request</span>
            <span className="font-mono font-black text-slate-400 dark:text-slate-500">/ RR-{shortId.toUpperCase()}</span>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1e2a3d] transition-colors cursor-pointer"
              title="Close panel"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* ── Scrollable Body ── */}
        <div className="flex-1 overflow-y-auto">

          {/* Title Section */}
          <div className="px-5 pt-5 pb-4 border-b border-slate-100 dark:border-[#1e2a3d]">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 p-2 rounded-lg bg-slate-100 dark:bg-[#1e2a3d] flex-shrink-0">
                {request.request_type === 'personnel' ? <Users size={18} className="text-blue-500" /> : getResourceIcon(request.resource_type)}
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white capitalize leading-snug">
                  {title}
                </h2>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  {/* Status badge/dropdown */}
                  {canUpdateStatus && handleStatusChange ? (
                    <select
                      value={currentStatus}
                      onChange={(e) => onStatusSelect(e.target.value)}
                      disabled={statusChanging}
                      className={`px-2 py-1 text-[10px] font-black uppercase tracking-wide rounded-md border cursor-pointer outline-none transition-all ${statusObj.color}`}
                    >
                      {STATUS_OPTIONS.map(s => (
                        <option key={s.key} value={s.key}>{s.label}</option>
                      ))}
                    </select>
                  ) : (
                    <span className={`px-2 py-1 text-[10px] font-black uppercase tracking-wide rounded-md border ${statusObj.color}`}>
                      {statusObj.label}
                    </span>
                  )}

                  <span className="text-[10px] text-slate-400 dark:text-slate-500">{formatTimeAgo(request.created_at)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* ── Detail Fields ── */}
          <div className="px-5 py-4 space-y-5">

            {/* Quick facts row */}
            <div className="grid grid-cols-2 gap-4">
              <Field label="Request ID" icon={Hash}>
                <span className="font-mono text-xs">{request.request_id || '—'}</span>
              </Field>
              <Field label="Type" icon={Package}>
                <span className="capitalize">{categoryLabel}</span>
              </Field>
              <Field label="Quantity" icon={Activity}>
                {request.quantity
                  ? <span className="font-black text-blue-600 dark:text-blue-400">{Number(request.quantity).toLocaleString()} <span className="text-xs font-semibold text-slate-500">{unitLabel}</span></span>
                  : '—'}
              </Field>
              <Field label="Date Filed" icon={Calendar}>
                <span className="text-xs">{formatDate(request.created_at)}</span>
              </Field>
            </div>

            {/* Divider */}
            <div className="border-t border-slate-100 dark:border-[#1e2a3d]" />

            {/* Location */}
            <Field label="Evacuation Center" icon={MapPin}>
              <div className="flex items-center gap-2">
                <span className="text-sm">{request.center?.name || '—'}</span>
              </div>
            </Field>

            {/* Requester */}
            <Field label="Requested By" icon={User}>
              <div className="flex items-center gap-2 mt-0.5">
                <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white text-[11px] font-black flex items-center justify-center shadow-sm">
                  {initials}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{requesterName}</p>
                  {request.requester?.email && (
                    <p className="text-[10px] text-slate-400">{request.requester.email}</p>
                  )}
                </div>
              </div>
            </Field>

            {/* Divider */}
            <div className="border-t border-slate-100 dark:border-[#1e2a3d]" />

            {/* Description */}
            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
                Description
              </span>
              <div className="bg-slate-50 dark:bg-[#1e2a3d] border border-slate-100 dark:border-[#263047] rounded-lg px-4 py-3 text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap min-h-[60px]">
                {request.description || <span className="italic text-slate-400">No description provided.</span>}
              </div>
            </div>

            {/* Comments */}
            <CommentsSection
              entityId={request.request_id}
              queryKeyPrefix="resourceRequestComments"
              fetchComments={getResourceRequestComments}
              createComment={createResourceRequestComment}
              deleteComment={deleteResourceRequestComment}
              compact
            />

          </div>
        </div>

        {/* ── Drawer Footer Actions ── */}
        {((canUpdateStatus && handleStatusChange) || handleDelete) && (
          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-[#1e2a3d] bg-slate-50/80 dark:bg-[#141b29]/80 backdrop-blur-sm">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Quick Actions</p>
            <div className="flex gap-2 flex-wrap">
              {canUpdateStatus && handleStatusChange && currentStatus === 'pending' && (
                <button
                  type="button"
                  onClick={() => onStatusSelect('acknowledged')}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-all cursor-pointer"
                >
                  <ArrowRight size={12} /> Acknowledge
                </button>
              )}
              {canUpdateStatus && handleStatusChange && currentStatus === 'acknowledged' && (
                <button
                  type="button"
                  onClick={() => onStatusSelect('approved')}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-all cursor-pointer"
                >
                  <ArrowRight size={12} /> Approve
                </button>
              )}
              {canUpdateStatus && handleStatusChange && currentStatus === 'approved' && (
                <button
                  type="button"
                  onClick={() => onStatusSelect('delivered')}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-all cursor-pointer"
                >
                  <CheckCircle2 size={12} /> Mark Delivered
                </button>
              )}
              {canUpdateStatus && handleStatusChange && !['delivered', 'rejected'].includes(currentStatus) && (
                <button
                  type="button"
                  onClick={() => onStatusSelect('rejected')}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all cursor-pointer"
                >
                  Reject
                </button>
              )}
              {handleDelete && currentStatus === 'pending' && (
                <button
                  type="button"
                  onClick={() => { onClose(); handleDelete(request.request_id); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all cursor-pointer"
                >
                  <Trash2 size={12} /> Delete
                </button>
              )}
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
