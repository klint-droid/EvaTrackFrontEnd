import React from 'react';
import {
  Wrench, HeartPulse, Shield, AlertTriangle, FileWarning,
  MapPin, Paperclip, Calendar
} from 'lucide-react';
import { Table, TableHeader, TableRow, TableHead, TableCell } from '../../ui/Table';
import { resolveItemEvent } from '../ui/EventLogView';

const getCategoryIcon = (category = '') => {
  switch (category) {
    case 'facility_issue': return <Wrench size={13} className="text-blue-500" />;
    case 'health_issue':   return <HeartPulse size={13} className="text-emerald-500" />;
    case 'safety_issue':   return <Shield size={13} className="text-orange-500" />;
    case 'incident':       return <FileWarning size={13} className="text-rose-500" />;
    default:               return <AlertTriangle size={13} className="text-amber-500" />;
  }
};

const getCategoryLabel = (category = '') => {
  switch (category) {
    case 'facility_issue': return 'Facility';
    case 'health_issue':   return 'Health';
    case 'safety_issue':   return 'Safety';
    case 'incident':       return 'Incident';
    default:               return 'Other';
  }
};

const formatTimeAgo = (dateString) => {
  if (!dateString) return '—';
  const diff = (new Date().getTime() - new Date(dateString).getTime()) / 1000;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

export default function IssuesListView({
  reports = [],
  events = [],
  loading = false,
  getStatusClass,
  viewingReport,
  setViewingReport,
  embedded = false,
}) {
  const sortedReports = [...reports].sort((a, b) => {
    return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
  });

  const showEventCol = !embedded;
  const colSpan = showEventCol ? 7 : 6;

  const tableContent = (
    <Table>
          <TableHeader>
            <tr>
              <TableHead className="w-32">Key</TableHead>
              <TableHead>Summary &amp; Category</TableHead>
              <TableHead>Center</TableHead>
              {showEventCol && <TableHead className="w-40">Event</TableHead>}
              <TableHead className="w-32">Status</TableHead>
              <TableHead className="w-28">Updated</TableHead>
              <TableHead className="w-40">Reporter</TableHead>
            </tr>
          </TableHeader>
          <tbody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={colSpan} className="py-16 text-center">
                  <div className="inline-block w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-2" />
                  <p className="text-xs font-medium text-slate-400">Loading issue reports...</p>
                </TableCell>
              </TableRow>
            ) : sortedReports.length === 0 ? (
              <TableRow>
                <TableCell colSpan={colSpan} className="py-16 text-center">
                  <AlertTriangle size={28} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No issue reports found</p>
                  <p className="text-xs text-slate-400 mt-1">Try adjusting your filters or search query.</p>
                </TableCell>
              </TableRow>
            ) : (
              sortedReports.map((report) => {
                const statusKey = typeof report.status === 'object' ? report.status?.status_key : report.status || 'open';
                const reporterName = report.reporter?.name || report.reported_by_user?.name || report.reporter?.first_name || 'Officer';
                const initials = (report.reporter?.first_name?.[0] || report.reporter?.name?.[0] || reporterName?.[0] || 'U').toUpperCase();
                const mediaCount = (report.attachments?.length || report.attachment_urls?.length || (report.attachment_url ? 1 : 0));
                const isSelected = viewingReport?.report_id === report.report_id;
                const matchedEvent = showEventCol ? resolveItemEvent(report, events) : null;

                return (
                  <TableRow
                    key={report.report_id}
                    isSelected={isSelected}
                    onClick={() => setViewingReport(report)}
                    className="cursor-pointer group"
                  >
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="shrink-0">{getCategoryIcon(report.category)}</span>
                        <span className="text-xs font-mono font-semibold text-blue-600 dark:text-[#579DFF] group-hover:underline">
                          {report.report_id}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-medium text-slate-900 dark:text-[#DEE4EA] truncate">
                          {report.title}
                        </span>
                        <span className="text-[10px] font-medium text-slate-400 dark:text-[#8C9BAB] shrink-0">
                          · {getCategoryLabel(report.category)}
                        </span>
                        {mediaCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400 dark:text-[#8C9BAB] shrink-0">
                            <Paperclip size={10} />
                            {mediaCount}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-[#B6C2CF] max-w-[200px]">
                        <MapPin size={12} className="text-slate-400 shrink-0" />
                        <span className="truncate">{report.center?.name || '—'}</span>
                      </div>
                    </TableCell>
                    {showEventCol && (
                      <TableCell>
                        {matchedEvent ? (
                          <span
                            title={matchedEvent.name}
                            className="inline-flex items-center gap-1.5 max-w-[160px] rounded px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200/80 dark:bg-[#282E33] dark:text-[#B6C2CF] dark:border-[#38414A]"
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                                !matchedEvent.ended_at ? 'bg-emerald-500' : 'bg-slate-400'
                              }`}
                            />
                            <span className="truncate">{matchedEvent.name}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-400 dark:text-[#8C9BAB]">
                            <Calendar size={11} className="opacity-60" />
                            <span>General</span>
                          </span>
                        )}
                      </TableCell>
                    )}
                    <TableCell>
                      <span className={`inline-block whitespace-nowrap px-2 py-0.5 text-[10px] font-bold rounded border uppercase tracking-wide ${getStatusClass(statusKey)}`}>
                        {statusKey?.replace('_', ' ')}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 dark:text-[#8C9BAB] tabular-nums">
                      {formatTimeAgo(report.created_at)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 min-w-0 max-w-[160px]">
                        <div
                          className="w-6 h-6 rounded-full bg-blue-600 dark:bg-[#0C66E4] text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                          title={`Reported by: ${reporterName}`}
                        >
                          {initials}
                        </div>
                        <span className="text-xs text-slate-700 dark:text-[#B6C2CF] truncate">
                          {reporterName}
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </tbody>
        </Table>
  );

  if (embedded) {
    return tableContent;
  }

  return (
    <div className="h-[calc(100vh-17.5rem)] min-h-[380px] bg-white dark:bg-[#1D2125] rounded-lg border border-slate-200 dark:border-[#2C333A] flex flex-col overflow-hidden shadow-xs">
      <div className="flex-1 min-h-0 overflow-auto jira-table-scroll">
        {tableContent}
      </div>

      {/* Jira-Style Sticky Footer */}
      <div className="shrink-0 flex items-center justify-center border-t border-slate-200 dark:border-[#2C333A] bg-slate-50/95 dark:bg-[#1D2125] px-4 py-2 text-xs font-medium text-slate-500 dark:text-[#9FADBC] tabular-nums">
        {sortedReports.length} of {sortedReports.length}
      </div>
    </div>
  );
}
