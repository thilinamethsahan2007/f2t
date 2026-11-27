"use client";

import { useEffect, useRef } from "react";
import {
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  Play,
  Square,
  Truck,
} from "lucide-react";
import { DistrictHubKey, LastMileDelivery } from "@/lib/types";

interface LiveDeliveryMapProps {
  districtHub: DistrictHubKey;
  lastMile: LastMileDelivery;
  orderStatus: string;
  autoDriving: boolean;
  busy: boolean;
  canControlDelivery?: boolean;
  onToggleAutoDrive: () => void;
  onStepCourier: () => void;
}

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    google?: any;
  }
}

export function LiveDeliveryMap({
  districtHub,
  lastMile,
  orderStatus,
  autoDriving,
  busy,
  canControlDelivery = true,
  onToggleAutoDrive,
  onStepCourier,
}: LiveDeliveryMapProps) {
  const mapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || "";
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapInstanceRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const courierMarkerRef = useRef<any>(null);

  // Initialize & update official Google Maps JS SDK when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is present
  useEffect(() => {
    if (!mapsApiKey || !mapContainerRef.current) return;

    const initOrUpdateMap = () => {
      if (!window.google?.maps || !mapContainerRef.current) return;
      const gmaps = window.google.maps;

      if (!mapInstanceRef.current) {
        const map = new gmaps.Map(mapContainerRef.current, {
          center: { lat: lastMile.currentLat, lng: lastMile.currentLng },
          zoom: 13,
          disableDefaultUI: false,
        });

        new gmaps.Marker({
          position: { lat: lastMile.hubLat, lng: lastMile.hubLng },
          map,
          title: `${districtHub} District Hub`,
          label: "H",
        });

        new gmaps.Marker({
          position: { lat: lastMile.customerLat, lng: lastMile.customerLng },
          map,
          title: lastMile.customerAddress,
          label: "C",
        });

        new gmaps.Polyline({
          path: [
            { lat: lastMile.hubLat, lng: lastMile.hubLng },
            { lat: lastMile.currentLat, lng: lastMile.currentLng },
            { lat: lastMile.customerLat, lng: lastMile.customerLng },
          ],
          geodesic: true,
          strokeColor: "#059669",
          strokeOpacity: 0.9,
          strokeWeight: 4,
          map,
        });

        courierMarkerRef.current = new gmaps.Marker({
          position: { lat: lastMile.currentLat, lng: lastMile.currentLng },
          map,
          title: `${lastMile.courierName} (${lastMile.courierVehicle})`,
          label: "🚚",
        });

        mapInstanceRef.current = map;
      } else if (courierMarkerRef.current) {
        const nextPos = { lat: lastMile.currentLat, lng: lastMile.currentLng };
        courierMarkerRef.current.setPosition(nextPos);
        mapInstanceRef.current.panTo(nextPos);
      }
    };

    if (window.google?.maps) {
      initOrUpdateMap();
      return;
    }

    const scriptId = "f2t-gmaps-sdk";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${mapsApiKey}`;
      script.async = true;
      script.onload = initOrUpdateMap;
      document.head.appendChild(script);
    }
  }, [
    mapsApiKey,
    districtHub,
    lastMile.hubLat,
    lastMile.hubLng,
    lastMile.customerLat,
    lastMile.customerLng,
    lastMile.currentLat,
    lastMile.currentLng,
    lastMile.customerAddress,
    lastMile.courierName,
    lastMile.courierVehicle,
  ]);

  const googleDirectionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${lastMile.hubLat},${lastMile.hubLng}&destination=${lastMile.customerLat},${lastMile.customerLng}&waypoints=${lastMile.currentLat},${lastMile.currentLng}&travelmode=driving`;
  const googleEmbedPinUrl = `https://maps.google.com/maps?q=${lastMile.currentLat},${lastMile.currentLng}&z=14&output=embed`;

  return (
    <div className="overflow-hidden rounded-2xl border border-emerald-500/30 bg-slate-950 text-white shadow-lg">
      {/* Top Uber-Style Live Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-emerald-950/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-ping" />
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
              Live Google Maps Courier Tracking
            </div>
            <div className="text-xs text-slate-200">
              {districtHub} Hub → {lastMile.customerAddress}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canControlDelivery && orderStatus !== "DELIVERED" && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={onStepCourier}
                className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-white/20 disabled:opacity-50 cursor-pointer"
              >
                Step GPS (+25%)
              </button>
              <button
                type="button"
                onClick={onToggleAutoDrive}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                  autoDriving
                    ? "bg-rose-500 text-white"
                    : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                }`}
              >
                {autoDriving ? (
                  <>
                    <Square className="h-3 w-3" /> Stop Live Drive
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3" /> Auto-Drive Live
                  </>
                )}
              </button>
            </>
          )}
          <a
            href={googleDirectionsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 px-2.5 py-1.5 text-[11px] font-bold text-sky-300 hover:bg-sky-500/30"
          >
            <span>Google Maps</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Map Viewport (Google Maps JS SDK when key present, else Google Maps Live Pin Embed) */}
      <div className="relative h-64 w-full bg-slate-900">
        {mapsApiKey ? (
          <div ref={mapContainerRef} className="h-full w-full" />
        ) : (
          <iframe
            title="Google Maps Live Courier Position"
            src={googleEmbedPinUrl}
            className="h-full w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        )}

        {/* Floating Live ETA Pill */}
        <div className="absolute left-3 top-3 rounded-xl bg-slate-950/90 px-3 py-2 text-xs shadow-lg ring-1 ring-white/15 backdrop-blur">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
            {orderStatus === "DELIVERED" ? "Arrived" : "Estimated Arrival"}
          </div>
          <div className="text-base font-extrabold text-white">
            {orderStatus === "DELIVERED"
              ? "Delivered ✓"
              : `${lastMile.etaMinutes} mins (${lastMile.distanceRemainingKm} km)`}
          </div>
          <div className="font-mono text-[10px] text-slate-400">
            GPS: {lastMile.currentLat.toFixed(4)}, {lastMile.currentLng.toFixed(4)}
          </div>
        </div>
      </div>

      {/* Uber-Style Route Progress & Courier Card */}
      <div className="space-y-3 p-4">
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-semibold">
            <span className="text-emerald-300">
              {districtHub} Hub ({lastMile.hubLat.toFixed(3)}, {lastMile.hubLng.toFixed(3)})
            </span>
            <span className="text-sky-300 font-mono">
              {lastMile.progressPct}% Complete
            </span>
            <span className="text-amber-300">{lastMile.customerAddress}</span>
          </div>
          <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 to-sky-400 transition-all duration-500"
              style={{ width: `${lastMile.progressPct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/5 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-emerald-500/20 p-2 text-emerald-300">
              <Truck className="h-4 w-4" />
            </div>
            <div>
              <div className="font-bold text-white">{lastMile.courierName}</div>
              <div className="text-[11px] text-slate-400">
                {lastMile.courierVehicle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1 text-slate-300">
              <MapPin className="h-3.5 w-3.5 text-amber-400" />
              {lastMile.customerAddress}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
              <Phone className="h-3.5 w-3.5" />
              {lastMile.courierPhone}
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[10px] text-slate-300">
              <Navigation className="h-3 w-3" />
              {mapsApiKey ? "Maps JS SDK" : "Maps Pin Embed"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
