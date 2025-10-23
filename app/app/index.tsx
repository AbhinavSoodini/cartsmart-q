// app/app/index.tsx  (or .\app\App.tsx root-level)
import React from "react";
import { CartProvider } from "../src/contexts/CartContext";
import App from "../App";

export default function Root() {
  return (
    <CartProvider>
      <App />
    </CartProvider>
  );
}
