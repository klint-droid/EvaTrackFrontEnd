import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getCenterIssueReports } from '../api/centerIssueReports/getCenterIssueReports';
import { createCenterIssueReport } from '../api/centerIssueReports/createCenterIssueReport';
import { updateCenterIssueReport } from '../api/centerIssueReports/updateCenterIssueReport';
import { updateCenterIssueReportStatus } from '../api/centerIssueReports/updateCenterIssueReportStatus';
import { deleteCenterIssueReport } from '../api/centerIssueReports/deleteCenterIssueReport';
import { getUser } from '../api/auth/getUser';
import { getCenters } from '../api/evacuation/getCenters';
import { getEvents } from '../api/events/getEvents';
import { can, isPersonnel } from '../utils/roles';
import { useAlert } from '../context/AlertContext';

interface FormState {
  evacuation_center_id: string;
  category: string;
  title: string;
  description: string;
  severity: string;
  attachments: File[];
}

const EMPTY_FORM: FormState = {
  evacuation_center_id: '',
  category: 'incident',
  title: '',
  description: '',
  severity: 'medium',
  attachments: [],
};

export const useCenterIssueReports = () => {
  const queryClient = useQueryClient();
  const { showConfirm, showAlert } = useAlert();

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingReport, setEditingReport] = useState<any>(null);
  const [viewingReportId, setViewingReportId] = useState<string | number | null>(null);
  const [showFilters, setShowFilters] = useState<boolean>(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const [search, setSearch] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [severityFilter, setSeverityFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [selectedEventId, setSelectedEventId] = useState<string>("all");

  const [message, setMessage] = useState<{ text: string; type: string } | null>(null);

  const canCreate: boolean = can('issues:create');
  const canUpdateStatus: boolean = can('issues:update_status');
  const canChooseCenter: boolean = can('centers:choose');

  const showMessage = (text: string, type: string = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 3500);
  };

  const normalizeArray = (res: any): any[] => {
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.data)) return res.data;
    if (Array.isArray(res?.data?.data)) return res.data.data;
    return [];
  };

  // 1. User Query (Cached)
  const { data: user = null } = useQuery<any>({
    queryKey: ['currentUser'],
    queryFn: async () => {
      const res = await getUser();
      return res.data || res;
    },
    staleTime: 1000 * 60 * 5,
  });

  // 2. Centers Query (Cached)
  const { data: centers = [] } = useQuery<any[]>({
    queryKey: ['centers'],
    queryFn: async () => {
      const res = await getCenters();
      return normalizeArray(res);
    },
    enabled: canChooseCenter,
    staleTime: 1000 * 60 * 5,
  });

  // 3. Events Query (Cached)
  const { data: activeEvents = [] } = useQuery<any[]>({
    queryKey: ['events'],
    queryFn: async () => {
      const res: any = await getEvents();
      return res.data || res || [];
    },
    staleTime: 1000 * 60 * 2,
  });

  // 4. Center Issue Reports Query
  const { 
    data: reportsResponse = { data: [], summary: {} } as any,
    isLoading: loading,
  } = useQuery<any>({
    queryKey: ['centerIssueReports', search, categoryFilter, severityFilter, statusFilter],
    queryFn: async () => {
      const res = await getCenterIssueReports({
        q: search || undefined,
        category: categoryFilter ? (categoryFilter as any) : undefined,
        severity: severityFilter ? (severityFilter as any) : undefined,
        status: statusFilter ? (statusFilter as any) : undefined,
      });
      return res;
    },
    staleTime: 1000 * 30, // 30 seconds navigation cache
  });

  const reports: any[] = reportsResponse?.data || [];
  const summary: any = reportsResponse?.summary || {
    open: 0, in_progress: 0, resolved: 0,
    critical: 0, high: 0, medium: 0, low: 0,
  };

  // Single source of truth: derive open drawer item directly from live query data
  const viewingReport = viewingReportId != null
    ? reports.find((r: any) => String(r.report_id) === String(viewingReportId)) ?? null
    : null;

  const setViewingReport = (reportOrId: any) => {
    if (reportOrId == null) {
      setViewingReportId(null);
    } else if (typeof reportOrId === 'object') {
      setViewingReportId(reportOrId.report_id ?? null);
    } else {
      setViewingReportId(reportOrId);
    }
  };

  // Create / Update Mutation
  const saveReportMutation = useMutation({
    mutationFn: async (payloadToSubmit: any) => {
      if (editingReport) {
        return await updateCenterIssueReport(editingReport.report_id, payloadToSubmit);
      } else {
        return await createCenterIssueReport(payloadToSubmit);
      }
    },
    onSuccess: (res: any) => {
      const saved = res?.data;
      if (editingReport && saved?.report_id != null) {
        queryClient.setQueriesData({ queryKey: ['centerIssueReports'] }, (old: any) => {
          if (!old?.data || !Array.isArray(old.data)) return old;
          return {
            ...old,
            data: old.data.map((r: any) =>
              String(r.report_id) === String(saved.report_id) ? { ...r, ...saved } : r
            ),
          };
        });
      }
      queryClient.invalidateQueries({ queryKey: ['centerIssueReports'] });
      showMessage(editingReport ? 'Issue report updated successfully.' : 'Issue report submitted successfully.');
      setModalOpen(false);
      setEditingReport(null);
      setForm(EMPTY_FORM);
    },
    onError: (err: any) => {
      showMessage(err.response?.data?.message || 'Failed to save issue report.', 'error');
    }
  });

  // Status Change Mutation (optimistic cache update so board/list + drawer stay in sync instantly)
  const updateStatusMutation = useMutation({
    mutationFn: async ({ reportId, status }: { reportId: string | number, status: string }) => {
      return await updateCenterIssueReportStatus(reportId as any, status as any);
    },
    onMutate: async ({ reportId, status }) => {
      await queryClient.cancelQueries({ queryKey: ['centerIssueReports'] });
      const previous = queryClient.getQueriesData({ queryKey: ['centerIssueReports'] });

      queryClient.setQueriesData({ queryKey: ['centerIssueReports'] }, (old: any) => {
        if (!old?.data || !Array.isArray(old.data)) return old;
        return {
          ...old,
          data: old.data.map((r: any) => {
            if (String(r.report_id) !== String(reportId)) return r;
            const nextStatus =
              r.status && typeof r.status === 'object'
                ? { ...r.status, status_key: status }
                : status;
            return { ...r, status: nextStatus, updated_at: new Date().toISOString() };
          }),
        };
      });

      return { previous };
    },
    onSuccess: (res: any) => {
      const updated = res?.data;
      if (updated?.report_id != null) {
        queryClient.setQueriesData({ queryKey: ['centerIssueReports'] }, (old: any) => {
          if (!old?.data || !Array.isArray(old.data)) return old;
          return {
            ...old,
            data: old.data.map((r: any) =>
              String(r.report_id) === String(updated.report_id) ? { ...r, ...updated } : r
            ),
          };
        });
      }
      showMessage('Issue report status updated.');
    },
    onError: (err: any, _vars, context: any) => {
      context?.previous?.forEach(([key, data]: [any, any]) => {
        queryClient.setQueryData(key, data);
      });
      showMessage(err.response?.data?.message || 'Failed to update status.', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['centerIssueReports'] });
    },
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (reportId: string | number) => {
      return await deleteCenterIssueReport(reportId as any);
    },
    onSuccess: (_res, reportId) => {
      if (String(viewingReportId) === String(reportId)) {
        setViewingReportId(null);
      }
      queryClient.setQueriesData({ queryKey: ['centerIssueReports'] }, (old: any) => {
        if (!old?.data || !Array.isArray(old.data)) return old;
        return {
          ...old,
          data: old.data.filter((r: any) => String(r.report_id) !== String(reportId)),
        };
      });
      queryClient.invalidateQueries({ queryKey: ['centerIssueReports'] });
      showMessage('Issue report deleted successfully.');
    },
    onError: (err: any) => {
      showMessage(err.response?.data?.message || 'Failed to delete issue report.', 'error');
    }
  });

  const fetchReports = () => {
    return queryClient.invalidateQueries({ queryKey: ['centerIssueReports'] });
  };

  const displayedReports = (selectedEventId === "all" || selectedEventId === "all_history" || !selectedEventId)
    ? reports
    : reports.filter((report: any) => {
        const evt = activeEvents.find((e: any) => e.event_id === selectedEventId);
        if (!evt) return true;

        if (report.center?.current_event_id === selectedEventId) return true;

        const reportTime = new Date(report.created_at).getTime();
        const startTime = new Date(evt.started_at).getTime();
        const endTime = evt.ended_at ? new Date(evt.ended_at).getTime() : Infinity;
        return reportTime >= startTime && reportTime <= endTime;
      });

  const getStatusKey = (r: any) => typeof r.status === 'object' ? r.status?.status_key : r.status;
  const getSeverityKey = (r: any) => typeof r.severityLevel === 'object' ? r.severityLevel?.severity_key : (typeof r.severity === 'object' ? r.severity?.severity_key : r.severity);

  const openCount = (selectedEventId === "all" || selectedEventId === "all_history")
    ? (summary.open !== undefined ? summary.open : displayedReports.filter(r => getStatusKey(r) === 'open').length)
    : displayedReports.filter(r => getStatusKey(r) === 'open').length;

  const inProgressCount = (selectedEventId === "all" || selectedEventId === "all_history")
    ? (summary.in_progress !== undefined ? summary.in_progress : displayedReports.filter(r => getStatusKey(r) === 'in_progress').length)
    : displayedReports.filter(r => getStatusKey(r) === 'in_progress').length;

  const resolvedCount = (selectedEventId === "all" || selectedEventId === "all_history")
    ? (summary.resolved !== undefined ? summary.resolved : displayedReports.filter(r => getStatusKey(r) === 'resolved').length)
    : displayedReports.filter(r => getStatusKey(r) === 'resolved').length;

  const criticalCount = (selectedEventId === "all" || selectedEventId === "all_history")
    ? (summary.critical !== undefined ? summary.critical : displayedReports.filter(r => getSeverityKey(r) === 'critical').length)
    : displayedReports.filter(r => getSeverityKey(r) === 'critical').length;

  const highCount = (selectedEventId === "all" || selectedEventId === "all_history")
    ? (summary.high !== undefined ? summary.high : displayedReports.filter(r => getSeverityKey(r) === 'high').length)
    : displayedReports.filter(r => getSeverityKey(r) === 'high').length;

  const mediumCount = (selectedEventId === "all" || selectedEventId === "all_history")
    ? (summary.medium !== undefined ? summary.medium : displayedReports.filter(r => getSeverityKey(r) === 'medium').length)
    : displayedReports.filter(r => getSeverityKey(r) === 'medium').length;

  const lowCount = (selectedEventId === "all" || selectedEventId === "all_history")
    ? (summary.low !== undefined ? summary.low : displayedReports.filter(r => getSeverityKey(r) === 'low').length)
    : displayedReports.filter(r => getSeverityKey(r) === 'low').length;

  const openCreateModal = () => {
    setEditingReport(null);
    setForm({
      ...EMPTY_FORM,
      evacuation_center_id: centers[0]?.evacuation_center_id || '',
    });
    setModalOpen(true);
  };

  const openEditModal = (report: any) => {
    const statusKey = typeof report?.status === 'object' ? report?.status?.status_key : report?.status;
    if (statusKey && statusKey !== 'open') {
      showAlert('Only open reports can be edited.', 'Action Not Allowed', 'warning');
      return;
    }
    setEditingReport(report);
    setForm({
      evacuation_center_id: report.evacuation_center_id || '',
      category: report.category || report.category_key || 'incident',
      title: report.title || '',
      description: report.description || '',
      severity: report.severity || report.severity_key || 'medium',
      attachments: [],
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.category || !form.title || !form.severity) {
      showMessage('Please complete all required fields.', 'error');
      return;
    }

    if (canChooseCenter && !form.evacuation_center_id) {
      showMessage('Please select an evacuation center.', 'error');
      return;
    }

    let payloadToSubmit: any;

    if (form.attachments && form.attachments.length > 0) {
      const formData = new FormData();
      formData.append('category', form.category);
      formData.append('title', form.title);
      formData.append('description', form.description ? form.description.trim() : '');
      formData.append('severity', form.severity);
      if (canChooseCenter && form.evacuation_center_id) {
        formData.append('evacuation_center_id', form.evacuation_center_id);
      }
      form.attachments.forEach((file) => {
        formData.append('attachments[]', file);
      });
      payloadToSubmit = formData;
    } else {
      payloadToSubmit = {
        category: form.category,
        title: form.title,
        description: form.description?.trim() ? form.description.trim() : null,
        severity: form.severity,
      };
      if (canChooseCenter) {
        payloadToSubmit.evacuation_center_id = form.evacuation_center_id;
      }
    }

    await saveReportMutation.mutateAsync(payloadToSubmit);
  };

  const STATUS_LABELS: Record<string, string> = {
    open: 'Open',
    in_progress: 'In Progress',
    resolved: 'Resolved',
    closed: 'Closed',
  };

  const handleStatusChange = async (reportId: string | number, status: string) => {
    const target = reports.find((r: any) => String(r.report_id) === String(reportId));
    const currentStatus = String(
      (typeof target?.status === 'object' ? target?.status?.status_key : target?.status) || 'open'
    ).toLowerCase();
    const nextStatus = String(status || '').toLowerCase();

    if (currentStatus === nextStatus) return;

    const isMovingBackFromResolved =
      (currentStatus === 'resolved' && (nextStatus === 'open' || nextStatus === 'in_progress')) ||
      (currentStatus === 'closed' && nextStatus !== 'closed');

    if (isMovingBackFromResolved) {
      const fromLabel = STATUS_LABELS[currentStatus] || currentStatus;
      const toLabel = STATUS_LABELS[nextStatus] || nextStatus;
      const issueTitle = target?.title ? `"${target.title}"` : `issue ${reportId}`;

      showConfirm(
        `Caution: ${issueTitle} is already marked as ${fromLabel}. Moving it back to ${toLabel} will reopen active work on this issue. Do you want to proceed?`,
        async () => {
          await updateStatusMutation.mutateAsync({ reportId, status });
        },
        'Move Resolved Issue Back?',
        'warning',
        `Move to ${toLabel}`
      );
      return;
    }

    await updateStatusMutation.mutateAsync({ reportId, status });
  };

  const handleDelete = async (reportId: string | number) => {
    const target = reports.find((r: any) => String(r.report_id) === String(reportId));
    const statusKey = typeof target?.status === 'object' ? target?.status?.status_key : target?.status;
    if (target && statusKey && statusKey !== 'open') {
      showAlert('Only open reports can be deleted.', 'Action Not Allowed', 'warning');
      return;
    }
    showConfirm(
      'Delete this issue report?',
      async () => {
        await deleteMutation.mutateAsync(reportId);
      },
      'Delete Report',
      'danger',
      'Delete'
    );
  };

  const canModifyReport = (report: any): boolean => {
    const statusKey = typeof report?.status === 'object' ? report?.status?.status_key : report?.status;
    if (statusKey !== 'open') return false;

    if (can('issues:update_status')) return true;
    if (isPersonnel()) {
      return report.reported_by === user?.user_id;
    }
    return false;
  };

  return {
    user,
    reports,
    centers,
    summary,
    loading,
    saving: saveReportMutation.isPending,
    modalOpen, setModalOpen,
    editingReport, setEditingReport,
    viewingReport, setViewingReport,
    showFilters, setShowFilters,
    form, setForm,
    search, setSearch,
    categoryFilter, setCategoryFilter,
    severityFilter, setSeverityFilter,
    statusFilter, setStatusFilter,
    activeEvents,
    setActiveEvents: () => {},
    selectedEventId, setSelectedEventId,
    message,
    canCreate, canUpdateStatus, canChooseCenter,
    displayedReports,
    openCount, inProgressCount, resolvedCount, criticalCount, highCount, mediumCount, lowCount,
    fetchReports, openCreateModal, openEditModal, handleSubmit,
    handleStatusChange, handleDelete, canModifyReport
  };
};
