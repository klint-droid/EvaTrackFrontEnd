import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, Check, Phone, Mail, Shield, Users, MapPin, Lock, Hash, ArrowLeft } from "lucide-react";
import AutoSaveIndicator from "../ui/AutoSaveIndicator";
import DiscardChangesModal from "../ui/DiscardChangesModal";
import FormPopup from "../ui/FormPopup";
import { loadSavedDraft, useAutoSaveForm } from "../../hooks/useAutoSaveForm";
import { useFormExitGuard, serializeFormState } from "../../hooks/useFormExitGuard";
import {
  validateRequiredText,
  validateOptionalEmail,
  validateOptionalPhone,
  hasErrors,
} from "../../utils/formValidation";

export const USER_FORM_DRAFT_KEY = "register_personnel";

export default function UserForm({
  isOpen,
  isEditMode,
  onClose,
  formData,
  setFormData,
  roleOptions = [],
  isSuperAdminUser,
  centers = [],
  onConfirm,
}) {
  const hydratedRef = useRef(false);
  const [touched, setTouched] = useState({});

  useEffect(() => {
    if (!isOpen) {
      setTouched({});
    }
  }, [isOpen]);

  const validationErrors = useMemo(() => {
    const errs = {
      first_name: validateRequiredText(formData?.first_name, "First name", { max: 255 }),
      last_name: validateRequiredText(formData?.last_name, "Last name", { max: 255 }),
      contact_number: validateOptionalPhone(formData?.contact_number),
      email: validateOptionalEmail(formData?.email),
      contact_channel: null,
      password: null,
    };
    if (!String(formData?.contact_number || "").trim() && !String(formData?.email || "").trim()) {
      errs.contact_channel = "Provide at least a contact number or an official email.";
    }
    if (!isEditMode) {
      if (!formData?.password) {
        errs.password = "Temporary password is required.";
      } else if (String(formData.password).length < 8) {
        errs.password = "Password must be at least 8 characters.";
      }
    }
    return errs;
  }, [
    isEditMode,
    formData?.first_name,
    formData?.last_name,
    formData?.contact_number,
    formData?.email,
    formData?.password,
  ]);

  const isFormValid = !hasErrors(validationErrors);

  useEffect(() => {
    if (!isOpen || isEditMode) {
      hydratedRef.current = false;
      return;
    }
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    const isCurrentlyEmpty =
      !String(formData?.first_name || "").trim() &&
      !String(formData?.last_name || "").trim() &&
      !String(formData?.email || "").trim() &&
      !String(formData?.contact_number || "").trim();
    if (isCurrentlyEmpty) {
      const saved = loadSavedDraft(USER_FORM_DRAFT_KEY, null);
      if (saved.restored && saved.data) {
        setFormData((prev) => ({ ...prev, ...saved.data, password: prev.password || "" }));
      }
    }
  }, [isOpen, isEditMode]);

  const safeDraftData = useMemo(
    () => ({
      first_name: formData?.first_name || "",
      last_name: formData?.last_name || "",
      email: formData?.email || "",
      role: formData?.role || "evac_personnel",
      contact_number: formData?.contact_number || "",
      assigned_center_id: formData?.assigned_center_id || "",
    }),
    [
      formData?.first_name,
      formData?.last_name,
      formData?.email,
      formData?.role,
      formData?.contact_number,
      formData?.assigned_center_id,
    ]
  );

  const { saveStatus, clearDraft } = useAutoSaveForm({
    storageKey: USER_FORM_DRAFT_KEY,
    data: safeDraftData,
    enabled: Boolean(isOpen && !isEditMode),
    isEmpty: (d) =>
      !String(d.first_name || "").trim() &&
      !String(d.last_name || "").trim() &&
      !String(d.email || "").trim() &&
      !String(d.contact_number || "").trim() &&
      !String(d.assigned_center_id || "").trim(),
  });

  const editBaselineRef = useRef(null);
  useEffect(() => {
    if (isOpen && isEditMode) {
      editBaselineRef.current = serializeFormState(safeDraftData);
    } else if (!isOpen) {
      editBaselineRef.current = null;
    }
    // Snapshot once when opening an edit session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isEditMode]);

  const isDirty = useMemo(() => {
    if (!isOpen) return false;
    if (isEditMode) {
      if (!editBaselineRef.current) return false;
      return serializeFormState(safeDraftData) !== editBaselineRef.current;
    }
    return Boolean(
      String(formData?.first_name || "").trim() ||
      String(formData?.last_name || "").trim() ||
      String(formData?.email || "").trim() ||
      String(formData?.contact_number || "").trim() ||
      String(formData?.password || "").trim() ||
      String(formData?.assigned_center_id || "").trim()
    );
  }, [isOpen, isEditMode, safeDraftData, formData?.first_name, formData?.last_name, formData?.email, formData?.contact_number, formData?.password, formData?.assigned_center_id]);

  const {
    showConfirm: showDiscardConfirm,
    requestExit,
    continueEditing,
    confirmDiscard,
  } = useFormExitGuard({
    isOpen: Boolean(isOpen),
    isDirty,
    onDiscard: () => {
      if (!isEditMode) {
        clearDraft();
      }
      setFormData({
        first_name: "",
        last_name: "",
        email: "",
        password: "",
        role: "evac_personnel",
        contact_number: "",
        assigned_center_id: "",
      });
      setTouched({});
    },
    onExit: onClose,
  });

  if (!isOpen) return null;

  const availableRoles = roleOptions.filter(
    (r) => isSuperAdminUser || r.value !== "super_admin"
  );

  const selectedRoleObj = availableRoles.find((r) => r.value === formData.role);

  return (
    <FormPopup isOpen={isOpen} maxWidth="max-w-lg">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setTouched({ first_name: true, last_name: true, contact_number: true, email: true, password: true });
          if (!isFormValid) return;
          onConfirm?.();
        }}
        noValidate
        className="bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#1e2a3d] rounded-[2px] shadow-2xl w-full max-h-[92vh] flex flex-col overflow-hidden text-left font-sans"
      >

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-slate-200/80 dark:border-[#1e2a3d] shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
              {isEditMode ? "Update Personnel" : "Register New Personnel"}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {isEditMode
                ? "Modify official credentials and operational roles"
                : "Assign official credentials and operational roles"}
            </p>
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

          {/* Role Toggle */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1">
              <Shield size={11} /> Operational Role
            </label>
            <div className="flex bg-slate-100 dark:bg-[#1e2a3d] p-1 rounded-[2px] gap-1">
              {availableRoles.map((role) => {
                const isSelected = formData.role === role.value;
                const shortLabel =
                  role.value === "super_admin"
                    ? "Super Admin"
                    : role.value === "evac_admin"
                    ? "Admin"
                    : "Personnel";
                return (
                  <button
                    key={role.value}
                    type="button"
                    onClick={() => setFormData({ ...formData, role: role.value })}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-bold rounded-[2px] transition-all ${
                      isSelected
                        ? "bg-white dark:bg-[#0f1623] text-blue-600 dark:text-blue-400 shadow-xs border border-slate-200 dark:border-[#263047]"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    }`}
                  >
                    <Users size={13} />
                    <span className="truncate">{shortLabel}</span>
                  </button>
                );
              })}
            </div>
            {selectedRoleObj?.desc && (
              <p className="text-[11px] text-slate-400 dark:text-slate-500 px-0.5">
                {selectedRoleObj.desc}
              </p>
            )}
          </div>

          {/* First Name & Last Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                First Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={formData.first_name || ""}
                onBlur={() => setTouched((t) => ({ ...t, first_name: true }))}
                onChange={(e) => {
                  setFormData({ ...formData, first_name: e.target.value });
                  setTouched((t) => ({ ...t, first_name: true }));
                }}
                placeholder="e.g. Maria"
                className={`w-full px-3 py-2 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  touched.first_name && validationErrors.first_name
                    ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/15"
                    : "border-slate-300 dark:border-[#263047] focus:border-blue-500 focus:ring-blue-500/15"
                }`}
              />
              {touched.first_name && validationErrors.first_name && (
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validationErrors.first_name}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                Last Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={formData.last_name || ""}
                onBlur={() => setTouched((t) => ({ ...t, last_name: true }))}
                onChange={(e) => {
                  setFormData({ ...formData, last_name: e.target.value });
                  setTouched((t) => ({ ...t, last_name: true }));
                }}
                placeholder="e.g. Santos"
                className={`w-full px-3 py-2 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  touched.last_name && validationErrors.last_name
                    ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/15"
                    : "border-slate-300 dark:border-[#263047] focus:border-blue-500 focus:ring-blue-500/15"
                }`}
              />
              {touched.last_name && validationErrors.last_name && (
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validationErrors.last_name}</p>
              )}
            </div>
          </div>

          {/* Contact Number & Email */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1">
                  <Phone size={11} /> Contact Number {!String(formData?.email || "").trim() && <span className="text-rose-500">*</span>}
                </label>
                <input
                  type="tel"
                  value={formData.contact_number || ""}
                  onBlur={() => setTouched((t) => ({ ...t, contact_number: true }))}
                  onChange={(e) => {
                    setFormData({ ...formData, contact_number: e.target.value });
                    setTouched((t) => ({ ...t, contact_number: true }));
                  }}
                  placeholder="+63 900 000 0000"
                  className={`w-full px-3 py-2 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
                    touched.contact_number && (validationErrors.contact_number || validationErrors.contact_channel)
                      ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/15"
                      : "border-slate-300 dark:border-[#263047] focus:border-blue-500 focus:ring-blue-500/15"
                  }`}
                />
                {touched.contact_number && validationErrors.contact_number && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validationErrors.contact_number}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1">
                  <Mail size={11} /> Official Email {!String(formData?.contact_number || "").trim() && <span className="text-rose-500">*</span>}
                </label>
                <input
                  type="email"
                  value={formData.email || ""}
                  onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                  onChange={(e) => {
                    setFormData({ ...formData, email: e.target.value });
                    setTouched((t) => ({ ...t, email: true }));
                  }}
                  placeholder="personnel@evatrack.gov"
                  className={`w-full px-3 py-2 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
                    touched.email && (validationErrors.email || validationErrors.contact_channel)
                      ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/15"
                      : "border-slate-300 dark:border-[#263047] focus:border-blue-500 focus:ring-blue-500/15"
                  }`}
                />
                {touched.email && validationErrors.email && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validationErrors.email}</p>
                )}
              </div>
            </div>
            {(touched.contact_number || touched.email) && validationErrors.contact_channel && (
              <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validationErrors.contact_channel}</p>
            )}
          </div>

          {/* Credentials */}
          <div className={`grid grid-cols-1 ${!isEditMode ? "sm:grid-cols-2" : ""} gap-4`}>
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1">
                <Hash size={11} /> {isEditMode ? "User ID" : "User ID (Auto)"}
              </label>
              <input
                type="text"
                disabled
                value={isEditMode ? `ID-${formData.user_id}` : "Auto-generated"}
                className="w-full px-3 py-2 text-sm font-mono rounded-[2px] bg-slate-100 dark:bg-[#141b29] border border-slate-300 dark:border-[#263047] text-slate-400 dark:text-slate-500 cursor-not-allowed"
              />
            </div>

            {!isEditMode && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1">
                  <Lock size={11} /> Temporary Password <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  value={formData.password || ""}
                  onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                  onChange={(e) => {
                    setFormData({ ...formData, password: e.target.value });
                    setTouched((t) => ({ ...t, password: true }));
                  }}
                  placeholder="Min. 8 characters"
                  className={`w-full px-3 py-2 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
                    touched.password && validationErrors.password
                      ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/15"
                      : "border-slate-300 dark:border-[#263047] focus:border-blue-500 focus:ring-blue-500/15"
                  }`}
                />
                {touched.password && validationErrors.password && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validationErrors.password}</p>
                )}
              </div>
            )}
          </div>

          {/* Assigned Evacuation Center */}
          {formData.role !== "super_admin" && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1">
                <MapPin size={11} /> Evacuation Center
              </label>
              <select
                value={formData.assigned_center_id || ""}
                onChange={(e) => setFormData({ ...formData, assigned_center_id: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border border-slate-300 dark:border-[#263047] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all cursor-pointer"
              >
                <option value="">Unassigned (Select Center...)</option>
                {centers.map((c) => (
                  <option key={c.evacuation_center_id} value={c.evacuation_center_id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-6 py-4 border-t border-slate-200/80 dark:border-[#1e2a3d] bg-slate-50/60 dark:bg-[#141b29]/60 shrink-0">
          <div>{!isEditMode && <AutoSaveIndicator status={saveStatus} />}</div>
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
              disabled={!isFormValid}
              className="flex items-center gap-2 px-5 py-2 text-xs font-bold rounded-[2px] bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Check size={13} />
              <span>{isEditMode ? "Save Changes" : "Create User Account"}</span>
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
