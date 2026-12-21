import { useCallback, useEffect, useRef, useState } from 'react';
import type { GpsFix } from '../types/gis';
import { classifyGpsAccuracy, isFreshGpsFix } from '../utils/navigation';

export type LiveGpsStatus =
  | 'idle'
  | 'searching'
  | 'active'
  | 'low-accuracy'
  | 'denied'
  | 'unavailable'
  | 'timeout';

const HIGH_ACCURACY_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  maximumAge: 0,
  timeout: 18_000,
};

/**
 * Hook Browser Geolocation API real-time:
 * - Selalu memakai enableHighAccuracy: true, maximumAge: 0, timeout: 18 detik.
 * - Validasi timestamp agar tidak pernah memakai posisi cache / lokasi rumah lama.
 * - Hanya satu watchPosition aktif (tanpa listener menumpuk) dan dibersihkan saat unmount.
 * - Tidak menyimpan riwayat lokasi ke database atau localStorage.
 */
export function useLiveLocation() {
  const [fix, setFix] = useState<GpsFix | null>(null);
  const [status, setStatus] = useState<LiveGpsStatus>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const watchIdRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  const applyPosition = useCallback((pos: GeolocationPosition) => {
    if (!isMountedRef.current) return;
    const { latitude, longitude, accuracy, heading, speed } = pos.coords;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    const ts = pos.timestamp || Date.now();
    // Abaikan posisi usang dari cache browser lama
    if (!isFreshGpsFix(ts)) return;

    const nextFix: GpsFix = {
      latitude,
      longitude,
      accuracy: Number.isFinite(accuracy) ? accuracy : 100,
      heading: typeof heading === 'number' && Number.isFinite(heading) ? heading : null,
      speed: typeof speed === 'number' && Number.isFinite(speed) ? speed : null,
      timestamp: ts,
    };

    setFix(nextFix);
    setErrorMessage('');
    const accInfo = classifyGpsAccuracy(nextFix.accuracy);
    setStatus(accInfo.tier === 'low' ? 'low-accuracy' : 'active');
  }, []);

  const applyError = useCallback((err: GeolocationPositionError) => {
    if (!isMountedRef.current) return;
    if (err.code === err.PERMISSION_DENIED) {
      setStatus('denied');
      setErrorMessage(
        'Izin lokasi ditolak. Aktifkan izin GPS browser atau pilih titik awal secara manual di peta.',
      );
    } else if (err.code === err.TIMEOUT) {
      setStatus('timeout');
      setErrorMessage(
        'Sinyal GPS belum merespons (timeout). Pastikan GPS aktif atau pilih titik awal manual.',
      );
    } else {
      setStatus('unavailable');
      setErrorMessage(
        'Posisi GPS tidak tersedia saat ini. Coba berpindah ke area terbuka atau pilih titik awal manual.',
      );
    }
  }, []);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const startTracking = useCallback(
    (options?: { forceFreshFix?: boolean }) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setStatus('unavailable');
        setErrorMessage('Browser tidak mendukung fitur Geolocation GPS.');
        return;
      }

      if (options?.forceFreshFix) {
        setFix(null);
      }
      setStatus((prev) => (prev === 'active' && !options?.forceFreshFix ? prev : 'searching'));
      setErrorMessage('');

      // Minta fix terbaru sekali tanpa cache
      navigator.geolocation.getCurrentPosition(applyPosition, applyError, HIGH_ACCURACY_OPTIONS);

      // Pastikan tidak ada duplikat watchPosition yang menumpuk
      if (watchIdRef.current === null) {
        watchIdRef.current = navigator.geolocation.watchPosition(
          applyPosition,
          applyError,
          HIGH_ACCURACY_OPTIONS,
        );
      }
    },
    [applyError, applyPosition],
  );

  const requestFreshFix = useCallback(
    (): Promise<GpsFix> =>
      new Promise((resolve, reject) => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
          const msg = 'Browser tidak mendukung fitur Geolocation GPS.';
          setStatus('unavailable');
          setErrorMessage(msg);
          reject(new Error(msg));
          return;
        }
        setStatus('searching');
        setErrorMessage('');
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            applyPosition(pos);
            resolve({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : 100,
              heading:
                typeof pos.coords.heading === 'number' && Number.isFinite(pos.coords.heading)
                  ? pos.coords.heading
                  : null,
              speed:
                typeof pos.coords.speed === 'number' && Number.isFinite(pos.coords.speed)
                  ? pos.coords.speed
                  : null,
              timestamp: pos.timestamp || Date.now(),
            });
          },
          (err) => {
            applyError(err);
            reject(err);
          },
          HIGH_ACCURACY_OPTIONS,
        );
      }),
    [applyError, applyPosition],
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopTracking();
    };
  }, [stopTracking]);

  return {
    fix,
    status,
    errorMessage,
    isTracking: watchIdRef.current !== null,
    startTracking,
    requestFreshFix,
    stopTracking,
  };
}
