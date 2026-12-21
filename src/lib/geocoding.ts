import type { NominatimResult } from '../types/gis';
import { mapNominatimResponse } from '../utils/gis';

/**
 * Mencari lokasi menggunakan OpenStreetMap Nominatim.
 * Dibatasi area prioritas Jepara, Jawa Tengah untuk hasil lebih relevan.
 */
export async function searchNominatim(
  query: string,
  signal?: AbortSignal,
): Promise<NominatimResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];

  const enhancedQuery = trimmed.toLowerCase().includes('jepara')
    ? trimmed
    : `${trimmed}, Jepara, Jawa Tengah`;

  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('limit', '6');
  url.searchParams.set('countrycodes', 'id');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('q', enhancedQuery);

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'Accept-Language': 'id,en',
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Layanan pencarian lokasi merespons HTTP ${response.status}.`);
  }

  const data: unknown = await response.json();
  return mapNominatimResponse(data);
}
