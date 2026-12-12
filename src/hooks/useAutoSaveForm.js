import { useState, useEffect, useRef, useCallback } from 'react';

const DRAFT_PREFIX = 'evatrack:draft:';

/**
 * Safely load a previously auto-saved draft from localStorage.
 */
export function loadSavedDraft(storageKey, fallbackValue) {
    if (!storageKey || typeof window === 'undefined') {
        return { data: fallbackValue, restored: false, savedAt: null };
    }
    try {
        const raw = window.localStorage.getItem(`${DRAFT_PREFIX}${storageKey}`);
        if (!raw) {
            return { data: fallbackValue, restored: false, savedAt: null };
        }
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && 'data' in parsed) {
            if (
                fallbackValue &&
                typeof fallbackValue === 'object' &&
                !Array.isArray(fallbackValue) &&
                parsed.data &&
                typeof parsed.data === 'object' &&
                !Array.isArray(parsed.data)
            ) {
                return {
                    data: { ...fallbackValue, ...parsed.data },
                    restored: true,
                    savedAt: parsed.savedAt || null,
                };
            }
            return {
                data: parsed.data,
                restored: true,
                savedAt: parsed.savedAt || null,
            };
        }
    } catch {
        // Corrupted or blocked storage — fall back cleanly
    }
    return { data: fallbackValue, restored: false, savedAt: null };
}

/**
 * Remove a saved draft from localStorage.
 */
export function removeSavedDraft(storageKey) {
    if (!storageKey || typeof window === 'undefined') return;
    try {
        window.localStorage.removeItem(`${DRAFT_PREFIX}${storageKey}`);
    } catch {
        // Ignore storage errors on clear
    }
}

/**
 * Google Forms-like automatic form saving hook.
 * - Debounces writes to localStorage whenever `data` changes.
 * - Exposes `saveStatus`: 'idle' | 'saving' | 'saved' | 'error'.
 * - Never auto-submits; call `clearDraft()` only after explicit successful submission.
 */
export function useAutoSaveForm({
    storageKey,
    data,
    enabled = true,
    debounceMs = 450,
    isEmpty,
    initialRestored = false,
}) {
    const [saveStatus, setSaveStatus] = useState(initialRestored ? 'saved' : 'idle');
    const [lastSavedAt, setLastSavedAt] = useState(null);
    const hasMountedRef = useRef(false);
    const lastSerializedRef = useRef(null);
    const timerRef = useRef(null);
    const isEmptyRef = useRef(isEmpty);
    isEmptyRef.current = isEmpty;

    const clearDraft = useCallback(() => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        removeSavedDraft(storageKey);
        lastSerializedRef.current = null;
        setSaveStatus('idle');
        setLastSavedAt(null);
    }, [storageKey]);

    useEffect(() => {
        if (!enabled || !storageKey || typeof window === 'undefined') {
            return;
        }

        let serialized;
        try {
            serialized = JSON.stringify(data);
        } catch {
            setSaveStatus('error');
            return;
        }

        if (!hasMountedRef.current) {
            hasMountedRef.current = true;
            lastSerializedRef.current = serialized;
            return;
        }

        if (serialized === lastSerializedRef.current) {
            return;
        }

        if (timerRef.current) {
            clearTimeout(timerRef.current);
        }

        const emptyNow = typeof isEmptyRef.current === 'function' ? isEmptyRef.current(data) : false;

        if (emptyNow) {
            removeSavedDraft(storageKey);
            lastSerializedRef.current = serialized;
            setSaveStatus('idle');
            setLastSavedAt(null);
            return;
        }

        setSaveStatus('saving');

        timerRef.current = setTimeout(() => {
            try {
                const now = new Date().toISOString();
                window.localStorage.setItem(
                    `${DRAFT_PREFIX}${storageKey}`,
                    JSON.stringify({ data, savedAt: now })
                );
                lastSerializedRef.current = serialized;
                setLastSavedAt(now);
                setSaveStatus('saved');
            } catch {
                setSaveStatus('error');
            }
        }, debounceMs);

        return () => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
            }
        };
    }, [storageKey, data, enabled, debounceMs]);

    return {
        saveStatus,
        lastSavedAt,
        clearDraft,
    };
}
