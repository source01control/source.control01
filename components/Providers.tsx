"use client";

import { SmoothScroll } from "@/components/layout/SmoothScroll";
import { CartProvider } from "@/components/cart/CartProvider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <SmoothScroll>{children}</SmoothScroll>
    </CartProvider>
  );
}
