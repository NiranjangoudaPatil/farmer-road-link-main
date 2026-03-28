import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";

// Fix default marker icon
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

const farmerIcon = new L.Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

const retailerIcon = new L.Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

// Haversine formula for distance in km
export const calculateDistanceKm = (
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number => {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

// Estimate delivery hours based on distance (avg 40 km/h for transport)
export const estimateDeliveryHours = (distanceKm: number): number => {
  return Math.ceil(distanceKm / 40) + 2; // +2h for handling
};

interface DeliveryDistanceMapProps {
  farmerLocation: { lat: number; lng: number; label?: string };
  retailerLocation: { lat: number; lng: number; label?: string };
  distanceKm: number;
  height?: string;
}

const FitBounds = ({ positions }: { positions: [number, number][] }) => {
  const map = useMap();
  useEffect(() => {
    if (positions.length >= 2) {
      const bounds = L.latLngBounds(positions.map(p => L.latLng(p[0], p[1])));
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [positions, map]);
  return null;
};

const DeliveryDistanceMap = ({
  farmerLocation,
  retailerLocation,
  distanceKm,
  height = "250px",
}: DeliveryDistanceMapProps) => {
  const positions: [number, number][] = [
    [farmerLocation.lat, farmerLocation.lng],
    [retailerLocation.lat, retailerLocation.lng],
  ];

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-lg border" style={{ height }}>
        <MapContainer
          center={[
            (farmerLocation.lat + retailerLocation.lat) / 2,
            (farmerLocation.lng + retailerLocation.lng) / 2,
          ]}
          zoom={6}
          style={{ height: "100%", width: "100%" }}
          scrollWheelZoom={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={[farmerLocation.lat, farmerLocation.lng]} icon={farmerIcon}>
            <Popup>🌾 Farmer: {farmerLocation.label || "Farm"}</Popup>
          </Marker>
          <Marker position={[retailerLocation.lat, retailerLocation.lng]} icon={retailerIcon}>
            <Popup>🏪 Delivery: {retailerLocation.label || "Your location"}</Popup>
          </Marker>
          <Polyline
            positions={positions}
            pathOptions={{ color: "hsl(153, 50%, 27%)", weight: 3, dashArray: "10, 6" }}
          />
          <FitBounds positions={positions} />
        </MapContainer>
      </div>
      <div className="flex items-center justify-between rounded-md bg-muted px-3 py-2 text-sm">
        <span className="font-medium">Distance</span>
        <span className="font-bold text-primary">{distanceKm.toFixed(1)} km</span>
      </div>
    </div>
  );
};

export default DeliveryDistanceMap;
