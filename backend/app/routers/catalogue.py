
from html import unescape

from fastapi import APIRouter, Query, HTTPException, Depends

from app.data_store import RESTAURANTS, DISHES
from app.safety import check_dish_safety
from app.routers.auth import get_current_user

router = APIRouter(prefix="/api", tags=["Catalogue"])


def clean_text(value):
    """Decode HTML entities without changing the original dataset."""
    if isinstance(value, str):
        return unescape(value)
    return value


def clean_restaurant(restaurant):
    """Return a cleaned copy of a restaurant record."""
    return {
        key: clean_text(value)
        for key, value in restaurant.items()
    }


def get_price_range(restaurant_id):
    """Calculate the real minimum and maximum menu prices."""
    prices = []

    for dish in DISHES:
        if dish.get("restaurant_id") != restaurant_id:
            continue

        try:
            price = float(dish.get("price"))
            if price >= 0:
                prices.append(price)
        except (TypeError, ValueError):
            continue

    if not prices:
        return {
            "min_price": None,
            "max_price": None
        }

    return {
        "min_price": min(prices),
        "max_price": max(prices)
    }


@router.get("/restaurants")
def search_restaurants(
    city: str = Query(...),
    cuisine: str | None = None,
    min_rating: float = 0
):
    results = []

    for restaurant in RESTAURANTS:
        if restaurant.get("city", "").lower() != city.lower():
            continue

        if not restaurant.get("is_open", False):
            continue

        if cuisine and cuisine.lower() not in str(
            restaurant.get("cuisine", "")
        ).lower():
            continue

        try:
            rating = float(restaurant.get("rating", 0))
        except (TypeError, ValueError):
            rating = 0

        if rating < min_rating:
            continue

        restaurant_data = clean_restaurant(restaurant)
        restaurant_data.update(
            get_price_range(restaurant.get("id"))
        )

        results.append(restaurant_data)

    return {
        "count": len(results),
        "restaurants": results
    }


@router.get("/restaurants/{restaurant_id}/menu")
def get_menu(
    restaurant_id: str,
    user: dict = Depends(get_current_user)
):
    restaurant = next(
        (
            r for r in RESTAURANTS
            if r.get("id") == restaurant_id
        ),
        None
    )

    if not restaurant:
        raise HTTPException(
            status_code=404,
            detail="Restaurant not found"
        )

    profile = user.get("profile") or {}

    menu = []

    for dish in DISHES:
        if dish.get("restaurant_id") != restaurant_id:
            continue

        dish_data = {
            key: clean_text(value)
            for key, value in dish.items()
        }

        dish_data["safety"] = check_dish_safety(
            dish,
            profile
        )

        menu.append(dish_data)

    return {
        "restaurant": clean_restaurant(restaurant),
        "count": len(menu),
        "menu": menu
    }
