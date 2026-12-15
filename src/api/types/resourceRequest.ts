import type { User } from './user';
import type { Center } from './evacuationCenter';

export interface ResourceRequestStatus {
    status_id: number;
    status_key: 'pending' | 'acknowledged' | 'approved' | 'rejected' | 'delivered';
    status_label: string;
}

export interface ResourceRequestType {
    type_id: number;
    type_key: string;
    type_label: string;
    category: 'resource' | 'personnel' | 'other' | string;
}

export interface ResourceRequest {
    request_id: string;
    evacuation_center_id: string;
    requested_by: string;
    handled_by: string | null;
    resource_type_id?: number | null;
    resource_type: string;
    category?: string | null;
    request_category?: string | null;
    quantity: number;
    description: string | null;
    status_id: number;
    created_at: string;
    updated_at: string;

    // Eager loaded relations:
    center?: Center;
    requester?: User;
    handler?: User | null;
    status?: ResourceRequestStatus;
    type?: ResourceRequestType | null;
}
