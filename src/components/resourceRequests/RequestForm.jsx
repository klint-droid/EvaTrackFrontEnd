import React, { useState, useEffect, useMemo, useRef } from 'react';
import { X, Package, Users, MapPin, Send, Loader2, Sparkles, ArrowLeft } from 'lucide-react';
import AutoSaveIndicator from '../ui/AutoSaveIndicator';
import DiscardChangesModal from '../ui/DiscardChangesModal';
import FormPopup from '../ui/FormPopup';
import { loadSavedDraft, useAutoSaveForm } from '../../hooks/useAutoSaveForm';
import { useFormExitGuard } from '../../hooks/useFormExitGuard';
import { validateRequiredText, validatePositiveInteger, hasErrors } from '../../utils/formValidation';

export const REQUEST_DRAFT_KEY = 'new_resource_request';

const FALLBACK_SUPPLY_PRESETS = [
  { type_id: 1, type_key: 'food_packs', type_label: 'Food Packs / Relief Goods', category: 'resource' },
  { type_id: 2, type_key: 'drinking_water', type_label: 'Drinking Water', category: 'resource' },
  { type_id: 3, type_key: 'medicines_first_aid', type_label: 'Medicines & First Aid Kits', category: 'resource' },
  { type_id: 4, type_key: 'hygiene_sanitation', type_label: 'Hygiene & Sanitation Kits', category: 'resource' },
  { type_id: 5, type_key: 'bedding_mats_blankets', type_label: 'Bedding, Mats & Blankets', category: 'resource' },
  { type_id: 6, type_key: 'power_generators_flashlights', type_label: 'Power, Generators & Flashlights', category: 'resource' },
  { type_id: 7, type_key: 'infant_care_diapers', type_label: 'Infant Care & Diapers', category: 'resource' },
  { type_id: 8, type_key: 'cooking_kitchen_utensils', type_label: 'Cooking & Kitchen Utensils', category: 'resource' },
];

const FALLBACK_PERSONNEL_PRESETS = [
  { type_id: 9, type_key: 'medical_team', type_label: 'Medical Team (Doctors / Nurses)', category: 'personnel' },
  { type_id: 10, type_key: 'search_and_rescue_team', type_label: 'Search & Rescue (SAR) Team', category: 'personnel' },
  { type_id: 11, type_key: 'security_peacekeeping', type_label: 'Security & Peacekeeping (PNP / Tanod)', category: 'personnel' },
  { type_id: 12, type_key: 'logistics_drivers', type_label: 'Logistics & Transportation Drivers', category: 'personnel' },
  { type_id: 13, type_key: 'relief_volunteers', type_label: 'Relief Distribution Volunteers', category: 'personnel' },
  { type_id: 14, type_key: 'psychosocial_support', type_label: 'Psychosocial & Mental Health Support', category: 'personnel' },
  { type_id: 15, type_key: 'facility_maintenance', type_label: 'Facility Maintenance & Technicians', category: 'personnel' },
];

export default function RequestForm({
  modalOpen, setModalOpen, form, setForm,
  canChooseCenter, canUpdateStatus, centers,
  resourceTypes = [],
  handleSubmit, saving
}) {
  const [selectedPreset, setSelectedPreset] = useState('');
  const [customType, setCustomType] = useState('');
  const [touched, setTouched] = useState({});
  const hydratedRef = useRef(false);

  useEffect(() => {
    if (!modalOpen) {
      setTouched({});
    }
  }, [modalOpen]);

  const validationErrors = useMemo(() => {
    const isOtherSelected = selectedPreset === 'OTHER';
    const hasResourceType = isOtherSelected
      ? Boolean(String(customType || form?.resource_type || '').trim())
      : Boolean(selectedPreset && (form?.resource_type_id || form?.resource_type));

    return {
      resource_type: !hasResourceType
        ? (isOtherSelected ? 'Specify the custom resource or personnel name.' : `Select a ${form?.request_type === 'personnel' ? 'personnel' : 'supply'} type.`)
        : (isOtherSelected ? validateRequiredText(customType || form?.resource_type, 'Custom type', { min: 2, max: 100 }) : null),
      quantity: validatePositiveInteger(form?.quantity, 'Quantity', { min: 1, max: 100000 }),
      evacuation_center_id:
        canChooseCenter && centers?.length > 0 && !form?.evacuation_center_id
          ? 'Select an evacuation center.'
          : null,
    };
  }, [selectedPreset, customType, form?.request_type, form?.resource_type_id, form?.resource_type, form?.quantity, form?.evacuation_center_id, canChooseCenter, centers]);

  const isFormValid = !hasErrors(validationErrors);

  useEffect(() => {
    if (!modalOpen) {
      hydratedRef.current = false;
      return;
    }
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    const isEmptyNow = !form.resource_type && !form.resource_type_id && !form.quantity && !form.description;
    if (isEmptyNow) {
      const saved = loadSavedDraft(REQUEST_DRAFT_KEY, null);
      if (saved.restored && saved.data) {
        setForm((prev) => ({ ...prev, ...saved.data }));
      }
    }
  }, [modalOpen]);

  const draftData = useMemo(
    () => ({
      request_type: form?.request_type || 'resource',
      resource_type_id: form?.resource_type_id ?? null,
      resource_type: form?.resource_type || '',
      quantity: form?.quantity || '',
      description: form?.description || '',
      evacuation_center_id: form?.evacuation_center_id || '',
    }),
    [form?.request_type, form?.resource_type_id, form?.resource_type, form?.quantity, form?.description, form?.evacuation_center_id]
  );

  const { saveStatus, clearDraft } = useAutoSaveForm({
    storageKey: REQUEST_DRAFT_KEY,
    data: draftData,
    enabled: Boolean(modalOpen && !saving),
    isEmpty: (d) =>
      !String(d.resource_type || '').trim() &&
      !d.resource_type_id &&
      !String(d.quantity || '').trim() &&
      !String(d.description || '').trim(),
  });

  const isDirty = useMemo(() => {
    if (!modalOpen) return false;
    return Boolean(
      selectedPreset ||
      String(customType || '').trim() ||
      String(form?.resource_type || '').trim() ||
      form?.resource_type_id ||
      String(form?.quantity || '').trim() ||
      String(form?.description || '').trim()
    );
  }, [modalOpen, selectedPreset, customType, form?.resource_type, form?.resource_type_id, form?.quantity, form?.description]);

  const {
    showConfirm: showDiscardConfirm,
    requestExit,
    continueEditing,
    confirmDiscard,
  } = useFormExitGuard({
    isOpen: Boolean(modalOpen),
    isDirty,
    disabled: Boolean(saving),
    onDiscard: () => {
      clearDraft();
      setSelectedPreset('');
      setCustomType('');
      setTouched({});
      setForm((prev) => ({
        ...prev,
        request_type: 'resource',
        resource_type_id: null,
        resource_type: '',
        quantity: '',
        description: '',
      }));
    },
    onExit: () => setModalOpen(false),
  });

  const otherTypeRecord = resourceTypes.find((t) => t.type_key === 'other');
  const otherTypeId = otherTypeRecord ? Number(otherTypeRecord.type_id) : 16;

  const dbPresets = resourceTypes.filter((t) => t.category === form.request_type && t.type_key !== 'other');
  const currentPresets = dbPresets.length > 0
    ? dbPresets
    : (form.request_type === 'personnel' ? FALLBACK_PERSONNEL_PRESETS : FALLBACK_SUPPLY_PRESETS);

  // Synchronize preset and custom input with form.resource_type / form.resource_type_id
  useEffect(() => {
    if (!modalOpen) {
      setSelectedPreset('');
      setCustomType('');
      return;
    }

    if (!form.resource_type && !form.resource_type_id) {
      setSelectedPreset('');
      setCustomType('');
    } else {
      const matched = currentPresets.find(
        (p) =>
          (form.resource_type_id != null && Number(p.type_id) === Number(form.resource_type_id)) ||
          p.type_label === form.resource_type
      );
      if (matched) {
        setSelectedPreset(String(matched.type_id));
        setCustomType('');
      } else {
        setSelectedPreset('OTHER');
        setCustomType(form.resource_type || '');
      }
    }
  }, [modalOpen, form.request_type]);

  const handleTypeToggle = (key) => {
    setSelectedPreset('');
    setCustomType('');
    setForm({ ...form, request_type: key, resource_type_id: null, resource_type: '' });
  };

  const handlePresetChange = (val) => {
    setSelectedPreset(val);
    if (val === 'OTHER') {
      setForm({ ...form, resource_type_id: otherTypeId, resource_type: customType });
    } else if (!val) {
      setCustomType('');
      setForm({ ...form, resource_type_id: null, resource_type: '' });
    } else {
      const picked = currentPresets.find((p) => String(p.type_id) === String(val));
      setCustomType('');
      setForm({
        ...form,
        resource_type_id: picked ? Number(picked.type_id) : null,
        resource_type: picked ? picked.type_label : '',
      });
    }
  };

  const handleCustomChange = (e) => {
    const val = e.target.value;
    setCustomType(val);
    setForm({ ...form, resource_type_id: otherTypeId, resource_type: val });
  };

  if (!modalOpen) return null;

  return (
    <FormPopup isOpen={modalOpen} maxWidth="max-w-lg">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setTouched({ resource_type: true, quantity: true, evacuation_center_id: true });
          if (!isFormValid) return;
          handleSubmit?.(e);
        }}
        noValidate
        className="bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#1e2a3d] rounded-[2px] shadow-2xl w-full max-h-[92vh] flex flex-col overflow-hidden text-left"
      >

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-slate-200/80 dark:border-[#1e2a3d] shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">New Resource Request</h2>
            <p className="text-xs text-slate-400 mt-0.5">Submit a supply or personnel requisition</p>
          </div>
          <button
            type="button"
            onClick={requestExit}
            aria-label="Close form"
            className="p-1.5 rounded-[2px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1e2a3d] transition-colors shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">

          {/* Type Toggle */}
          <div className="flex bg-slate-100 dark:bg-[#1e2a3d] p-1 rounded-[2px] gap-1">
            {[{ key: 'resource', label: 'Supplies', Icon: Package }, { key: 'personnel', label: 'Personnel', Icon: Users }].map(({ key, label, Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => handleTypeToggle(key)}
                className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-[2px] transition-all ${
                  form.request_type === key
                    ? 'bg-white dark:bg-[#0f1623] text-blue-600 dark:text-blue-400 shadow-xs border border-slate-200 dark:border-[#263047]'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>

          {/* Resource Type Dropdown + Quantity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                {form.request_type === 'resource' ? 'Resource Type' : 'Personnel Type'} <span className="text-rose-500">*</span>
              </label>
              <select
                value={selectedPreset}
                onBlur={() => setTouched((t) => ({ ...t, resource_type: true }))}
                onChange={(e) => {
                  handlePresetChange(e.target.value);
                  setTouched((t) => ({ ...t, resource_type: true }));
                }}
                className={`w-full px-3 py-2 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 transition-all cursor-pointer ${
                  touched.resource_type && validationErrors.resource_type && selectedPreset !== 'OTHER'
                    ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-300 dark:border-[#263047] focus:border-blue-500 focus:ring-blue-500/15'
                }`}
              >
                <option value="">Select {form.request_type === 'resource' ? 'Supply Type' : 'Personnel Type'}...</option>
                {currentPresets.map(preset => (
                  <option key={preset.type_id} value={String(preset.type_id)}>{preset.type_label}</option>
                ))}
                <option value="OTHER">Other</option>
              </select>
              {touched.resource_type && validationErrors.resource_type && selectedPreset !== 'OTHER' && (
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validationErrors.resource_type}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                Quantity <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                max="100000"
                step="1"
                value={form.quantity}
                onBlur={() => setTouched((t) => ({ ...t, quantity: true }))}
                onChange={(e) => {
                  setForm({ ...form, quantity: e.target.value });
                  setTouched((t) => ({ ...t, quantity: true }));
                }}
                placeholder="e.g. 50"
                className={`w-full px-3 py-2 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  touched.quantity && validationErrors.quantity
                    ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-300 dark:border-[#263047] focus:border-blue-500 focus:ring-blue-500/15'
                }`}
              />
              {touched.quantity && validationErrors.quantity && (
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validationErrors.quantity}</p>
              )}
            </div>
          </div>

          {/* Custom Specification Input when 'OTHER' is selected */}
          {selectedPreset === 'OTHER' && (
            <div className="space-y-1.5 p-3 rounded-[2px] bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40 animate-in fade-in slide-in-from-top-1 duration-150">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wide flex items-center gap-1.5">
                  <Sparkles size={12} className="text-amber-500" />
                  <span>Specify {form.request_type === 'resource' ? 'Supply' : 'Personnel'} Name <span className="text-rose-500">*</span></span>
                </label>
                <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">Custom Type</span>
              </div>
              <input
                type="text"
                maxLength={100}
                value={customType}
                onBlur={() => setTouched((t) => ({ ...t, resource_type: true }))}
                onChange={(e) => {
                  handleCustomChange(e);
                  setTouched((t) => ({ ...t, resource_type: true }));
                }}
                placeholder={form.request_type === 'resource' ? 'e.g. Generator Fuel, Water Filtration Kit' : 'e.g. Structural Engineers, Boat Drivers'}
                className="w-full px-3 py-2 text-sm rounded-[2px] bg-white dark:bg-[#0f1623] border border-amber-300 dark:border-amber-700/60 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
                autoFocus
              />
              {touched.resource_type && validationErrors.resource_type && (
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validationErrors.resource_type}</p>
              )}
            </div>
          )}

          {/* Center (Admin only) */}
          {canChooseCenter && centers.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1">
                <MapPin size={11} /> Evacuation Center <span className="text-rose-500">*</span>
              </label>
              <select
                value={form.evacuation_center_id}
                onBlur={() => setTouched((t) => ({ ...t, evacuation_center_id: true }))}
                onChange={(e) => {
                  setForm({ ...form, evacuation_center_id: e.target.value });
                  setTouched((t) => ({ ...t, evacuation_center_id: true }));
                }}
                className={`w-full px-3 py-2 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 transition-all cursor-pointer ${
                  touched.evacuation_center_id && validationErrors.evacuation_center_id
                    ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-300 dark:border-[#263047] focus:border-blue-500 focus:ring-blue-500/15'
                }`}
              >
                <option value="">Select Center</option>
                {centers.map(c => <option key={c.evacuation_center_id} value={c.evacuation_center_id}>{c.name}</option>)}
              </select>
              {touched.evacuation_center_id && validationErrors.evacuation_center_id && (
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validationErrors.evacuation_center_id}</p>
              )}
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">Notes (optional)</label>
            <textarea
              rows="3"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Any additional details or special instructions..."
              className="w-full px-3 py-2 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border border-slate-300 dark:border-[#263047] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 resize-none transition-all"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-6 py-4 border-t border-slate-200/80 dark:border-[#1e2a3d] bg-slate-50/60 dark:bg-[#141b29]/60 shrink-0">
          <AutoSaveIndicator status={saveStatus} />
          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={requestExit}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-[#1e2a3d] border border-slate-300 dark:border-[#263047] hover:bg-slate-100 dark:hover:bg-[#263047] rounded-[2px] transition-all"
            >
              <ArrowLeft size={13} />
              <span>Back</span>
            </button>
            <button
              type="submit"
              disabled={saving || !isFormValid}
              className="flex items-center gap-2 px-5 py-2 text-xs font-bold rounded-[2px] bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
              Submit Request
            </button>
          </div>
        </div>
      </form>
      <DiscardChangesModal
        isOpen={showDiscardConfirm}
        onContinueEditing={continueEditing}
        onDiscardChanges={confirmDiscard}
      />
    </FormPopup>
  );
}
