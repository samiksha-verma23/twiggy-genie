
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel

from app.routers.cart import CARTS
from app.routers.auth import get_current_user
from app.data_store import RESTAURANTS, DISHES
from app.safety import check_dish_safety
from html import unescape

router = APIRouter(prefix="/api/orders", tags=["Orders"])

PREVIEWS = {}
ORDERS = {}


class PlaceOrderRequest(BaseModel):
    confirmation_id: str
    confirm: bool


def current_timestamp():
    return datetime.now(timezone.utc).isoformat()


def get_restaurant_name(restaurant_id):
    restaurant = next(
        (
            r for r in RESTAURANTS
            if r.get("id") == restaurant_id
        ),
        None
    )

    if not restaurant:
        return "Unknown Restaurant"

    return unescape(str(restaurant.get("name", "Unknown Restaurant")))


def add_status_event(order, status, note):
    timestamp = current_timestamp()

    order["status"] = status
    order["updated_at"] = timestamp

    order.setdefault("status_history", []).append({
        "status": status,
        "timestamp": timestamp,
        "note": note
    })

def validate_order_safety(items, user):
    profile = user.get("profile") or {}

    for item in items:
        dish_id = item.get("dish_id")

        dish = next(
            (d for d in DISHES if d.get("id") == dish_id),
            None
        )

        if not dish:
            raise HTTPException(
                status_code=400,
                detail="A cart dish could not be verified. Please update your cart."
            )

        safety = check_dish_safety(dish, profile)

        if safety.get("status") != "safe":
            raise HTTPException(
                status_code=400,
                detail=(
                    f"{dish.get('name', 'A cart dish')} cannot be ordered: "
                    + ", ".join(safety.get("reasons", []))
                )
            )

@router.post("/preview")
def preview_order(user: dict = Depends(get_current_user)):
    user_id = user["user_id"]
    cart = CARTS.get(user_id)

    if not cart or not cart.get("items"):
        raise HTTPException(
            status_code=400,
            detail="Cart is empty"
        )
    validate_order_safety(cart["items"], user)
    restaurant = next(
        (
            r for r in RESTAURANTS
            if r.get("id") == cart.get("restaurant_id")
        ),
        None
    )

    if not restaurant:
        raise HTTPException(
            status_code=404,
            detail="Restaurant not found"
        )

    if not restaurant.get("is_open", False):
        raise HTTPException(
            status_code=400,
            detail="Restaurant is currently closed"
        )

    total = sum(
        item["price"] * item["quantity"]
        for item in cart["items"]
    )

    confirmation_id = str(uuid4())
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)

    PREVIEWS[confirmation_id] = {
        "user_id": user_id,
        "restaurant_id": cart["restaurant_id"],
        "items": deepcopy(cart["items"]),
        "total": total,
        "expires_at": expires_at,
        "used": False
    }

    return {
        "message": "Review your order and confirm before placing it.",
        "confirmation_id": confirmation_id,
        "expires_at": expires_at.isoformat(),
        "restaurant": unescape(str(restaurant.get("name", ""))),
        "items": deepcopy(cart["items"]),
        "total": total,
        "currency": "INR"
    }


@router.post("/place")
def place_order(
    request: PlaceOrderRequest,
    user: dict = Depends(get_current_user)
):
    if request.confirm is not True:
        raise HTTPException(
            status_code=400,
            detail="Explicit order confirmation is required"
        )
    
    preview = PREVIEWS.get(request.confirmation_id)

    if not preview or preview["user_id"] != user["user_id"]:
        raise HTTPException(
            status_code=400,
            detail="Invalid confirmation ID"
        )

    if preview["used"]:
        raise HTTPException(
            status_code=400,
            detail="Confirmation ID already used"
        )

    if datetime.now(timezone.utc) > preview["expires_at"]:
        raise HTTPException(
            status_code=400,
            detail="Confirmation expired. Preview your order again."
        )

    restaurant = next(
        (
            r for r in RESTAURANTS
            if r.get("id") == preview["restaurant_id"]
        ),
        None
    )

    if not restaurant or not restaurant.get("is_open", False):
        raise HTTPException(
            status_code=400,
            detail="Restaurant is no longer available"
        )
    validate_order_safety(preview["items"], user)

    order_id = f"TG-{uuid4().hex[:8].upper()}"
    created_at = current_timestamp()

    order = {
        "order_id": order_id,
        "user_id": user["user_id"],
        "restaurant_id": preview["restaurant_id"],
        "items": deepcopy(preview["items"]),
        "total": preview["total"],
        "status": "PLACED",
        "created_at": created_at,
        "updated_at": created_at,
        "status_history": [
            {
                "status": "PLACED",
                "timestamp": created_at,
                "note": "Your order has been placed successfully."
            }
        ]
    }

    ORDERS[order_id] = order
    preview["used"] = True

    # Clear the cart only after successful order placement.
    CARTS.pop(user["user_id"], None)

    return {
        "message": "Order placed successfully",
        "order": order
    }


@router.get("/")
def get_my_orders(user: dict = Depends(get_current_user)):
    user_id = user["user_id"]
    user_orders = []

    for order in ORDERS.values():
        if order["user_id"] != user_id:
            continue

        order_data = deepcopy(order)
        order_data["restaurant"] = get_restaurant_name(
            order["restaurant_id"]
        )

        user_orders.append(order_data)

    user_orders.sort(
        key=lambda order: order["created_at"],
        reverse=True
    )

    return {
        "count": len(user_orders),
        "orders": user_orders
    }


@router.get("/{order_id}")
def track_order(
    order_id: str,
    user: dict = Depends(get_current_user)
):
    order = ORDERS.get(order_id)

    if not order or order["user_id"] != user["user_id"]:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    order_data = deepcopy(order)
    order_data["restaurant"] = get_restaurant_name(
        order["restaurant_id"]
    )

    return order_data


@router.post("/{order_id}/cancel")
def cancel_order(
    order_id: str,
    user: dict = Depends(get_current_user)
):
    order = ORDERS.get(order_id)

    if not order or order["user_id"] != user["user_id"]:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    if order["status"] != "PLACED":
        raise HTTPException(
            status_code=400,
            detail="Only newly placed orders can be cancelled"
        )

    add_status_event(
        order,
        "CANCELLED",
        "This order has been cancelled."
    )

    return {
        "message": "Order cancelled successfully",
        "order": deepcopy(order)
    }


@router.post("/{order_id}/advance")
def advance_order_status(
    order_id: str,
    user: dict = Depends(get_current_user)
):
    order = ORDERS.get(order_id)

    if not order or order["user_id"] != user["user_id"]:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    status_flow = [
        "PLACED",
        "ACCEPTED",
        "PREPARING",
        "OUT_FOR_DELIVERY",
        "DELIVERED"
    ]

    current_status = order["status"]

    if current_status == "CANCELLED":
        raise HTTPException(
            status_code=400,
            detail="Cancelled orders cannot advance"
        )

    if current_status == "DELIVERED":
        raise HTTPException(
            status_code=400,
            detail="Order is already delivered"
        )

    if current_status not in status_flow:
        raise HTTPException(
            status_code=400,
            detail="Invalid order status"
        )

    next_status = status_flow[
        status_flow.index(current_status) + 1
    ]

    add_status_event(
        order,
        next_status,
        f"Order status updated to {next_status.replace('_', ' ').title()}."
    )

    return {
        "message": "Order status updated",
        "order_id": order_id,
        "previous_status": current_status,
        "current_status": next_status,
        "updated_at": order["updated_at"],
        "status_history": deepcopy(order["status_history"])
    }
