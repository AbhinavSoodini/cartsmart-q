// src/contexts/CartContext.tsx
import React, { createContext, useState, ReactNode } from "react";

type CartItem = {
  productId: string;
  id?: string;
  title?: string;
  quantity: number;
  qty?: number;
  [k: string]: any;
};

type CartContextType = {
  cartItems: CartItem[];
  addToCart: (item: Partial<CartItem>) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
};

export const CartContext = createContext<CartContextType>({
  cartItems: [],
  addToCart: () => {},
  removeFromCart: () => {},
  clearCart: () => {},
});

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  const addToCart = (itemIn: Partial<CartItem>) => {
    setCartItems((prev) => {
      const itemId = itemIn.productId ?? itemIn.id ?? String(Math.random()).slice(2);
      const itemQty = (itemIn.quantity ?? itemIn.qty ?? 1);

      const foundIndex = prev.findIndex(
        (p) =>
          (p.productId && p.productId === itemId) ||
          (p.id && p.id === itemId) ||
          (p.title && itemIn.title && p.title === itemIn.title)
      );

      if (foundIndex >= 0) {
        return prev.map((p, idx) =>
          idx === foundIndex
            ? { ...p, quantity: (p.quantity ?? p.qty ?? 0) + itemQty, qty: (p.quantity ?? p.qty ?? 0) + itemQty }
            : p
        );
      }

      const newItem: CartItem = {
        productId: itemId,
        id: itemIn.id ?? itemId,
        title: itemIn.title ?? "Untitled",
        quantity: itemQty,
        qty: itemQty,
        ...itemIn,
      };

      return [...prev, newItem];
    });
  };

  const removeFromCart = (productId: string) => {
    setCartItems((prev) => prev.filter((p) => p.productId !== productId && p.id !== productId));
  };

  const clearCart = () => setCartItems([]);

  return (
    <CartContext.Provider value={{ cartItems, addToCart, removeFromCart, clearCart }}>
      {children}
    </CartContext.Provider>
  );
};
