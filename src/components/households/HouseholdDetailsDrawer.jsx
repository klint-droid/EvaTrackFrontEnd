import React, { useEffect, useState } from "react";
import {
  X,
  Home,
  Phone,
  MapPin,
  Users,
  ArrowRight,
  Trash2,
  ShieldAlert,
  Calendar,
  Hash,
  Building2,
  Loader2,
} from "lucide-react";
import { getHousehold } from "../../api/households/getHousehold";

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

const calcAge = (birthDate) => {
  if (!birthDate) return null;
  const d = new Date(birthDate);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age -= 1;
  return age;
};

export default function HouseholdDetailsDrawer({
  householdPreview,
  eventContext = null,
  onClose,
  onViewFullProfile,
  canDelete = false,
  onDelete,
  getEvacuationProgress,
}) {
  const [fullHousehold, setFullHousehold] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const householdId = householdPreview?.household_id || null;

  useEffect(() => {
    if (!householdId) {
      setFullHousehold(null);
      return;
    }

    let cancelled = false;
    setLoadingDetail(true);
    setFullHousehold(null);

    getHousehold(householdId)
      .then((res) => {
        if (!cancelled) {
          setFullHousehold(res?.data ?? res ?? null);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch household detail for drawer:", err);
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [householdId]);

  if (!householdPreview) return null;

  const hh = fullHousehold || householdPreview;
  const isWalkIn = Boolean(hh.household_id?.startsWith("NHH-"));
  const prog = getEvacuationProgress ? getEvacuationProgress(hh) : null;
  const members = Array.isArray(fullHousehold?.members) ? fullHousehold.members : [];

  const addressParts = [
    hh.address?.house_number,
    hh.address?.street,
    hh.address?.purok?.purok_name || (typeof hh.address?.purok === "string" ? hh.address.purok : null),
    hh.address?.sitio?.sitio_name || (typeof hh.address?.sitio === "string" ? hh.address.sitio : null),
    hh.address?.barangay?.barangay_name || (typeof hh.address?.barangay === "string" ? hh.address.barangay : null),
  ].filter(Boolean);

  const addressText =
    addressParts.length > 0
      ? addressParts.join(", ")
      : hh.address?.full_address || "No address recorded";

  const currentEvac = hh.current_evacuation || hh.currentEvacuation;
  const hasActiveEvac =
    currentEvac && !currentEvac.event?.ended_at && Number(currentEvac.evacuated_count || 0) > 0;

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
            <span>Household</span>
            <span className="font-mono text-[11px] font-bold text-slate-400 dark:text-[#8C9BAB] truncate">
              / {hh.household_id}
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
          {/* Hero */}
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-[#1C2B41] text-blue-600 dark:text-[#579DFF] flex items-center justify-center shrink-0">
              <Home size={19} />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-[#DEE4EA] leading-snug">
                {hh.household_name || "Unnamed Household"}
              </h2>
              <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                    isWalkIn
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#1C3329] dark:text-[#7EE2B8] dark:border-emerald-800/60"
                      : "bg-blue-50 text-blue-700 border-blue-200 dark:bg-[#1C2B41] dark:text-[#579DFF] dark:border-blue-800/60"
                  }`}
                >
                  {isWalkIn ? "Walk-In / New" : "Registered"}
                </span>
                {prog && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${prog.badgeClass}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${prog.dotClass}`} />
                    {prog.label}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Event Log Context Card (when opened from Event Log) */}
          {eventContext && (
            <div className="rounded-lg border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/60 dark:bg-[#1C2B41]/60 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-blue-600 dark:text-[#579DFF]">
                <Calendar size={11} />
                <span>Event Record · {eventContext.eventName}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded bg-white/90 dark:bg-[#1D2125] px-2.5 py-1.5">
                  <p className="text-[10px] text-slate-400">Center</p>
                  <p className="font-bold text-slate-900 dark:text-[#DEE4EA] truncate">
                    {eventContext.center_name || "—"}
                  </p>
                </div>
                <div className="rounded bg-white/90 dark:bg-[#1D2125] px-2.5 py-1.5">
                  <p className="text-[10px] text-slate-400">Evacuees / Status</p>
                  <p className="font-bold text-slate-900 dark:text-[#DEE4EA] truncate">
                    {eventContext.evacuated_count ?? 0} · {eventContext.status_label}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Active Shelter Card (if currently evacuated) */}
          {hasActiveEvac && (
            <div className="rounded-lg border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-[#1C3329]/50 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-700 dark:text-[#7EE2B8]">
                <Building2 size={11} />
                <span>Currently Sheltered</span>
              </div>
              <p className="text-xs font-bold text-slate-900 dark:text-[#DEE4EA]">
                {currentEvac.center?.name || "Evacuation Center"}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-[#8C9BAB]">
                Unit: {currentEvac.unit_allocation?.unit?.name || "No unit assigned"}
              </p>
            </div>
          )}

          {/* Core Info Fields */}
          <div className="space-y-3.5">
            <Field label="Household ID" icon={Hash}>
              <span className="font-mono text-xs">{hh.household_id}</span>
            </Field>

            <Field label="Contact Number" icon={Phone}>
              <span className="font-mono text-xs">{hh.contact_number || "—"}</span>
            </Field>

            <Field label="Address" icon={MapPin}>
              <span className="text-xs font-medium leading-relaxed text-slate-700 dark:text-[#B6C2CF]">
                {addressText}
              </span>
            </Field>
          </div>

          {/* Household Members Preview */}
          <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-[#2C333A]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
                <Users size={11} />
                <span>
                  Members ({members.length || hh.members_count || hh.member_count || 0})
                </span>
              </span>
              {loadingDetail && (
                <Loader2 size={12} className="animate-spin text-blue-500" />
              )}
            </div>

            {loadingDetail && members.length === 0 ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => (
                  <div
                    key={i}
                    className="h-10 rounded-lg bg-slate-100 dark:bg-[#22272B] animate-pulse"
                  />
                ))}
              </div>
            ) : members.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-2">
                No individual member records loaded.
              </p>
            ) : (
              <div className="space-y-1.5">
                {members.map((m) => {
                  const fullName = [m.first_name, m.last_name].filter(Boolean).join(" ") || "Member";
                  const age = calcAge(m.birth_date);
                  const relLabel =
                    m.relationship?.relationship_label ||
                    m.relationship?.label ||
                    (m.is_household_head ? "Head" : "");
                  const tags = [];
                  if (m.is_senior) tags.push("Senior");
                  if (m.is_pwd) tags.push("PWD");
                  if (m.is_pregnant) tags.push("Pregnant");
                  if (Array.isArray(m.vulnerable_group_details)) {
                    m.vulnerable_group_details.forEach((vg) => {
                      const lbl = vg.vulnerable_group_label || vg.label || vg.vulnerable_group_key;
                      if (lbl && !tags.some((t) => t.toLowerCase() === String(lbl).toLowerCase())) {
                        tags.push(lbl);
                      }
                    });
                  }

                  return (
                    <div
                      key={m.member_id}
                      className="rounded-lg border border-slate-200/80 dark:border-[#2C333A] bg-slate-50/70 dark:bg-[#22272B] px-3 py-2 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-semibold text-slate-900 dark:text-[#DEE4EA] truncate">
                            {fullName}
                          </p>
                          {m.is_household_head ? (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-blue-50 dark:bg-[#1C2B41] text-blue-600 dark:text-[#579DFF]">
                              Head
                            </span>
                          ) : null}
                        </div>
                        <p className="text-[11px] text-slate-400 dark:text-[#8C9BAB] mt-0.5">
                          {[relLabel, age !== null ? `${age} yrs` : null].filter(Boolean).join(" · ") || "Member"}
                        </p>
                      </div>
                      {tags.length > 0 && (
                        <div className="flex flex-wrap justify-end gap-1 shrink-0 max-w-[130px]">
                          {tags.slice(0, 2).map((t) => (
                            <span
                              key={t}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 dark:bg-[#332E1B] text-amber-700 dark:text-[#F5CD47] border border-amber-200/70 dark:border-amber-800/50"
                            >
                              <ShieldAlert size={8} />
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="shrink-0 border-t border-slate-200 dark:border-[#2C333A] bg-slate-50/90 dark:bg-[#22272B] p-4 space-y-2">
          <button
            type="button"
            onClick={() => onViewFullProfile?.(hh.household_id)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <span>Manage / Full Profile</span>
            <ArrowRight size={14} />
          </button>

          {isWalkIn && canDelete && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(hh.household_id)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-[#42221F] text-xs font-semibold text-rose-600 dark:text-[#F87168] hover:bg-rose-100 transition-colors cursor-pointer"
            >
              <Trash2 size={12} />
              <span>Delete Walk-In Household</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
