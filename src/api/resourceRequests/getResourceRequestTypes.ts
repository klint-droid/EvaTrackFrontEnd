import API from '../../api';
import type { ResourceRequestType } from '../types/resourceRequest';

export interface GetResourceRequestTypesResponse {
    data: ResourceRequestType[];
}

export const getResourceRequestTypes = async (): Promise<ResourceRequestType[]> => {
    const response = await API.get<GetResourceRequestTypesResponse>('/api/resource-request-types');
    return response.data?.data ?? [];
};
