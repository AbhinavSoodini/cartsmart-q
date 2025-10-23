// app/src/components/ProductCard.tsx
import React from "react";
import { View, Text, StyleSheet } from "react-native";

type Variant = {
  platform: string;
  price: number;
  shipping?: number;
  eta_minutes?: number;
};

type Props = {
  title: string;
  brand?: string;
  variants: Variant[];
};

export default function ProductCard({ title, brand, variants }: Props) {
  // pick cheapest variant to display as summary
  const cheapest = variants.reduce((a, b) => (a.price + (a.shipping||0) <= b.price + (b.shipping||0) ? a : b), variants[0]);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      {brand ? <Text style={styles.brand}>{brand}</Text> : null}
      <View style={styles.row}>
        <View style={styles.badge}>
          <Text style={styles.bold}>₹{cheapest.price + (cheapest.shipping||0)}</Text>
          <Text style={styles.small}>{cheapest.platform}</Text>
        </View>
        <View style={{ marginLeft: 12 }}>
          <Text style={styles.small}>ETA: {cheapest.eta_minutes} mins</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 12,
    borderWidth: 1,
    borderColor: "#eee",
    borderRadius: 8,
    marginBottom: 10,
    backgroundColor: "#fff",
  },
  title: { fontSize: 16, fontWeight: "600" },
  brand: { color: "#666", marginTop: 4 },
  row: { flexDirection: "row", alignItems: "center", marginTop: 8 },
  badge: { padding: 8, backgroundColor: "#f3f7ff", borderRadius: 6 },
  bold: { fontWeight: "700" },
  small: { fontSize: 12, color: "#333" },
});