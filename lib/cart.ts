import type { DigitalDownloadFormat } from "@/lib/store";

export type CartItemKind = "release" | "track" | "product";

export type CartItem = {
  id: string;
  kind: CartItemKind;
  productId: string;
  title: string;
  subtitle?: string;
  format?: DigitalDownloadFormat;
  trackNumber?: string;
  price: number;
  priceLabel: string;
  image: string;
  href: string;
};

export const CART_STORAGE_KEY = "source-control-basket";

export function parsePriceLabel(label: string): number {
  return Number.parseFloat(label.replace(/[^\d.]/g, "")) || 0;
}

export function formatCartTotal(amount: number): string {
  return `£${amount.toFixed(2)}`;
}

export function releaseCartItemId(
  productId: string,
  format: DigitalDownloadFormat
): string {
  return `${productId}:${format}:release`;
}

export function trackCartItemId(
  productId: string,
  format: DigitalDownloadFormat,
  trackNumber: string
): string {
  return `${productId}:${format}:track:${trackNumber}`;
}

export function productCartItemId(productId: string): string {
  return `product:${productId}`;
}
