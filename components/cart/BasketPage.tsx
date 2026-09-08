"use client";

import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/components/cart/CartProvider";
import { formatCartTotal } from "@/lib/cart";

export function BasketPage() {
  const { items, total, hydrated, removeItem, clearCart } = useCart();

  return (
    <div className="basket-page w-full min-h-screen">
      <header className="basket-page__hero">
        <div className="basket-page__hero-inner">
          <h1 className="basket-page__title">Basket</h1>
          <p className="basket-page__deck">
            {hydrated
              ? items.length === 0
                ? "Your basket is empty."
                : `${items.length} item${items.length === 1 ? "" : "s"}`
              : "Loading basket…"}
          </p>
        </div>
      </header>

      <div className="basket-page__content">
        {!hydrated ? null : items.length === 0 ? (
          <div className="basket-page__empty">
            <p className="basket-page__empty-copy">No items in your basket.</p>
            <Link href="/store" className="basket-page__continue">
              CONTINUE TO STORE →
            </Link>
          </div>
        ) : (
          <>
            <ul className="basket-page__list">
              {items.map((item) => (
                <li key={item.id} className="basket-page__item">
                  <Link href={item.href} className="basket-page__media">
                    <Image
                      src={item.image}
                      alt=""
                      fill
                      className="object-cover"
                      sizes="96px"
                    />
                  </Link>

                  <div className="basket-page__copy">
                    <p className="basket-page__meta">
                      {item.kind === "track"
                        ? `TRACK${item.format ? ` · ${item.format.toUpperCase()}` : ""}`
                        : item.kind === "release"
                          ? `RELEASE${item.format ? ` · ${item.format.toUpperCase()}` : ""}`
                          : "PRODUCT"}
                    </p>
                    <h2 className="basket-page__item-title">
                      <Link href={item.href}>{item.title}</Link>
                    </h2>
                    {item.subtitle ? (
                      <p className="basket-page__subtitle">{item.subtitle}</p>
                    ) : null}
                  </div>

                  <div className="basket-page__aside">
                    <p className="basket-page__price">{item.priceLabel}</p>
                    <button
                      type="button"
                      className="basket-page__remove"
                      onClick={() => removeItem(item.id)}
                    >
                      REMOVE
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="basket-page__summary">
              <div className="basket-page__summary-row">
                <span>Total</span>
                <span>{formatCartTotal(total)}</span>
              </div>
              <p className="basket-page__note">
                Checkout is not live yet. Items are saved in this browser.
              </p>
              <div className="basket-page__actions">
                <Link href="/store" className="basket-page__continue">
                  CONTINUE TO STORE →
                </Link>
                <button
                  type="button"
                  className="basket-page__clear"
                  onClick={clearCart}
                >
                  CLEAR BASKET
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
