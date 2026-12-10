import API from '../../api';

export interface MentionableUser {
  user_id: string;
  name: string;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  role_key?: string | null;
  role_name?: string | null;
  assigned_center_id?: string | null;
  assigned_center_name?: string | null;
}

export const getMentionableUsers = async (q?: string): Promise<MentionableUser[]> => {
  const res = await API.get<{ data: MentionableUser[] }>('/api/users/mentionable', {
    params: q ? { q } : undefined,
  });
  return res.data?.data ?? [];
};
