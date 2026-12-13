import API from "../../api";

export interface AssignmentLogEntry {
  assignment_id: number;
  user_id: string;
  user_name: string;
  user_contact_number?: string | null;
  evacuation_center_id: string;
  center_name: string;
  event_id?: string | null;
  event_name?: string | null;
  status: "active" | "transferred" | "completed" | string;
  assigned_at?: string | null;
  relieved_at?: string | null;
  assigned_by_name?: string | null;
  remarks?: string | null;
  created_at?: string | null;
}

export const getAssignmentLogs = async (): Promise<AssignmentLogEntry[]> => {
  const res = await API.get<{ data: AssignmentLogEntry[] }>("/api/users/assignment-logs");
  return res.data?.data ?? [];
};
