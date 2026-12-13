import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FilePlus2, X, Download, Loader2, Check } from "lucide-react";
import {
  getReportOptions,
  exportSituationReport,
} from "../../api/evacuationRecords/exportAnalyticsData";

const DEFAULT_SECTIONS = [
  { key: "overview", numeral: "I", label: "Evacuation Operations Overview" },
  { key: "centers", numeral: "II", label: "Status of Evacuation Centers & Units" },
  { key: "demographics", numeral: "III", label: "Evacuee Demographics & Vulnerable Groups" },
  { key: "dromic", numeral: "IV", label: "DROMIC Evacuated Households Master List" },
  { key: "resources", numeral: "V", label: "Center Resource Requests Status" },
  { key: "issues", numeral: "VI", label: "Center Issue Reports" },
  { key: "broadcasts", numeral: "VII", label: "Emergency Alert Broadcasts" },
];

export default function BdrrmcReportModal({
  isOpen,
  onClose,
  defaultEventId = "all",
  defaultCenterId = "all",
  isPersonnel = false,
  assignedCenter = null,
  onSuccess,
  onError,
}) {
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [events, setEvents] = useState([]);
  const [centers, setCenters] = useState([]);
  const [sitios, setSitios] = useState([]);
  const [sections, setSections] = useState(DEFAULT_SECTIONS);

  const [eventId, setEventId] = useState(defaultEventId || "");
  const [centerId, setCenterId] = useState(
    isPersonnel && assignedCenter?.id ? String(assignedCenter.id) : defaultCenterId || "all"
  );
  const [sitioId, setSitioId] = useState("all");
  const [selectedSections, setSelectedSections] = useState(DEFAULT_SECTIONS.map((s) => s.key));
  const [format, setFormat] = useState("pdf");
  const [partnerReference, setPartnerReference] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    setEventId(defaultEventId || "all");
    setCenterId(
      isPersonnel && assignedCenter?.id ? String(assignedCenter.id) : defaultCenterId || "all"
    );

    let cancelled = false;
    const loadOptions = async () => {
      setLoadingOptions(true);
      try {
        const data = await getReportOptions();
        if (cancelled || !data) return;
        setEvents(Array.isArray(data.events) ? data.events : []);
        setCenters(Array.isArray(data.centers) ? data.centers : []);
        setSitios(Array.isArray(data.sitios) ? data.sitios : []);
        if (Array.isArray(data.sections) && data.sections.length > 0) {
          setSections(data.sections);
          setSelectedSections((prev) =>
            prev.length > 0 ? prev : data.sections.map((s) => s.key)
          );
        }
      } catch (err) {
        console.error("Failed to load report options:", err);
      } finally {
        if (!cancelled) setLoadingOptions(false);
      }
    };

    loadOptions();
    return () => {
      cancelled = true;
    };
  }, [isOpen, defaultEventId, defaultCenterId, isPersonnel, assignedCenter?.id]);

  if (!isOpen) return null;

  const toggleSection = (key) => {
    setSelectedSections((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const allSelected = sections.length > 0 && selectedSections.length === sections.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedSections([]);
    } else {
      setSelectedSections(sections.map((s) => s.key));
    }
  };

  const isFormValid = Boolean(eventId) && selectedSections.length >= 1 && !submitting;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isFormValid) return;

    setSubmitting(true);
    try {
      await exportSituationReport({
        event_id: eventId,
        center_id: centerId || "all",
        sitio_id: sitioId || "all",
        sections: selectedSections,
        format,
        partner_reference: partnerReference.trim() || undefined,
      });
      onSuccess?.(
        `Official BDRRMC Evacuation Report (${format.toUpperCase()}) generated successfully.`
      );
      onClose();
    } catch (err) {
      console.error("Failed to generate BDRRMC report:", err);
      onError?.(
        err?.response?.data?.message || err?.message || "Failed to generate BDRRMC report."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-left">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
              <FilePlus2 size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-tight">
                Request BDRRMC Evacuation Report
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Select a disaster event, scope, and findings to generate an official EvaTrack tabled report.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="px-6 py-4 overflow-y-auto space-y-4">
            {/* Disaster Event */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Disaster Event <span className="text-rose-500">*</span>
              </label>
              <select
                value={eventId}
                onChange={(e) => setEventId(e.target.value)}
                disabled={loadingOptions || submitting}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              >
                <option value="all">All Disaster Events (Consolidated)</option>
                {events.map((ev) => (
                  <option key={ev.event_id} value={ev.event_id}>
                    {ev.name} {ev.is_active ? "(Active)" : "(Ended)"}
                    {ev.severity ? ` — ${ev.severity}` : ""}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                Loaded dynamically from EvaTrack (<span className="font-mono text-rose-500 dark:text-rose-400">/api/analytics/export/options</span>).
              </p>
            </div>

            {/* Scope Row: Evacuation Center + Sitio */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Evacuation Center Scope <span className="text-rose-500">*</span>
                </label>
                <select
                  value={centerId}
                  onChange={(e) => setCenterId(e.target.value)}
                  disabled={isPersonnel || loadingOptions || submitting}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 disabled:opacity-60"
                >
                  {isPersonnel && assignedCenter ? (
                    <option value={assignedCenter.id}>{assignedCenter.name || "Assigned Center"}</option>
                  ) : (
                    <>
                      <option value="all">All Evacuation Centers (all)</option>
                      {centers.map((c) => (
                        <option key={c.evacuation_center_id} value={c.evacuation_center_id}>
                          {c.name} ({c.status})
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Location Scope (Sitio)
                </label>
                <select
                  value={sitioId}
                  onChange={(e) => setSitioId(e.target.value)}
                  disabled={loadingOptions || submitting}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                >
                  <option value="all">All Sitios (all)</option>
                  {sitios.map((s) => (
                    <option key={s.sitio_id} value={s.sitio_id}>
                      {s.sitio_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Included Findings (I - VI) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Included Findings <span className="text-rose-500">*</span>
                  </label>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500">
                    Select 1 to {sections.length} report sections to include.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  {allSelected ? "Clear all" : "Select all"}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2">
                {sections.map((sec) => {
                  const checked = selectedSections.includes(sec.key);
                  return (
                    <button
                      key={sec.key}
                      type="button"
                      onClick={() => toggleSection(sec.key)}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                        checked
                          ? "border-blue-500/70 bg-blue-50/60 dark:bg-blue-950/30 text-slate-900 dark:text-slate-100"
                          : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors ${
                          checked
                            ? "bg-blue-600 border-blue-600 text-white"
                            : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                        }`}
                      >
                        {checked && <Check size={11} strokeWidth={3} />}
                      </span>
                      <span className="w-6 h-5 rounded-full bg-slate-600 dark:bg-slate-700 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                        {sec.numeral}
                      </span>
                      <span className="text-xs font-medium leading-snug">
                        {sec.numeral}. {sec.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedSections.length === 0 && (
                <p className="text-[11px] text-rose-500 mt-1.5 font-medium">
                  Please select at least one report section.
                </p>
              )}
            </div>

            {/* File Format + Partner Reference */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  File Format <span className="text-rose-500">*</span>
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  disabled={submitting}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                >
                  <option value="pdf">PDF Document (.pdf)</option>
                  <option value="csv">CSV Spreadsheet (.csv)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Report Reference No. <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={partnerReference}
                  onChange={(e) => setPartnerReference(e.target.value)}
                  maxLength={100}
                  disabled={submitting}
                  placeholder="e.g. BDRRMC-2026-001"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isFormValid}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Download size={14} />
                  Generate Report
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
