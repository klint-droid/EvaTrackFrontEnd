import React from 'react';
import {
  MapPin, Droplet, Utensils, HeartPulse, Home, Box, Inbox, Calendar
} from 'lucide-react';
import { Table, TableHeader, TableRow, TableHead, TableCell } from '../../ui/Table';
import { resolveItemEvent } from '../ui/EventLogView';

const getResourceTheme = (resourceType = '') => {
  const lower = resourceType.toLowerCase();
  if (lower.includes('water') || lower.includes('drink')) {
    return { icon: <Droplet size={14} className="text-sky-500" />, label: 'Water' };
  }
  if (lower.includes('food') || lower.includes('rice') || lower.includes('meal') || lower.includes('canned')) {
    return { icon: <Utensils size={14} className="text-amber-500" />, label: 'Food' };
  }
  if (lower.includes('med') || lower.includes('aid') || lower.includes('health') || lower.includes('doctor')) {
    return { icon: <HeartPulse size={14} className="text-rose-500" />, label: 'Medical' };
  }
  if (lower.includes('tent') || lower.includes('blanket') || lower.includes('mat') || lower.includes('shelter')) {
    return { icon: <Home size={14} className="text-indigo-500" />, label: 'Shelter' };
  }
  return { icon: <Box size={14} className="text-slate-400" />, label: 'Logistics' };
};

const formatTimeAgo = (dateString) => {
  if (!dateString) return 'Just now';
  const diff = (new Date().getTime() - new Date(dateString).getTime()) / 1000;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

export default function RequestsListView({
  requests = [],
  events = [],
  loading = false,
  getStatusClass,
  viewingRequest,
  setViewingRequest,
  embedded = false,
}) {
  const sortedRequests = [...requests].sort((a, b) => {
    return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
  });

  const showEventCol = !embedded;
  const colSpan = showEventCol ? 8 : 7;

  const tableContent = (
    <Table>
          <TableHeader>
            <tr>
              <TableHead className="w-32">Request ID</TableHead>
              <TableHead>Resource Supply Item</TableHead>
              <TableHead className="w-28">Quantity</TableHead>
              <TableHead>Evacuation Center</TableHead>
              {showEventCol && <TableHead className="w-40">Event</TableHead>}
              <TableHead className="w-32 text-center">Status</TableHead>
              <TableHead className="w-40">Requester</TableHead>
              <TableHead className="w-24 text-right">Requested</TableHead>
            </tr>
          </TableHeader>
          <tbody>
            {loading && sortedRequests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={colSpan} className="py-16 text-center">
                  <div className="inline-block w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-2" />
                  <p className="text-xs font-medium text-slate-400">Loading resource requests...</p>
                </TableCell>
              </TableRow>
            ) : sortedRequests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={colSpan} className="py-16 text-center">
                  <Inbox size={28} className="text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No resource requests found</p>
                  <p className="text-xs text-slate-400 mt-1">Submit a new request to see it listed here in real-time.</p>
                </TableCell>
              </TableRow>
            ) : (
              sortedRequests.map((req) => {
                const statusKey = req.status?.status_key || req.status || 'pending';
                const shortId = req.request_id?.slice(-8) || req.request_id;
                const resourceTheme = getResourceTheme(req.resource_type);
                const requesterName = req.requester?.name || req.requester?.first_name || 'Officer';
                const initials = (req.requester?.first_name?.[0] || req.requester?.name?.[0] || 'U').toUpperCase();
                const isSelected = viewingRequest?.request_id === req.request_id;
                const matchedEvent = showEventCol ? resolveItemEvent(req, events) : null;

                return (
                  <TableRow
                    key={req.request_id}
                    isSelected={isSelected}
                    onClick={() => setViewingRequest(req)}
                    className="cursor-pointer group"
                  >
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="shrink-0">{resourceTheme.icon}</span>
                        <span className="font-mono text-xs font-semibold text-blue-600 dark:text-[#579DFF] group-hover:underline">
                          {shortId}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-xs">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 dark:text-[#DEE4EA] truncate capitalize">
                          {req.resource_type || (req.request_type ? `${req.request_type} Request` : 'Supplies')}
                        </p>
                        {req.description && (
                          <p className="text-[11px] text-slate-400 dark:text-[#8C9BAB] truncate">
                            {req.description}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-semibold text-blue-600 dark:text-[#579DFF] tabular-nums">
                      {req.quantity ? `${req.quantity.toLocaleString()} ${req.unit || 'units'}` : '—'}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-[#B6C2CF] max-w-[200px]">
                        <MapPin size={12} className="text-slate-400 shrink-0" />
                        <span className="truncate">{req.center?.name || 'Unspecified Center'}</span>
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
                    <TableCell className="text-center">
                      <span className={`whitespace-nowrap px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border ${getStatusClass(statusKey)}`}>
                        {statusKey.toUpperCase()}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 min-w-0 max-w-[160px]">
                        <div
                          className="w-6 h-6 rounded-full bg-blue-600 dark:bg-[#0C66E4] text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                          title={`Requested by: ${requesterName}`}
                        >
                          {initials}
                        </div>
                        <span className="text-xs text-slate-700 dark:text-[#B6C2CF] truncate">
                          {requesterName}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-slate-500 dark:text-[#8C9BAB] tabular-nums">
                      {formatTimeAgo(req.created_at)}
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
        {sortedRequests.length} of {sortedRequests.length}
      </div>
    </div>
  );
}
