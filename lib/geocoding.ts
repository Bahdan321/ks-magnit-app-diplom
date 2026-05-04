type NominatimResult = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    road?: string;
    house_number?: string;
    state?: string;
    country?: string;
  };
};

export type GeocodingResult = {
  id: string;
  displayName: string;
  city: string;
  address: string;
  latitude: number;
  longitude: number;
};

export async function searchAddress(query: string): Promise<GeocodingResult[]> {
  if (!query || query.length < 3) return [];

  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&addressdetails=1&accept-language=ru`;

  const response = await fetch(url, {
    headers: { 'User-Agent': 'MagnitApp/1.0' },
  });

  if (!response.ok) return [];

  const data: NominatimResult[] = await response.json();

  return data.map((item) => {
    const addr = item.address ?? {};
    const city = addr.city ?? addr.town ?? addr.village ?? addr.state ?? '';
    const road = addr.road ?? '';
    const house = addr.house_number ?? '';
    const addressParts = [road, house].filter(Boolean).join(', ');

    return {
      id: String(item.place_id),
      displayName: item.display_name,
      city,
      address: addressParts || item.display_name,
      latitude: parseFloat(item.lat),
      longitude: parseFloat(item.lon),
    };
  });
}

export async function reverseGeocode(lat: number, lng: number): Promise<GeocodingResult | null> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1&accept-language=ru`;

  const response = await fetch(url, {
    headers: { 'User-Agent': 'MagnitApp/1.0' },
  });

  if (!response.ok) return null;

  const item: NominatimResult = await response.json();
  const addr = item.address ?? {};
  const city = addr.city ?? addr.town ?? addr.village ?? addr.state ?? '';
  const road = addr.road ?? '';
  const house = addr.house_number ?? '';
  const addressParts = [road, house].filter(Boolean).join(', ');

  return {
    id: String(item.place_id),
    displayName: item.display_name,
    city,
    address: addressParts || item.display_name,
    latitude: lat,
    longitude: lng,
  };
}
