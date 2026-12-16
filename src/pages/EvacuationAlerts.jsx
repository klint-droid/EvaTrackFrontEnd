import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
    Bell, Plus, Eye, Trash2, Clock, RefreshCw,
    ChevronLeft, ChevronRight, MoreHorizontal,
    Search, Filter, CheckCircle2, Play, XCircle, AlertTriangle
} from 'lucide-react';

import { getAlerts, getFailedAlerts, retryFailedAlert } from '../api/alerts/getAlerts';
import { cancelAlert } from '../api/alerts/cancelAlert';
import { getEvents } from '../api/events/getEvents';
import { can } from '../utils/roles';
import CreateAlertForm from '../components/alerts/CreateAlertForm';
import AlertDetailModal from '../components/alerts/AlertDetailModal';
import { useAlert } from '../context/AlertContext';
import { Table, TableHeader, TableRow, TableHead, TableCell, RowMenu, StatusBadge } from '../ui/Table';
import { TableLayout } from '../components/ui/TableLayout';
import WorkspaceTabs from '../components/ui/WorkspaceTabs';
import Pagination from '../components/ui/Pagination';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Megaphone, Building2 } from "lucide-react";
import { parseAlertMessage } from '../utils/alertMessageParser';

// Module-level cache to persist alerts data across route navigation
let alertsCache = null;
let alertsCacheTime = 0;
const CACHE_DURATION = 30000; // 30 seconds cache expiration

const formatFriendlySmsError = (rawError) => {
    const raw = String(rawError || '').trim();
    const lower = raw.toLowerCase();
    if (!raw) return 'SMS delivery failed. Please check the SMS gateway and try again.';
    if (lower.includes('curl error 6') || lower.includes('could not resolve host')) {
        return 'Unable to reach SMS gateway. Please check internet connection.';
    }
    if (lower.includes('curl error 7') || lower.includes('failed to connect') || lower.includes('connection refused')) {
        return 'SMS gateway is unreachable. Make sure the SMS Gateway server is online.';
    }
    if (lower.includes('curl error 28') || lower.includes('timed out') || lower.includes('timeout')) {
        return 'SMS gateway timed out. The server took too long to respond.';
    }
    if (lower.includes('http 401') || lower.includes('unauthorized')) {
        return 'SMS gateway authentication failed. Please check gateway credentials.';
    }
    if (lower.includes('http 403') || lower.includes('forbidden')) {
        return 'SMS gateway denied access. Please check gateway permissions.';
    }
    if (lower.includes('http 404')) {
        return 'SMS gateway endpoint not found. Please verify gateway URL settings.';
    }
    if (lower.includes('http 429') || lower.includes('too many requests')) {
        return 'SMS gateway rate limit reached. Please wait a moment and try again.';
    }
    if (/\bhttp 5\d\d\b/.test(lower)) {
        return 'SMS gateway service is temporarily unavailable. Please retry shortly.';
    }
    return raw
        .replace(/\s*\(see https?:\/\/[^)]+\)/gi, '')
        .replace(/\s+for https?:\/\/\S+/gi, '')
        .trim();
};

const getManualRetryCount = (alert) => {
    if (typeof alert?.retry_count === 'number') return alert.retry_count;
    if (typeof alert?.sms_delivery?.manual_retries === 'number') return alert.sms_delivery.manual_retries;
    return 0;
};

const formatRecurrence = (alert) => {
    if (!alert.is_recurring) return '';
    if (alert.recurrence_type === 'custom') {
        if (alert.recurrence_interval_value && alert.recurrence_interval_unit) {
            return `EVERY ${alert.recurrence_interval_value} ${alert.recurrence_interval_unit.toUpperCase()}`;
        }
        if (alert.recurrence_interval_minutes) {
            const mins = alert.recurrence_interval_minutes;
            if (mins % 1440 === 0) return `EVERY ${mins / 1440} DAYS`;
            if (mins % 60 === 0) return `EVERY ${mins / 60} HOURS`;
            return `EVERY ${mins} MINS`;
        }
        return 'CUSTOM';
    }
    return alert.recurrence_type || 'RECURRING';
};

export default function EvacuationAlerts() {
    const queryClient = useQueryClient();
    const [searchParams, setSearchParams] = useSearchParams();
    const [alerts, setAlerts] = useState(alertsCache?.alerts || []);
    const [pagination, setPagination] = useState(alertsCache?.pagination || {});
    const [activeTab, setActiveTab] = useState(() => {
        const tabParam = searchParams.get('tab');
        if (tabParam === 'failed' || tabParam === 'delivered' || tabParam === 'all') return tabParam;
        return alertsCache?.activeTab || 'all';
    });
    const [allTotal, setAllTotal] = useState(alertsCache?.allTotal ?? 0);
    const [deliveredTotal, setDeliveredTotal] = useState(alertsCache?.deliveredTotal ?? 0);
    const [failedTotal, setFailedTotal] = useState(alertsCache?.failedTotal ?? 0);
    const [retryingId, setRetryingId] = useState(null);
    const [loading, setLoading] = useState(!alertsCache);
    const [createModal, setCreateModal] = useState(false);
    const [detailId, setDetailId] = useState(() => searchParams.get('notif') || null);
    const [events, setEvents] = useState(alertsCache?.events || []);
    const [selectedEvent, setSelectedEvent] = useState(alertsCache?.selectedEvent || '');
    const { showAlert, showConfirm } = useAlert();
    
    // Search & Filter state
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [channelFilter, setChannelFilter] = useState('');
    const [showFilters, setShowFilters] = useState(false);

    const canCreate = can('alerts:create');

    const fetchAlerts = async (page = 1, forceLoading = false, tabOverride = activeTab, silent = false) => {
        if (!silent && (!alertsCache || forceLoading)) {
            setLoading(true);
        }
        try {
            const res = tabOverride === 'failed'
                ? await getFailedAlerts(page, selectedEvent || undefined)
                : tabOverride === 'delivered'
                    ? await getAlerts(page, selectedEvent || undefined, 'delivered')
                    : await getAlerts(page, selectedEvent || undefined);
            const alertsList = res.data || [];
            const nextAllTotal = res.all_total ?? (tabOverride === 'all' ? (res.total ?? alertsList.length) : allTotal);
            const nextDeliveredTotal = res.delivered_total ?? (tabOverride === 'delivered' ? (res.total ?? alertsList.length) : deliveredTotal);
            const nextFailedTotal = res.failed_total ?? (
                tabOverride === 'failed'
                    ? (res.total ?? alertsList.length)
                    : alertsList.filter(a => a.status === 'failed' || (a.failed_logs_count || 0) > 0).length
            );

            setAlerts(alertsList);
            setPagination(res);
            setAllTotal(nextAllTotal);
            setDeliveredTotal(nextDeliveredTotal);
            setFailedTotal(nextFailedTotal);

            alertsCache = {
                alerts: alertsList,
                pagination: res,
                activeTab: tabOverride,
                allTotal: nextAllTotal,
                deliveredTotal: nextDeliveredTotal,
                failedTotal: nextFailedTotal,
                events: alertsCache?.events || events,
                selectedEvent: selectedEvent || '',
            };
            alertsCacheTime = Date.now();
            if (detailId) {
                queryClient.invalidateQueries({ queryKey: ['alertDetail', detailId] });
            }
        } catch (err) {
            console.error(err);
        } finally {
            if (!silent) {
                setLoading(false);
            }
        }
    };

    // React to bell notification deep-links (?tab=failed&notif=49)
    useEffect(() => {
        const tabParam = searchParams.get('tab');
        const notifParam = searchParams.get('notif');
        if (tabParam && ['all', 'delivered', 'failed'].includes(tabParam) && tabParam !== activeTab) {
            setActiveTab(tabParam);
        }
        if (notifParam) {
            setDetailId(notifParam);
            const next = new URLSearchParams(searchParams);
            next.delete('notif');
            next.delete('tab');
            setSearchParams(next, { replace: true });
        }
    }, [searchParams]);

    useEffect(() => {
        if (!alertsCache?.events?.length) {
            getEvents().then(res => {
                const list = res.data || [];
                setEvents(list);
                if (alertsCache) alertsCache.events = list;
            });
        }
    }, []);

    useEffect(() => {
        const now = Date.now();
        const isCacheExpired = !alertsCacheTime || (now - alertsCacheTime > CACHE_DURATION);
        const eventChanged = alertsCache && alertsCache.selectedEvent !== (selectedEvent || '');
        const tabChanged = alertsCache && alertsCache.activeTab !== activeTab;

        if (isCacheExpired || eventChanged || tabChanged || !alertsCache) {
            fetchAlerts(1, !alertsCache || eventChanged || tabChanged, activeTab);
        }
    }, [selectedEvent, activeTab]);

    // Silently auto-poll every 5 seconds while any SMS alert on screen is still 'pending' (Sending...)
    // so the main table flips automatically to Delivered / Partially Delivered / Failed without manual refresh
    const hasPendingAlerts = alerts.some(
        (a) => a.status === 'pending' || (a.pending_logs_count || 0) > 0 || (a.sms_delivery?.pending_count || 0) > 0
    );

    useEffect(() => {
        if (!hasPendingAlerts) return undefined;
        const timer = setInterval(() => {
            fetchAlerts(pagination.current_page || 1, false, activeTab, true);
        }, 5000);
        return () => clearInterval(timer);
    }, [hasPendingAlerts, pagination.current_page, activeTab, selectedEvent]);

    const handleRetry = async (id) => {
        if (retryingId) return;
        setRetryingId(id);
        try {
            const res = await retryFailedAlert(id);
            alertsCache = null;
            queryClient.invalidateQueries({ queryKey: ['alertDetail', id] });
            const retryNum = res.retry_count ?? res.sms_delivery?.manual_retries;
            if (res.status === 'pending') {
                showAlert(
                    res.message || `Retry${retryNum ? ` #${retryNum}` : ''} queued on SMS gateway. Tracking live delivery...`,
                    'SMS Retry Queued',
                    'info'
                );
            } else if (res.status === 'sent') {
                showAlert(
                    res.message || `Retry${retryNum ? ` #${retryNum}` : ''} succeeded! SMS alert delivered.`,
                    'SMS Delivered',
                    'success'
                );
            } else {
                const reason = formatFriendlySmsError(res.sms_delivery?.last_error || res.message);
                showAlert(
                    res.message || `Retry${retryNum ? ` #${retryNum}` : ''} failed: ${reason}`,
                    `Retry${retryNum ? ` #${retryNum}` : ''} Failed`,
                    'danger'
                );
            }
            fetchAlerts(pagination.current_page || 1, true, activeTab);
        } catch (err) {
            let errMsg = 'Unable to retry SMS alert right now. Please try again.';
            if (err?.code === 'ECONNABORTED') {
                errMsg = 'The retry request timed out while waiting for the SMS gateway. Please check the gateway and try again.';
            } else if (!err?.response) {
                errMsg = 'Cannot reach the EvaTrack server. Please check your network connection.';
            } else if (err.response?.data?.message) {
                errMsg = formatFriendlySmsError(err.response.data.message);
            }
            showAlert(errMsg, 'Retry Error', 'danger');
            fetchAlerts(pagination.current_page || 1, true, activeTab);
        } finally {
            setRetryingId(null);
        }
    };

    const handleCancel = async (id) => {
        showConfirm(
            'Are you sure you want to delete this alert dispatch record?',
            async () => {
                try {
                    await cancelAlert(id);
                    alertsCache = null;
                    if (String(detailId) === String(id)) {
                        setDetailId(null);
                    }
                    queryClient.removeQueries({ queryKey: ['alertDetail', id] });
                    showAlert('Alert record deleted successfully.', 'Success', 'success');
                    fetchAlerts(pagination.current_page || 1, true);
                } catch (err) {
                    showAlert(err.response?.data?.message || 'Failed to delete alert record.', 'Error', 'danger');
                }
            },
            'Delete Alert Record',
            'danger',
            'Delete'
        );
    };





    // Client-side filtering for search & filters
    const filteredAlerts = alerts.filter(alert => {
        const matchesSearch = alert.message?.toLowerCase().includes(searchTerm.toLowerCase()) || 
                              alert.notif_id?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = !statusFilter || alert.status === statusFilter;
        const matchesChannel = !channelFilter || alert.channel === channelFilter || (channelFilter === 'both' && alert.channel === 'both');

        return matchesSearch && matchesStatus && matchesChannel;
    });

    return (
        <div className="flex items-start font-sans text-left relative">
            {/* ─── Left Column: Main Content (shifts left when detail panel is open) ─── */}
            <div
                className={`flex-1 min-w-0 p-4 sm:p-5 space-y-4 transition-all duration-300 ${
                    detailId ? 'max-w-none' : 'max-w-6xl mx-auto'
                }`}
            >

                {/* ── Header ── */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-black text-slate-900 dark:text-slate-50 tracking-tight">Evacuation Alerts</h1>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                            Broadcast command, status monitor, and log dispatch control
                        </p>
                    </div>
                    {canCreate && (
                        <button type="button" onClick={() => { setDetailId(null); setCreateModal(true); }} className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all active:scale-[0.98] cursor-pointer"><Megaphone size={14} /><span>Create Broadcast Alert</span></button>
                    )}
                </div>

                {/* ── Workspace Tabs (All Dispatches | Delivered Alerts | Failed Alerts) ── */}
                <WorkspaceTabs
                    activeKey={activeTab}
                    onChange={(tabKey) => {
                        setActiveTab(tabKey);
                        setDetailId(null);
                    }}
                    tabs={[
                        {
                            key: 'all',
                            label: 'All Dispatches',
                            icon: Bell,
                            count: allTotal,
                        },
                        {
                            key: 'delivered',
                            label: 'Delivered Alerts',
                            icon: CheckCircle2,
                            count: deliveredTotal,
                            badgeClassName: deliveredTotal > 0
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                                : undefined,
                        },
                        {
                            key: 'failed',
                            label: 'Failed Alerts',
                            icon: AlertTriangle,
                            count: failedTotal,
                            badgeClassName: failedTotal > 0
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                                : undefined,
                        },
                    ]}
                />

                <TableLayout
                    title={
                        activeTab === 'failed'
                            ? 'Failed SMS & Broadcast Alerts'
                            : activeTab === 'delivered'
                                ? 'Delivered Alerts'
                                : 'SMS & Push Alerts'
                    }
                    badgeText={
                        loading
                            ? <span className="inline-block w-16 h-3 bg-blue-200/70 dark:bg-blue-800/60 rounded animate-pulse align-middle" />
                            : activeTab === 'failed'
                                ? `${pagination.total ?? alerts.length} Failed`
                                : activeTab === 'delivered'
                                    ? `${pagination.total ?? alerts.length} Delivered`
                                    : `${pagination.total || alerts.length} Dispatches`
                    }
                    subtitle={
                        activeTab === 'failed'
                            ? 'Alerts whose SMS delivery failed — inspect errors or trigger a manual retry from the actions menu'
                            : activeTab === 'delivered'
                                ? 'Emergency broadcasts successfully delivered with zero failed SMS recipients'
                                : 'Broadcast emergency warnings, SMS notifications, and mobile push alerts'
                    }
                    heightClass="h-[calc(100vh-16.5rem)] min-h-[380px]"
                    pagination={
                        <Pagination
                            currentPage={pagination.current_page || 1}
                            totalPages={pagination.last_page || 1}
                            totalEntries={pagination.total || alerts.length}
                            perPage={pagination.per_page || 10}
                            onPageChange={(page) => fetchAlerts(page, true, activeTab)}
                            onRefresh={() => fetchAlerts(pagination.current_page || 1, true, activeTab)}
                            isRefreshing={loading}
                            onCreate={canCreate ? () => { setDetailId(null); setCreateModal(true); } : undefined}
                            createLabel="Create Alert"
                        />
                    }
                >
                    <Table>
                        <TableHeader>
                            <tr>
                                <TableHead>Broadcast Message</TableHead>
                                <TableHead>Target</TableHead>
                                <TableHead className="text-center">Recipients</TableHead>
                                <TableHead>Delivery Status</TableHead>
                                <TableHead className="text-center">Retries</TableHead>
                                <TableHead>Timestamp</TableHead>
                                <TableHead className="w-16 text-right">Actions</TableHead>
                            </tr>
                        </TableHeader>
                        <tbody>
                            {loading ? (
                                [...Array(6)].map((_, i) => (
                                    <TableRow key={i} className="animate-pulse">
                                        <TableCell className="max-w-xs">
                                            <div className="py-1">
                                                <div className={`h-3.5 bg-slate-200 dark:bg-slate-700/80 rounded ${
                                                    i % 3 === 0 ? 'w-56' : i % 3 === 1 ? 'w-48' : 'w-64'
                                                }`} />
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className={`h-3.5 bg-slate-200 dark:bg-slate-700/80 rounded ${
                                                i % 2 === 0 ? 'w-32' : 'w-28'
                                            }`} />
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-1.5">
                                                <div className="w-5 h-5 bg-slate-100 dark:bg-slate-800 rounded-md" />
                                                <div className="w-8 h-3.5 bg-slate-200 dark:bg-slate-700/80 rounded" />
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-1.5">
                                                <div className="w-3.5 h-3.5 bg-slate-200 dark:bg-slate-700/80 rounded-full" />
                                                <div className="w-16 h-3 bg-slate-200 dark:bg-slate-700/80 rounded" />
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <div className="w-7 h-5 bg-slate-100 dark:bg-slate-800 rounded-md mx-auto" />
                                        </TableCell>
                                        <TableCell>
                                            <div className="w-28 h-3 bg-slate-100 dark:bg-slate-800 rounded" />
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="w-7 h-7 bg-slate-100 dark:bg-slate-800 rounded-lg ml-auto" />
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : filteredAlerts.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan="7" className="py-24 text-center text-slate-400 text-xs font-bold uppercase tracking-wider">
                                        {activeTab === 'failed'
                                            ? 'No failed alerts found.'
                                            : activeTab === 'delivered'
                                                ? 'No delivered alerts found.'
                                                : 'No matching dispatches found.'}
                                    </TableCell>
                                </TableRow>
                            ) : filteredAlerts.map(alert => (
                                <TableRow
                                    key={alert.notif_id}
                                    className={`group cursor-pointer hover:bg-blue-50/30 dark:hover:bg-blue-950/20 transition-all ${
                                        detailId === alert.notif_id ? 'bg-blue-50/50 dark:bg-blue-950/30' : ''
                                    }`}
                                    onClick={() => setDetailId(alert.notif_id)}
                                >
                                    <TableCell className="max-w-xs">
                                        {(() => {
                                            const { mainMessage, centerStatuses } = parseAlertMessage(alert.message);
                                            return (
                                                <div className="space-y-1">
                                                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate leading-snug">
                                                        {mainMessage || alert.message}
                                                    </p>
                                                    {centerStatuses.length > 0 && (
                                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded-[2px] bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/60">
                                                            <Building2 size={10} />
                                                            <span>Center Status ({centerStatuses.length})</span>
                                                        </span>
                                                    )}
                                                </div>
                                            );
                                        })()}
                                    </TableCell>
                                    <TableCell>
                                        {(alert.center?.evacuation_center_id || alert.evacuation_center_id) ? (
                                            <a
                                                href={`/evacuation-centers/${alert.center?.evacuation_center_id || alert.evacuation_center_id}`}
                                                className="text-xs font-bold text-blue-600 hover:underline hover:text-blue-700"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                {alert.center?.name || alert.evacuation_center?.name || 'Evacuation Center'}
                                            </a>
                                        ) : (
                                            <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                                                {alert.target_filter === 'evacuated'
                                                    ? 'Evacuated Households'
                                                    : alert.target_filter === 'not_evacuated'
                                                        ? 'Non-Evacuated'
                                                        : 'Public Broadcast'
                                                }
                                            </span>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-1.5">
                                            <div className="w-5 h-5 bg-blue-50 rounded-md flex items-center justify-center">
                                                <Bell size={10} className="text-blue-600" />
                                            </div>
                                            <span className="text-xs font-black text-slate-800 dark:text-slate-100 font-mono">
                                                {alert.recipients_count || 0}
                                            </span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div>
                                            {alert.status === 'sent' && (() => {
                                                const failedRecipients = alert.sms_delivery?.failed_count ?? alert.failed_logs_count ?? 0;
                                                const sentRecipients = alert.sms_delivery?.sent_count ?? alert.sent_logs_count ?? 0;
                                                const totalRecipients = (sentRecipients + failedRecipients) || alert.recipients_count || 0;
                                                const friendlyErr = alert.sms_delivery?.last_error
                                                    ? formatFriendlySmsError(alert.sms_delivery.last_error)
                                                    : null;

                                                if (failedRecipients > 0) {
                                                    return (
                                                        <div className="space-y-0.5" title={friendlyErr || undefined}>
                                                            <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                                                                <AlertTriangle size={14} />
                                                                Partially Delivered
                                                            </span>
                                                            <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                                                {sentRecipients}/{totalRecipients} sent ·{' '}
                                                                <span className="text-rose-600 dark:text-rose-400">
                                                                    {failedRecipients} failed
                                                                </span>
                                                            </p>
                                                        </div>
                                                    );
                                                }

                                                return (
                                                    <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                                                        <CheckCircle2 size={14} />
                                                        Delivered
                                                    </span>
                                                );
                                            })()}
                                            {alert.status === 'scheduled' && (
                                                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                                    <Clock size={14} />
                                                    Scheduled
                                                </span>
                                            )}
                                            {alert.status === 'pending' && (() => {
                                                const sentCount = alert.sms_delivery?.sent_count ?? alert.sent_logs_count ?? 0;
                                                const failedCount = alert.sms_delivery?.failed_count ?? alert.failed_logs_count ?? 0;
                                                const pendingCount = alert.sms_delivery?.pending_count ?? alert.pending_logs_count ?? 0;
                                                const totalCount = (sentCount + failedCount + pendingCount) || alert.recipients_count || 0;
                                                return (
                                                    <div className="space-y-0.5">
                                                        <span className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                                                            <RefreshCw size={13} className="animate-spin" />
                                                            Sending...
                                                        </span>
                                                        {totalCount > 0 && (
                                                            <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                                                {sentCount}/{totalCount} confirmed
                                                                {failedCount > 0 ? (
                                                                    <> · <span className="text-rose-600 dark:text-rose-400">{failedCount} failed</span></>
                                                                ) : null}
                                                            </p>
                                                        )}
                                                    </div>
                                                );
                                            })()}
                                            {alert.status === 'failed' && (() => {
                                                const failedRecipients = alert.sms_delivery?.failed_count ?? alert.failed_logs_count ?? 0;
                                                const friendlyErr = alert.sms_delivery?.last_error
                                                    ? formatFriendlySmsError(alert.sms_delivery.last_error)
                                                    : null;
                                                return (
                                                    <div className="space-y-0.5">
                                                        <span className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                                                            <XCircle size={14} />
                                                            Failed
                                                            {failedRecipients > 0 && (
                                                                <span className="text-[10px] font-bold text-rose-500/90 dark:text-rose-400/90">
                                                                    ({failedRecipients} failed)
                                                                </span>
                                                            )}
                                                        </span>
                                                        {friendlyErr && (
                                                            <p
                                                                className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[230px]"
                                                                title={friendlyErr}
                                                            >
                                                                {friendlyErr}
                                                            </p>
                                                        )}
                                                    </div>
                                                );
                                            })()}
                                            {alert.status === 'completed' && (
                                                <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-600">
                                                    <CheckCircle2 size={14} />
                                                    Completed
                                                </span>
                                            )}
                                            {alert.status === 'cancelled' && (
                                                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                                                    <XCircle size={14} />
                                                    Stopped
                                                </span>
                                            )}
                                            {alert.is_recurring && (
                                                <p className={`text-[8px] font-extrabold mt-1.5 flex items-center gap-1 ${
                                                    alert.status === 'cancelled' || alert.status === 'failed' || alert.status === 'completed'
                                                        ? 'text-slate-400'
                                                        : 'text-blue-600'
                                                }`}>
                                                    {alert.status === 'scheduled' ? (
                                                        <RefreshCw size={8} className="animate-spin duration-1000" />
                                                    ) : (
                                                        <RefreshCw size={8} />
                                                    )}
                                                    <span className="uppercase tracking-widest">{formatRecurrence(alert)}</span>
                                                </p>
                                            )}
                                            {alert.status === 'scheduled' && alert.scheduled_at && (
                                                <p className="text-[9px] font-medium text-slate-400 mt-1 flex items-center gap-1">
                                                    {new Date(alert.scheduled_at).toLocaleString()}
                                                </p>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-center">
                                        {(() => {
                                            const retryCount = getManualRetryCount(alert);
                                            return (
                                                <span
                                                    title={`Manual retries clicked: ${retryCount}`}
                                                    className={`inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 text-xs font-bold font-mono rounded-md border ${
                                                        retryCount > 0
                                                            ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                                                            : 'bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                                                    }`}
                                                >
                                                    {retryCount}
                                                </span>
                                            );
                                        })()}
                                    </TableCell>
                                    <TableCell className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                        {alert.created_at
                                            ? new Date(alert.created_at).toLocaleString()
                                            : '—'}
                                    </TableCell>
                                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                                        <RowMenu
                                            onView={() => setDetailId(alert.notif_id)}
                                            actions={[
                                                ...(canCreate && (alert.status === 'failed' || (alert.failed_logs_count || 0) > 0)
                                                    ? [{
                                                        label: String(retryingId) === String(alert.notif_id) ? 'Retrying SMS...' : 'Retry Failed SMS',
                                                        onClick: () => handleRetry(alert.notif_id),
                                                    }]
                                                    : []),
                                                ...(alert.is_recurring && alert.status === 'scheduled' && canCreate
                                                    ? [{ label: 'Stop Recurring Broadcast', danger: true, onClick: () => handleCancel(alert.notif_id) }]
                                                    : []),
                                            ]}
                                            onDelete={canCreate ? () => handleCancel(alert.notif_id) : undefined}
                                        />
                                    </TableCell>
                                </TableRow>
                            ))}
                        </tbody>
                    </Table>
                </TableLayout>

            </div>

            {/* ─── View & Update Details Inline Side Panel ─── */}
            <AlertDetailModal
                notifId={detailId}
                onClose={() => setDetailId(null)}
                canManage={canCreate}
                onCancelRecurring={handleCancel}
                onRetryFailed={handleRetry}
                retrying={Boolean(retryingId && String(retryingId) === String(detailId))}
            />

            {/* Pop-up Form */}
            {createModal && (
                <CreateAlertForm
                    onClose={() => setCreateModal(false)}
                    onSent={(results = []) => {
                        alertsCache = null;
                        const failedResults = Array.isArray(results)
                            ? results.filter((r) => r?.status === 'failed')
                            : [];
                        const pendingResults = Array.isArray(results)
                            ? results.filter((r) => r?.status === 'pending')
                            : [];
                        if (failedResults.length > 0) {
                            showAlert(
                                failedResults[0]?.message ||
                                    'SMS alert failed to send and has been moved to Failed Alerts.',
                                'SMS Delivery Failed',
                                'danger'
                            );
                            setActiveTab('failed');
                            fetchAlerts(1, true, 'failed');
                        } else if (pendingResults.length > 0) {
                            showAlert(
                                pendingResults[0]?.message ||
                                    'SMS alert queued on gateway. Tracking live per-household delivery...',
                                'Alert Queued (Sending)',
                                'info'
                            );
                            setActiveTab('all');
                            fetchAlerts(1, true, 'all');
                        } else {
                            showAlert('Emergency broadcast alert dispatched successfully.', 'Alert Sent', 'success');
                            fetchAlerts(1, true, activeTab);
                        }
                    }}
                />
            )}
        </div>
    );
}
