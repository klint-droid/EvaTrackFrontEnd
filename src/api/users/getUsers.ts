import API from "../../api";
import type { User, PaginatedResponse } from "../types";

export interface GetUsersResponse extends PaginatedResponse<User> {
    counts?: {
        active: number;
        archived: number;
    };
}

export const getUsers = async (
    page: number = 1,
    search?: string,
    role?: string,
    status: "active" | "archived" | "all" = "active"
): Promise<GetUsersResponse> => {
    let url = `/api/users?page=${page}&status=${encodeURIComponent(status)}`;
    if (search) url += `&q=${encodeURIComponent(search)}`;
    if (role) url += `&role=${encodeURIComponent(role)}`;

    const response = await API.get<GetUsersResponse>(url);
    return response.data;
};
