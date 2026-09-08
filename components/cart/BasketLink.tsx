"use client";

import Link from "next/link";
import { ShoppingBasket } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { cn } from "@/lib/utils";

type BasketLinkProps = {
  className?: string;
  onNavigate?: () => void;
};

export function BasketLink({ className, onNavigate }: BasketLinkProps) {
  const { itemCount, hydrated } = useCart();
  const count = hydrated ? itemCount : 0;

  return (
    <Link
      href="/cart"
      onClick={onNavigate}
      className={cn("header-basket", className)}
      aria-label={
        count > 0 ? `Basket, ${count} item${count === 1 ? "" : "s"}` : "Basket"
      }
    >
      <ShoppingBasket className="header-basket__icon" strokeWidth={1.5} />
      {count > 0 ? (
        <span className="header-basket__count" aria-hidden="true">
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Link>
  );
}
