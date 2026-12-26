
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field

from app.data_store import DISHES
from app.safety import check_dish_safety
from app.routers.auth import get_current_user

router = APIRouter(prefix="/api/cart", tags=["Cart"])

# Temporary in-memory carts, separated by user ID
CARTS = {}


class CartItemRequest(BaseModel):
    dish_id: str
    quantity: int = Field(default=1, ge=1, le=20)


@router.post("/add")
def add_to_cart(
    request: CartItemRequest,
    user: dict = Depends(get_current_user)
):
    user_id = user["user_id"]
    profile = user["profile"]

    dish = next(
        (item for item in DISHES if item.get("id") == request.dish_id),
        None
    )

    if not dish:
        raise HTTPException(status_code=404, detail="Dish not found")

    safety = check_dish_safety(dish, profile)

    if safety["status"] != "safe":
        raise HTTPException(
            status_code=400,
            detail={
                "message": "Dish cannot be added to cart",
                "safety": safety
            }
        )

    restaurant_id = dish["restaurant_id"]

    cart = CARTS.setdefault(
        user_id,
        {"restaurant_id": None, "items": [], "total": 0}
    )

    if cart["restaurant_id"] and cart["restaurant_id"] != restaurant_id:
        raise HTTPException(
            status_code=400,
            detail="Cart can contain dishes from only one restaurant"
        )

    if not cart["restaurant_id"]:
        cart["restaurant_id"] = restaurant_id

    existing = next(
        (item for item in cart["items"] if item["dish_id"] == request.dish_id),
        None
    )

    if existing:
        if existing["quantity"] + request.quantity > 20:
            raise HTTPException(
                status_code=400,
                detail="Maximum quantity per dish is 20"
            )
        existing["quantity"] += request.quantity
    else:
        cart["items"].append({
            "dish_id": dish["id"],
            "name": dish["name"],
            "price": dish["price"],
            "quantity": request.quantity
        })

    cart["total"] = sum(
        item["price"] * item["quantity"]
        for item in cart["items"]
    )

    return {
        "message": "Dish added successfully",
        "cart": cart
    }


# IMPORTANT: Keep /clear BEFORE /{dish_id}
@router.delete("/clear")
def clear_cart(user: dict = Depends(get_current_user)):
    user_id = user["user_id"]
    CARTS.pop(user_id, None)

    return {
        "message": "Cart cleared successfully",
        "cart": {
            "restaurant_id": None,
            "items": [],
            "total": 0
        }
    }


@router.patch("/{dish_id}/quantity")
def update_cart_quantity(
    dish_id: str,
    quantity: int,
    user: dict = Depends(get_current_user)
):
    user_id = user["user_id"]

    if quantity < 1 or quantity > 20:
        raise HTTPException(
            status_code=400,
            detail="Quantity must be between 1 and 20"
        )

    cart = CARTS.get(user_id)

    if not cart:
        raise HTTPException(
            status_code=404,
            detail="Cart is empty"
        )

    item = next(
        (item for item in cart["items"] if item["dish_id"] == dish_id),
        None
    )

    if not item:
        raise HTTPException(
            status_code=404,
            detail="Dish not found in cart"
        )

    item["quantity"] = quantity

    cart["total"] = sum(
        item["price"] * item["quantity"]
        for item in cart["items"]
    )

    return {
        "message": "Cart quantity updated successfully",
        "cart": cart
    }


@router.delete("/{dish_id}")
def remove_cart_item(
    dish_id: str,
    user: dict = Depends(get_current_user)
):
    user_id = user["user_id"]
    cart = CARTS.get(user_id)

    if not cart:
        raise HTTPException(
            status_code=404,
            detail="Cart is empty"
        )

    existing_count = len(cart["items"])

    cart["items"] = [
        item for item in cart["items"]
        if item["dish_id"] != dish_id
    ]

    if len(cart["items"]) == existing_count:
        raise HTTPException(
            status_code=404,
            detail="Dish not found in cart"
        )

    if not cart["items"]:
        CARTS.pop(user_id, None)

        return {
            "message": "Dish removed successfully",
            "cart": {
                "restaurant_id": None,
                "items": [],
                "total": 0
            }
        }

    cart["total"] = sum(
        item["price"] * item["quantity"]
        for item in cart["items"]
    )

    return {
        "message": "Dish removed successfully",
        "cart": cart
    }


@router.get("/")
def view_cart(user: dict = Depends(get_current_user)):
    user_id = user["user_id"]

    return CARTS.get(
        user_id,
        {"restaurant_id": None, "items": [], "total": 0}
    )
