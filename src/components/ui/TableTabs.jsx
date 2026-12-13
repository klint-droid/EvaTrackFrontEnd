import React from "react";

export const TableTabs = ({ tabs, activeTab, onChange }) => {
    return (
        <div className="flex gap-5 overflow-x-auto no-scrollbar pt-1.5 px-1">
            {tabs.map((tab) => (
                <button
                    key={tab.key}
                    type="button"
                    onClick={() => onChange(tab.key)}
                    className={`pb-2.5 text-xs font-semibold transition-all relative whitespace-nowrap cursor-pointer ${
                        activeTab === tab.key
                            ? "text-blue-600 dark:text-[#579DFF]"
                            : "text-slate-500 dark:text-[#8C9BAB] hover:text-slate-800 dark:hover:text-[#DEE4EA]"
                    }`}
                >
                    {tab.label}
                    {activeTab === tab.key && (
                        <div className="absolute bottom-0 left-0 w-full h-[2px] bg-blue-600 dark:bg-[#579DFF] rounded-t" />
                    )}
                </button>
            ))}
        </div>
    );
};
