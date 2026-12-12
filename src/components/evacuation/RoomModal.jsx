import { useState, useMemo } from "react";
import { createPortal } from "react-dom";
import { X, DoorOpen, Loader2, ArrowLeft } from "lucide-react";
import { createRoom } from "../../api/rooms/createRoom";
import { useAlert } from "../../context/AlertContext";
import AutoSaveIndicator from "../ui/AutoSaveIndicator";
import DiscardChangesModal from "../ui/DiscardChangesModal";
import { loadSavedDraft, useAutoSaveForm } from "../../hooks/useAutoSaveForm";
import { useFormExitGuard } from "../../hooks/useFormExitGuard";

export default function RoomModal({ centerId, onClose, onSuccess }) {
  const draftKey = `add_room_${centerId || "default"}`;
  const initial = useMemo(() => loadSavedDraft(draftKey, { roomNumber: "", capacity: "" }), [draftKey]);
  const [roomNumber, setRoomNumber] = useState(initial.data?.roomNumber || "");
  const [capacity, setCapacity] = useState(initial.data?.capacity || "");
  const [loading, setLoading] = useState(false);
  const { showAlert } = useAlert();

  const draftData = useMemo(() => ({ roomNumber, capacity }), [roomNumber, capacity]);
  const { saveStatus, clearDraft } = useAutoSaveForm({
    storageKey: draftKey,
    data: draftData,
    enabled: !loading,
    initialRestored: initial.restored,
    isEmpty: (d) => !String(d.roomNumber || "").trim() && !String(d.capacity || "").trim(),
  });

  const isDirty = Boolean(String(roomNumber || "").trim() || String(capacity || "").trim());
  const {
    showConfirm: showDiscardConfirm,
    requestExit,
    continueEditing,
    confirmDiscard,
  } = useFormExitGuard({
    isOpen: true,
    isDirty,
    disabled: loading,
    onDiscard: () => {
      clearDraft();
      setRoomNumber("");
      setCapacity("");
    },
    onExit: onClose,
  });

  const handleSubmit = async () => {
    if (!roomNumber.trim() || !capacity) {
      showAlert("Please fill all fields", "Validation Error", "danger");
      return;
    }

    if (Number(capacity) <= 0) {
      showAlert("Capacity must be greater than 0", "Validation Error", "danger");
      return;
    }

    try {
      setLoading(true);
      const payload = {
        center_id: centerId,
        room_number: roomNumber.trim(),
        max_capacity: Number(capacity),
      };

      await createRoom(payload);
      clearDraft();
      setRoomNumber("");
      setCapacity("");
      onSuccess();
      onClose();
    } catch (err) {
      console.error(err);
      if (err.response?.data?.errors) {
        const errors = Object.values(err.response.data.errors).flat();
        showAlert(errors.join("\n"), "Validation Error", "danger");
      } else {
        showAlert(err.response?.data?.message || "Failed to create room", "Error", "danger");
      }
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 w-screen h-screen flex justify-center items-center z-[9999] p-4">
      {/* 🌑 DARK OVERLAY */}
      <div 
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      />

      {/* COMPACT MODAL CARD */}
      <div className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-200 dark:border-slate-700">
        
        {/* HEADER */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
          <h2 className="text-sm font-black text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-2">
            <DoorOpen size={16} className="text-blue-600" /> Add New Room
          </h2>
          <button 
            onClick={requestExit} 
            disabled={loading}
            className="p-1 text-slate-400 hover:text-slate-600 dark:text-slate-300 hover:bg-slate-200 rounded-full transition-all"
          >
            <X size={16} strokeWidth={2.5} />
          </button>
        </div>

        {/* FORM BODY */}
        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">
              Room Identifier
            </label>
            <input
              type="text"
              placeholder="e.g. Room 101"
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              disabled={loading}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700 rounded-[2px] text-sm font-medium focus:ring-2 focus:ring-blue-500/15 focus:border-blue-500 focus:bg-white dark:bg-slate-900 outline-none transition-all placeholder:text-slate-300 disabled:opacity-50"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">
              Max Occupancy
            </label>
            <input
              type="number"
              placeholder="0"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              disabled={loading}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700 rounded-[2px] text-sm font-bold focus:ring-2 focus:ring-blue-500/15 focus:border-blue-500 focus:bg-white dark:bg-slate-900 outline-none transition-all disabled:opacity-50"
            />
          </div>
        </div>

        {/* FOOTER */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex flex-wrap justify-between items-center gap-3">
          <AutoSaveIndicator status={saveStatus} />
          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={requestExit}
              disabled={loading}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-[2px] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              <ArrowLeft size={12} />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-[2px] shadow-sm hover:bg-blue-700 transition-all flex items-center gap-2 disabled:opacity-70"
            >
              {loading && <Loader2 size={12} className="animate-spin" />}
              {loading ? "Saving..." : "Create Room"}
            </button>
          </div>
        </div>
      </div>
      <DiscardChangesModal
        isOpen={showDiscardConfirm}
        onContinueEditing={continueEditing}
        onDiscardChanges={confirmDiscard}
      />
    </div>,
    document.body
  );
}