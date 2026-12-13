import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import AlertConfirmModal from '../components/AlertConfirmModal';
import FlagToastContainer from '../components/ui/FlagToast';

const AlertContext = createContext();

export const useAlert = () => {
  return useContext(AlertContext);
};

export const AlertProvider = ({ children }) => {
  const [modalState, setModalState] = useState({
    isOpen: false,
    title: '',
    message: '',
    type: 'info',
    confirmText: 'OK',
    cancelText: 'Cancel',
    onConfirm: null,
    onClose: null,
    isLoading: false,
    showCancel: false,
  });

  const [toasts, setToasts] = useState([]);
  const toastCounterRef = useRef(0);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target?.onDismiss) {
        try {
          target.onDismiss();
        } catch {
          // ignore callback errors
        }
      }
      return prev.filter((t) => t.id !== id);
    });
  }, []);

  const closeAlert = useCallback(() => {
    setModalState((prev) => {
      if (prev.onClose) prev.onClose();
      return { ...prev, isOpen: false, isLoading: false };
    });
  }, []);

  const handleConfirm = useCallback(async () => {
    if (!modalState.onConfirm) {
      closeAlert();
      return;
    }

    try {
      setModalState((prev) => ({ ...prev, isLoading: true }));
      await modalState.onConfirm();
    } finally {
      closeAlert();
    }
  }, [modalState, closeAlert]);

  /**
   * Displays a Jira-style bottom-left flag toast notification for success / failure / warning / info feedback.
   */
  const showAlert = useCallback((message, title = '', type = 'info', onDismissCallback = null) => {
    toastCounterRef.current += 1;
    const id = `toast-${Date.now()}-${toastCounterRef.current}`;

    const normalizedType = type === 'error' ? 'danger' : (type || 'info');
    const fallbackTitle =
      normalizedType === 'success'
        ? 'Success'
        : normalizedType === 'danger'
        ? 'Action Failed'
        : normalizedType === 'warning'
        ? 'Warning'
        : 'Notice';

    setToasts((prev) => {
      const next = [
        ...prev,
        {
          id,
          title: title || fallbackTitle,
          message,
          type: normalizedType,
          onDismiss: typeof onDismissCallback === 'function' ? onDismissCallback : null,
        },
      ];
      return next.slice(-4);
    });

    return id;
  }, []);

  const showConfirm = useCallback((message, onConfirm, title = 'Confirm', type = 'warning', confirmText = 'Confirm') => {
    setModalState({
      isOpen: true,
      title,
      message,
      type,
      confirmText,
      cancelText: 'Cancel',
      showCancel: true,
      onConfirm,
      onClose: null,
      isLoading: false,
    });
  }, []);

  return (
    <AlertContext.Provider value={{ showAlert, showToast: showAlert, dismissToast, showConfirm, closeAlert }}>
      {children}
      <AlertConfirmModal
        isOpen={modalState.isOpen}
        title={modalState.title}
        message={modalState.message}
        type={modalState.type}
        confirmText={modalState.confirmText}
        cancelText={modalState.cancelText}
        onConfirm={handleConfirm}
        onClose={closeAlert}
        isLoading={modalState.isLoading}
      />
      <FlagToastContainer toasts={toasts} onDismiss={dismissToast} />
    </AlertContext.Provider>
  );
};
