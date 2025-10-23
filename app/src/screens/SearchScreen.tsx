// src/screens/SearchScreen.tsx
import React, { useEffect, useState, useContext } from "react";
import {
  View,
  Text,
  TextInput,
  Button,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import type { NativeSyntheticEvent, TextInputSubmitEditingEventData } from "react-native";
import { useNavigation } from "@react-navigation/native";

import { CartContext } from "../contexts/CartContext";
import { searchProducts } from "../api";

type PlatformEntry = {
  platform: string;
  platform_item_id?: string;
  price?: number;
  currency?: string;
  available?: boolean;
};

type Product = {
  id: string;
  title: string;
  variants?: PlatformEntry[];
};

export default function SearchScreen() {
  const navigation = useNavigation();
  const { cartItems, addToCart } = useContext(CartContext) ?? { cartItems: [], addToCart: (p: any) => {} };

  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState<string | null>(null);

  const normalizeTitle = (t: string) => (t || "").toString().toLowerCase().replace(/\s+/g, " ").trim();

  async function doSearch(q?: string) {
    const term = q ?? query;
    if (!term || term.trim().length === 0) {
      setProducts([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await searchProducts(term); // expects { query, results: { platform: [ ... ] } }
      const rawResults = data?.results ?? {};

      const rawItems: any[] = [];
      for (const [platformName, arr] of Object.entries<any>(rawResults)) {
        if (!Array.isArray(arr)) continue;
        arr.forEach((it: any, idx: number) => {
          rawItems.push({
            ...it,
            _platform: platformName,
            _idx: idx,
          });
        });
      }

      const map = new Map<string, Product>();
      for (const it of rawItems) {
        const titleRaw = (it.title || it.name || "").toString();
        const key = normalizeTitle(titleRaw);
        if (!key) continue;
        const platformEntry: PlatformEntry = {
          platform: it._platform,
          platform_item_id: it.platform_item_id ?? it.id,
          price: it.price,
          currency: it.currency ?? "INR",
          available: it.available ?? true,
        };

        if (map.has(key)) {
          const existing = map.get(key)!;
          existing.variants = existing.variants ?? [];
          existing.variants.push(platformEntry);
        } else {
          const prod: Product = {
            id: key,
            title: titleRaw,
            variants: [platformEntry],
          };
          map.set(key, prod);
        }
      }

      const grouped = Array.from(map.values());
      grouped.forEach((p) => {
        if (Array.isArray(p.variants)) {
          p.variants.sort((a, b) => (a.price ?? Number.POSITIVE_INFINITY) - (b.price ?? Number.POSITIVE_INFINITY));
        }
      });

      setProducts(grouped);
    } catch (err: any) {
      console.error("Search error:", err);
      setError(err?.message ?? "Network Error");
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }

  function handleAddProduct(prod: Product) {
    const cartItem = {
      productId: prod.id,
      title: prod.title,
      quantity: 1,
    };
    try {
      addToCart?.(cartItem);
    } catch (e) {
      console.warn("addToCart failed", e);
    }
  }

  function onSubmit(e: NativeSyntheticEvent<TextInputSubmitEditingEventData>) {
    doSearch(e.nativeEvent.text);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Search Products</Text>

      <View style={styles.searchRow}>
        <TextInput
          placeholder="Search products or brand..."
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={onSubmit}
          style={styles.input}
        />
        <View style={styles.btn}>
          <Button title="SEARCH" onPress={() => doSearch()} />
        </View>
      </View>

      <View style={{ marginVertical: 8 }}>
        <Text>Cart: {cartItems?.length ?? 0} items</Text>
        <Button title="Go to Cart" onPress={() => (navigation as any).navigate("Cart")} />
      </View>

      {loading ? <ActivityIndicator style={{ marginTop: 16 }} /> : null}
      {error ? <Text style={{ color: "red", marginTop: 8 }}>{error}</Text> : null}

      <ScrollView style={styles.results}>
        {products.length === 0 && !loading ? (
          <View style={styles.empty}>
            <Text>No results yet</Text>
          </View>
        ) : (
          products.map((prod) => (
            <View key={prod.id} style={styles.card}>
              <Text style={styles.title}>{prod.title}</Text>

              <View style={{ marginTop: 6 }}>
                {Array.isArray(prod.variants) && prod.variants.length > 0 ? (
                  <>
                    {prod.variants.map((v, idx) => (
                      <View key={`${prod.id}_v_${idx}`} style={styles.variantRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.variantPlatform}>{v.platform}</Text>
                          <Text style={styles.variantPrice}>
                            {v.price != null ? `₹${v.price} ${v.currency ?? ""}` : "Price unavailable"}
                            {v.available === false ? " • unavailable" : ""}
                          </Text>
                        </View>
                      </View>
                    ))}
                    <View style={{ marginTop: 8 }}>
                      <Button title="Add" onPress={() => handleAddProduct(prod)} />
                    </View>
                  </>
                ) : (
                  <Text style={{ color: "#666" }}>No platform prices available</Text>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#fff" },
  heading: { fontSize: 18, fontWeight: "600", marginBottom: 8 },
  searchRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  input: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 6,
  },
  btn: { marginLeft: 8 },
  results: { flex: 1, marginTop: 8 },
  card: { padding: 12, borderBottomWidth: 1, borderColor: "#eee" },
  title: { fontWeight: "700", fontSize: 16 },
  variantRow: { flexDirection: "row", alignItems: "center", paddingVertical: 6 },
  variantPlatform: { fontSize: 14, fontWeight: "600" },
  variantPrice: { fontSize: 13, color: "#444", marginTop: 4 },
  empty: { padding: 40, alignItems: "center" },
});
