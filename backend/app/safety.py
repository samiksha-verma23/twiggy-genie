def check_dish_safety(dish: dict, profile: dict) -> dict:
    reasons = []

    diet = str(profile.get("diet", "veg")).lower()

    allergen_aliases = {
        "peanuts": "peanut",
        "nuts": "tree_nut",
        "tree nuts": "tree_nut",
        "milk products": "milk",
    }

    allergen_values = []

    for key in ("allergens", "chat_allergens"):
        values = profile.get(key, [])
        if isinstance(values, str):
            values = [values]
        if isinstance(values, (list, tuple, set)):
            allergen_values.extend(values)

    user_allergens = {
        allergen_aliases.get(
            str(item).strip().lower(),
            str(item).strip().lower()
        )
        for item in allergen_values
        if str(item).strip()
    }

    dish_type = str(dish.get("veg_type", "")).lower()

    # Diet verification
    if diet == "veg" and dish_type != "veg":
        reasons.append("Not suitable for vegetarian diet")

    elif diet == "jain":
        if dish_type != "veg":
            reasons.append("Not suitable for Jain diet")
        elif dish.get("jain_friendly") is not True:
            reasons.append("Not verified as Jain-friendly")

    elif diet == "eggetarian" and dish_type == "nonveg":
        reasons.append("Non-vegetarian dish not allowed")

    # Allergen verification
    dish_allergens = dish.get("allergens")

    allergen_status = "verified"

    if user_allergens:
        if not isinstance(dish_allergens, list) or not dish_allergens:
            allergen_status = "unknown"
            reasons.append("Allergen information unavailable")
        else:
            normalized_dish_allergens = {
                allergen_aliases.get(
                    str(item).strip().lower(),
                    str(item).strip().lower()
                )
                for item in dish_allergens
            }

            conflicts = user_allergens.intersection(
                normalized_dish_allergens
            )

            if conflicts:
                allergen_status = "unsafe"
                reasons.append(
                    f"Contains allergen(s): {', '.join(sorted(conflicts))}"
                )

    if any(reason.startswith("Not ") for reason in reasons):
        status = "unsafe"
    elif allergen_status == "unsafe":
        status = "unsafe"
    elif allergen_status == "unknown":
        status = "unknown"
    else:
        status = "safe"

    return {
        "safe": status == "safe",
        "status": status,
        "reasons": reasons,
        "dish_id": dish.get("id")
    }