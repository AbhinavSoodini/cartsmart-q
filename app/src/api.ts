// app/src/api.ts (dev-only)
import axios from "axios";

// DEV: use localhost when testing on the same computer
export const BASE = "http://localhost:8000";

const api = axios.create({
  baseURL: BASE,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

export async function searchProducts(q: string) {
  const resp = await api.get("/search", { params: { q } });
  return resp.data;
}
