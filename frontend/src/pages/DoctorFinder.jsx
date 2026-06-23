import { useRef, useState, useEffect } from "react";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { Crosshair, Search, MapPin, Phone, Globe, Loader2, Navigation } from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { toast, Toaster } from "sonner";

// Fix Leaflet default icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const KIND_ICONS = {
  hospital: { color: "#9B3324", emoji: "🏥" },
  clinic: { color: "#2C423F", emoji: "🩺" },
  doctors: { color: "#C27A62", emoji: "👨‍⚕️" },
  doctor: { color: "#C27A62", emoji: "👨‍⚕️" },
  pharmacy: { color: "#D99C5B", emoji: "💊" },
};

function colorIcon(kind) {
  const c = (KIND_ICONS[kind] || KIND_ICONS.clinic).color;
  return L.divIcon({
    className: "",
    html: `<div style="background:${c};width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);"></div>`,
    iconSize: [28, 28], iconAnchor: [14, 28], popupAnchor: [0, -28],
  });
}

function Recenter({ lat, lng }) {
  const map = useMap();
  useEffect(() => { if (lat && lng) map.setView([lat, lng], 14); }, [lat, lng, map]);
  return null;
}

export default function DoctorFinder() {
  const [center, setCenter] = useState({ lat: 40.7128, lng: -74.006 });
  const [hasLoc, setHasLoc] = useState(false);
  const [kind, setKind] = useState("any");
  const [radius, setRadius] = useState(5000);
  const [search, setSearch] = useState("");
  const [places, setPlaces] = useState([]);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(null);
  const [mapReady, setMapReady] = useState(false);
  useEffect(() => { setMapReady(true); }, []);

  const detect = () => {
    if (!navigator.geolocation) { toast.error("Geolocation not supported"); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => { setCenter({ lat: p.coords.latitude, lng: p.coords.longitude }); setHasLoc(true); },
      () => { toast.error("Location permission denied"); }
    );
  };

  const fetchNearby = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/doctors/nearby", { lat: center.lat, lng: center.lng, radius_m: radius, kind });
      setPlaces(data);
      if (data.length === 0) toast.info("No results — try expanding radius");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Search failed");
    } finally { setBusy(false); }
  };

  const geocodeAndSearch = async (e) => {
    e.preventDefault();
    if (!search.trim()) return;
    setBusy(true);
    try {
      const { data } = await api.get("/doctors/geocode", { params: { q: search } });
      if (data.length === 0) { toast.error("Place not found"); setBusy(false); return; }
      setCenter({ lat: data[0].lat, lng: data[0].lng }); setHasLoc(true);
    } catch { toast.error("Geocode failed"); }
    finally { setBusy(false); }
  };

  useEffect(() => { if (hasLoc) fetchNearby(); /* eslint-disable-next-line */ }, [center, kind, radius, hasLoc]);

  return (
    <AppLayout title="Doctor Finder">
      <Toaster position="top-right" richColors />
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 space-y-4">
          <div className="glass-strong rounded-3xl p-4">
            <form onSubmit={geocodeAndSearch} className="flex flex-wrap gap-2">
              <button type="button" onClick={detect} className="inline-flex h-10 items-center gap-2 px-4 rounded-xl bg-[hsl(var(--bg-alt))] font-semibold text-sm hover:bg-[hsl(var(--sage-light))]" data-testid="doctors-detect-btn">
                <Crosshair className="size-4" /> My location
              </button>
              <div className="flex-1 relative min-w-[180px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[hsl(var(--text-muted))]" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search city or address" className="w-full h-10 pl-9 pr-3 rounded-xl border border-[hsl(var(--border))] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--brand))]" data-testid="doctors-search-input" />
              </div>
              <button type="submit" className="h-10 px-4 rounded-xl brand-gradient text-white font-semibold text-sm" data-testid="doctors-search-btn">Go</button>
            </form>
            <div className="mt-3 flex flex-wrap gap-2">
              {[
                { v: "any", l: "All" }, { v: "hospital", l: "Hospitals" }, { v: "clinic", l: "Clinics" },
                { v: "doctor", l: "Doctors" }, { v: "pharmacy", l: "Pharmacies" },
              ].map((k) => (
                <button key={k.v} onClick={() => setKind(k.v)} className={`px-3 h-8 rounded-full text-xs font-semibold ${kind === k.v ? "brand-gradient text-white" : "bg-white border border-[hsl(var(--border))]"}`} data-testid={`doctors-kind-${k.v}`}>{k.l}</button>
              ))}
              <select value={radius} onChange={(e) => setRadius(parseInt(e.target.value, 10))} className="ml-auto h-8 rounded-full text-xs font-semibold bg-white border border-[hsl(var(--border))] px-3" data-testid="doctors-radius">
                <option value={1000}>1 km</option><option value={3000}>3 km</option><option value={5000}>5 km</option><option value={10000}>10 km</option><option value={20000}>20 km</option>
              </select>
            </div>
          </div>

          <div className="rounded-3xl overflow-hidden border border-[hsl(var(--border))] h-[60vh]">
            {mapReady ? (
              <MapContainer center={[center.lat, center.lng]} zoom={13} className="h-full w-full">
                <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <Recenter lat={center.lat} lng={center.lng} />
                <Marker position={[center.lat, center.lng]}><Popup>You are here</Popup></Marker>
                {places.map((p) => (
                  <Marker key={p.id} position={[p.lat, p.lng]} icon={colorIcon(p.kind)} eventHandlers={{ click: () => setSelected(p) }}>
                    <Popup>
                      <div className="text-sm">
                        <div className="font-semibold">{p.name}</div>
                        <div className="text-xs text-gray-500 capitalize">{p.kind}</div>
                        <div className="text-xs mt-1">{(p.distance_m / 1000).toFixed(2)} km away</div>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            ) : (
              <div className="h-full w-full grid place-items-center bg-[hsl(var(--bg-alt))]">
                <Loader2 className="size-6 animate-spin text-[hsl(var(--brand))]" />
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-3">
          <div className="glass-strong rounded-3xl p-5 flex items-center justify-between">
            <div>
              <div className="eyebrow">Real OpenStreetMap data</div>
              <div className="text-sm font-semibold mt-1">{places.length} result{places.length === 1 ? "" : "s"} within {(radius / 1000).toFixed(0)} km</div>
            </div>
            {busy && <Loader2 className="size-5 animate-spin text-[hsl(var(--brand))]" />}
          </div>
          <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1 scrollbar-thin">
            {!hasLoc && (
              <div className="glass-strong rounded-2xl p-6 text-center">
                <div className="font-display text-lg">Find care near you</div>
                <div className="text-sm text-[hsl(var(--text-muted))] mt-1">Tap "My location" or search a city to get real-time hospital, clinic, and pharmacy data.</div>
              </div>
            )}
            {places.map((p) => (
              <button key={p.id} onClick={() => { setSelected(p); setCenter({ lat: p.lat, lng: p.lng }); }} className={`w-full text-left rounded-2xl p-4 border ${selected?.id === p.id ? "border-[hsl(var(--brand))] bg-white shadow-md" : "border-[hsl(var(--border))] bg-white hover-lift"}`} data-testid={`doctors-result-${p.id}`}>
                <div className="flex items-start gap-3">
                  <div className="size-10 rounded-xl bg-[hsl(var(--bg-alt))] grid place-items-center"><MapPin className="size-4 text-[hsl(var(--brand))]" /></div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{p.name}</div>
                    <div className="text-xs text-[hsl(var(--text-muted))] capitalize">{p.kind}{p.specialty ? ` · ${p.specialty}` : ""}</div>
                    {p.address && <div className="text-xs mt-1 text-[hsl(var(--text-secondary))]">{p.address}</div>}
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-bold text-[hsl(var(--brand))]">{(p.distance_m / 1000).toFixed(2)} km</span>
                      {p.phone && <a href={`tel:${p.phone}`} className="inline-flex items-center gap-1 text-[hsl(var(--text-secondary))]"><Phone className="size-3" /> Call</a>}
                      {p.website && <a href={p.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[hsl(var(--text-secondary))]"><Globe className="size-3" /> Site</a>}
                      <a href={`https://www.openstreetmap.org/directions?from=${center.lat},${center.lng}&to=${p.lat},${p.lng}`} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 font-semibold text-[hsl(var(--terracotta))]"><Navigation className="size-3" /> Directions</a>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
