import API from "../../api";
import type { User } from "../types";

export interface RestoreUserResponse {
    message: string;
    user: User;
}

export const restoreUser = async (userId: string): Promise<RestoreUserResponse> => {
    const response = await API.post<RestoreUserResponse>(`/api/users/${userId}/restore`);
    return response.data;
};
