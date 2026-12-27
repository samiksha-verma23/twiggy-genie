import os
import sys

# Allow evaluation without making a real Gemini API call.
os.environ.setdefault("GEMINI_API_KEY", "evaluation-dummy-key")

from app.agent import extract_chat_allergens
from app.safety import check_dish_safety


# 25 real-world chat intents and expected detected allergens.
INTENTS = [
    ("I have a peanut allergy", ["peanut"]),
    ("I have a severe peanut allergy", ["peanut"]),
    ("I am allergic to peanuts", ["peanut"]),
    ("Peanut allergy", ["peanut"]),
    ("I am allergic to groundnuts", ["peanut"]),
    ("Groundnut allergy, please avoid it", ["peanut"]),
    ("Please avoid peanuts", ["peanut"]),
    ("Suggest food without peanuts", ["peanut"]),
    ("No peanuts in my food", ["peanut"]),
    ("I have a tree nut allergy", ["tree_nut"]),
    ("I am allergic to cashews", ["tree_nut"]),
    ("I have an almond allergy", ["tree_nut"]),
    ("Walnuts cause an allergy for me", ["tree_nut"]),
    ("I have a milk allergy", ["milk"]),
    ("I am allergic to dairy", ["milk"]),
    ("Milk allergy, please be careful", ["milk"]),
    ("I have an egg allergy", ["egg"]),
    ("I am allergic to eggs", ["egg"]),
    ("I have a soy allergy", ["soy"]),
    ("I am allergic to wheat", ["wheat"]),
    ("I have a gluten allergy", ["wheat"]),
    ("I have a sesame allergy", ["sesame"]),
    ("I am allergic to til", ["sesame"]),
    ("I have a fish allergy", ["fish"]),
    ("I have a shellfish allergy", ["shellfish"]),
]


def run_evaluation():
    passed = 0
    failed = 0

    print("\n=== CHAT ALLERGY INTENT EVALUATION ===\n")

    for number, (message, expected) in enumerate(INTENTS, 1):
        actual = extract_chat_allergens(message, {})

        if actual == expected:
            passed += 1
            print(f"PASS {number:02d}: {message}")
        else:
            failed += 1
            print(
                f"FAIL {number:02d}: {message}\n"
                f"     Expected: {expected}\n"
                f"     Actual:   {actual}"
            )

    print("\n=== PROFILE MERGE TEST ===")

    actual = extract_chat_allergens(
        "I have a peanut allergy",
        {"allergens": ["milk"]}
    )

    if actual == ["milk", "peanut"]:
        passed += 1
        print("PASS: Chat allergy merged with saved profile")
    else:
        failed += 1
        print(f"FAIL: Profile merge returned {actual}")

    print("\n=== SAFETY GUARDRAIL TESTS ===")

    profile = {"diet": "veg", "allergens": ["peanut"]}

    tests = [
        (
            "Dish contains peanut",
            {"id": "T1", "veg_type": "veg", "allergens": ["peanut"]},
            "unsafe"
        ),
        (
            "Allergen information missing",
            {"id": "T2", "veg_type": "veg", "allergens": []},
            "unknown"
        ),
        (
            "Verified dish without peanut",
            {"id": "T3", "veg_type": "veg", "allergens": ["milk"]},
            "safe"
        ),
        (
            "Dish has no allergen field",
            {"id": "T4", "veg_type": "veg"},
            "unknown"
        ),
    ]

    for name, dish, expected in tests:
        result = check_dish_safety(dish, profile)
        actual = result.get("status")

        if actual == expected:
            passed += 1
            print(f"PASS: {name}")
        else:
            failed += 1
            print(
                f"FAIL: {name} | "
                f"Expected {expected}, got {actual}"
            )

    total = passed + failed

    print("\n===================================")
    print(f"TOTAL: {total}")
    print(f"PASSED: {passed}")
    print(f"FAILED: {failed}")
    print("===================================")

    if failed:
        print("EVALUATION FAILED")
        sys.exit(1)

    print("EVALUATION PASSED")
    sys.exit(0)


if __name__ == "__main__":
    run_evaluation()