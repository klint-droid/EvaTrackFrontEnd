import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  X, AlertTriangle, MapPin, Loader2, Send, 
  Image as ImageIcon, Video as VideoIcon, Film, ArrowLeft
} from 'lucide-react';
import AutoSaveIndicator from '../ui/AutoSaveIndicator';
import DiscardChangesModal from '../ui/DiscardChangesModal';
import FormPopup from '../ui/FormPopup';
import { loadSavedDraft, useAutoSaveForm } from '../../hooks/useAutoSaveForm';
import { useFormExitGuard, serializeFormState } from '../../hooks/useFormExitGuard';
import { validateRequiredText, hasErrors } from '../../utils/formValidation';

export const REPORT_DRAFT_KEY = 'report_center_issue';

const CATEGORY_ITEMS = [
  { value: 'facility_issue', label: 'Facility Issue' },
  { value: 'health_issue',   label: 'Health Issue' },
  { value: 'safety_issue',   label: 'Safety Issue' },
  { value: 'incident',       label: 'Incident' },
  { value: 'other',          label: 'Other' },
];

const MAX_ATTACHMENTS = 10;
const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB

const isImageOrVideo = (file) => {
  if (!file) return false;
  if (file.type?.startsWith('image/') || file.type?.startsWith('video/')) {
    return true;
  }
  const ext = file.name?.split('.').pop()?.toLowerCase();
  const validExts = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'mov', 'avi', 'wmv', 'webm', 'mkv'];
  return validExts.includes(ext);
};

const formatFileSize = (bytes = 0) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

function FilePreviewCard({ file, onRemove }) {
  const isVid = file.type?.startsWith('video/') || ['mp4', 'mov', 'avi', 'wmv', 'webm', 'mkv'].includes(file.name?.split('.').pop()?.toLowerCase());
  const [objectUrl] = useState(() => (!isVid ? URL.createObjectURL(file) : ''));

  React.useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  return (
    <div className="group relative bg-slate-50 dark:bg-[#1e2a3d] border border-slate-200 dark:border-[#263047] rounded-xl overflow-hidden p-1.5 flex flex-col">
      <div className="relative h-24 w-full rounded-lg overflow-hidden bg-slate-900 flex items-center justify-center">
        {isVid ? (
          <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900/90 text-slate-200">
            <VideoIcon size={26} className="text-indigo-400 mb-1" />
            <span className="text-[9px] font-black uppercase tracking-wider bg-indigo-500/30 text-indigo-300 px-1.5 py-0.5 rounded">
              Video
            </span>
          </div>
        ) : objectUrl ? (
          <img 
            src={objectUrl} 
            alt={file.name} 
            className="w-full h-full object-cover"
          />
        ) : (
          <ImageIcon size={22} className="text-slate-500" />
        )}

        {/* Remove button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="absolute top-1 right-1 p-1 rounded-full bg-slate-900/80 hover:bg-rose-600 text-white transition-colors shadow-sm cursor-pointer"
          title="Remove file"
        >
          <X size={12} />
        </button>
      </div>

      {/* Info */}
      <div className="mt-1 px-1">
        <p className="text-[10px] font-bold text-slate-800 dark:text-slate-200 truncate" title={file.name}>
          {file.name}
        </p>
        <p className="text-[9px] text-slate-400">
          {formatFileSize(file.size)}
        </p>
      </div>
    </div>
  );
}

export default function ReportForm({
  modalOpen, setModalOpen,
  editingReport, form, setForm,
  canChooseCenter, centers,
  handleSubmit, saving
}) {
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState('');
  const [touched, setTouched] = useState({});
  const fileInputRef = useRef(null);
  const hydratedRef = useRef(false);

  useEffect(() => {
    if (!modalOpen) {
      setTouched({});
      setFileError('');
    }
  }, [modalOpen]);

  const validationErrors = useMemo(
    () => ({
      title: validateRequiredText(form?.title, 'Issue name', { min: 2, max: 150 }),
      category: !form?.category ? 'Category is required.' : null,
      evacuation_center_id:
        canChooseCenter && centers?.length > 0 && !form?.evacuation_center_id
          ? 'Select an evacuation center.'
          : null,
    }),
    [form?.title, form?.category, form?.evacuation_center_id, canChooseCenter, centers]
  );

  const isFormValid = !hasErrors(validationErrors);

  const currentFiles = Array.isArray(form?.attachments) ? form.attachments : [];

  useEffect(() => {
    if (!modalOpen || editingReport) {
      hydratedRef.current = false;
      return;
    }
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    const isEmptyNow = !String(form?.title || '').trim() && !String(form?.description || '').trim();
    if (isEmptyNow) {
      const saved = loadSavedDraft(REPORT_DRAFT_KEY, null);
      if (saved.restored && saved.data) {
        setForm((prev) => ({ ...prev, ...saved.data, attachments: prev.attachments || [] }));
      }
    }
  }, [modalOpen, editingReport]);

  const draftData = useMemo(
    () => ({
      title: form?.title || '',
      category: form?.category || 'facility_issue',
      description: form?.description || '',
      evacuation_center_id: form?.evacuation_center_id || '',
    }),
    [form?.title, form?.category, form?.description, form?.evacuation_center_id]
  );

  const { saveStatus, clearDraft } = useAutoSaveForm({
    storageKey: REPORT_DRAFT_KEY,
    data: draftData,
    enabled: Boolean(modalOpen && !editingReport && !saving),
    isEmpty: (d) => !String(d.title || '').trim() && !String(d.description || '').trim(),
  });

  const editBaselineRef = useRef(null);
  useEffect(() => {
    if (modalOpen && editingReport) {
      editBaselineRef.current = serializeFormState({
        title: form?.title || '',
        category: form?.category || 'facility_issue',
        description: form?.description || '',
        evacuation_center_id: String(form?.evacuation_center_id || ''),
      });
    } else if (!modalOpen) {
      editBaselineRef.current = null;
    }
    // Snapshot once when opening an edit session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpen, editingReport]);

  const isDirty = useMemo(() => {
    if (!modalOpen) return false;
    if (editingReport) {
      if (currentFiles.length > 0) return true;
      if (!editBaselineRef.current) return false;
      const currentSnap = serializeFormState({
        title: form?.title || '',
        category: form?.category || 'facility_issue',
        description: form?.description || '',
        evacuation_center_id: String(form?.evacuation_center_id || ''),
      });
      return currentSnap !== editBaselineRef.current;
    }
    return Boolean(
      String(form?.title || '').trim() ||
      String(form?.description || '').trim() ||
      currentFiles.length > 0
    );
  }, [modalOpen, editingReport, form?.title, form?.category, form?.description, form?.evacuation_center_id, currentFiles.length]);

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
      if (!editingReport) {
        clearDraft();
      }
      setForm((prev) => ({
        ...prev,
        title: '',
        category: 'facility_issue',
        description: '',
        attachments: [],
      }));
      setTouched({});
      setFileError('');
    },
    onExit: () => setModalOpen(false),
  });

  if (!modalOpen) return null;

  const handleFilesAdded = (files) => {
    setFileError('');
    const rawList = Array.from(files || []);
    if (rawList.length === 0) return;

    let rejectedFiles = 0;
    let oversizedFiles = 0;
    const accepted = [];

    rawList.forEach((f) => {
      if (!isImageOrVideo(f)) {
        rejectedFiles += 1;
        return;
      }
      if (f.size > MAX_FILE_SIZE_BYTES) {
        oversizedFiles += 1;
        return;
      }
      accepted.push(f);
    });

    if (rejectedFiles > 0) {
      setFileError('Only images (JPG, PNG, GIF, WEBP) and videos (MP4, MOV, WebM) are allowed. Documents and files were skipped.');
    } else if (oversizedFiles > 0) {
      setFileError('Files exceeding 50MB were skipped.');
    }

    if (accepted.length > 0) {
      const merged = [...currentFiles, ...accepted].slice(0, MAX_ATTACHMENTS);
      if (currentFiles.length + accepted.length > MAX_ATTACHMENTS) {
        setFileError(`Maximum limit of ${MAX_ATTACHMENTS} media attachments reached.`);
      }
      setForm({ ...form, attachments: merged });
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveFile = (indexToRemove) => {
    const updated = currentFiles.filter((_, idx) => idx !== indexToRemove);
    setForm({ ...form, attachments: updated });
    setFileError('');
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  return (
    <FormPopup isOpen={modalOpen} maxWidth="max-w-xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setTouched({ title: true, category: true, evacuation_center_id: true });
          if (!isFormValid) return;
          handleSubmit?.(e);
        }}
        noValidate
        className="bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#1e2a3d] rounded-[2px] shadow-2xl w-full max-h-[92vh] flex flex-col overflow-hidden text-left"
      >

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-slate-200/80 dark:border-[#1e2a3d] shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
              {editingReport ? 'Update Issue Report' : 'Report Center Issue'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">Document concerns with photo and video evidence for swift response</p>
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

          {/* Issue Name */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
              Issue Name <span className="text-rose-500">*</span>
            </label>
            <input
              maxLength={150}
              value={form.title}
              onBlur={() => setTouched((t) => ({ ...t, title: true }))}
              onChange={(e) => {
                setForm({ ...form, title: e.target.value });
                setTouched((t) => ({ ...t, title: true }));
              }}
              placeholder="e.g. Water pipe leakage in Hall B"
              className={`w-full px-3.5 py-2.5 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
                touched.title && validationErrors.title
                  ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/15'
                  : 'border-slate-300 dark:border-[#263047] focus:border-blue-500 focus:ring-blue-500/15'
              }`}
            />
            {touched.title && validationErrors.title && (
              <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validationErrors.title}</p>
            )}
          </div>

          {/* Category & Center Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Category Dropdown */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border border-slate-300 dark:border-[#263047] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all cursor-pointer"
              >
                {CATEGORY_ITEMS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {/* Center (Admin only) */}
            {canChooseCenter && centers?.length > 0 ? (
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
                  className={`w-full px-3.5 py-2.5 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 transition-all cursor-pointer ${
                    touched.evacuation_center_id && validationErrors.evacuation_center_id
                      ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/15'
                      : 'border-slate-300 dark:border-[#263047] focus:border-blue-500 focus:ring-blue-500/15'
                  }`}
                >
                  <option value="">Select Center</option>
                  {centers.map(c => (
                    <option key={c.evacuation_center_id} value={c.evacuation_center_id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {touched.evacuation_center_id && validationErrors.evacuation_center_id && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{validationErrors.evacuation_center_id}</p>
                )}
              </div>
            ) : null}
          </div>

          {form.category === 'other' && (
            <div className="p-3 rounded-[2px] bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2 animate-in fade-in duration-150">
              <AlertTriangle size={15} className="text-amber-500 flex-shrink-0" />
              <span>Selected category is <strong>Other</strong>. Please specify specific details in the description or issue name.</span>
            </div>
          )}

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
              Description <span className="text-[10px] font-normal text-slate-400 lowercase">(optional)</span>
            </label>
            <textarea
              rows="3"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Provide specific details or immediate assistance required..."
              className="w-full px-3.5 py-2.5 text-sm rounded-[2px] bg-slate-50 dark:bg-[#1e2a3d] border border-slate-300 dark:border-[#263047] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 resize-none transition-all"
            />
          </div>

          {/* Media Documentation: Multi-upload Images and Videos */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1.5">
                <Film size={12} className="text-blue-500" />
                <span>Media Documentation (Images & Videos only)</span>
              </label>
              <span className="text-[10px] font-bold text-slate-400">
                {currentFiles.length} / {MAX_ATTACHMENTS} items
              </span>
            </div>

            {/* Hidden native input */}
            <input
              ref={fileInputRef}
              id="report-media-input"
              type="file"
              multiple
              accept="image/*,video/*"
              className="hidden"
              onChange={(e) => handleFilesAdded(e.target.files)}
            />

            {/* Dropzone */}
            {currentFiles.length < MAX_ATTACHMENTS && (
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border border-dashed rounded-[2px] p-4 text-center cursor-pointer transition-all ${
                  dragActive 
                    ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 ring-2 ring-blue-500/20' 
                    : 'border-slate-300 dark:border-[#263047] hover:border-blue-400 dark:hover:border-blue-500 hover:bg-slate-50 dark:hover:bg-[#1e2a3d]/60'
                }`}
              >
                <div className="flex flex-col items-center justify-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-[2px] bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                      <ImageIcon size={18} />
                    </div>
                    <div className="p-2 rounded-[2px] bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
                      <VideoIcon size={18} />
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <span className="text-blue-600 dark:text-blue-400 font-bold hover:underline">Click to browse</span> or drag and drop photos & videos
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Images (JPG, PNG, GIF, WEBP) & Videos (MP4, MOV, WebM) • Up to 50MB each
                  </p>
                </div>
              </div>
            )}

            {/* Error Message */}
            {fileError && (
              <div className="p-2.5 rounded-[2px] bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 text-[11px] font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <AlertTriangle size={13} className="shrink-0" />
                <span>{fileError}</span>
              </div>
            )}

            {/* Selected Media Preview Grid */}
            {currentFiles.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                {currentFiles.map((file, idx) => (
                  <FilePreviewCard 
                    key={`${file.name}-${file.size}-${idx}`} 
                    file={file} 
                    onRemove={() => handleRemoveFile(idx)} 
                  />
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-6 py-4 border-t border-slate-200/80 dark:border-[#1e2a3d] bg-slate-50/50 dark:bg-[#141b29]/50 shrink-0">
          <div>{!editingReport && <AutoSaveIndicator status={saveStatus} />}</div>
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
              className="flex items-center gap-2 px-5 py-2 text-xs font-bold rounded-[2px] bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
              {editingReport ? 'Save Changes' : 'Submit Issue'}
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
