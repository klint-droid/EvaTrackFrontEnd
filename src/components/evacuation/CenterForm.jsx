import { useState, useEffect, useRef, useMemo } from "react";
import {
  ArrowLeft, MapPin, Building2, Users, Save,
  Navigation, Loader2, Search, Check, X
} from "lucide-react";
import LocationPicker from "../Location/LocationPicker";
import { reverseGeocode } from "../../utils/reverseGeocode";
import { useAlert } from "../../context/AlertContext";
import { Input } from "../../ui/Input";
import AutoSaveIndicator from "../ui/AutoSaveIndicator";
import DiscardChangesModal from "../ui/DiscardChangesModal";
import FormPopup from "../ui/FormPopup";
import { loadSavedDraft, useAutoSaveForm } from "../../hooks/useAutoSaveForm";
import { useFormExitGuard, serializeFormState } from "../../hooks/useFormExitGuard";
import { validateRequiredText, validatePositiveInteger, hasErrors } from "../../utils/formValidation";
import { CEBU_NOMINATIM_VIEWBOX } from "../../utils/mapBounds";

export const CENTER_FORM_DRAFT_KEY = "register_evacuation_center";

const INITIAL_CENTER_DRAFT = {
  name: "",
  capacity: "",
  lat: null,
  lng: null,
  osmAddress: null,
  searchQuery: "",
};

export default function CenterForm({ isOpen, onClose, onSubmit, initialData }) {
  const isEdit = Boolean(initialData);

  const [form, setForm]               = useState({ name: "", capacity: "" });
  const [position, setPosition]       = useState(null);
  const { showAlert }                 = useAlert();
  const [lat, setLat]                 = useState(null);
  const [lng, setLng]                 = useState(null);
  const [osmAddress, setOsmAddress]   = useState(null);
  const [loadingAddr, setLoadingAddr] = useState(false);

  // address search
  const [searchQuery, setSearchQuery]     = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [touched, setTouched]             = useState({});
  const debounce                          = useRef(null);

  useEffect(() => {
    if (!isOpen) return;

    if (initialData) {
      setRestoredDraft(false);
      setForm({ name: initialData.name || "", capacity: initialData.capacity || "" });

      if (initialData.latitude && initialData.longitude) {
        const pos = { lat: Number(initialData.latitude), lng: Number(initialData.longitude) };
        setPosition(pos); setLat(pos.lat); setLng(pos.lng);
      } else {
        setPosition(null); setLat(null); setLng(null);
      }

      const saved = initialData.osm_address || "";
      setOsmAddress(saved ? { full_address: saved } : null);
      setSearchQuery(saved);
      setSearchResults([]);
    } else {
      const savedDraft = loadSavedDraft(CENTER_FORM_DRAFT_KEY, INITIAL_CENTER_DRAFT);
      const d = savedDraft.data || INITIAL_CENTER_DRAFT;
      setRestoredDraft(savedDraft.restored);
      setForm({ name: d.name || "", capacity: d.capacity || "" });
      if (d.lat && d.lng) {
        const pos = { lat: Number(d.lat), lng: Number(d.lng) };
        setPosition(pos); setLat(pos.lat); setLng(pos.lng);
      } else {
        setPosition(null); setLat(null); setLng(null);
      }
      setOsmAddress(d.osmAddress || null);
      setSearchQuery(d.searchQuery || "");
      setSearchResults([]);
    }
    setTouched({});
  }, [initialData, isOpen]);

  const draftData = useMemo(
    () => ({
      name: form.name,
      capacity: form.capacity,
      lat,
      lng,
      osmAddress,
      searchQuery,
    }),
    [form.name, form.capacity, lat, lng, osmAddress, searchQuery]
  );

  const { saveStatus, clearDraft } = useAutoSaveForm({
    storageKey: CENTER_FORM_DRAFT_KEY,
    data: draftData,
    enabled: isOpen && !isEdit,
    initialRestored: restoredDraft,
    isEmpty: (d) =>
      !String(d.name || "").trim() &&
      !String(d.capacity || "").trim() &&
      !d.lat &&
      !d.lng &&
      !String(d.searchQuery || "").trim(),
  });

  const editBaseline = useMemo(() => {
    if (!initialData) return null;
    return serializeFormState({
      name: initialData.name || "",
      capacity: String(initialData.capacity ?? ""),
      lat: initialData.latitude ? Number(initialData.latitude) : null,
      lng: initialData.longitude ? Number(initialData.longitude) : null,
      searchQuery: initialData.osm_address || "",
    });
  }, [initialData]);

  const isDirty = useMemo(() => {
    if (!isOpen) return false;
    if (isEdit) {
      return (
        serializeFormState({
          name: form.name || "",
          capacity: String(form.capacity ?? ""),
          lat: lat != null ? Number(lat) : null,
          lng: lng != null ? Number(lng) : null,
          searchQuery: searchQuery || "",
        }) !== editBaseline
      );
    }
    return Boolean(
      String(form.name || "").trim() ||
      String(form.capacity || "").trim() ||
      lat != null ||
      lng != null ||
      String(searchQuery || "").trim()
    );
  }, [isOpen, isEdit, form.name, form.capacity, lat, lng, searchQuery, editBaseline]);

  const {
    showConfirm: showDiscardConfirm,
    requestExit,
    continueEditing,
    confirmDiscard,
  } = useFormExitGuard({
    isOpen,
    isDirty,
    onDiscard: () => {
      if (!isEdit) {
        clearDraft();
      }
      setForm({ name: "", capacity: "" });
      setPosition(null);
      setLat(null);
      setLng(null);
      setOsmAddress(null);
      setSearchQuery("");
      setSearchResults([]);
      setRestoredDraft(false);
      setTouched({});
    },
    onExit: onClose,
  });

  const handleSelectLocation = async (pos) => {
    setPosition(pos); setLat(pos.lat); setLng(pos.lng);
    setLoadingAddr(true);
    try {
      const addr = await reverseGeocode(pos.lat, pos.lng);
      if (addr) {
        setOsmAddress(addr);
        setSearchQuery(addr.full_address);
        setSearchResults([]);
      } else {
        setOsmAddress(null);
        setSearchQuery("");
      }
    } catch (error) {
      console.error(error);
      setOsmAddress(null);
      setSearchQuery("");
    } finally {
      setLoadingAddr(false);
    }
  };

  // ── manual search (Nominatim) ────────────────────────────────────────────────
  const handleSearchInput = (e) => {
    const val = e.target.value;
    setSearchQuery(val);
    setSearchResults([]);
    if (debounce.current) clearTimeout(debounce.current);
    if (!val.trim() || val.length < 3) return;

    debounce.current = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&viewbox=${CEBU_NOMINATIM_VIEWBOX}&bounded=1&q=${encodeURIComponent(val)}&limit=5`,
          { headers: { "User-Agent": "EvacTrack/1.0 (klintruales11@gmail.com)" } }
        );
        setSearchResults(await res.json());
      } catch {
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 500);
  };

  const handleSelectResult = async (result) => {
    const pos = { lat: parseFloat(result.lat), lng: parseFloat(result.lon) };
    setSearchResults([]);
    setSearchQuery(result.display_name);
    setPosition(pos); setLat(pos.lat); setLng(pos.lng);
    setLoadingAddr(true);
    try {
      await reverseGeocode(pos.lat, pos.lng);
      setOsmAddress({ full_address: result.display_name });
    } catch (error) {
      console.error(error);
      setOsmAddress(null);
    } finally {
      setLoadingAddr(false);
    }
  };

  const validationErrors = useMemo(() => {
    const latNum = Number(lat);
    const lngNum = Number(lng);
    const validCoords =
      lat !== null &&
      lng !== null &&
      !Number.isNaN(latNum) &&
      !Number.isNaN(lngNum) &&
      latNum >= -90 &&
      latNum <= 90 &&
      lngNum >= -180 &&
      lngNum <= 180;

    return {
      name: validateRequiredText(form.name, "Center name", { min: 2, max: 100 }),
      capacity: validatePositiveInteger(form.capacity, "Maximum capacity", { min: 1, max: 100000 }),
      location: !validCoords || !osmAddress?.full_address ? "Pin or search a valid Cebu location on the map." : null,
    };
  }, [form.name, form.capacity, lat, lng, osmAddress]);

  const isFormValid = !hasErrors(validationErrors) && !loadingAddr;

  const handleSubmit = (e) => {
    e?.preventDefault();
    setTouched({ name: true, capacity: true, location: true });
    if (!isFormValid) {
      const firstErr = Object.values(validationErrors).find(Boolean);
      showAlert(firstErr || "Please complete all required fields.", "Validation Error", "warning");
      return;
    }
    onSubmit({
      name:        form.name.trim(),
      capacity:    Number(form.capacity),
      latitude:    Number(lat),
      longitude:   Number(lng),
      osm_address: osmAddress.full_address,
    });
  };

  if (!isOpen) return null;

  return (
    <FormPopup isOpen={isOpen} maxWidth="max-w-5xl">
      <form
        onSubmit={handleSubmit}
        className="w-full bg-white dark:bg-slate-900 rounded-[2px] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-left"
      >
        {/* Pop-up Form Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50 leading-tight">
              {isEdit ? "Update Evacuation Center" : "Register New Evacuation Center"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Specify the facility details and pinpoint its exact location on the map.
            </p>
          </div>
          <button
            type="button"
            onClick={requestExit}
            aria-label="Close form"
            className="p-1.5 rounded-[2px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body - Two Column Form Layout */}
        <div className="flex-1 overflow-y-auto flex flex-col lg:flex-row min-h-[480px]">
        {/* Left Column: MAP */}
        <div className="w-full lg:w-7/12 h-[360px] lg:h-auto bg-slate-100 dark:bg-slate-800 relative">
          <LocationPicker position={position} onSelect={handleSelectLocation} />

          {!osmAddress && !loadingAddr && (
            <div className="absolute top-4 left-4 right-4 p-3.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200 dark:border-slate-700 shadow-sm rounded-[2px] flex items-center gap-3 z-[1000]">
              <div className="w-9 h-9 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-[2px] flex items-center justify-center shrink-0">
                <MapPin size={18} />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">Pin the location</p>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Click anywhere on the map to set the exact coordinates for the center.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: INPUTS */}
        <div className="w-full lg:w-5/12 p-6 sm:p-7 flex flex-col space-y-6 bg-white dark:bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800">
          {/* Facility Details */}
          <div className="space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-800 pb-2">
              Facility Details
            </h3>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Center Name <span className="text-rose-500">*</span>
              </label>
              <Input
                icon={Building2}
                maxLength={100}
                value={form.name}
                onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                onChange={(e) => {
                  setForm({ ...form, name: e.target.value });
                  setTouched((t) => ({ ...t, name: true }));
                }}
                error={touched.name ? validationErrors.name : null}
                placeholder="e.g. City Central High"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Maximum Capacity <span className="text-rose-500">*</span>
              </label>
              <Input
                icon={Users}
                type="number"
                min="1"
                max="100000"
                step="1"
                value={form.capacity}
                onBlur={() => setTouched((t) => ({ ...t, capacity: true }))}
                onChange={(e) => {
                  setForm({ ...form, capacity: e.target.value });
                  setTouched((t) => ({ ...t, capacity: true }));
                }}
                error={touched.capacity ? validationErrors.capacity : null}
                placeholder="e.g. 500"
              />
            </div>
          </div>

          {/* Location Details */}
          <div className="space-y-4 flex-1">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-800 pb-2">
              Location Setup <span className="text-rose-500">*</span>
            </h3>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Search Address</label>
              <div className="relative">
                <Input
                  icon={Search}
                  value={searchQuery}
                  onChange={handleSearchInput}
                  placeholder="Type an address or landmark..."
                />
                {searchLoading && (
                  <Loader2 size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-blue-500 animate-spin" />
                )}

                {searchResults.length > 0 && (
                  <div className="absolute z-50 top-full mt-1 left-0 right-0 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-[2px] shadow-xl overflow-hidden">
                    {searchResults.map((r) => (
                      <button
                        type="button"
                        key={r.place_id}
                        onClick={() => handleSelectResult(r)}
                        className="w-full text-left px-4 py-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-700 border-b border-slate-100 dark:border-slate-800 last:border-0 transition-colors"
                      >
                        <span className="font-semibold block truncate">{r.display_name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1">Search or click anywhere on the map to pin.</p>
            </div>

            {(osmAddress || loadingAddr) && (
              <div className={`p-4 rounded-[2px] border transition-all ${osmAddress ? "bg-blue-50/70 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900/60" : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800"}`}>
                {loadingAddr ? (
                  <div className="flex items-center gap-3 text-blue-600 dark:text-blue-400 font-bold text-xs sm:text-sm">
                    <Loader2 size={16} className="animate-spin" />
                    <span>Resolving address...</span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3 items-start justify-between">
                    <div className="flex items-start gap-2 w-full">
                      <Navigation size={15} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                      <p className="text-xs sm:text-sm font-semibold text-blue-900 dark:text-blue-100 leading-snug">
                        {osmAddress.full_address}
                      </p>
                    </div>
                    <div className="flex gap-5 shrink-0 border-t border-blue-200/60 dark:border-blue-800/50 pt-2.5 w-full">
                      <div>
                        <p className="text-[10px] font-bold text-blue-500 uppercase tracking-wider">Latitude</p>
                        <p className="text-xs font-mono font-bold text-blue-800 dark:text-blue-200">{lat?.toFixed(6)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-blue-500 uppercase tracking-wider">Longitude</p>
                        <p className="text-xs font-mono font-bold text-blue-800 dark:text-blue-200">{lng?.toFixed(6)}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Form Footer */}
      <div className="px-6 py-4 bg-slate-50/80 dark:bg-slate-950/40 border-t border-slate-200 dark:border-slate-800 shrink-0 flex flex-wrap items-center justify-between gap-3">
        <div>{!isEdit && <AutoSaveIndicator status={saveStatus} />}</div>

        <div className="flex items-center gap-3 ml-auto">
          <button
            type="button"
            onClick={requestExit}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-[2px] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </button>
          <button
            type="submit"
            disabled={!isFormValid}
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold rounded-[2px] shadow-xs transition-colors disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:cursor-not-allowed px-5 py-2"
          >
            {isEdit ? <Check size={15} /> : <Save size={15} />}
            <span>{isEdit ? "Save Changes" : "Register Station"}</span>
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
