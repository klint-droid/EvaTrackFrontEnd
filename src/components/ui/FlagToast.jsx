import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, X, AlertTriangle, Info } from "lucide-react";

const VARIANT_CONFIG = {
  success: {
    iconBg: "bg-[#6CC34A] dark:bg-[#7EE2B8]",
    iconColor: "text-white dark:text-[#1D2125]",
    defaultTitle: "Success",
    icon: Check,
    duration: 4500,
  },
  danger: {
    iconBg: "bg-rose-500 dark:bg-[#F87168]",
    iconColor: "text-white dark:text-[#1D2125]",
    defaultTitle: "Action Failed",
    icon: X,
    duration: 6000,
  },
  error: {
    iconBg: "bg-rose-500 dark:bg-[#F87168]",
    iconColor: "text-white dark:text-[#1D2125]",
    defaultTitle: "Action Failed",
    icon: X,
    duration: 6000,
  },
  warning: {
    iconBg: "bg-amber-400 dark:bg-[#F5CD47]",
    iconColor: "text-slate-900 dark:text-[#1D2125]",
    defaultTitle: "Warning",
    icon: AlertTriangle,
    duration: 5500,
  },
  info: {
    iconBg: "bg-blue-500 dark:bg-[#579DFF]",
    iconColor: "text-white dark:text-[#1D2125]",
    defaultTitle: "Notice",
    icon: Info,
    duration: 4500,
  },
};

function FlagToastItem({ toast, onDismiss }) {
  const variant = VARIANT_CONFIG[toast.type] || VARIANT_CONFIG.info;
  const Icon = variant.icon;
  const duration = toast.duration ?? variant.duration;

  const [paused, setPaused] = useState(false);
  const timerRef = useRef(null);
  const remainingRef = useRef(duration);
  const startTimeRef = useRef(Date.now());

  useEffect(() => {
    if (!duration || duration <= 0) return undefined;
    if (paused) {
      const elapsed = Date.now() - startTimeRef.current;
      remainingRef.current = Math.max(0, remainingRef.current - elapsed);
      if (timerRef.current) clearTimeout(timerRef.current);
      return undefined;
    }

    startTimeRef.current = Date.now();
    timerRef.current = setTimeout(() => {
      onDismiss(toast.id);
    }, remainingRef.current);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [paused, duration, toast.id, onDismiss]);

  const titleText = toast.title || variant.defaultTitle;

  return (
    <div
      role={toast.type === "danger" || toast.type === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="pointer-events-auto w-[360px] max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200/90 dark:border-[#38414A] bg-white dark:bg-[#282E33] px-4 py-3.5 shadow-[0_8px_28px_rgba(9,30,66,0.18)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.55)] animate-in slide-in-from-bottom-3 fade-in duration-200 text-left font-sans"
    >
      <div className="flex items-start gap-3">
        {/* Jira-style solid status badge icon */}
        <div
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${variant.iconBg} ${variant.iconColor}`}
        >
          <Icon size={12} strokeWidth={3} />
        </div>

        {/* Title & Message */}
        <div className="min-w-0 flex-1 pr-1">
          <p className="text-sm font-bold leading-snug text-slate-900 dark:text-[#DEE4EA] break-words">
            {titleText}
          </p>
          {toast.message && (
            <p className="mt-1 text-xs sm:text-[13px] font-normal leading-relaxed text-slate-600 dark:text-[#B6C2CF] whitespace-pre-line break-words">
              {toast.message}
            </p>
          )}
        </div>

        {/* Close (X) button */}
        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label="Dismiss notification"
          className="shrink-0 -mr-1 -mt-0.5 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-[#8C9BAB] dark:hover:bg-[#38414A] dark:hover:text-[#DEE4EA] transition-colors cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}

/**
 * Jira-style bottom-left notification stack (Flag Toast).
 */
export default function FlagToastContainer({ toasts = [], onDismiss }) {
  if (!toasts.length) return null;

  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 lg:bottom-5 left-4 sm:left-5 z-[100000] flex flex-col gap-2.5 items-start"
    >
      {toasts.map((toast) => (
        <FlagToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>,
    document.body
  );
}
