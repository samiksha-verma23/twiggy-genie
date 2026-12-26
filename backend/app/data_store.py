
import json
from pathlib import Path

# Project root directory
BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BASE_DIR / "data"


def load_json(filename: str):
    file_path = DATA_DIR / filename

    with open(file_path, "r", encoding="utf-8") as file:
        return json.load(file)


restaurants_data = load_json("restaurants.json")
dishes_data = load_json("dishes.json")

# Handle both list-based and dictionary-based JSON structures
RESTAURANTS = (
    restaurants_data
    if isinstance(restaurants_data, list)
    else restaurants_data.get("restaurants", [])
)

DISHES = (
    dishes_data
    if isinstance(dishes_data, list)
    else dishes_data.get("dishes", [])
)


def get_dataset_summary():
    return {
        "restaurants_count": len(RESTAURANTS),
        "dishes_count": len(DISHES),
    }
