import API from '../../api';

export interface SendAlertPayload {
    message: string;
    channel: 'sms' | 'push' | 'both';
    target_filter: 'all' | 'evacuated' | 'not_evacuated';
    evacuation_event_id?: string | null;
    evacuation_center_id?: string | null;
    scheduled_at?: string | null;
    is_recurring?: boolean;
    recurrence_type?: 'hourly' | 'daily' | 'weekly' | 'custom' | null;
    recurrence_end_at?: string | null;
    recurrence_interval_value?: number | null;
    recurrence_interval_unit?: 'minutes' | 'hours' | 'days' | 'weeks' | null;
    recurrence_interval_minutes?: number | null;
}

export interface SmsDeliveryMeta {
    attempts?: number;
    retries?: number;
    max_retries?: number;
    manual_retries?: number;
    sent_count?: number;
    pending_count?: number;
    failed_count?: number;
    last_error?: string | null;
    failed_at?: string | null;
    retried_at?: string | null;
}

export interface SendAlertResponse {
    message: string;
    notif_id: number | string;
    status: 'sent' | 'failed' | 'scheduled' | 'pending' | 'cancelled';
    retry_count?: number;
    recipient_count: number;
    sms_delivery?: SmsDeliveryMeta | null;
}

export const sendAlert = async (data: SendAlertPayload): Promise<SendAlertResponse> => {
    const res = await API.post<SendAlertResponse>('/api/notifications', data, {
        timeout: 45000,
    });
    return res.data;
};
