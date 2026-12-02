import API from "../../api";

export interface DeleteUnitResponse {
    message: string;
    data?: any;
}

export const toggleUnitStatus = async (
    centerId: string,
    unitId: number | string
): Promise<DeleteUnitResponse> => {
    const response = await API.patch<DeleteUnitResponse>(`/api/centers/${centerId}/units/${unitId}/status`);
    return response.data;
};

export const deleteUnit = async (
    centerId: string, 
    unitId: number | string
): Promise<DeleteUnitResponse> => {
    return toggleUnitStatus(centerId, unitId);
};
