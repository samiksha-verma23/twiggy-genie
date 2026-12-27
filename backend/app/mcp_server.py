
from mcp.server.fastmcp import FastMCP, Context
from mcp.server.transport_security import TransportSecuritySettings

from app.data_store import RESTAURANTS, DISHES
from app.safety import check_dish_safety
from app.routers.auth import USERS, SESSIONS
from app.routers.cart import CARTS
from app.routers.orders import (
    PREVIEWS,
    ORDERS,
    validate_order_safety
)
from uuid import uuid4
from datetime import datetime, timedelta, timezone

mcp = FastMCP(
    "Twiggy Genie",
    stateless_http=True,
    json_response=True,
    transport_security=TransportSecuritySettings(
        enable_dns_rebinding_protection=True,
        allowed_hosts=[
            "twiggy-genie-backend-5rfw.onrender.com",
            "twiggy-genie-backend-5rfw.onrender.com:*",
            "localhost:*",
            "127.0.0.1:*",
        ],
    ),
)



def get_user_from_context(ctx: Context):
    request = ctx.request_context.request

    if request is None:
        raise ValueError("Missing HTTP request")

    authorization = request.headers.get("authorization", "")
    scheme, _, token = authorization.partition(" ")

    if scheme.lower() != "bearer" or not token.strip():
        raise ValueError("Valid Bearer token required")

    user_id = SESSIONS.get(token.strip())

    if not user_id or user_id not in USERS:
        raise ValueError("Invalid or expired bearer token")

    return USERS[user_id]



@mcp.tool()

def search_restaurants(
    city: str,
    cuisine: str = "",
    max_budget: float = 0,
    ctx: Context = None
) -> dict:
    """Find real open restaurants and safe dishes matching user preferences."""

    try:
        user = get_user_from_context(ctx)
    except ValueError as error:
        return {"error": str(error)}

    profile = user.get("profile", {})
    budget = max_budget if max_budget > 0 else profile.get("budget")

    results = []

    for restaurant in RESTAURANTS:
        if restaurant.get("city", "").lower() != city.lower():
            continue

        if not restaurant.get("is_open", False):
            continue

        restaurant_cuisine = str(restaurant.get("cuisine", ""))

        if cuisine and cuisine.lower() not in restaurant_cuisine.lower():
            continue

        matching_dishes = []

        for dish in DISHES:
            if dish.get("restaurant_id") != restaurant.get("id"):
                continue

            safety = check_dish_safety(dish, profile)

            # Only verified-safe dishes are recommended.
            if safety["status"] != "safe":
                continue

            try:
                dish_price = float(dish.get("price", 0))
            except (TypeError, ValueError):
                continue

            if budget and dish_price > float(budget):
                continue

            matching_dishes.append({
                "id": dish.get("id"),
                "name": dish.get("name"),
                "veg_type": dish.get("veg_type"),
                "price": dish_price,
                "rating": dish.get("rating"),
                "spice_level": dish.get("spice_level"),
                "prep_minutes": dish.get("prep_minutes"),
                "allergens": dish.get("allergens"),
                "safety": safety
            })

        if matching_dishes:
            # Whitelist structured fields only.
            # Never pass restaurant descriptions or other free-text
            # restaurant content into the AI tool response.
            safe_restaurant = {
                "id": restaurant.get("id"),
                "name": restaurant.get("name"),
                "city": restaurant.get("city"),
                "cuisine": restaurant.get("cuisine"),
                "rating": restaurant.get("rating"),
                "address": restaurant.get("address"),
                "is_open": restaurant.get("is_open")
            }

            results.append({
                "restaurant": safe_restaurant,
                "matching_dishes": matching_dishes
            })

    return {
        "city": city,
        "budget": budget,
        "count": len(results),
        "restaurants": results
    }



@mcp.tool()
def get_menu(restaurant_id: str, ctx: Context) -> dict:
    """Get a menu verified against the authenticated user's food preferences."""

    try:
        user = get_user_from_context(ctx)
    except ValueError as error:
        return {"error": str(error)}

    restaurant = next(
        (r for r in RESTAURANTS if r.get("id") == restaurant_id),
        None
    )

    if not restaurant:
        return {"error": "Restaurant not found"}

    profile = user["profile"]

    menu = [
        {
            "id": dish.get("id"),
            "restaurant_id": dish.get("restaurant_id"),
            "name": dish.get("name"),
            "veg_type": dish.get("veg_type"),
            "jain_friendly": dish.get("jain_friendly"),
            "spice_level": dish.get("spice_level"),
            "allergens": dish.get("allergens"),
            "price": dish.get("price"),
            "prep_minutes": dish.get("prep_minutes"),
            "rating": dish.get("rating"),
            "safety": check_dish_safety(dish, profile)
        }
        for dish in DISHES
        if dish.get("restaurant_id") == restaurant_id
    ]

    return {
        "restaurant": restaurant.get("name"),
        "count": len(menu),
        "menu": menu
    }



@mcp.tool()
def add_to_cart(
    dish_id: str,
    quantity: int = 1,
    ctx: Context = None
) -> dict:
    """Add a verified dish to the authenticated user's cart."""

    if quantity < 1 or quantity > 20:
        return {"error": "Quantity must be between 1 and 20"}

    try:
        user = get_user_from_context(ctx)
    except ValueError as error:
        return {"error": str(error)}

    dish = next(
        (item for item in DISHES if item.get("id") == dish_id),
        None
    )

    if not dish:
        return {"error": "Dish not found"}

    safety = check_dish_safety(dish, user["profile"])

    if safety["status"] != "safe":
        return {"error": "Dish cannot be added", "safety": safety}

    restaurant = next(
        (r for r in RESTAURANTS if r.get("id") == dish["restaurant_id"]),
        None
    )

    if not restaurant or not restaurant.get("is_open", False):
        return {"error": "Restaurant is closed or unavailable"}

    user_id = user["user_id"]

    cart = CARTS.setdefault(
        user_id,
        {"restaurant_id": None, "items": [], "total": 0}
    )

    if cart["restaurant_id"] and cart["restaurant_id"] != dish["restaurant_id"]:
        return {"error": "Cart can contain dishes from only one restaurant"}

    existing = next(
        (item for item in cart["items"] if item["dish_id"] == dish_id),
        None
    )

    if existing:
        if existing["quantity"] + quantity > 20:
            return {"error": "Maximum quantity per dish is 20"}
        existing["quantity"] += quantity
    else:
        cart["restaurant_id"] = dish["restaurant_id"]
        cart["items"].append({
            "dish_id": dish["id"],
            "name": dish["name"],
            "price": dish["price"],
            "quantity": quantity
        })

    cart["total"] = sum(
        item["price"] * item["quantity"]
        for item in cart["items"]
    )

    return {"message": "Dish added successfully", "cart": cart}


@mcp.tool()
def view_cart(ctx: Context) -> dict:
    """View the authenticated user's current shopping cart."""

    try:
        user = get_user_from_context(ctx)
    except ValueError as error:
        return {"error": str(error)}

    return CARTS.get(
        user["user_id"],
        {"restaurant_id": None, "items": [], "total": 0}
    )

@mcp.tool()
def preview_order(ctx: Context) -> dict:
    """Generate an order preview and a temporary confirmation ID."""

    try:
        user = get_user_from_context(ctx)
    except ValueError as error:
        return {"error": str(error)}

    user_id = user["user_id"]
    cart = CARTS.get(user_id)

    if not cart or not cart.get("items"):
        return {"error": "Cart is empty"}

    try:
        validate_order_safety(cart["items"],user)
    except Exception as error:
        return {"error": str(error.detail) if hasattr(error, "detail") else str(error)}

    restaurant = next(
        (r for r in RESTAURANTS if r["id"] == cart["restaurant_id"]),
        None
    )

    if not restaurant or not restaurant.get("is_open", False):
        return {"error": "Restaurant is closed or unavailable"}

    total = sum(
        item["price"] * item["quantity"]
        for item in cart["items"]
    )

    confirmation_id = str(uuid4())
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)

    PREVIEWS[confirmation_id] = {
        "user_id": user_id,
        "restaurant_id": cart["restaurant_id"],
        "items": [item.copy() for item in cart["items"]],
        "total": total,
        "expires_at": expires_at,
        "used": False
    }

    return {
        "confirmation_id": confirmation_id,
        "expires_at": expires_at.isoformat(),
        "restaurant": restaurant["name"],
        "items": cart["items"],
        "total": total,
        "currency": "INR"
    }

@mcp.tool()
def place_order(
    confirmation_id: str,
    confirm: bool,
    ctx: Context
) -> dict:
    """Place an order only after explicit user confirmation."""

    try:
        user = get_user_from_context(ctx)
    except ValueError as error:
        return {"error": str(error)}

    if confirm is not True:
        return {"error": "Explicit order confirmation is required"}

    preview = PREVIEWS.get(confirmation_id)

    if not preview or preview["user_id"] != user["user_id"]:
        return {"error": "Invalid confirmation ID"}

    if preview["used"]:
        return {"error": "Confirmation ID already used"}

    if datetime.now(timezone.utc) > preview["expires_at"]:
        return {"error": "Confirmation ID expired. Preview again."}

    restaurant = next(
        (r for r in RESTAURANTS if r["id"] == preview["restaurant_id"]),
        None
    )

    if not restaurant or not restaurant.get("is_open", False):
        return {"error": "Restaurant is no longer available"}
    try:
        validate_order_safety(preview["items"], user)
    except Exception as error:
        return {"error": str(error.detail) if hasattr(error, "detail") else str(error)}

    order_id = f"TG-{uuid4().hex[:8].upper()}"

    order = {
        "order_id": order_id,
        "user_id": user["user_id"],
        "restaurant_id": preview["restaurant_id"],
        "items": preview["items"],
        "total": preview["total"],
        "status": "PLACED",
        "created_at": datetime.now(timezone.utc).isoformat()
    }

    ORDERS[order_id] = order
    preview["used"] = True
    CARTS.pop(user["user_id"], None)

    return {
        "message": "Order placed successfully",
        "order": order
    }

@mcp.tool()
def track_order(order_id: str, ctx: Context) -> dict:
    """Track an order belonging to the authenticated user."""

    try:
        user = get_user_from_context(ctx)
    except ValueError as error:
        return {"error": str(error)}

    order = ORDERS.get(order_id)

    if not order or order["user_id"] != user["user_id"]:
        return {"error": "Order not found"}

    return order

@mcp.tool()
def cancel_order(order_id: str, ctx: Context) -> dict:
    """Cancel an order belonging to the user if it is still newly placed."""

    try:
        user = get_user_from_context(ctx)
    except ValueError as error:
        return {"error": str(error)}

    order = ORDERS.get(order_id)

    if not order or order["user_id"] != user["user_id"]:
        return {"error": "Order not found"}

    if order["status"] != "PLACED":
        return {"error": "Only newly placed orders can be cancelled"}

    order["status"] = "CANCELLED"

    return {
        "message": "Order cancelled successfully",
        "order": order
    }


if __name__ == "__main__":
    mcp.run(transport="streamable-http")
