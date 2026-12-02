import React, { useState, useMemo } from 'react';
import {
  X, ExternalLink, Wrench, HeartPulse, Shield, FileWarning, AlertTriangle,
  MapPin, Clock, Activity, CheckCircle2, ShieldCheck, ArrowRight,
  User, Calendar, Paperclip, Hash, Sparkles, Edit3, Trash2, Film, Video as VideoIcon
} from 'lucide-react';

const STATUS_OPTIONS = [
  { key: 'open',        label: 'Open',        color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-400/40' },
  { key: 'in_progress', label: 'In Progress', color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-400/40' },
  { key: 'resolved',    label: 'Resolved',    color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-400/40' },
  { key: 'closed',      label: 'Closed',      color: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-400/40' },
];

const getCategoryIcon = (category = '') => {
  switch (category) {
    case 'facility_issue': return <Wrench size={16} className="text-blue-500" />;
    case 'health_issue':   return <HeartPulse size={16} className="text-emerald-500" />;
    case 'safety_issue':   return <Shield size={16} className="text-orange-500" />;
    case 'incident':       return <FileWarning size={16} className="text-rose-500" />;
    default:               return <AlertTriangle size={16} className="text-amber-500" />;
  }
};

const getCategoryLabel = (category = '') => {
  switch (category) {
    case 'facility_issue': return 'Facility Issue';
    case 'health_issue':   return 'Health Issue';
    case 'safety_issue':   return 'Safety Issue';
    case 'incident':       return 'Incident Report';
    case 'other':          return 'Other Issue';
    default:               return 'General Issue';
  }
};

const formatDate = (d) => {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
};

const formatTimeAgo = (d) => {
  if (!d) return '';
  const diff = (Date.now() - new Date(d)) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

const severityConfig = {
  critical: { cls: 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border-rose-300 dark:border-rose-800', dot: 'bg-rose-500', ping: true },
  high:     { cls: 'bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 border-orange-300 dark:border-orange-800', dot: 'bg-orange-500', ping: false },
  medium:   { cls: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border-amber-300 dark:border-amber-800', dot: 'bg-amber-400', ping: false },
  low:      { cls: 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700', dot: 'bg-slate-400', ping: false },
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



export default function ViewDetailsModal({
  report,
  onClose,
  canUpdateStatus,
  handleStatusChange,
  handleDelete,
  openEditModal
}) {
  const serverStatus = typeof report?.status === 'object' ? report?.status?.status_key : report?.status || 'open';
  const [pendingStatus, setPendingStatus] = useState(null);
  const [statusChanging, setStatusChanging] = useState(false);

  // Derive active status directly from live report prop; only override while an in-drawer change is in flight
  const currentStatus =
    pendingStatus && pendingStatus.reportId === report?.report_id
      ? pendingStatus.status
      : serverStatus;

  const mediaList = useMemo(() => {
    if (!report) return [];
    if (Array.isArray(report.attachments) && report.attachments.length > 0) {
      return report.attachments;
    }
    if (Array.isArray(report.attachment_urls) && report.attachment_urls.length > 0) {
      return report.attachment_urls.map((url) => {
        const isVid = url.toLowerCase().match(/\.(mp4|mov|avi|wmv|webm|mkv)($|\?)/i);
        return {
          url,
          name: url.split('/').pop()?.split('?')[0] || 'Media attachment',
          type: isVid ? 'video' : 'image',
        };
      });
    }
    if (report.attachment_url) {
      const isVid = report.attachment_url.toLowerCase().match(/\.(mp4|mov|avi|wmv|webm|mkv)($|\?)/i);
      return [{
        url: report.attachment_url,
        name: report.attachment_url.split('/').pop()?.split('?')[0] || 'Media attachment',
        type: isVid ? 'video' : 'image',
      }];
    }
    return [];
  }, [report]);

  if (!report) return null;

  const _shortId = report.report_id?.slice(-8) || report.report_id || '—';
  const severityKey = (typeof report.severity === 'object' ? report.severity?.severity_key : report.severity) || 'medium';
  const _sev = severityConfig[severityKey] || severityConfig.medium;
  const statusObj = STATUS_OPTIONS.find(s => s.key === currentStatus) || STATUS_OPTIONS[0];

  const r = report.reporter || report.reported_by_user;
  const reporterName = r?.name?.trim()
    || [r?.first_name, r?.last_name].filter(Boolean).join(' ')
    || r?.email?.split('@')[0]
    || 'Staff Officer';

  const initials = (
    r?.first_name?.[0] ||
    r?.name?.split(' ')?.[0]?.[0] ||
    r?.email?.[0] ||
    'U'
  ).toUpperCase();

  const onStatusSelect = async (newStatus) => {
    const isMovingBackFromResolved =
      (currentStatus === 'resolved' && newStatus !== 'closed' && newStatus !== 'resolved') ||
      (currentStatus === 'closed' && newStatus !== 'closed');

    if (isMovingBackFromResolved) {
      if (handleStatusChange) await handleStatusChange(report.report_id, newStatus);
      return;
    }

    setPendingStatus({ reportId: report.report_id, status: newStatus });
    setStatusChanging(true);
    try {
      if (handleStatusChange) await handleStatusChange(report.report_id, newStatus);
    } finally {
      setPendingStatus(null);
      setStatusChanging(false);
    }
  };

  return (
    <>
      {/* Mobile-only translucent backdrop */}
      <div
        className="fixed inset-0 top-14 bg-black/20 dark:bg-black/40 z-30 md:hidden transition-opacity duration-200"
        onClick={onClose}
      />

      {/* Jira-Style Inline Right Detail Panel */}
      <aside className="fixed inset-x-0 top-14 bottom-0 z-40 md:sticky md:top-0 md:inset-auto md:h-[calc(100vh-3.5rem)] w-full md:w-[350px] xl:w-[400px] shrink-0 bg-white dark:bg-[#0f1623] border-l border-slate-200 dark:border-[#1e2a3d] shadow-xl md:shadow-none flex flex-col animate-in slide-in-from-right duration-200 overflow-hidden">

        {/* ── Drawer Top Bar ── */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-[#1e2a3d] bg-slate-50/80 dark:bg-[#141b29]/80 backdrop-blur-sm">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-semibold">
            <AlertTriangle size={14} className="text-amber-500" />
            <span>Issue Report</span>
            <span className="font-mono font-black text-slate-400 dark:text-slate-500">/ {report.report_id}</span>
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
                {getCategoryIcon(report.category)}
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug break-words">
                  {report.title}
                </h2>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  {/* Status badge / dropdown */}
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

                  <span className="text-[10px] text-slate-400 dark:text-slate-500">{formatTimeAgo(report.created_at)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* ── Detail Fields ── */}
          <div className="px-5 py-4 space-y-5">

            {/* Quick facts row */}
            <div className="grid grid-cols-2 gap-4">
              <Field label="Report ID" icon={Hash}>
                <span className="font-mono text-xs">{report.report_id || '—'}</span>
              </Field>
              <Field label="Category" icon={Activity}>
                <span className="capitalize">{getCategoryLabel(report.category)}</span>
              </Field>
              <Field label="Severity" icon={AlertTriangle}>
                <span className="capitalize font-bold">{severityKey}</span>
              </Field>
              <Field label="Date Filed" icon={Calendar}>
                <span className="text-xs">{formatDate(report.created_at)}</span>
              </Field>
            </div>

            {/* Divider */}
            <div className="border-t border-slate-100 dark:border-[#1e2a3d]" />

            {/* Location */}
            <Field label="Evacuation Center" icon={MapPin}>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">{report.center?.name || 'Assigned Center'}</span>
              </div>
            </Field>

            {/* Reporter */}
            <Field label="Reported By" icon={User}>
              <div className="flex items-center gap-2 mt-0.5">
                <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-amber-600 to-orange-500 text-white text-[11px] font-black flex items-center justify-center shadow-sm">
                  {initials}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{reporterName}</p>
                  {r?.email && (
                    <p className="text-[10px] text-slate-400">{r.email}</p>
                  )}
                </div>
              </div>
            </Field>

            {/* Divider */}
            <div className="border-t border-slate-100 dark:border-[#1e2a3d]" />

            {/* Description */}
            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
                Detailed Description
              </span>
              <div className="bg-slate-50 dark:bg-[#1e2a3d] border border-slate-100 dark:border-[#263047] rounded-lg px-4 py-3 text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap min-h-[60px]">
                {report.description || <span className="italic text-slate-400">No description provided.</span>}
              </div>
            </div>

            {/* Media Documentation: Images and Videos */}
            {mediaList.length > 0 && (
              <div className="space-y-2.5">
                <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
                  <Film size={11} className="text-blue-500" /> Attached Media ({mediaList.length})
                </span>

                <div className="space-y-3">
                  {mediaList.map((media, idx) => (
                    <div
                      key={idx}
                      className="border border-slate-200 dark:border-[#263047] rounded-xl overflow-hidden bg-slate-50 dark:bg-[#1e2a3d] p-2"
                    >
                      {media.type === 'video' ? (
                        <div className="space-y-2">
                          <video
                            controls
                            playsInline
                            preload="metadata"
                            src={media.url}
                            className="w-full max-h-[260px] rounded-lg bg-black object-contain shadow-xs"
                          />
                          <div className="flex items-center justify-between px-1 text-[11px]">
                            <span className="font-bold text-slate-700 dark:text-slate-200 truncate max-w-[200px]" title={media.name}>
                              {media.name}
                            </span>
                            <a
                              href={media.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-bold text-[10px]"
                            >
                              <span>Open in new tab</span>
                              <ExternalLink size={11} />
                            </a>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="relative group rounded-lg overflow-hidden flex justify-center items-center bg-slate-100 dark:bg-slate-900 min-h-[120px]">
                            <img 
                              src={media.url} 
                              alt={media.name || 'Attachment'} 
                              className="max-h-[220px] w-full object-contain rounded-lg"
                            />
                            <a 
                              href={media.url}
                              target="_blank"
                              rel="noreferrer"
                              className="absolute inset-0 bg-slate-900/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white font-bold text-xs gap-1.5"
                            >
                              <span>Open full size</span>
                              <ExternalLink size={13} />
                            </a>
                          </div>
                          <div className="flex items-center justify-between px-1 text-[11px]">
                            <span className="font-bold text-slate-700 dark:text-slate-200 truncate max-w-[200px]" title={media.name}>
                              {media.name}
                            </span>
                            <a
                              href={media.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-bold text-[10px]"
                            >
                              <span>Open image</span>
                              <ExternalLink size={11} />
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Timeline */}
            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
                <Clock size={11} /> Status Timeline
              </span>
              <div className="space-y-2.5">
                {[
                  { label: 'Issue reported', time: report.created_at, active: true },
                  { label: 'In Progress (Assigned)', time: currentStatus !== 'open' ? report.updated_at : null, active: ['in_progress', 'resolved', 'closed'].includes(currentStatus) },
                  { label: 'Resolved', time: null, active: ['resolved', 'closed'].includes(currentStatus) },
                  { label: 'Closed / Verified', time: null, active: currentStatus === 'closed' },
                ].map((step, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <div className={`w-2 h-2 mt-1 rounded-full flex-shrink-0 ${step.active ? 'bg-amber-500' : 'bg-slate-200 dark:bg-slate-700'}`} />
                    <div>
                      <p className={`text-xs font-semibold ${step.active ? 'text-slate-800 dark:text-slate-100' : 'text-slate-400 dark:text-slate-600'}`}>
                        {step.label}
                      </p>
                      {step.time && step.active && (
                        <p className="text-[10px] text-slate-400 mt-0.5">{formatDate(step.time)}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>

        {/* ── Drawer Footer Actions ── */}
        {currentStatus !== 'closed' && (
          (canUpdateStatus && handleStatusChange) ||
          (openEditModal && currentStatus === 'open') ||
          (handleDelete && currentStatus === 'open')
        ) && (
          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-[#1e2a3d] bg-slate-50/80 dark:bg-[#141b29]/80 backdrop-blur-sm">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Quick Actions</p>
            <div className="flex gap-2 flex-wrap">
              {canUpdateStatus && handleStatusChange && currentStatus === 'open' && (
                <button
                  type="button"
                  onClick={() => onStatusSelect('in_progress')}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-xs cursor-pointer"
                >
                  <Sparkles size={12} /> Start Progress
                </button>
              )}
              {canUpdateStatus && handleStatusChange && currentStatus === 'in_progress' && (
                <button
                  type="button"
                  onClick={() => onStatusSelect('resolved')}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-xs cursor-pointer"
                >
                  <CheckCircle2 size={12} /> Mark Resolved
                </button>
              )}
              {canUpdateStatus && handleStatusChange && currentStatus === 'resolved' && (
                <button
                  type="button"
                  onClick={() => onStatusSelect('closed')}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-slate-800 hover:bg-slate-900 text-white transition-all shadow-xs cursor-pointer"
                >
                  <ShieldCheck size={12} /> Close Issue
                </button>
              )}
              {openEditModal && currentStatus === 'open' && (
                <button
                  type="button"
                  onClick={() => openEditModal(report)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1e2a3d] transition-all cursor-pointer"
                >
                  <Edit3 size={12} /> Edit Issue
                </button>
              )}
              {handleDelete && currentStatus === 'open' && (
                <button
                  type="button"
                  onClick={() => { onClose(); handleDelete(report.report_id); }}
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
