import { StatusBar } from "expo-status-bar";
import { useEffect, useState, useCallback } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Location from "expo-location";
import {
  fetchMoods,
  search,
  type Mood,
  type SearchResult,
} from "./src/api";

type Coords = { lat: number; lng: number };

export default function App() {
  const [moods, setMoods] = useState<Mood[]>([]);
  const [selectedMood, setSelectedMood] = useState<string | undefined>();
  const [coords, setCoords] = useState<Coords | null>(null);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Bootstrap: get moods + location.
  useEffect(() => {
    (async () => {
      try {
        const m = await fetchMoods();
        setMoods(m);
      } catch (e) {
        setError(`Could not reach backend. ${(e as Error).message}`);
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError("Location permission denied. Showing nothing.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({});
      setCoords({ lat: loc.coords.latitude, lng: loc.coords.longitude });
    })();
  }, []);

  const runSearch = useCallback(async () => {
    if (!coords) return;
    setLoading(true);
    setError(null);
    try {
      const { results } = await search({
        lat: coords.lat,
        lng: coords.lng,
        mood: selectedMood,
        radiusKm: 5,
      });
      setResults(results);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [coords, selectedMood]);

  // Re-run search whenever coords or mood changes.
  useEffect(() => {
    runSearch();
  }, [runSearch]);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text style={styles.title}>Instamap</Text>
        <Text style={styles.subtitle}>
          {coords
            ? `Near ${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)}`
            : "Locating…"}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        <MoodChip
          label="All"
          emoji="🍽️"
          selected={!selectedMood}
          onPress={() => setSelectedMood(undefined)}
        />
        {moods.map((m) => (
          <MoodChip
            key={m.id}
            label={m.label}
            emoji={m.emoji}
            selected={selectedMood === m.id}
            onPress={() => setSelectedMood(m.id)}
          />
        ))}
      </ScrollView>

      {error && <Text style={styles.error}>{error}</Text>}
      {loading && <ActivityIndicator style={{ marginTop: 16 }} />}

      <FlatList
        data={results}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ padding: 16, paddingTop: 4 }}
        ListEmptyComponent={
          !loading && coords ? (
            <Text style={styles.empty}>
              No places within 5 km. Try another mood.
            </Text>
          ) : null
        }
        renderItem={({ item }) => <PlaceRow place={item} />}
      />
    </View>
  );
}

function MoodChip({
  label,
  emoji,
  selected,
  onPress,
}: {
  label: string;
  emoji: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {emoji}  {label}
      </Text>
    </Pressable>
  );
}

function PlaceRow({ place }: { place: SearchResult }) {
  const km = (place.distanceMeters / 1000).toFixed(1);
  return (
    <View style={styles.row}>
      <Text style={styles.rowName}>{place.name}</Text>
      <Text style={styles.rowMeta}>
        {km} km  ·  🚶 {place.walkMinutes} min  ·  🚗 {place.driveMinutes} min
      </Text>
      {place.cuisine.length > 0 && (
        <Text style={styles.rowCuisine}>{place.cuisine.join(" · ")}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff", paddingTop: 56 },
  header: { paddingHorizontal: 16, paddingBottom: 12 },
  title: { fontSize: 28, fontWeight: "700", color: "#111" },
  subtitle: { fontSize: 13, color: "#666", marginTop: 2 },
  chipRow: { paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#f1f1f3",
    marginRight: 8,
  },
  chipSelected: { backgroundColor: "#111" },
  chipText: { fontSize: 14, color: "#222" },
  chipTextSelected: { color: "#fff", fontWeight: "600" },
  row: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#e5e5e7",
  },
  rowName: { fontSize: 16, fontWeight: "600", color: "#111" },
  rowMeta: { fontSize: 13, color: "#444", marginTop: 2 },
  rowCuisine: {
    fontSize: 12,
    color: "#888",
    marginTop: 2,
    textTransform: "capitalize",
  },
  error: { color: "#b00020", paddingHorizontal: 16, paddingVertical: 8 },
  empty: { color: "#888", textAlign: "center", marginTop: 32 },
});
