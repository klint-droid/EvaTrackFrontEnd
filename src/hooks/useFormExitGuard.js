import { useState, useEffect, useRef, useCallback } from "react";

let nextGuardSeq = 1;

/**
 * Coordinates form exit confirmation ("Discard Changes?" modal), draft discard,
 * browser refresh warning (beforeunload), and browser Back interception (popstate).
 *
 * - If `isDirty` is false, `requestExit()` closes immediately without prompting.
 * - If `isDirty` is true, `requestExit()` opens the DiscardChangesModal.
 * - Choosing "Continue Editing" closes the confirmation modal and keeps all form data/draft intact.
 * - Choosing "Discard Changes" runs `onDiscard()` (which deletes this form's draft and resets state)
 *   and then runs `onExit()`.
 */
export function useFormExitGuard({
  isOpen = true,
  isDirty = false,
  disabled = false,
  onDiscard,
  onExit,
}) {
  const [showConfirm, setShowConfirm] = useState(false);

  const guardIdRef = useRef(`evatrack-form-guard-${nextGuardSeq++}`);
  const guardPushedRef = useRef(false);
  const suppressPopRef = useRef(false);

  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  const onDiscardRef = useRef(onDiscard);
  onDiscardRef.current = onDiscard;

  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;

  const pushHistoryGuard = useCallback(() => {
    if (typeof window === "undefined" || guardPushedRef.current) return;
    try {
      const currentState =
        window.history.state && typeof window.history.state === "object"
          ? window.history.state
          : {};
      if (currentState.__evatrackFormGuard === guardIdRef.current) {
        guardPushedRef.current = true;
        return;
      }
      window.history.pushState(
        { ...currentState, __evatrackFormGuard: guardIdRef.current },
        "",
        window.location.href
      );
      guardPushedRef.current = true;
    } catch {
      // Ignore History API restrictions in non-standard environments
    }
  }, []);

  const releaseHistoryGuard = useCallback(() => {
    if (typeof window === "undefined" || !guardPushedRef.current) return;
    guardPushedRef.current = false;
    try {
      if (window.history.state?.__evatrackFormGuard === guardIdRef.current) {
        suppressPopRef.current = true;
        window.history.back();
      }
    } catch {
      // Ignore History API errors
    }
  }, []);

  // Reset confirmation modal if form closes externally
  useEffect(() => {
    if (!isOpen) {
      setShowConfirm(false);
    }
  }, [isOpen]);

  // Warn on browser refresh / tab close when form is open and dirty
  useEffect(() => {
    if (typeof window === "undefined" || !isOpen || !isDirty) return;

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
      return "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isOpen, isDirty]);

  // Intercept browser Back navigation while form is open and dirty
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (isOpen && isDirty) {
      pushHistoryGuard();
    } else {
      releaseHistoryGuard();
    }
  }, [isOpen, isDirty, pushHistoryGuard, releaseHistoryGuard]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handlePopState = () => {
      if (suppressPopRef.current) {
        suppressPopRef.current = false;
        return;
      }

      if (
        isOpenRef.current &&
        isDirtyRef.current &&
        guardPushedRef.current &&
        window.history.state?.__evatrackFormGuard !== guardIdRef.current
      ) {
        guardPushedRef.current = false;
        if (!disabledRef.current) {
          setShowConfirm(true);
        }
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  // Clean up pushed history state on unmount
  useEffect(() => {
    return () => {
      releaseHistoryGuard();
    };
  }, [releaseHistoryGuard]);

  const requestExit = useCallback(() => {
    if (disabledRef.current) return;
    if (isDirtyRef.current) {
      setShowConfirm(true);
      return;
    }
    releaseHistoryGuard();
    onExitRef.current?.();
  }, [releaseHistoryGuard]);

  const continueEditing = useCallback(() => {
    setShowConfirm(false);
    if (isOpenRef.current && isDirtyRef.current) {
      pushHistoryGuard();
    }
  }, [pushHistoryGuard]);

  const confirmDiscard = useCallback(() => {
    setShowConfirm(false);
    releaseHistoryGuard();
    onDiscardRef.current?.();
    onExitRef.current?.();
  }, [releaseHistoryGuard]);

  return {
    showConfirm,
    requestExit,
    continueEditing,
    confirmDiscard,
  };
}

/**
 * Helper to serialize form state safely for Edit-mode dirty comparison.
 */
export function serializeFormState(value) {
  try {
    return JSON.stringify(value);
  } catch {
    return "";
  }
}
