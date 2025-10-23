// src/screens/CartScreen.tsx
import React, { useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  Button,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Modal,
  Platform,
} from "react-native";
import axios from "axios";
import { CartContext } from "../contexts/CartContext";

/**
 * Optimized Cart Screen
 *
 * - FlatList for virtualization
 * - Memoized computations
 * - Sticky footer with totals + Proceed button
 * - Modes: single / per-product / mixed
 * - Inline cheapest highlighting and selection
 * - Confirmation modal before checkout
 */

type CartItemLocal = {
  productId: string;
  title: string;
  quantity?: number;
};

type PlatformProduct = {
  title: string;
  platform_item_id?: string;
  price?: number;
  currency?: string;
  available?: boolean;
};

type PlatformInfo = {
  found_count: number;
  total_cost: number;
  products: PlatformProduct[];
};

type Analysis = {
  platforms: Record<string, PlatformInfo>;
  summary: { best_platform?: string; cheapest_platform?: string } | null;
};

export default function CartScreen() {
  const { cartItems, removeFromCart, clearCart } = useContext(CartContext) ?? {
    cartItems: [],
    removeFromCart: () => {},
    clearCart: () => {},
  };

  // UI / data state
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  type Mode = "single" | "per-product" | "mixed";
  const [mode, setMode] = useState<Mode>("single");
  const [selectedPlatform, setSelectedPlatform] = useState<string | null>(null);
  const [perProductSelection, setPerProductSelection] = useState<Record<string, string>>({});

  // checkout modal state
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutResponse, setCheckoutResponse] = useState<any | null>(null);

  // debounce guard for refresh (prevent accidental multi-click)
  const [refreshCooldownMs, setRefreshCooldownMs] = useState(0);

  // --- Fetch analysis
  const fetchPlatformAnalysis = useCallback(async () => {
    if (!Array.isArray(cartItems) || cartItems.length === 0) {
      setAnalysis(null);
      return;
    }
    if (refreshCooldownMs > Date.now()) return; // still cooling down
    setRefreshing(true);
    setError(null);
    try {
      const payload = cartItems.map((ci: CartItemLocal) => ({
        title: ci.title,
        quantity: ci.quantity ?? 1,
      }));
      const res = await axios.post("http://localhost:8000/cart/platform-analysis", payload, { timeout: 15000 });
      setAnalysis(res.data);
      // default selection: cheapest if available else best
      setSelectedPlatform(res.data?.summary?.cheapest_platform ?? res.data?.summary?.best_platform ?? null);
      setPerProductSelection({});
      // start cooldown (1s)
      setRefreshCooldownMs(Date.now() + 1000);
    } catch (err: any) {
      console.error("Platform analysis error:", err);
      setError(err?.message ?? "Failed to fetch platform analysis");
      setAnalysis(null);
    } finally {
      setRefreshing(false);
    }
  }, [cartItems, refreshCooldownMs]);

  useEffect(() => {
    // fetch whenever cart items change
    fetchPlatformAnalysis();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartItems]);

  // --- derived data
  const platforms = useMemo(() => (analysis ? Object.keys(analysis.platforms) : []), [analysis]);

  // cheapest platform for a product
  const findCheapestPlatformForTitle = useCallback(
    (title: string) => {
      if (!analysis) return null;
      let best: { platform: string; price: number } | null = null;
      for (const [pname, pinfo] of Object.entries(analysis.platforms || {})) {
        const f = (pinfo.products || []).find((pp) => (pp.title || "").toLowerCase().includes((title || "").toLowerCase()));
        if (!f || f.price == null) continue;
        if (!best || (f.price ?? Number.POSITIVE_INFINITY) < best.price) {
          best = { platform: pname, price: f.price };
        }
      }
      return best;
    },
    [analysis]
  );

  // mixedSelection is cheapest per product
  const mixedSelection = useMemo(() => {
    const map: Record<string, string> = {};
    if (!analysis) return map;
    for (const ci of cartItems) {
      const best = findCheapestPlatformForTitle(ci.title);
      if (best) map[ci.title] = best.platform;
    }
    return map;
  }, [analysis, cartItems, findCheapestPlatformForTitle]);

  // compute totals & breakdown for current mode
  const computedSelection = useMemo(() => {
    if (!analysis) return { total: 0, breakdown: [] as any[] };

    const pickPlatformFor = (title: string) => {
      if (mode === "single") return selectedPlatform;
      if (mode === "per-product") return perProductSelection[title] ?? null;
      if (mode === "mixed") return mixedSelection[title] ?? null;
      return null;
    };

    const breakdown: any[] = [];
    let total = 0;
    for (const ci of cartItems) {
      const chosen = pickPlatformFor(ci.title);
      let price: number | null = null;

      if (chosen && analysis.platforms[chosen]) {
        const p = analysis.platforms[chosen].products.find((pp) => (pp.title || "").toLowerCase().includes(ci.title.toLowerCase()));
        if (p) price = p.price ?? null;
      }
      if (price == null) {
        // fallback to cheapest across platforms
        const cheapest = findCheapestPlatformForTitle(ci.title);
        if (cheapest) {
          price = cheapest.price;
        }
      }
      breakdown.push({ title: ci.title, platform: chosen ?? (price != null ? (() => {
        // determine which platform had the price
        const found = Object.entries(analysis.platforms || {}).find(([, pinfo]) =>
          (pinfo.products || []).some((pp) => (pp.title || "").toLowerCase().includes(ci.title.toLowerCase()) && pp.price === price)
        );
        return found?.[0] ?? null;
      })() : null), price, available: price != null });
      total += price ?? 0;
    }
    return { total, breakdown };
  }, [analysis, cartItems, mode, selectedPlatform, perProductSelection, mixedSelection, findCheapestPlatformForTitle]);

  // platform totals from analysis (cached)
  const platformTotals = useMemo(() => {
    if (!analysis) return {};
    const res: Record<string, { total: number; found: number }> = {};
    for (const [pname, pinfo] of Object.entries(analysis.platforms)) {
      res[pname] = { total: pinfo.total_cost ?? 0, found: pinfo.found_count ?? 0 };
    }
    return res;
  }, [analysis]);

  // proceed availability: ensure each item has at least some price (chosen or cheapest)
  const canProceed = useMemo(() => {
    if (!analysis) return false;
    for (const ci of cartItems) {
      const chosen = mode === "single" ? selectedPlatform : mode === "per-product" ? perProductSelection[ci.title] : mixedSelection[ci.title];
      const hasChosenPrice =
        (chosen && analysis.platforms[chosen] && (analysis.platforms[chosen].products || []).some((pp) => (pp.title || "").toLowerCase().includes(ci.title.toLowerCase())));
      const cheapest = findCheapestPlatformForTitle(ci.title);
      if (!hasChosenPrice && !cheapest) return false;
    }
    return true;
  }, [analysis, cartItems, mode, selectedPlatform, perProductSelection, mixedSelection, findCheapestPlatformForTitle]);

  // --- handlers
  const toggleMode = useCallback((m: Mode) => {
    setMode(m);
    if (m === "mixed") {
      // when switching to mixed, we don't need perProductSelection, but keep it as override
      // ensure selectedPlatform cleared because mixed will choose per-item cheapest
      setSelectedPlatform(null);
    } else if (m === "single") {
      // when switching to single, try to set cheapest or best as selectedPlatform
      setSelectedPlatform(analysis?.summary?.cheapest_platform ?? analysis?.summary?.best_platform ?? null);
    }
  }, [analysis]);

  const choosePlatformForProduct = useCallback((productTitle: string, pname: string) => {
    if (mode === "single") {
      setSelectedPlatform(pname);
    } else {
      // per-product or mixed override -> set perProductSelection and switch to per-product mode
      setPerProductSelection((prev) => ({ ...prev, [productTitle]: pname }));
      setMode("per-product");
    }
  }, [mode]);

  const confirmProceed = useCallback(() => {
    if (!canProceed) {
      Alert.alert("Selection incomplete", "Please ensure each item has some available platform/price before proceeding.");
      return;
    }
    setConfirmVisible(true);
  }, [canProceed]);

  const doCheckout = useCallback(async () => {
    if (!analysis) return;
    setCheckoutLoading(true);
    try {
      const itemsPayload = cartItems.map((ci: CartItemLocal) => {
        let chosen: string | null = null;
        if (mode === "single") chosen = selectedPlatform;
        else if (mode === "per-product") chosen = perProductSelection[ci.title] ?? null;
        else if (mode === "mixed") chosen = mixedSelection[ci.title] ?? null;
        return { title: ci.title, quantity: ci.quantity ?? 1, chosen_platform: chosen };
      });

      const payload = { items: itemsPayload, prefer: { mode, platform: mode === "single" ? selectedPlatform : null } };
      const res = await axios.post("http://localhost:8000/cart/checkout", payload, { timeout: 20000 });
      setCheckoutResponse(res.data);
      setConfirmVisible(false);
      Alert.alert("Order placed", `Order #${res.data.order_id ?? "N/A"}`);
      // optional: clearCart();
    } catch (err: any) {
      console.error("Checkout failed", err);
      Alert.alert("Checkout failed", err?.message ?? "Unknown error");
    } finally {
      setCheckoutLoading(false);
    }
  }, [analysis, cartItems, mode, selectedPlatform, perProductSelection, mixedSelection]);

  // refresh button guard
  const onRefreshPress = useCallback(() => {
    if (refreshCooldownMs > Date.now()) return;
    fetchPlatformAnalysis();
  }, [fetchPlatformAnalysis, refreshCooldownMs]);

  // --- item row renderer (memoized)
  const renderProduct = useCallback(({ item }: { item: CartItemLocal }) => {
    const productTitle = item.title;
    const availableOn = Object.entries(analysis?.platforms ?? {})
      .filter(([, pinfo]) => (pinfo.products || []).some((pp) => (pp.title || "").toLowerCase().includes(productTitle.toLowerCase())))
      .map(([pname]) => pname);

    const cheapest = findCheapestPlatformForTitle(productTitle)?.platform ?? null;

    return (
      <View style={styles.productCard}>
        <View style={styles.productHeader}>
          <Text style={styles.productTitle}>{productTitle}</Text>
          <TouchableOpacity onPress={() => removeFromCart(item.productId)}>
            <Text style={styles.removeText}>Remove</Text>
          </TouchableOpacity>
        </View>

        <View style={{ marginTop: 8 }}>
          {availableOn.length === 0 && <Text style={styles.unavailableText}>Not found on any platform</Text>}
          {availableOn.map((pname) => {
            const pinfo = analysis!.platforms[pname];
            const pp = (pinfo.products || []).find((ppp) => (ppp.title || "").toLowerCase().includes(productTitle.toLowerCase()));
            const priceLabel = pp?.price != null ? `₹${pp.price}` : "—";
            const isCheapest = pname === cheapest;
            const isSelected = mode === "single"
              ? pname === selectedPlatform
              : mode === "per-product"
              ? perProductSelection[productTitle] === pname
              : mode === "mixed"
              ? mixedSelection[productTitle] === pname
              : false;

            return (
              <View key={`${productTitle}_${pname}`} style={[styles.platformRow, isCheapest ? styles.cheapestRow : undefined]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.platformName, isCheapest ? { fontWeight: "700" } : undefined]}>
                    {pname} {isCheapest ? " • Best price" : ""}
                  </Text>
                  <Text style={styles.platformPrice}>{priceLabel}</Text>
                </View>

                <TouchableOpacity
                  onPress={() => choosePlatformForProduct(productTitle, pname)}
                  style={[styles.selectBtn, isSelected ? styles.selectBtnSelected : styles.selectBtnUnselected]}
                >
                  <Text style={isSelected ? { color: "#fff" } : { color: "#333" }}>{isSelected ? "Selected" : "Choose"}</Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      </View>
    );
  }, [analysis, findCheapestPlatformForTitle, mode, selectedPlatform, perProductSelection, mixedSelection, removeFromCart, choosePlatformForProduct]);

  if (!cartItems || cartItems.length === 0) {
    return (
      <View style={styles.screen}>
        <Text style={styles.heading}>Your Cart</Text>
        <Text style={{ marginTop: 16 }}>Cart is empty — add products from Search.</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>Your Cart</Text>

      <View style={styles.topBar}>
        <Text>Items in cart: {cartItems.length}</Text>
        <Button title={refreshing ? "Refreshing..." : "Refresh analysis"} onPress={onRefreshPress} disabled={refreshing} />
      </View>

      {loading || refreshing ? <ActivityIndicator style={{ marginTop: 8 }} /> : null}
      {error ? <Text style={{ color: "red", marginTop: 8 }}>{error}</Text> : null}

      {analysis && (
        <View style={styles.summary}>
          <Text style={{ fontWeight: "700" }}>Summary</Text>
          <Text>Best platform: {analysis.summary?.best_platform ?? "N/A"}</Text>
          <Text>Cheapest platform: {analysis.summary?.cheapest_platform ?? "N/A"}</Text>
          <Text style={{ marginTop: 6 }}>Mode: {mode}</Text>

          {/* mode buttons */}
          <View style={styles.modesRow}>
            <TouchableOpacity onPress={() => toggleMode("single")} style={[styles.modeBtn, mode === "single" ? styles.modeActive : styles.modeInactive]}>
              <Text style={mode === "single" ? { color: "#fff" } : undefined}>Single platform</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => toggleMode("per-product")} style={[styles.modeBtn, mode === "per-product" ? styles.modeActive : styles.modeInactive]}>
              <Text style={mode === "per-product" ? { color: "#fff" } : undefined}>Per-product</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => toggleMode("mixed")} style={[styles.modeBtn, mode === "mixed" ? styles.modeActive : styles.modeInactive]}>
              <Text style={mode === "mixed" ? { color: "#fff" } : undefined}>Mixed (auto cheapest)</Text>
            </TouchableOpacity>
          </View>

          {/* single platform chips */}
          {mode === "single" && (
            <View style={{ marginTop: 8, flexDirection: "row", flexWrap: "wrap" }}>
              {platforms.map((p) => {
                const sel = p === selectedPlatform;
                return (
                  <TouchableOpacity key={p} onPress={() => setSelectedPlatform(p)} style={[styles.platformChip, sel ? styles.chipSelected : styles.chipUnselected]}>
                    <Text style={sel ? { color: "#fff" } : undefined}>{p}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      )}

      {/* product list (virtualized) */}
      <FlatList
        data={cartItems}
        renderItem={renderProduct}
        keyExtractor={(it) => it.productId}
        style={styles.list}
        contentContainerStyle={{ paddingBottom: 160 }}
      />

      {/* totals + proceed (sticky footer) */}
      <View style={styles.footer}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: "700" }}>Total: ₹{computedSelection.total ?? 0}</Text>
          <Text style={{ color: "#666", marginTop: 4 }}>
            {computedSelection.breakdown.map((b: any) => `${b.title} — ${b.chosenPlatform ?? "auto"} — ₹${b.price ?? 0}`).join(" | ")}
          </Text>
        </View>
        <View style={{ width: 220 }}>
          <Button title="Proceed" onPress={confirmProceed} disabled={!canProceed || checkoutLoading} />
        </View>
      </View>

      {/* confirmation modal */}
      <Modal visible={confirmVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={{ fontWeight: "700", marginBottom: 8 }}>Confirm order</Text>
            <Text>Total: ₹{computedSelection.total}</Text>
            <Text style={{ marginTop: 8, fontWeight: "700" }}>Items</Text>
            {computedSelection.breakdown.map((b: any, i: number) => (
              <Text key={i}>
                {b.title} — {b.chosenPlatform ?? "auto"} — ₹{b.price ?? "—"}
              </Text>
            ))}
            <View style={{ height: 12 }} />
            <Button title={checkoutLoading ? "Placing order..." : "Place order"} onPress={doCheckout} disabled={checkoutLoading} />
            <View style={{ height: 8 }} />
            <Button title="Cancel" color="#999" onPress={() => setConfirmVisible(false)} />
          </View>
        </View>
      </Modal>

      {/* optional checkout response */}
      {checkoutResponse ? (
        <View style={styles.checkoutBox}>
          <Text style={{ fontWeight: "700" }}>Order response</Text>
          <Text>{JSON.stringify(checkoutResponse)}</Text>
        </View>
      ) : null}
    </View>
  );
}

/* Styles */
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff", padding: 12 },
  heading: { fontSize: 18, fontWeight: "700", marginVertical: 8 },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  summary: { padding: 10, borderRadius: 8, borderWidth: 1, borderColor: "#eee", marginBottom: 8 },
  modesRow: { flexDirection: "row", marginTop: 8 },
  modeBtn: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, marginRight: 8 },
  modeActive: { backgroundColor: "#2d8cff" },
  modeInactive: { backgroundColor: "#eee" },
  platformChip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 20, marginRight: 8, marginBottom: 6 },
  chipSelected: { backgroundColor: "#2d8cff" },
  chipUnselected: { backgroundColor: "#eee" },

  list: { flex: 1, marginTop: 8 },
  productCard: { padding: 12, borderBottomWidth: 1, borderBottomColor: "#f1f1f1", backgroundColor: "#fff" },
  productHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  productTitle: { fontWeight: "700", fontSize: 16 },
  removeText: { color: "red" },
  unavailableText: { color: "#666", fontStyle: "italic" },

  platformRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, justifyContent: "space-between" },
  cheapestRow: { backgroundColor: Platform.OS === "web" ? "#eaf8ec" : "#e8f6ea", paddingHorizontal: 8, borderRadius: 6 },
  platformName: { fontSize: 14 },
  platformPrice: { color: "#444", marginTop: 4 },

  selectBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  selectBtnSelected: { backgroundColor: "#2d8cff" },
  selectBtnUnselected: { backgroundColor: "#eee" },

  footer: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    height: 72,
    backgroundColor: "#fff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#eee",
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    // shadow for mobile
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 6,
  },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center", padding: 16 },
  modalContent: { width: "100%", maxWidth: 480, backgroundColor: "#fff", padding: 16, borderRadius: 12 },

  checkoutBox: { marginTop: 8, padding: 8, borderWidth: 1, borderColor: "#eee", borderRadius: 6 },
});
