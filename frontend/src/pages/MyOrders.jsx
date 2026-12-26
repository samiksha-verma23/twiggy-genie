
import React, { useCallback, useEffect, useState } from "react";
import {
  ClipboardList,
  Clock,
  MapPin,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
  Truck,
  XCircle,
  ChevronDown,
  ChevronUp,
  Utensils
} from "lucide-react";

import "./MyOrders.css";

const API = "http://127.0.0.1:8000";

function decodeHtmlEntities(value) {
  const textarea = document.createElement("textarea");
  textarea.innerHTML = String(value ?? "");
  return textarea.value;
}

const statusSteps = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED"
];

const statusLabels = {
  PLACED: "Order Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled"
};

export default function MyOrders({ token }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedOrder, setExpandedOrder] = useState(null);
  const [busyOrder, setBusyOrder] = useState(null);

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  };

  const loadOrders = useCallback(async () => {
    if (!token) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API}/api/orders/`, {
        headers: authHeaders
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not load orders.");
      }

      setOrders(data.orders || []);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const trackOrder = async (orderId) => {
    setBusyOrder(orderId);
    setError("");

    try {
      const response = await fetch(
        `${API}/api/orders/${orderId}`,
        { headers: authHeaders }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not track order.");
      }

      setOrders((previous) =>
        previous.map((order) =>
          order.order_id === orderId
            ? { ...order, ...data }
            : order
        )
      );

      setExpandedOrder(
        expandedOrder === orderId ? null : orderId
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyOrder(null);
    }
  };

  const cancelOrder = async (orderId) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this order?"
    );

    if (!confirmed) return;

    setBusyOrder(orderId);
    setError("");

    try {
      const response = await fetch(
        `${API}/api/orders/${orderId}/cancel`,
        {
          method: "POST",
          headers: authHeaders
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not cancel order.");
      }

      setOrders((previous) =>
        previous.map((order) =>
          order.order_id === orderId
            ? { ...order, ...data.order }
            : order
        )
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyOrder(null);
    }
  };

  const formatDate = (date) => {
    if (!date) return "Date unavailable";

    return new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short"
    });
  };

  const getStatusIndex = (status) => {
    return statusSteps.indexOf(status);
  };

  if (loading) {
    return (
      <main className="orders-page">
        <div className="orders-loading">
          <RefreshCw className="orders-spin" size={25} />
          <p>Loading your orders...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="orders-page">
      <header className="orders-header">
        <div>
          <span className="orders-eyebrow">YOUR FOOD JOURNEY</span>
          <h1>My Orders</h1>
          <p>Keep track of your orders and their progress.</p>
        </div>

        <button
          className="orders-refresh"
          onClick={loadOrders}
          disabled={loading}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </header>

      <div className="orders-summary">
        <div className="orders-summary-icon">
          <ClipboardList size={23} />
        </div>

        <div>
          <strong>{orders.length}</strong>
          <span>Total Orders</span>
        </div>
      </div>

      {error && (
        <div className="orders-error">
          <XCircle size={17} />
          {error}
        </div>
      )}

      {orders.length === 0 ? (
        <section className="orders-empty">
          <div className="orders-empty-icon">
            <ShoppingBag size={35} />
          </div>

          <h2>No orders yet</h2>

          <p>
            Your food orders will appear here once you place
            your first order.
          </p>
        </section>
      ) : (
        <section className="orders-list">
          {orders.map((order) => {
            const currentStep = getStatusIndex(order.status);
            const isCancelled = order.status === "CANCELLED";
            const isExpanded = expandedOrder === order.order_id;
            const isBusy = busyOrder === order.order_id;

            return (
              <article
                className="order-card"
                key={order.order_id}
              >
                <div className="order-card-top">
                  <div className="order-restaurant-icon">
                    <Utensils size={21} />
                  </div>

                  <div className="order-main-info">
                    <h3>{order.restaurant || "Restaurant"}</h3>
                    <span>{order.order_id}</span>

                    <p>
                      <Clock size={13} />
                      {formatDate(order.created_at)}
                    </p>
                  </div>

                  <span
                    className={`order-status ${
                      isCancelled
                        ? "cancelled"
                        : order.status.toLowerCase()
                    }`}
                  >
                    {statusLabels[order.status] || order.status}
                  </span>
                </div>

                <div className="order-card-details">
                  <div>
                    <span>Items</span>
                    <strong>
                      {(order.items || []).reduce(
                        (sum, item) => sum + item.quantity,
                        0
                      )}
                    </strong>
                  </div>

                  <div>
                    <span>Order Total</span>
                    <strong>
                      ₹{Number(order.total).toFixed(2)}
                    </strong>
                  </div>
                </div>

                {!isCancelled && (
                  <div className="order-progress">
                    {statusSteps.map((step, index) => (
                      <div
                        className={`order-progress-step ${
                          index <= currentStep ? "completed" : ""
                        }`}
                        key={step}
                      >
                        <div className="order-progress-dot">
                          {index < currentStep ? (
                            <PackageCheck size={13} />
                          ) : (
                            <span>{index + 1}</span>
                          )}
                        </div>

                        <span>
                          {statusLabels[step]}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {isCancelled && (
                  <div className="order-cancelled-note">
                    <XCircle size={16} />
                    This order has been cancelled.
                  </div>
                )}

                {isExpanded && (
                  <div className="order-expanded">
                    <h4>Order Items</h4>

                    {(order.items || []).map((item) => (
                      <div
                        className="order-item-row"
                        key={item.dish_id}
                      >
                        
<span>
  {decodeHtmlEntities(item.name)} × {item.quantity}
</span>

<strong>
  ₹{(
    Number(item.price) * Number(item.quantity)
  ).toFixed(2)}
</strong>
</div>
))}

<div className="order-item-total">
  <span>Total</span>
  <strong>
    ₹{Number(order.total).toFixed(2)}
  </strong>
</div>


                    {/* ORDER ACTIVITY TIMELINE */}
                    {order.status_history?.length > 0 && (
                      <div className="order-history">
                        <h4>Order activity</h4>

                        {order.status_history.map((event, index) => (
                          <div
                            className="order-history-event"
                            key={`${event.status}-${event.timestamp || index}`}
                          >
                            <div className="order-history-dot" />

                            <div className="order-history-content">
                              <strong>
                                {statusLabels[event.status] ||
                                  event.status.replaceAll("_", " ")}
                              </strong>

                              <span>{event.note}</span>

                              {event.timestamp && (
                                <small>
                                  {new Date(
                                    event.timestamp
                                  ).toLocaleString("en-IN")}
                                </small>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="order-actions">
                  <button
                    className="order-details-btn"
                    onClick={() => trackOrder(order.order_id)}
                    disabled={isBusy}
                  >
                    {isBusy ? "Please wait..." : "Track / Details"}

                    {isExpanded ? (
                      <ChevronUp size={15} />
                    ) : (
                      <ChevronDown size={15} />
                    )}
                  </button>

                  {order.status === "PLACED" && (
                    <button
                      className="order-cancel-btn"
                      onClick={() => cancelOrder(order.order_id)}
                      disabled={isBusy}
                    >
                      Cancel Order
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
