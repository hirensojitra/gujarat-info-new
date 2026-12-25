/** A district, taluka or village as the poster forms get it. */
export interface PlaceOption {
  id: string | number;
  name: string;
  gu_name?: string | null;
  /** Its name in other languages, by language code. */
  names?: Record<string, string> | null;
}

/** A place's name in one language, or in English if it has none. */
export function placeName(place: Omit<PlaceOption, 'id'>, lang: string | null | undefined): string {
  if (!lang || lang === 'en') return place.name;
  return (lang === 'gu' && place.gu_name) || place.names?.[lang] || place.name;
}

/** The list of all districts, the only one that isn't already inside one state. */
export function isDistrictList(api: string | null | undefined): boolean {
  return /\/api\/v1\/district\/?$/.test(api || '');
}

/** The address of a place list for a poster of this state (its code). */
export function placesUrl(api: string, state: string): string {
  return isDistrictList(api) ? `${api}?state=${encodeURIComponent(state)}` : api;
}
