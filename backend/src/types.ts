// Shared types for the extract -> parse -> enrich pipeline.

/** Raw signals pulled out of a reel before we try to identify the restaurant. */
export interface ReelSignals {
  /** Canonical reel URL. */
  url: string;
  /** Instagram shortcode, e.g. "DaxSbYIIVPr". */
  shortcode: string;
  /** Caption / description text, if we could read it. */
  caption?: string;
  /** Uploader handle (often the restaurant's own account). */
  uploader?: string;
  /** Text read off the video frames via OCR. */
  onScreenText?: string;
  /** Spoken words transcribed from the audio, if transcription ran. */
  transcript?: string;
}

/** The restaurant we think the reel is about, before enrichment. */
export interface ParsedRestaurant {
  name: string;
  city?: string;
  cuisine?: string;
  /** Instagram handle of the venue, if we spotted one. */
  handle?: string;
  /** 0..1 rough confidence in the extraction. */
  confidence: number;
  /** Which signals drove the guess, for debugging. */
  basedOn: string[];
}

/** A fully enriched place, ready to show and save. */
export interface EnrichedPlace {
  name: string;
  address?: string;
  city?: string;
  cuisine?: string;
  lat?: number;
  lng?: number;
  rating?: number;
  reviewCount?: number;
  reviews?: string[];
  hours?: string[];
  priceLevel?: string;
  phone?: string;
  website?: string;
  mapsUrl?: string;
  directionsUrl?: string;
  /** Which enrichment provider answered: "google" | "osm" | "none". */
  source: string;
}

/** A saved entry in the user's restaurant list. */
export interface SavedReel {
  id: string;
  reelUrl: string;
  addedAt: string;
  visited: boolean;
  parsed: ParsedRestaurant;
  place: EnrichedPlace;
  signals: ReelSignals;
}
