import API from '../../api';

export interface TicketCommentAuthor {
  user_id: string;
  name: string;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  role_key?: string | null;
  role_name?: string | null;
}

export interface IssueReportComment {
  comment_id: number;
  report_id: string;
  user_id: string;
  body: string;
  created_at: string;
  updated_at: string;
  author: TicketCommentAuthor | null;
}

export const getIssueReportComments = async (reportId: string): Promise<IssueReportComment[]> => {
  const res = await API.get<{ data: IssueReportComment[] }>(
    `/api/center-issue-reports/${encodeURIComponent(reportId)}/comments`
  );
  return res.data?.data ?? [];
};

export const createIssueReportComment = async (
  reportId: string,
  body: string,
  mentionedUserIds: string[] = []
): Promise<IssueReportComment> => {
  const res = await API.post<{ data: IssueReportComment }>(
    `/api/center-issue-reports/${encodeURIComponent(reportId)}/comments`,
    { body, mentioned_user_ids: mentionedUserIds }
  );
  return res.data.data;
};

export const deleteIssueReportComment = async (
  reportId: string,
  commentId: number
): Promise<void> => {
  await API.delete(
    `/api/center-issue-reports/${encodeURIComponent(reportId)}/comments/${commentId}`
  );
};
