import React, { useState, useRef, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, Send, Trash2, Loader2, AtSign, MapPin } from 'lucide-react';
import { useUserStore } from '../../store/useUserStore';
import { getMentionableUsers } from '../../api/users/getMentionableUsers';

const formatTimeAgo = (d) => {
  if (!d) return '';
  const diff = (Date.now() - new Date(d).getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

const formatFullDate = (d) => {
  if (!d) return '';
  return new Date(d).toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
};

const getRoleBadgeClass = (roleKey) => {
  switch (roleKey) {
    case 'super_admin':
      return 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/60';
    case 'evac_admin':
      return 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/60';
    case 'evac_personnel':
      return 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60';
    default:
      return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
  }
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function renderBodyWithMentions(body, knownNames) {
  if (!body) return null;
  const names = (knownNames || []).filter(Boolean).sort((a, b) => b.length - a.length);
  if (names.length === 0) return body;

  const pattern = new RegExp(`(@(?:${names.map(escapeRegex).join('|')}))(?=\\s|$|[.,!?;:])`, 'gi');
  const parts = body.split(pattern);

  return parts.map((part, idx) => {
    if (part.startsWith('@') && names.some((n) => `@${n}`.toLowerCase() === part.toLowerCase())) {
      return (
        <span
          key={idx}
          className="inline-block px-1.5 py-0.5 mx-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold border border-blue-200/70 dark:border-blue-800/60"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function CommentsSection({
  entityId,
  queryKeyPrefix,
  fetchComments,
  createComment,
  deleteComment,
  compact = false,
}) {
  const queryClient = useQueryClient();
  const currentUser = useUserStore((state) => state.user);
  const isAdmin = useUserStore((state) => state.isSuperAdmin() || state.isAdmin());

  const [draft, setDraft] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [mentionTrigger, setMentionTrigger] = useState(null); // { start, end, query }
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(0);
  const [selectedMentions, setSelectedMentions] = useState({}); // { [user_id]: name }
  const textareaRef = useRef(null);

  const queryKey = [queryKeyPrefix, entityId];

  const { data: comments = [], isLoading } = useQuery({
    queryKey,
    queryFn: () => fetchComments(entityId),
    enabled: Boolean(entityId),
    staleTime: 1000 * 15,
  });

  const { data: mentionableUsers = [] } = useQuery({
    queryKey: ['mentionableUsers'],
    queryFn: () => getMentionableUsers(),
    staleTime: 1000 * 60 * 5,
  });

  const knownUserNames = useMemo(
    () => mentionableUsers.map((u) => u.name).filter(Boolean),
    [mentionableUsers]
  );

  // Filter teammates for the @mention popover (exclude current user)
  const mentionSuggestions = useMemo(() => {
    if (!mentionTrigger) return [];
    const q = mentionTrigger.query.trim().toLowerCase();
    const myId = currentUser?.user_id ? String(currentUser.user_id) : '';

    return mentionableUsers
      .filter((u) => {
        if (myId && String(u.user_id) === myId) return false;
        if (!q) return true;
        return (
          (u.name || '').toLowerCase().includes(q) ||
          (u.email || '').toLowerCase().includes(q) ||
          (u.role_name || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 6);
  }, [mentionTrigger, mentionableUsers, currentUser]);

  // Resolve all mentioned user_ids currently present in draft text
  const resolveMentionedIds = (text) => {
    const lowerText = text.toLowerCase();
    const ids = new Set();

    // 1. Explicitly picked mentions still present in text
    Object.entries(selectedMentions).forEach(([uid, name]) => {
      if (name && lowerText.includes(`@${name.toLowerCase()}`)) {
        ids.add(uid);
      }
    });

    // 2. Fallback: manually typed @Full Name matching an active staff user
    const myId = currentUser?.user_id ? String(currentUser.user_id) : '';
    mentionableUsers.forEach((u) => {
      if (myId && String(u.user_id) === myId) return;
      if (u.name && lowerText.includes(`@${u.name.toLowerCase()}`)) {
        ids.add(String(u.user_id));
      }
    });

    return Array.from(ids);
  };

  const activeTaggedCount = useMemo(
    () => resolveMentionedIds(draft).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [draft, selectedMentions, mentionableUsers, currentUser]
  );

  const addMutation = useMutation({
    mutationFn: ({ body, mentionedUserIds }) => createComment(entityId, body, mentionedUserIds),
    onSuccess: (created) => {
      setDraft('');
      setSelectedMentions({});
      setMentionTrigger(null);
      setErrorMsg('');
      queryClient.setQueryData(queryKey, (prev = []) => [...prev, created]);
    },
    onError: (err) => {
      setErrorMsg(err?.response?.data?.message || 'Failed to post comment. Please try again.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (commentId) => deleteComment(entityId, commentId),
    onSuccess: (_data, commentId) => {
      queryClient.setQueryData(queryKey, (prev = []) =>
        prev.filter((c) => c.comment_id !== commentId)
      );
    },
    onError: (err) => {
      setErrorMsg(err?.response?.data?.message || 'Failed to delete comment.');
    },
  });

  const detectMentionTrigger = (value, cursorPos) => {
    const beforeCursor = value.slice(0, cursorPos);
    const match = beforeCursor.match(/(?:^|\s)@([^\n@]{0,30})$/);
    if (match) {
      const query = match[1];
      const atIndex = cursorPos - query.length - 1;
      setMentionTrigger({ start: atIndex, end: cursorPos, query });
      setActiveSuggestionIdx(0);
    } else {
      setMentionTrigger(null);
    }
  };

  const handleDraftChange = (e) => {
    const val = e.target.value;
    const cursorPos = e.target.selectionStart ?? val.length;
    setDraft(val);
    detectMentionTrigger(val, cursorPos);
  };

  const handleSelectMention = (user) => {
    if (!mentionTrigger) return;
    const before = draft.slice(0, mentionTrigger.start);
    const after = draft.slice(mentionTrigger.end);
    const insertion = `@${user.name} `;
    const nextDraft = `${before}${insertion}${after}`;
    const nextCursor = before.length + insertion.length;

    setDraft(nextDraft);
    setSelectedMentions((prev) => ({ ...prev, [String(user.user_id)]: user.name }));
    setMentionTrigger(null);
    setActiveSuggestionIdx(0);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleInsertAtButton = () => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? draft.length;
    const needsLeadingSpace = start > 0 && !/\s/.test(draft[start - 1]);
    const insertText = needsLeadingSpace ? ' @' : '@';
    const nextDraft = `${draft.slice(0, start)}${insertText}${draft.slice(end)}`;
    const nextCursor = start + insertText.length;

    setDraft(nextDraft);
    detectMentionTrigger(nextDraft, nextCursor);

    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || addMutation.isPending) return;
    setErrorMsg('');
    const mentionedUserIds = resolveMentionedIds(trimmed);
    addMutation.mutate({ body: trimmed, mentionedUserIds });
  };

  const handleKeyDown = (e) => {
    if (mentionTrigger && mentionSuggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveSuggestionIdx((prev) => (prev + 1) % mentionSuggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveSuggestionIdx((prev) =>
          (prev - 1 + mentionSuggestions.length) % mentionSuggestions.length
        );
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const chosen = mentionSuggestions[activeSuggestionIdx] || mentionSuggestions[0];
        if (chosen) handleSelectMention(chosen);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setMentionTrigger(null);
        return;
      }
    }

    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    }
  };

  const currentUserInitial = (
    currentUser?.first_name?.[0] ||
    currentUser?.name?.[0] ||
    currentUser?.email?.[0] ||
    'U'
  ).toUpperCase();

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4 pt-1'}>
      {/* Section Header */}
      {compact ? (
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
            <MessageSquare size={11} />
            Comments ({comments.length})
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
            <MessageSquare size={13} className="text-blue-500" />
            Comments
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-[#20293a] text-slate-600 dark:text-slate-300">
            {comments.length}
          </span>
          <div className="flex-1 border-t border-dashed border-slate-200 dark:border-[#2a3447]" />
        </div>
      )}

      {/* Comment Composer with @Mention Popover */}
      <form onSubmit={handleSubmit} className="flex items-start gap-2.5">
        {!compact && (
          <div className="w-7 h-7 mt-1 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white text-[11px] font-black flex items-center justify-center shrink-0 shadow-xs">
            {currentUserInitial}
          </div>
        )}
        <div className="relative flex-1 min-w-0">
          {/* @Mention Autocomplete Dropdown */}
          {mentionTrigger && (
            <div className="absolute left-0 right-0 bottom-full mb-1.5 z-50 rounded-xl border border-slate-200 dark:border-[#2c384e] bg-white dark:bg-[#171e2b] shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100">
              <div className="px-3 py-1.5 border-b border-slate-100 dark:border-[#242e40] bg-slate-50/80 dark:bg-[#141a26] flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <AtSign size={10} className="text-blue-500" />
                  Mention teammate
                </span>
                <span className="text-[10px] text-slate-400">↑↓ Enter</span>
              </div>

              {mentionSuggestions.length === 0 ? (
                <div className="px-3 py-3 text-xs text-slate-400 text-center">
                  No matching staff found
                </div>
              ) : (
                <ul className="max-h-52 overflow-y-auto divide-y divide-slate-100/80 dark:divide-[#20293a]">
                  {mentionSuggestions.map((u, idx) => {
                    const initial = (u.first_name?.[0] || u.name?.[0] || 'U').toUpperCase();
                    const isHighlighted = idx === activeSuggestionIdx;
                    return (
                      <li key={u.user_id}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectMention(u);
                          }}
                          onMouseEnter={() => setActiveSuggestionIdx(idx)}
                          className={`w-full px-3 py-2 flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                            isHighlighted
                              ? 'bg-blue-50 dark:bg-blue-950/50'
                              : 'hover:bg-slate-50 dark:hover:bg-[#1d2637]'
                          }`}
                        >
                          <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                            {initial}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                {u.name}
                              </span>
                              {u.role_name && (
                                <span
                                  className={`px-1.5 py-0.2 rounded text-[9px] font-bold border shrink-0 ${getRoleBadgeClass(u.role_key)}`}
                                >
                                  {u.role_name}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 truncate">
                              {u.assigned_center_name ? (
                                <>
                                  <MapPin size={9} className="shrink-0" />
                                  <span className="truncate">{u.assigned_center_name}</span>
                                </>
                              ) : (
                                <span className="truncate">{u.email || u.user_id}</span>
                              )}
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-[#2a3447] bg-slate-50/70 dark:bg-[#1c2331] focus-within:border-blue-500 dark:focus-within:border-blue-500 focus-within:bg-white dark:focus-within:bg-[#19202e] transition-all overflow-hidden">
            <textarea
              ref={textareaRef}
              rows={2}
              value={draft}
              onChange={handleDraftChange}
              onKeyDown={handleKeyDown}
              onClick={(e) => detectMentionTrigger(draft, e.target.selectionStart ?? draft.length)}
              placeholder="Add a comment... Type @ to tag a teammate"
              maxLength={2000}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-transparent text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none resize-none"
            />
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-t border-slate-200/70 dark:border-[#263044] bg-slate-100/50 dark:bg-[#171d29]">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={handleInsertAtButton}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#242e40] transition-colors cursor-pointer"
                  title="Tag a teammate (@)"
                >
                  <AtSign size={12} className="text-blue-500" />
                  <span className="hidden sm:inline">Tag</span>
                </button>
                {activeTaggedCount > 0 ? (
                  <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 truncate">
                    Will notify {activeTaggedCount} {activeTaggedCount === 1 ? 'user' : 'users'}
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                    {compact ? 'Ctrl+Enter to send' : 'Press Ctrl + Enter to post'}
                  </span>
                )}
              </div>
              <button
                type="submit"
                disabled={!draft.trim() || addMutation.isPending}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-all cursor-pointer shrink-0"
              >
                {addMutation.isPending ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Send size={11} />
                )}
                <span>Post</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {errorMsg && (
        <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{errorMsg}</p>
      )}

      {/* Comments List */}
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-5 text-xs text-slate-400">
          <Loader2 size={14} className="animate-spin" />
          <span>Loading comments...</span>
        </div>
      ) : comments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#263044] bg-slate-50/50 dark:bg-[#181f2c]/50 px-4 py-5 text-center">
          <p className="text-xs font-medium text-slate-400 dark:text-slate-500">
            No comments yet. Add an update or type @ to notify a teammate.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {comments.map((comment) => {
            const author = comment.author;
            const authorName = author?.name || 'Staff Member';
            const authorInitial = (author?.first_name?.[0] || authorName[0] || 'U').toUpperCase();
            const canDelete =
              isAdmin ||
              (currentUser?.user_id && String(currentUser.user_id) === String(comment.user_id));

            return (
              <div
                key={comment.comment_id}
                className="group flex items-start gap-2.5 rounded-xl border border-slate-200/80 dark:border-[#242e40] bg-white dark:bg-[#181f2c] px-3.5 py-3"
              >
                <div className="w-7 h-7 rounded-full bg-slate-700 dark:bg-slate-600 text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                  {authorInitial}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {authorName}
                      </span>
                      {author?.role_name && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${getRoleBadgeClass(author.role_key)}`}
                        >
                          {author.role_name}
                        </span>
                      )}
                      <span
                        className="text-[10px] text-slate-400 dark:text-slate-500"
                        title={formatFullDate(comment.created_at)}
                      >
                        {formatTimeAgo(comment.created_at)}
                      </span>
                    </div>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(comment.comment_id)}
                        disabled={deleteMutation.isPending}
                        className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all cursor-pointer"
                        title="Delete comment"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
                    {renderBodyWithMentions(comment.body, knownUserNames)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
