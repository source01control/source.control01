import type { Metadata } from "next";
import { BasketPage } from "@/components/cart/BasketPage";

export const metadata: Metadata = {
  title: "Basket",
  description: "SOURCE CONTROL basket — review your selected releases and tracks.",
};

export default function CartRoute() {
  return <BasketPage />;
}
