"use client";

import { useCallback, useRef, useState } from "react";

export interface GeoFix {
  lat: number;
  lon: number;
  accuracy: number;
  timestamp: number;
}

export type GeoStatus = "idle" | "loading" | "ok" | "error";

export interface GeoResult {
  status: GeoStatus;
  fix: GeoFix | null;
  error: string | null;
  locate: () => void;
}

// Precisión máxima aceptable para considerar el fix "bueno".
export const GOOD_ACCURACY_M = 100;
// Tiempo máximo escuchando para quedarnos con el mejor fix.
const WATCH_WINDOW_MS = 12000;

export function useGeolocation(
  onFix?: (fix: GeoFix) => void,
): GeoResult {
  const [status, setStatus] = useState<GeoStatus>("idle");
  const [fix, setFix] = useState<GeoFix | null>(null);
  const [error, setError] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = useCallback(() => {
    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setStatus("error");
      setError("Este dispositivo/navegador no soporta geolocalización.");
      return;
    }
    stop();
    setStatus("loading");
    setError(null);

    let best: GeoFix | null = null;

    const finalize = (reason?: string) => {
      stop();
      if (best) {
        setFix(best);
        onFix?.(best);
        setStatus("ok");
        if (best.accuracy > GOOD_ACCURACY_M) {
          setError(
            `Señal GPS imprecisa (±${Math.round(best.accuracy)} m). Puedes mover el pin en el mapa.`,
          );
        }
      } else {
        setStatus("error");
        setError(reason || "No se pudo obtener tu ubicación.");
      }
    };

    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        const candidate: GeoFix = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracy: pos.coords.accuracy ?? 9999,
          timestamp: pos.timestamp,
        };
        if (!best || candidate.accuracy < best.accuracy) {
          best = candidate;
          setFix(candidate);
        }
        if (candidate.accuracy <= GOOD_ACCURACY_M) {
          finalize();
        }
      },
      (err) => {
        const map: Record<number, string> = {
          1: "Permiso de ubicación denegado. Actívalo en el navegador.",
          2: "Ubicación no disponible (sin GPS o sin señal).",
          3: "Se agotó el tiempo al obtener la ubicación.",
        };
        setError(map[err.code] || err.message);
        finalize(map[err.code]);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: WATCH_WINDOW_MS,
      },
    );

    timer.current = setTimeout(() => finalize(), WATCH_WINDOW_MS);
  }, [stop, onFix]);

  return { status, fix, error, locate };
}