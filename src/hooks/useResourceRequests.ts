import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getResourceRequests } from '../api/resourceRequests/getResourceRequests';
import { getResourceRequestTypes } from '../api/resourceRequests/getResourceRequestTypes';
import { createResourceRequest } from '../api/resourceRequests/createResourceRequest';
import { updateResourceRequestStatus } from '../api/resourceRequests/updateResourceRequestStatus';
import { deleteResourceRequest } from '../api/resourceRequests/deleteResourceRequest';
import { getCenters } from '../api/evacuation/getCenters';
import { getEvents } from '../api/events/getEvents';
import { can, isPersonnel } from '../utils/roles';
import { useAlert } from '../context/AlertContext';
import { removeSavedDraft } from './useAutoSaveForm';

interface FormState {
  request_type: string;
  resource_type_id: number | null;
  resource_type: string;
  quantity: number | string;
  description: string;
  target_agency: string;
  evacuation_center_id: string;
}

const EMPTY_FORM: FormState = {
  request_type: 'resource',
  resource_type_id: null,
  resource_type: '',
  quantity: 1,
  description: '',
  target_agency: 'ResQperation',
  evacuation_center_id: '',
};

export const useResourceRequests = () => {
  const queryClient = useQueryClient();
  const { showConfirm, showAlert } = useAlert();

  const [selectedEventId, setSelectedEventId] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [showFilters, setShowFilters] = useState<boolean>(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [message, setMessage] = useState<{ text: string; type: string } | null>(null);
  const [viewingRequestId, setViewingRequestId] = useState<string | number | null>(null);

  const canChooseCenter: boolean = can('centers:choose');
  const canUpdateStatus: boolean = false; // Admins cannot update status; handled by external system
  const canCreate: boolean = can('requests:create');

  const showMessage = (text: string, type: string = 'success', title?: string) => {
    const toastType = type === 'error' ? 'danger' : type;
    const toastTitle = title || (toastType === 'danger' ? 'Request Failed' : toastType === 'warning' ? 'Warning' : 'Resource Request');
    showAlert(text, toastTitle, toastType);
  };

  // 2. Centers query (shared cache with UserManagement)
  const { data: centers = [] } = useQuery<any[]>({
    queryKey: ['centers'],
    queryFn: async () => {
      const res: any = await getCenters();
      return Array.isArray(res) ? res : (res?.data ?? []);
    },
    enabled: canChooseCenter,
    staleTime: 1000 * 60 * 5,
  });

  // 3. Events query (shared cache with EventManagement)
  const { data: activeEvents = [] } = useQuery<any[]>({
    queryKey: ['events'],
    queryFn: async () => {
      const res: any = await getEvents();
      return res.data || res || [];
    },
    staleTime: 1000 * 60 * 2,
  });

  // 3b. Normalized Resource Request Types query
  const { data: resourceTypes = [] } = useQuery<any[]>({
    queryKey: ['resourceRequestTypes'],
    queryFn: getResourceRequestTypes,
    staleTime: 1000 * 60 * 10,
  });

  // 4. Resource requests query
  const { 
    data: resourceRequestsData = { data: [], summary: {} } as any,
    isLoading: loading,
  } = useQuery<any>({
    queryKey: ['resourceRequests', search, statusFilter, typeFilter],
    queryFn: async () => {
      const res = await getResourceRequests({
        q: search || undefined,
        status: statusFilter ? (statusFilter as any) : undefined,
        request_type: typeFilter ? (typeFilter as any) : undefined,
      } as any);
      return res;
    },
    staleTime: 1000 * 30, // 30 seconds navigation cache
  });

  const requests: any[] = resourceRequestsData?.data || [];
  const summary: any = resourceRequestsData?.summary || {
    pending: 0, acknowledged: 0, approved: 0, rejected: 0, delivered_24h: 0,
    critical: 0, high: 0, medium: 0, low: 0,
  };

  // Single source of truth: derive open drawer item directly from live query data
  const viewingRequest = viewingRequestId != null
    ? requests.find((r: any) => String(r.request_id) === String(viewingRequestId)) ?? null
    : null;

  const setViewingRequest = (requestOrId: any) => {
    if (requestOrId == null) {
      setViewingRequestId(null);
    } else if (typeof requestOrId === 'object') {
      setViewingRequestId(requestOrId.request_id ?? null);
    } else {
      setViewingRequestId(requestOrId);
    }
  };

  // Create Request Mutation
  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      return await createResourceRequest(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resourceRequests'] });
      showMessage('Resource request submitted successfully.');
      removeSavedDraft('new_resource_request');
      setModalOpen(false);
      setForm(EMPTY_FORM);
    },
    onError: (err: any) => {
      showMessage(err.response?.data?.message || 'Failed to submit request.', 'error');
    }
  });

  // Status Change Mutation (optimistic cache update so board/list + drawer stay in sync instantly)
  const updateStatusMutation = useMutation({
    mutationFn: async ({ requestId, status }: { requestId: string | number, status: string }) => {
      return await updateResourceRequestStatus(String(requestId), status as any);
    },
    onMutate: async ({ requestId, status }) => {
      await queryClient.cancelQueries({ queryKey: ['resourceRequests'] });
      const previous = queryClient.getQueriesData({ queryKey: ['resourceRequests'] });

      queryClient.setQueriesData({ queryKey: ['resourceRequests'] }, (old: any) => {
        if (!old?.data || !Array.isArray(old.data)) return old;
        return {
          ...old,
          data: old.data.map((r: any) => {
            if (String(r.request_id) !== String(requestId)) return r;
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
      if (updated?.request_id != null) {
        queryClient.setQueriesData({ queryKey: ['resourceRequests'] }, (old: any) => {
          if (!old?.data || !Array.isArray(old.data)) return old;
          return {
            ...old,
            data: old.data.map((r: any) =>
              String(r.request_id) === String(updated.request_id) ? { ...r, ...updated } : r
            ),
          };
        });
      }
      showMessage('Request status updated.');
    },
    onError: (err: any, _vars, context: any) => {
      context?.previous?.forEach(([key, data]: [any, any]) => {
        queryClient.setQueryData(key, data);
      });
      showMessage(err.response?.data?.message || 'Failed to update status.', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['resourceRequests'] });
    },
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (requestId: string | number) => {
      return await deleteResourceRequest(String(requestId));
    },
    onSuccess: (_res, requestId) => {
      if (String(viewingRequestId) === String(requestId)) {
        setViewingRequestId(null);
      }
      queryClient.setQueriesData({ queryKey: ['resourceRequests'] }, (old: any) => {
        if (!old?.data || !Array.isArray(old.data)) return old;
        return {
          ...old,
          data: old.data.filter((r: any) => String(r.request_id) !== String(requestId)),
        };
      });
      queryClient.invalidateQueries({ queryKey: ['resourceRequests'] });
      showMessage('Request deleted successfully.');
    },
    onError: (err: any) => {
      showMessage(err.response?.data?.message || 'Failed to delete request.', 'error');
    }
  });

  const fetchRequests = () => {
    return queryClient.invalidateQueries({ queryKey: ['resourceRequests'] });
  };

  const displayedRequests = (selectedEventId === "all" || selectedEventId === "all_history" || !selectedEventId)
    ? requests
    : requests.filter((req: any) => {
        const evt = activeEvents.find((e: any) => String(e.event_id) === String(selectedEventId));
        if (!evt) return true;

        if (req.event_id && String(req.event_id) === String(selectedEventId)) return true;

        const reqTime = new Date(req.created_at).getTime();
        const startTime = new Date(evt.started_at).getTime();
        const endTime = evt.ended_at ? new Date(evt.ended_at).getTime() : Infinity;
        return reqTime >= startTime && reqTime <= endTime;
      });

  const pendingCount = selectedEventId === "all_history"
    ? summary.pending || 0
    : displayedRequests.filter((r: any) => r.status?.status_key === 'pending' || r.status === 'pending').length;

  const acknowledgedCount = selectedEventId === "all_history"
    ? summary.acknowledged || 0
    : displayedRequests.filter((r: any) => r.status?.status_key === 'acknowledged' || r.status === 'acknowledged').length;

  const deliveredCount = selectedEventId === "all_history"
    ? summary.delivered_24h || 0
    : displayedRequests.filter((r: any) => r.status?.status_key === 'delivered' || r.status === 'delivered').length;

  const openModal = () => {
    setForm({
      ...EMPTY_FORM,
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.resource_type || !form.quantity) {
      showMessage('Please complete all required fields.', 'error');
      return;
    }

    if (canChooseCenter && !form.evacuation_center_id) {
      showMessage('Please select an evacuation center.', 'error');
      return;
    }

    await createMutation.mutateAsync({
      category:         form.request_type,
      request_type:     form.request_type,
      resource_type_id: form.resource_type_id,
      resource_type:    form.resource_type,
      quantity:         Number(form.quantity),
      description:      form.description,
      target_agency:    form.target_agency || 'ResQperation',
      ...(form.evacuation_center_id && {
        evacuation_center_id: form.evacuation_center_id
      }),
    } as any);
  };

  const handleStatusChange = async (requestId: string | number, status: string) => {
    await updateStatusMutation.mutateAsync({ requestId, status });
  };

  const handleDelete = async (requestId: string | number) => {
    const target = requests.find((r: any) => String(r.request_id) === String(requestId));
    const statusKey = typeof target?.status === 'object' ? target?.status?.status_key : target?.status;
    if (target && statusKey && statusKey !== 'pending') {
      showAlert('Only pending requests can be deleted.', 'Action Not Allowed', 'warning');
      return;
    }
    showConfirm(
      'Delete this resource request?',
      async () => {
        await deleteMutation.mutateAsync(requestId);
      },
      'Delete Request',
      'danger',
      'Delete'
    );
  };

  return {
    requests,
    summary,
    centers,
    resourceTypes,
    activeEvents,
    selectedEventId, setSelectedEventId,
    loading,
    saving: createMutation.isPending,
    modalOpen, setModalOpen,
    showFilters, setShowFilters,
    form, setForm,
    search, setSearch,
    statusFilter, setStatusFilter,
    typeFilter, setTypeFilter,
    message,
    canChooseCenter,
    canUpdateStatus, canCreate,
    displayedRequests,
    pendingCount, acknowledgedCount, deliveredCount,
    openModal, handleSubmit, handleStatusChange, handleDelete, fetchRequests,
    viewingRequest, setViewingRequest
  };
};
