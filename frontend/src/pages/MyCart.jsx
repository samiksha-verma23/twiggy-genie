
import React, { useEffect, useState } from "react";
import {
  ShoppingBag,
  Utensils,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  ShieldCheck,
  MapPin,
  LoaderCircle,
  RefreshCw,
  AlertCircle,
  X,
  CheckCircle2
} from "lucide-react";

import "./MyCart.css";

const API = "http://127.0.0.1:8000";

function MyCart({ token, onCartUpdate }) {
  const [cart, setCart] = useState({
    restaurant_id: null,
    items: [],
    total: 0
  });

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [preview, setPreview] = useState(null);
  const [orderSuccess, setOrderSuccess] = useState(null);
  const [confirmed, setConfirmed] = useState(false);

  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  };

  // Load cart
  async function loadCart() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API}/api/cart/`, {
        headers
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Unable to load your cart."
        );
      }

      setCart(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCart();
  }, [token]);

  // Increase quantity
  async function increaseQuantity(item) {
    setActionLoading(item.dish_id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`${API}/api/cart/add`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          dish_id: item.dish_id,
          quantity: 1
        })
      });

      const data = await response.json();

      if (!response.ok) {
        const detail = data.detail;

        throw new Error(
          typeof detail === "string"
            ? detail
            : detail?.message || "Could not update quantity."
        );
      }

      setCart(data.cart);
      setNotice("Cart quantity updated.");
      onCartUpdate?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading("");
    }
  }

  // Decrease or set quantity
  async function updateQuantity(item, newQuantity) {
    if (newQuantity < 1 || newQuantity > 20) return;

    setActionLoading(item.dish_id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${API}/api/cart/${encodeURIComponent(item.dish_id)}/quantity?quantity=${newQuantity}`,
        {
          method: "PATCH",
          headers
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Could not update quantity."
        );
      }

      setCart(data.cart);
      setNotice("Cart quantity updated.");
      onCartUpdate?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading("");
    }
  }

  // Remove individual dish
  async function removeCartItem(item) {
    if (!window.confirm(`Remove ${item.name} from your cart?`)) {
      return;
    }

    setActionLoading(item.dish_id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${API}/api/cart/${encodeURIComponent(item.dish_id)}`,
        {
          method: "DELETE",
          headers
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Could not remove this dish."
        );
      }

      setCart(data.cart);
      setNotice(`${item.name} removed from your cart.`);
      onCartUpdate?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading("");
    }
  }

  // Clear entire cart
  async function clearCart() {
    if (!window.confirm("Are you sure you want to clear your cart?")) {
      return;
    }

    setActionLoading("clear");
    setError("");
    setNotice("");

    try {
      const response = await fetch(`${API}/api/cart/clear`, {
        method: "DELETE",
        headers
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Could not clear your cart."
        );
      }

      setCart({
        restaurant_id: null,
        items: [],
        total: 0
      });

      setNotice("Your cart has been cleared.");
      onCartUpdate?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading("");
    }
  }

  // Create checkout preview
  async function createOrderPreview() {
    setActionLoading("preview");
    setError("");
    setNotice("");

    try {
      const response = await fetch(`${API}/api/orders/preview`, {
        method: "POST",
        headers
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Could not prepare your order."
        );
      }

      setPreview(data);
      setConfirmed(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading("");
    }
  }

  // Explicitly confirm and place order
  async function placeOrder() {
    if (!preview || !confirmed) {
      setError("Please review and explicitly confirm your order.");
      return;
    }

    setActionLoading("place");
    setError("");

    try {
      const response = await fetch(`${API}/api/orders/place`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          confirmation_id: preview.confirmation_id,
          confirm: true
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Could not place your order."
        );
      }

      setOrderSuccess(data.order);
      setPreview(null);
      setConfirmed(false);

      setCart({
        restaurant_id: null,
        items: [],
        total: 0
      });

      setNotice("Your order has been placed successfully!");
      onCartUpdate?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading("");
    }
  }

  const itemCount = cart.items.reduce(
    (total, item) => total + item.quantity,
    0
  );

  return (
    <main className="my-cart-page">
      <div className="my-cart-container">

        {/* Page heading */}
        <section className="my-cart-heading">
          <div>
            <p className="eyebrow">YOUR FOOD SELECTION</p>
            <h1>
              My <span>Cart.</span>
            </h1>
            <p>Review your picks before moving ahead.</p>
          </div>

          <div className="my-cart-heading-icon">
            <ShoppingBag size={29} />
          </div>
        </section>

        {/* Error message */}
        {error && (
          <div className="cart-message error">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        {/* Success message */}
        {notice && (
          <div className="cart-message success">
            <ShieldCheck size={17} />
            {notice}
          </div>
        )}

        {/* Order success */}
        {orderSuccess && (
          <section className="cart-order-success">
            <CheckCircle2 size={35} />
            <h2>Order placed successfully!</h2>
            <p>Your order has been confirmed.</p>

            <strong>
              Order ID: {orderSuccess.order_id}
            </strong>

            <p>Total: ₹{orderSuccess.total}</p>

            <button
              type="button"
              className="checkout-button"
              onClick={() => setOrderSuccess(null)}
            >
              Continue exploring
              <ArrowRight size={17} />
            </button>
          </section>
        )}

        {/* Loading */}
        {loading ? (
          <div className="cart-loading">
            <LoaderCircle className="cart-spin" size={27} />
            <span>Loading your cart...</span>
          </div>
        ) : cart.items.length === 0 ? (
          !orderSuccess && (
            <section className="cart-empty">
              <div className="cart-empty-icon">
                <ShoppingBag size={34} />
              </div>

              <h2>Your cart is waiting!</h2>

              <p>
                You haven't added anything delicious yet.
                Explore restaurants and add dishes to get started.
              </p>

              <div className="cart-empty-tip">
                <Utensils size={17} />
                Your selected dishes will appear here.
              </div>
            </section>
          )
        ) : (
          <div className="cart-layout">

            {/* Cart items */}
            <section className="cart-items-section">
              <div className="cart-section-heading">
                <div>
                  <h2>Your items</h2>
                  <p>{itemCount} item(s) in your cart</p>
                </div>

                <button
                  type="button"
                  className="cart-refresh-button"
                  onClick={loadCart}
                  disabled={actionLoading !== ""}
                >
                  <RefreshCw size={15} />
                  Refresh
                </button>
              </div>

              {/* Restaurant */}
              <div className="cart-restaurant-banner">
                <div className="cart-restaurant-icon">
                  <Utensils size={19} />
                </div>

                <div>
                  <small>ORDERING FROM</small>
                  <strong>{cart.restaurant_id}</strong>
                </div>

                <span className="single-restaurant-tag">
                  Single restaurant
                </span>
              </div>

              {/* Product list */}
              <div className="cart-product-list">
                {cart.items.map((item) => (
                  <article
                    className="cart-product"
                    key={item.dish_id}
                  >
                    <div className="cart-product-image">
                      <Utensils size={23} />
                    </div>

                    <div className="cart-product-info">
                      <h3>{item.name}</h3>
                      <p>Dish ID: {item.dish_id}</p>
                      <strong>₹{item.price} each</strong>
                    </div>

                    {/* Quantity and removal controls */}
                    <div className="cart-product-actions">

                      <div className="quantity-control">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item, item.quantity - 1)
                          }
                          disabled={
                            actionLoading !== "" ||
                            item.quantity <= 1
                          }
                          title="Decrease quantity"
                          aria-label={`Decrease ${item.name} quantity`}
                        >
                          <Minus size={15} />
                        </button>

                        <span>{item.quantity}</span>

                        <button
                          type="button"
                          onClick={() => increaseQuantity(item)}
                          disabled={
                            actionLoading !== "" ||
                            item.quantity >= 20
                          }
                          title="Increase quantity"
                          aria-label={`Increase ${item.name} quantity`}
                        >
                          {actionLoading === item.dish_id ? (
                            <LoaderCircle
                              className="cart-spin"
                              size={15}
                            />
                          ) : (
                            <Plus size={16} />
                          )}
                        </button>
                      </div>

                      <strong className="cart-line-total">
                        ₹{item.price * item.quantity}
                      </strong>

                      <button
                        type="button"
                        className="cart-remove-item"
                        onClick={() => removeCartItem(item)}
                        disabled={actionLoading !== ""}
                        title="Remove item"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 size={17} />
                        <span>Remove</span>
                      </button>

                    </div>
                  </article>
                ))}
              </div>

              {/* Clear cart */}
              <button
                type="button"
                className="cart-clear-button"
                onClick={clearCart}
                disabled={actionLoading !== ""}
              >
                <Trash2 size={16} />
                Clear entire cart
              </button>

              {/* SafeMatch note */}
              <div className="cart-safety-note">
                <ShieldCheck size={19} />

                <div>
                  <strong>SafeMatch matters</strong>
                  <p>
                    Dishes are checked against your saved dietary
                    preferences and allergens when added to the cart.
                  </p>
                </div>
              </div>
            </section>

            {/* Bill summary */}
            <aside className="cart-summary-section">
              <div className="cart-summary-card">
                <p className="eyebrow">YOUR BILL</p>
                <h2>Order summary</h2>

                <div className="summary-row">
                  <span>Items ({itemCount})</span>
                  <strong>₹{cart.total}</strong>
                </div>

                <div className="summary-row">
                  <span>Item subtotal</span>
                  <strong>₹{cart.total}</strong>
                </div>

                <div className="summary-divider" />

                <div className="summary-total">
                  <span>Total</span>
                  <strong>₹{cart.total}</strong>
                </div>

                <p className="summary-disclaimer">
                  Delivery charges and taxes are not included in
                  this subtotal.
                </p>

                <button
                  type="button"
                  className="checkout-button"
                  onClick={createOrderPreview}
                  disabled={actionLoading !== ""}
                >
                  {actionLoading === "preview" ? (
                    <LoaderCircle
                      className="cart-spin"
                      size={17}
                    />
                  ) : (
                    <>
                      Proceed to checkout
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>

                <div className="checkout-note">
                  <ShieldCheck size={16} />
                  Explicit order confirmation required.
                </div>
              </div>

              <div className="cart-help-card">
                <MapPin size={19} />

                <div>
                  <strong>One restaurant per cart</strong>
                  <p>
                    Your current cart supports dishes from one
                    restaurant at a time.
                  </p>
                </div>
              </div>
            </aside>

          </div>
        )}

        {/* Checkout preview modal */}
        {preview && (
          <div className="checkout-modal-overlay">
            <section className="checkout-modal">

              <button
                type="button"
                className="checkout-modal-close"
                onClick={() => setPreview(null)}
                disabled={actionLoading === "place"}
                aria-label="Close order preview"
              >
                <X size={21} />
              </button>

              <p className="eyebrow">FINAL REVIEW</p>
              <h2>Confirm your order</h2>

              <p className="checkout-modal-description">
                Please check the details carefully before placing your order.
              </p>

              <div className="checkout-preview-restaurant">
                <Utensils size={18} />
                <strong>{preview.restaurant}</strong>
              </div>

              <div className="checkout-preview-items">
                {preview.items.map((item) => (
                  <div
                    className="checkout-preview-item"
                    key={item.dish_id}
                  >
                    <span>
                      {item.name} × {item.quantity}
                    </span>

                    <strong>
                      ₹{item.price * item.quantity}
                    </strong>
                  </div>
                ))}
              </div>

              <div className="checkout-preview-total">
                <span>Order total</span>
                <strong>₹{preview.total}</strong>
              </div>

              <label className="checkout-confirm-label">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) =>
                    setConfirmed(event.target.checked)
                  }
                />

                I have reviewed my items and total, and I explicitly
                confirm that I want to place this order.
              </label>

              <button
                type="button"
                className="checkout-button checkout-confirm-button"
                onClick={placeOrder}
                disabled={!confirmed || actionLoading !== ""}
              >
                {actionLoading === "place" ? (
                  <LoaderCircle
                    className="cart-spin"
                    size={17}
                  />
                ) : (
                  <>
                    Confirm and place order
                    <ArrowRight size={17} />
                  </>
                )}
              </button>

              <p className="checkout-modal-footnote">
                This confirmation expires after five minutes.
              </p>

            </section>
          </div>
        )}

      </div>
    </main>
  );
}

export default MyCart;
