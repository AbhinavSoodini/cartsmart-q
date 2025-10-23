// app/src/screens/PingScreen.tsx
import React, { useState } from "react";
import { View, Text, Button, ActivityIndicator, StyleSheet } from "react-native";
import { pingBackend } from "../api";

export default function PingScreen() {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const callPing = async () => {
    setLoading(true);
    setResponse(null);
    setError(null);
    try {
      const data = await pingBackend();
      setResponse(data);
    } catch (err: any) {
      console.log("Ping error:", err?.message || err);
      setError(err?.message || "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>CartSmart-Q — Backend Ping</Text>
      <View style={{ marginVertical: 12 }}>
        <Button title="Ping backend" onPress={callPing} />
      </View>

      {loading && <ActivityIndicator size="large" />}

      {response && (
        <View style={{ marginTop: 12 }}>
          <Text style={styles.ok}>Response:</Text>
          <Text>{JSON.stringify(response)}</Text>
        </View>
      )}

      {error && (
        <View style={{ marginTop: 12 }}>
          <Text style={styles.err}>Error: {error}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, justifyContent: "flex-start" },
  title: { fontSize: 18, fontWeight: "700" },
  ok: { color: "green", fontWeight: "600" },
  err: { color: "red", fontWeight: "600" },
});
