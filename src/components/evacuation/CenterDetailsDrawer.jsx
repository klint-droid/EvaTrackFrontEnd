import React from "react";
import {
  X,
  Home,
  MapPin,
  Users,
  DoorOpen,
  Edit3,
  UserPlus,
  ArrowRight,
  Lock,
  Power,
  Navigation,
  Calendar,
  Hash,
} from "lucide-react";

function Field({ label, icon: Icon, children }) {
  return (
    <div className="space-y-1">
      <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
        {Icon && <Icon size={11} />} {label}
      </span>
      <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-[#DEE4EA]">
        {children}
      </div>
    </div>
  );
}

export default function CenterDetailsDrawer({
  center,
  eventContext = null,
  isAssigned = false,
  onClose,
  onManage,
  canEdit = false,
  canDelete = false,
  onEdit,
  onAssignPersonnel,
  onToggleStatus,
}) {
  if (!center) return null;

  const current = Number(center.current_occupancy) || 0;
  const max = Number(center.capacity) || 0;
  const available = Math.max(0, max - current);
  const percent = max > 0 ? Math.min(100, Math.round((current / max) * 100)) : 0;
  const isDisabled = String(center.status || "active").toLowerCase() === "inactive";

  let statusBadge = {
    label: "Accepting",
    cls: "bg-emerald-500/10 text-emerald-600 dark:text-[#7EE2B8] border-emerald-500/20",
    bar: "bg-emerald-500",
  };
  if (isDisabled) {
    statusBadge = {
      label: "Disabled",
      cls: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/30",
      bar: "bg-slate-400",
    };
  } else if (percent >= 90) {
    statusBadge = {
      label: "Full / Critical",
      cls: "bg-rose-500/10 text-rose-600 dark:text-[#F87168] border-rose-500/20",
      bar: "bg-rose-500",
    };
  } else if (percent >= 70) {
    statusBadge = {
      label: "Near Capacity",
      cls: "bg-amber-500/10 text-amber-600 dark:text-[#F5CD47] border-amber-500/20",
      bar: "bg-amber-500",
    };
  }

  const hasCoordinates =
    !Number.isNaN(parseFloat(center.latitude)) &&
    !Number.isNaN(parseFloat(center.longitude)) &&
    parseFloat(center.latitude) !== 0 &&
    parseFloat(center.longitude) !== 0;

  return (
    <>
      {/* Mobile-only translucent backdrop */}
      <div
        className="fixed inset-0 top-14 bg-black/25 dark:bg-black/50 z-30 md:hidden transition-opacity duration-200"
        onClick={onClose}
      />

      {/* Inline Right Detail Panel */}
      <aside className="fixed inset-x-0 top-14 bottom-0 z-40 md:sticky md:top-0 md:inset-auto md:h-[calc(100vh-3.5rem)] w-full md:w-[360px] xl:w-[400px] shrink-0 bg-white dark:bg-[#1D2125] border-l border-slate-200 dark:border-[#2C333A] shadow-xl md:shadow-none flex flex-col animate-in slide-in-from-right duration-200 overflow-hidden text-left">
        {/* Top Bar */}
        <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-[#2C333A] bg-slate-50/80 dark:bg-[#22272B]">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#9FADBC] font-semibold min-w-0">
            <Home size={14} className="text-blue-500 shrink-0" />
            <span>Evacuation Center</span>
            <span className="font-mono text-[11px] font-bold text-slate-400 dark:text-[#8C9BAB] truncate">
              / {center.evacuation_center_id}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details drawer"
            className="p-1 rounded text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:text-[#8C9BAB] dark:hover:bg-[#38414A] dark:hover:text-[#DEE4EA] transition-colors cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto jira-table-scroll p-5 space-y-5">
          {/* Header Hero */}
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                isAssigned
                  ? "bg-blue-600 text-white"
                  : "bg-blue-50 dark:bg-[#1C2B41] text-blue-600 dark:text-[#579DFF]"
              }`}
            >
              <Home size={19} />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-[#DEE4EA] leading-snug">
                {center.name}
              </h2>
              <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${statusBadge.cls}`}
                >
                  {statusBadge.label}
                </span>
                {isAssigned && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-50 dark:bg-[#1C2B41] text-blue-700 dark:text-[#579DFF] border border-blue-200 dark:border-blue-800/50">
                    My Station
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Live Occupancy Card */}
          <div className="rounded-lg border border-slate-200 dark:border-[#2C333A] bg-slate-50/70 dark:bg-[#22272B] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Current Occupancy
              </span>
              <span className="font-extrabold text-slate-900 dark:text-[#DEE4EA] tabular-nums">
                {percent}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-[#38414A] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${statusBadge.bar}`}
                style={{ width: `${percent}%` }}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="rounded bg-white dark:bg-[#1D2125] border border-slate-200/80 dark:border-[#2C333A] p-2 text-center">
                <p className="text-[10px] font-semibold text-slate-400">Evacuees</p>
                <p className="text-sm font-extrabold text-slate-900 dark:text-[#DEE4EA] tabular-nums mt-0.5">
                  {current}
                </p>
              </div>
              <div className="rounded bg-white dark:bg-[#1D2125] border border-slate-200/80 dark:border-[#2C333A] p-2 text-center">
                <p className="text-[10px] font-semibold text-slate-400">Available</p>
                <p className="text-sm font-extrabold text-emerald-600 dark:text-[#7EE2B8] tabular-nums mt-0.5">
                  {available}
                </p>
              </div>
              <div className="rounded bg-white dark:bg-[#1D2125] border border-slate-200/80 dark:border-[#2C333A] p-2 text-center">
                <p className="text-[10px] font-semibold text-slate-400">Families</p>
                <p className="text-sm font-extrabold text-indigo-600 dark:text-[#B8ACF6] tabular-nums mt-0.5">
                  {center.household_count ?? 0}
                </p>
              </div>
            </div>
          </div>

          {/* Optional Event Context Card (when opened from Event Log) */}
          {eventContext && (
            <div className="rounded-lg border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/60 dark:bg-[#1C2B41]/60 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-blue-600 dark:text-[#579DFF]">
                <Calendar size={11} />
                <span>Event Record · {eventContext.eventName}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded bg-white/90 dark:bg-[#1D2125] px-2 py-1.5">
                  <p className="text-[10px] text-slate-400">Evacuees</p>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-[#DEE4EA] tabular-nums">
                    {eventContext.evacuees_count ?? 0}
                  </p>
                </div>
                <div className="rounded bg-white/90 dark:bg-[#1D2125] px-2 py-1.5">
                  <p className="text-[10px] text-slate-400">Households</p>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-[#DEE4EA] tabular-nums">
                    {eventContext.households_count ?? 0}
                  </p>
                </div>
                <div className="rounded bg-white/90 dark:bg-[#1D2125] px-2 py-1.5">
                  <p className="text-[10px] text-slate-400">Records</p>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-[#DEE4EA] tabular-nums">
                    {eventContext.records_count ?? 0}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Structured Info Fields */}
          <div className="space-y-4">
            <Field label="Center ID" icon={Hash}>
              <span className="font-mono text-xs">{center.evacuation_center_id}</span>
            </Field>

            <Field label="Location Address" icon={MapPin}>
              <span className="text-xs font-medium leading-relaxed text-slate-700 dark:text-[#B6C2CF]">
                {center.osm_address || "No location address recorded"}
              </span>
            </Field>

            <Field label="Total Capacity" icon={Users}>
              <span className="tabular-nums">
                {max.toLocaleString()} evacuees max
              </span>
            </Field>

            <Field label="GPS Coordinates" icon={Navigation}>
              {hasCoordinates ? (
                <span className="font-mono text-xs text-slate-600 dark:text-[#B6C2CF]">
                  {parseFloat(center.latitude).toFixed(5)}, {parseFloat(center.longitude).toFixed(5)}
                </span>
              ) : (
                <span className="text-xs italic text-slate-400">Not pinned</span>
              )}
            </Field>
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="shrink-0 border-t border-slate-200 dark:border-[#2C333A] bg-slate-50/90 dark:bg-[#22272B] p-4 space-y-2.5">
          {/* Primary Manage Station CTA */}
          {isDisabled ? (
            <button
              type="button"
              disabled
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-200 dark:bg-[#282E33] text-slate-500 dark:text-[#8C9BAB] text-xs font-bold cursor-not-allowed"
            >
              <Lock size={13} />
              <span>Center Disabled — Enable to Manage</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onManage?.(center.evacuation_center_id)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
            >
              <DoorOpen size={14} />
              <span>Manage Station</span>
              <ArrowRight size={14} />
            </button>
          )}

          {/* Secondary Admin Actions */}
          {(canEdit || canDelete) && (
            <div className="flex items-center gap-2">
              {canEdit && !isDisabled && onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(center)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#38414A] bg-white dark:bg-[#1D2125] text-xs font-semibold text-slate-700 dark:text-[#B6C2CF] hover:bg-slate-100 dark:hover:bg-[#2C333A] transition-colors cursor-pointer"
                >
                  <Edit3 size={12} />
                  <span>Edit</span>
                </button>
              )}
              {canEdit && !isDisabled && onAssignPersonnel && (
                <button
                  type="button"
                  onClick={() => onAssignPersonnel(center)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#38414A] bg-white dark:bg-[#1D2125] text-xs font-semibold text-slate-700 dark:text-[#B6C2CF] hover:bg-slate-100 dark:hover:bg-[#2C333A] transition-colors cursor-pointer"
                >
                  <UserPlus size={12} />
                  <span>Personnel</span>
                </button>
              )}
              {canDelete && onToggleStatus && (
                <button
                  type="button"
                  onClick={() => onToggleStatus(center)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    isDisabled
                      ? "flex-1 border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-[#1C3329] text-emerald-700 dark:text-[#7EE2B8] hover:bg-emerald-100"
                      : "border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-[#42221F] text-rose-600 dark:text-[#F87168] hover:bg-rose-100"
                  }`}
                >
                  <Power size={12} />
                  <span>{isDisabled ? "Enable" : "Disable"}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
