// app/src/api.ts
import axios from "axios";

// For local dev, use localhost. If testing on a physical device, replace with your machine IP or ngrok URL.
// Example: const BASE = "http://192.168.1.5:8000";
const BASE = "http://localhost:8000";

export async function pingBackend() {
  const res = await axios.get(`${BASE}/ping`, { timeout: 5000 });
  return res.data;
}
