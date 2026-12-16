import React from "react";

/**
 * Jira-style horizontal underline workspace view tabs (e.g., Board | List | Event Log).
 */
export default function WorkspaceTabs({ tabs = [], activeKey, onChange, className = "" }) {
  return (
    <div
      role="tablist"
      className={`flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-slate-200 dark:border-[#2C333A] ${className}`}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeKey === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.key)}
            className={`relative inline-flex items-center gap-1.5 px-3 py-2.5 text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer select-none ${
              isActive
                ? "text-blue-600 dark:text-[#579DFF]"
                : "text-slate-600 dark:text-[#9FADBC] hover:text-slate-900 dark:hover:text-[#DEE4EA]"
            }`}
          >
            {Icon && (
              <Icon
                size={14}
                className={
                  isActive
                    ? "text-blue-600 dark:text-[#579DFF]"
                    : "text-slate-400 dark:text-[#8C9BAB]"
                }
              />
            )}
            <span>{tab.label}</span>
            {tab.count !== undefined && tab.count !== null && (
              <span
                className={`ml-0.5 rounded px-1.5 py-0.2 text-[10px] font-bold tabular-nums ${
                  tab.badgeClassName
                    ? tab.badgeClassName
                    : isActive
                      ? "bg-blue-50 text-blue-600 dark:bg-[#1C2B41] dark:text-[#579DFF]"
                      : "bg-slate-100 text-slate-500 dark:bg-[#282E33] dark:text-[#9FADBC]"
                }`}
              >
                {tab.count}
              </span>
            )}
            {isActive && (
              <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-blue-600 dark:bg-[#579DFF] rounded-t" />
            )}
          </button>
        );
      })}
    </div>
  );
}
