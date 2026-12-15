import API from "../../api";
import type { DeleteCenterResponse } from "../types/evacuationCenter";

export const toggleCenterStatus = async (
    centerId: number | string,
    status?: 'active' | 'inactive'
): Promise<any> => {
    if (!centerId || typeof centerId === 'object') {
        throw new Error('Invalid center ID provided for status update.');
    }
    const response = await API.patch(`/api/evacuation-centers/${centerId}/status`, status ? { status } : {});
    return response.data;
};

export const deleteCenter = async (centerId: number | string): Promise<DeleteCenterResponse> => {
    return toggleCenterStatus(centerId);
};