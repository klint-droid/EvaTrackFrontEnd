import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from "react-leaflet";
import { useState, useEffect } from "react";
import { Search, Map as MapIcon, Loader2 } from "lucide-react";
import { useAlert } from "../../context/AlertContext";
import L from "leaflet";
import {
  CEBU_DEFAULT_CENTER,
  CEBU_MAX_BOUNDS,
  CEBU_MIN_ZOOM,
  CEBU_MAX_BOUNDS_VISCOSITY,
  CEBU_NOMINATIM_VIEWBOX,
} from "../../utils/mapBounds";

// Fix marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png",
});

function MapEvents({ onSelect }) {
  useMapEvents({
    click(e) { onSelect({ lat: e.latlng.lat, lng: e.latlng.lng }); },
  });
  return null;
}

function Recenter({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.setView(position, 16, { animate: true });
  }, [position, map]);
  return null;
}

export default function LocationPicker({ position, onSelect, defaultCenter = CEBU_DEFAULT_CENTER }) {
  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const { showAlert } = useAlert();

  const handleSearch = async () => {
    if (!search.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&viewbox=${CEBU_NOMINATIM_VIEWBOX}&bounded=1&q=${encodeURIComponent(search)}`,
        { headers: { "User-Agent": "EvacTrack/1.0 (klintruales11@gmail.com)" } }
      );
      const data = await res.json();
      if (data.length > 0) {
        onSelect({ lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) });
      } else { showAlert("Location not found in Cebu", "Search Failed", "warning"); }
    } catch (err) { console.error(err); } 
    finally { setSearching(false); }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-800/50 relative">
      {/* 🔍 FLOATING SEARCH BAR */}
      <div className="absolute top-4 left-4 right-4 z-[1000] flex gap-2">
        <div className="relative flex-1 group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors" size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearch();
              }
            }}
            placeholder="Search address or landmark in Cebu..."
            className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-[2px] text-sm shadow-xl focus:ring-2 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all"
          />
        </div>
        <button
          type="button"
          onClick={handleSearch}
          className="px-4 py-2.5 bg-slate-900 text-white rounded-[2px] shadow-xl hover:bg-slate-800 active:scale-95 transition-all"
        >
          {searching ? <Loader2 size={18} className="animate-spin" /> : <MapIcon size={18} />}
        </button>
      </div>

      {/* 🗺 MAP CONTAINER */}
      <div className="flex-1 overflow-hidden border-l border-slate-200 dark:border-slate-700">
        <MapContainer
          center={position ? [position.lat, position.lng] : defaultCenter}
          zoom={13}
          minZoom={CEBU_MIN_ZOOM}
          maxBounds={CEBU_MAX_BOUNDS}
          maxBoundsViscosity={CEBU_MAX_BOUNDS_VISCOSITY}
          zoomControl={false} // Clean UI
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <Recenter position={position} />
          <MapEvents onSelect={onSelect} />
          {position && (
            <Marker
              position={position}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  const { lat, lng } = e.target.getLatLng();
                  onSelect({ lat, lng });
                },
              }}
            />
          )}
        </MapContainer>
      </div>
    </div>
  );
}