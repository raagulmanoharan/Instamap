// Enrich: given a parsed restaurant, look up address / map / rating / reviews.
//
// Free default: OpenStreetMap Nominatim (no key) gives address, coordinates and
// a directions link. If GOOGLE_MAPS_API_KEY is set we use Google Places instead,
// which adds rating, review snippets, hours, phone and website.

import { config, BROWSER_UA } from "./config.js";
import type { EnrichedPlace, ParsedRestaurant } from "./types.js";

function directionsUrl(query: string, lat?: number, lng?: number): string {
  const dest = lat != null && lng != null ? `${lat},${lng}` : encodeURIComponent(query);
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}`;
}

function mapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** Google Places: Text Search -> Place Details. Adds ratings + reviews. */
async function enrichGoogle(p: ParsedRestaurant): Promise<EnrichedPlace | undefined> {
  const key = config.googleMapsApiKey!;
  const q = [p.name, p.city].filter(Boolean).join(" ");

  const searchUrl =
    "https://maps.googleapis.com/maps/api/place/textsearch/json" +
    `?query=${encodeURIComponent(q)}&type=restaurant&key=${key}`;
  const sres = await fetch(searchUrl);
  const sdata = (await sres.json()) as any;
  const hit = sdata.results?.[0];
  if (!hit) return undefined;

  const detailsUrl =
    "https://maps.googleapis.com/maps/api/place/details/json" +
    `?place_id=${hit.place_id}&key=${key}` +
    "&fields=name,formatted_address,geometry,rating,user_ratings_total," +
    "opening_hours,formatted_phone_number,website,price_level,reviews,url";
  const dres = await fetch(detailsUrl);
  const d = ((await dres.json()) as any).result ?? hit;

  const lat = d.geometry?.location?.lat;
  const lng = d.geometry?.location?.lng;
  const priceLevel =
    typeof d.price_level === "number" ? "₹".repeat(d.price_level + 1) : undefined;

  return {
    name: d.name ?? p.name,
    address: d.formatted_address,
    city: p.city,
    cuisine: p.cuisine,
    lat,
    lng,
    rating: d.rating,
    reviewCount: d.user_ratings_total,
    reviews: (d.reviews ?? []).slice(0, 3).map((r: any) => r.text).filter(Boolean),
    hours: d.opening_hours?.weekday_text,
    priceLevel,
    phone: d.formatted_phone_number,
    website: d.website,
    mapsUrl: d.url ?? mapsSearchUrl(q),
    directionsUrl: directionsUrl(q, lat, lng),
    source: "google",
  };
}

/** OpenStreetMap Nominatim: free, no key. Address + coords + directions. */
async function enrichOsm(p: ParsedRestaurant): Promise<EnrichedPlace | undefined> {
  const q = [p.name, p.city].filter(Boolean).join(" ");
  const url =
    "https://nominatim.openstreetmap.org/search" +
    `?q=${encodeURIComponent(q)}&format=jsonv2&addressdetails=1&limit=1`;
  const res = await fetch(url, {
    headers: { "User-Agent": `Instamap/0.1 (${BROWSER_UA})` },
  });
  if (!res.ok) return undefined;
  const arr = (await res.json()) as any[];
  const hit = arr[0];
  if (!hit) return undefined;

  const lat = Number(hit.lat);
  const lng = Number(hit.lon);
  return {
    name: p.name,
    address: hit.display_name,
    city: p.city ?? hit.address?.city ?? hit.address?.town,
    cuisine: p.cuisine,
    lat,
    lng,
    mapsUrl: mapsSearchUrl(q),
    directionsUrl: directionsUrl(q, lat, lng),
    source: "osm",
  };
}

/** Never-fails wrapper: always returns at least name + search/directions links. */
export async function enrichPlace(p: ParsedRestaurant): Promise<EnrichedPlace> {
  const q = [p.name, p.city].filter(Boolean).join(" ");
  const fallback: EnrichedPlace = {
    name: p.name,
    city: p.city,
    cuisine: p.cuisine,
    mapsUrl: mapsSearchUrl(q),
    directionsUrl: directionsUrl(q),
    source: "none",
  };

  try {
    if (config.googleMapsApiKey) {
      return (await enrichGoogle(p)) ?? fallback;
    }
    return (await enrichOsm(p)) ?? fallback;
  } catch {
    return fallback;
  }
}
