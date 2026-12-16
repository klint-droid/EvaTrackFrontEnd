import API from '../../api';
import type { PaginatedResponse, NotificationItem } from '../types';
import type { SmsDeliveryMeta } from './sendAlert';

export type AlertsListResponse = PaginatedResponse<NotificationItem> & {
    all_total?: number;
    delivered_total?: number;
    failed_total?: number;
};

export interface RetryAlertResponse {
    message: string;
    notif_id: number | string;
    status: 'sent' | 'failed' | 'scheduled' | 'pending' | 'cancelled';
    retry_count?: number;
    sms_delivery?: SmsDeliveryMeta | null;
    data?: NotificationItem;
}

export const getAlerts = async (
    page: number = 1,
    eventId?: string | number,
    status?: string
): Promise<AlertsListResponse> => {
    let url = `/api/notifications?page=${page}`;
    if (eventId) url += `&event_id=${eventId}`;
    if (status) url += `&status=${encodeURIComponent(status)}`;
    const res = await API.get<AlertsListResponse>(url);
    return res.data;
};

export const getFailedAlerts = async (
    page: number = 1,
    eventId?: string | number
): Promise<PaginatedResponse<NotificationItem>> => {
    let url = `/api/notifications/failed?page=${page}`;
    if (eventId) url += `&event_id=${eventId}`;
    const res = await API.get<PaginatedResponse<NotificationItem>>(url);
    return res.data;
};

export const retryFailedAlert = async (
    notifId: string | number
): Promise<RetryAlertResponse> => {
    const res = await API.post<RetryAlertResponse>(
        `/api/notifications/${notifId}/retry`,
        {},
        { timeout: 45000 }
    );
    return res.data;
};

