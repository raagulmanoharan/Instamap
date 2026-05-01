export type Mood = {
  id: string;
  label: string;
  emoji: string;
  amenity?: string[];
  cuisine?: string[];
  // Substring matches against name, tags.cuisine, tags.description (lowercased).
  keywords?: string[];
};

export const MOODS: Mood[] = [
  {
    id: "coffee",
    label: "Fresh coffee",
    emoji: "☕",
    amenity: ["cafe"],
    cuisine: ["coffee_shop", "coffee"],
    keywords: ["coffee", "brew", "roastery", "roasters", "espresso", "barista"],
  },
  {
    id: "south_indian",
    label: "South Indian",
    emoji: "🥞",
    cuisine: [
      "indian",
      "south_indian",
      "tamil",
      "kerala",
      "andhra",
      "karnataka",
      "udupi",
    ],
    keywords: [
      "udupi",
      "darshini",
      "tiffin",
      "dosa",
      "idli",
      "sagar",
      "andhra",
      "kerala",
    ],
  },
  {
    id: "bakery",
    label: "Bakery",
    emoji: "🥐",
    amenity: ["bakery"],
    cuisine: ["bakery", "pastry"],
    keywords: ["bakery", "patisserie", "boulangerie", "bakes"],
  },
  {
    id: "healthy",
    label: "Healthy",
    emoji: "🥗",
    cuisine: ["vegan", "vegetarian", "salad", "healthy"],
    keywords: ["salad", "bowl", "healthy", "green", "vegan", "fit"],
  },
  {
    id: "north_indian",
    label: "North Indian",
    emoji: "🍛",
    cuisine: ["indian", "punjabi", "north_indian", "mughlai"],
    keywords: ["punjabi", "dhaba", "tandoor", "biryani", "kebab"],
  },
  {
    id: "chinese",
    label: "Chinese / Asian",
    emoji: "🥡",
    cuisine: ["chinese", "asian", "thai", "japanese", "korean"],
    keywords: ["chinese", "wok", "noodle", "ramen", "sushi", "thai", "asian"],
  },
];

export type Place = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  amenity: string;
  cuisine: string[];
  tags: Record<string, string>;
};

export function placeMatchesMood(place: Place, mood: Mood): boolean {
  if (mood.amenity?.includes(place.amenity)) return true;

  if (mood.cuisine && place.cuisine.some((c) => mood.cuisine!.includes(c))) {
    return true;
  }

  if (mood.keywords) {
    const haystack = [
      place.name,
      place.tags.cuisine ?? "",
      place.tags.description ?? "",
      place.tags["cuisine:variant"] ?? "",
    ]
      .join(" ")
      .toLowerCase();
    if (mood.keywords.some((k) => haystack.includes(k))) return true;
  }

  return false;
}
