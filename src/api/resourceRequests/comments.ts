import API from '../../api';
import type { TicketCommentAuthor } from '../centerIssueReports/comments';

export interface ResourceRequestComment {
  comment_id: number;
  request_id: string;
  user_id: string;
  body: string;
  created_at: string;
  updated_at: string;
  author: TicketCommentAuthor | null;
}

export const getResourceRequestComments = async (
  requestId: string
): Promise<ResourceRequestComment[]> => {
  const res = await API.get<{ data: ResourceRequestComment[] }>(
    `/api/resource-requests/${encodeURIComponent(requestId)}/comments`
  );
  return res.data?.data ?? [];
};

export const createResourceRequestComment = async (
  requestId: string,
  body: string,
  mentionedUserIds: string[] = []
): Promise<ResourceRequestComment> => {
  const res = await API.post<{ data: ResourceRequestComment }>(
    `/api/resource-requests/${encodeURIComponent(requestId)}/comments`,
    { body, mentioned_user_ids: mentionedUserIds }
  );
  return res.data.data;
};

export const deleteResourceRequestComment = async (
  requestId: string,
  commentId: number
): Promise<void> => {
  await API.delete(
    `/api/resource-requests/${encodeURIComponent(requestId)}/comments/${commentId}`
  );
};
