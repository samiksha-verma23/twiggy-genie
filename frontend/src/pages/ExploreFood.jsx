
import React, { useEffect, useMemo, useState } from "react";
import {
  Search, SlidersHorizontal, MapPin,
  Star, ShieldCheck, ArrowRight,
  Utensils, Leaf, X, Clock,
  ShoppingBag, AlertCircle, LoaderCircle,
  CheckCircle2
} from "lucide-react";
import "./ExploreFood.css";

const API = "http://127.0.0.1:8000";

const cities = [
  "Bengaluru", "Mumbai", "Delhi",
  "Hyderabad", "Pune", "Chennai"
];

function ExploreFood({
  selectedRestaurant: requestedRestaurant = null,
  onRestaurantOpened
}) {
  const [token] = useState(() => localStorage.getItem("twiggy_token"));

  const [profile, setProfile] = useState(null);
  const [city, setCity] = useState("");
  const [restaurants, setRestaurants] = useState([]);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [minRating, setMinRating] = useState("0");

  const [selectedRestaurant, setSelectedRestaurant] = useState(null);
  const [menu, setMenu] = useState([]);
  const [menuLoading, setMenuLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [menuNotice, setMenuNotice] = useState("");

  const [addingDish, setAddingDish] = useState(null);

  // Tracks successful additions during the current menu session.
  const [addedCounts, setAddedCounts] = useState({});

  // Separate toast for cart feedback.
  const [toast, setToast] = useState(null);

  const headers = useMemo(() => ({
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  }), [token]);

  // Automatically dismiss toast.
  useEffect(() => {
    if (!toast) return;

    const timer = setTimeout(() => {
      setToast(null);
    }, 3000);

    return () => clearTimeout(timer);
  }, [toast]);

  // Load logged-in user's profile.
  useEffect(() => {
    async function loadProfile() {
      if (!token) {
        setError("Please log in to explore restaurants.");
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API}/api/auth/me`, {
          headers
        });

        if (!response.ok) {
          throw new Error(
            "Unable to load your profile. Please log in again."
          );
        }

        const data = await response.json();

        setProfile(data.profile || {});
        setCity(data.profile?.city || "");
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [token, headers]);

  // Fetch restaurants whenever city or rating changes.
  useEffect(() => {
    async function loadRestaurants() {
      if (!city || !token) {
        setRestaurants([]);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          city,
          min_rating: minRating
        });

        const response = await fetch(
          `${API}/api/restaurants?${params}`,
          { headers }
        );

        if (!response.ok) {
          throw new Error(
            "Could not load restaurants. Please try again."
          );
        }

        const data = await response.json();
        setRestaurants(data.restaurants || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadRestaurants();
  }, [city, minRating, token, headers]);

  const categories = useMemo(() => {
    const cuisines = [
      ...new Set(
        restaurants.map((item) => item.cuisine).filter(Boolean)
      )
    ];

    return ["All", ...cuisines];
  }, [restaurants]);

  const filteredRestaurants = useMemo(() => {
    return restaurants.filter((restaurant) => {
      const term = search.toLowerCase();

      const matchesSearch =
        restaurant.name?.toLowerCase().includes(term) ||
        restaurant.cuisine?.toLowerCase().includes(term) ||
        restaurant.description?.toLowerCase().includes(term);

      const matchesCategory =
        activeCategory === "All" ||
        restaurant.cuisine === activeCategory;

      return matchesSearch && matchesCategory;
    });
  }, [restaurants, search, activeCategory]);

  // Fetch real menu and SafeMatch results.
  async function openMenu(restaurant) {
    setSelectedRestaurant(restaurant);
    setMenu([]);
    setMenuLoading(true);
    setMenuNotice("");
    setAddedCounts({});
    setToast(null);

    try {
      const params = new URLSearchParams();

      if (profile?.diet) {
        params.set("diet", profile.diet);
      }

      (profile?.allergens || []).forEach((allergen) => {
        params.append("allergens", allergen);
      });

      const response = await fetch(
        `${API}/api/restaurants/${restaurant.id}/menu?${params}`,
        { headers }
      );

      if (!response.ok) {
        throw new Error(
          "Unable to load this restaurant's menu."
        );
      }

      const data = await response.json();
      setMenu(data.menu || []);
    } catch (err) {
      setMenuNotice(err.message);
    } finally {
      setMenuLoading(false);
    }
  }

  // Open a restaurant selected from AI Genie.
  useEffect(() => {
    if (!requestedRestaurant || !profile) return;

    openMenu(requestedRestaurant);
    onRestaurantOpened?.();

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedRestaurant, profile]);

  // Add dish to cart with visible feedback.
  async function addToCart(dish) {
    if (!token) {
      setToast({
        type: "error",
        message: "Please log in before adding dishes to your cart."
      });
      return;
    }

    if (dish.safety?.status !== "safe") {
      setToast({
        type: "error",
        message: "This dish has not been marked safe by SafeMatch."
      });
      return;
    }

    setAddingDish(dish.id);
    setToast(null);

    try {
      const response = await fetch(`${API}/api/cart/add`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          dish_id: dish.id,
          quantity: 1
        })
      });

      const data = await response.json();

      if (!response.ok) {
        const detail = data.detail;

        throw new Error(
          typeof detail === "string"
            ? detail
            : detail?.message ||
              "Could not add this dish to your cart."
        );
      }

      // Update successful addition count.
      setAddedCounts((previous) => ({
        ...previous,
        [dish.id]: (previous[dish.id] || 0) + 1
      }));

      setToast({
        type: "success",
        message: `${dish.name} added to your cart!`
      });

    } catch (err) {
      setToast({
        type: "error",
        message: err.message
      });
    } finally {
      setAddingDish(null);
    }
  }

  function getSafetyLabel(safety) {
    if (!safety) return "Safety not available";

    const status = safety.status?.toLowerCase();

    if (status === "safe") return "Safe for your profile";
    if (status === "unsafe") return "Not suitable";
    if (status === "caution") return "Review required";

    return "Check safety details";
  }

  function closeMenu() {
    setSelectedRestaurant(null);
    setMenu([]);
    setMenuNotice("");
    setToast(null);
    setAddedCounts({});
  }

  return (
    <main className="explore-page">
      <div className="explore-container">

        <section className="explore-heading">
          <div>
            <p className="eyebrow">DISCOVER SOMETHING DELICIOUS</p>
            <h1>Explore <span>Food.</span></h1>
            <p>Find restaurants and dishes that match your taste.</p>
          </div>

          <div className="explore-heading-icon">
            <Utensils size={30} />
          </div>
        </section>

        <section className="explore-search">
          <Search size={20} />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search restaurants or cuisines..."
          />

          <div className="rating-filter">
            <SlidersHorizontal size={17} />

            <select
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              aria-label="Minimum restaurant rating"
            >
              <option value="0">Any rating</option>
              <option value="3">3+ rating</option>
              <option value="4">4+ rating</option>
              <option value="4.5">4.5+ rating</option>
            </select>
          </div>
        </section>

        <section className="explore-location">
          <MapPin size={17} />
          <span>Exploring restaurants in</span>

          <select
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setActiveCategory("All");
            }}
            aria-label="Choose city"
          >
            <option value="">Select your city</option>

            {cities.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </section>

        {profile && (
          <section className="explore-profile-hint">
            <ShieldCheck size={17} />

            <span>
              SafeMatch uses your profile
              {profile.diet ? ` · ${profile.diet}` : ""}
              {profile.allergens?.length
                ? ` · ${profile.allergens.length} allergen(s) selected`
                : ""}
            </span>
          </section>
        )}

        {!city && !loading && (
          <div className="explore-empty">
            <MapPin size={30} />
            <h3>Choose your city to get started</h3>
            <p>
              Select your city above to discover available restaurants.
            </p>
          </div>
        )}

        {error && (
          <div className="explore-message error">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {city && (
          <>
            <section className="cuisine-section">
              <div className="section-heading">
                <div>
                  <h2>Explore cuisines</h2>
                  <p>What are you in the mood for?</p>
                </div>
              </div>

              <div className="cuisine-filters">
                {categories.map((category) => (
                  <button
                    key={category}
                    className={
                      activeCategory === category ? "active" : ""
                    }
                    onClick={() => setActiveCategory(category)}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </section>

            <section className="restaurant-section">
              <div className="section-heading">
                <div>
                  <h2>Restaurants for you</h2>
                  <p>
                    {loading
                      ? "Finding restaurants..."
                      : `${filteredRestaurants.length} restaurants available in ${city}`}
                  </p>
                </div>
              </div>

              {loading ? (
                <div className="explore-loading">
                  <LoaderCircle className="spin" size={25} />
                  <span>Finding delicious places...</span>
                </div>
              ) : (
                <div className="restaurant-grid">
                  {filteredRestaurants.map((restaurant) => (
                    <article
                      className="restaurant-card"
                      key={restaurant.id}
                    >
                      <div className="restaurant-card-art">
                        <div className="restaurant-art-icon">
                          <Utensils size={32} />
                        </div>

                        <span className="restaurant-tag">
                          {restaurant.is_open ? "Open" : "Closed"}
                        </span>
                      </div>

                      <div className="restaurant-info">
                        <h3>{restaurant.name}</h3>

                        <p className="restaurant-cuisine">
                          {restaurant.cuisine}
                        </p>

                        <div className="restaurant-meta">
                          <span>
                            <Star size={15} />
                            {Number(restaurant.rating || 0).toFixed(1)}
                          </span>

                          <span>
                            <MapPin size={15} />
                            {restaurant.city}
                          </span>
                        </div>

                        <p className="restaurant-description">
                          {restaurant.description}
                        </p>

                        <div className="restaurant-bottom">
                          <strong>
                            {restaurant.min_price != null && restaurant.max_price != null ? (
  <>
    ₹{Number(restaurant.min_price).toLocaleString("en-IN")}
    {restaurant.min_price !== restaurant.max_price && (
      <> – ₹{Number(restaurant.max_price).toLocaleString("en-IN")}</>
    )}
  </>
) : (
  "Price unavailable"
)}
<span> · Menu price range</span>
                          </strong>

                          <span className="restaurant-safety">
                            <ShieldCheck size={15} />
                            SafeMatch
                          </span>
                        </div>

                        <button
                          className="view-menu-button"
                          onClick={() => openMenu(restaurant)}
                        >
                          View menu <ArrowRight size={16} />
                        </button>
                      </div>
                    </article>
                  ))}

                  {filteredRestaurants.length === 0 && (
                    <div className="no-restaurants">
                      <Utensils size={28} />
                      <h3>No matching restaurants found</h3>
                      <p>Try another search or cuisine category.</p>
                    </div>
                  )}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* Cart feedback toast */}
      {toast && (
        <div
          className={`explore-toast ${toast.type}`}
          role="status"
          aria-live="polite"
        >
          {toast.type === "success" ? (
            <CheckCircle2 size={19} />
          ) : (
            <AlertCircle size={19} />
          )}

          <span>{toast.message}</span>

          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Restaurant menu */}
      {selectedRestaurant && (
        <div className="menu-overlay" onClick={closeMenu}>
          <section
            className="menu-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="menu-panel-header">
              <div>
                <p className="eyebrow">RESTAURANT MENU</p>
                <h2>{selectedRestaurant.name}</h2>
                <p>
                  {selectedRestaurant.cuisine} · {selectedRestaurant.city}
                </p>
              </div>

              <button
                className="menu-close"
                onClick={closeMenu}
                aria-label="Close menu"
              >
                <X size={21} />
              </button>
            </div>

            {menuNotice && (
              <div className="explore-message error">
                <AlertCircle size={17} />
                {menuNotice}
              </div>
            )}

            {menuLoading ? (
              <div className="explore-loading">
                <LoaderCircle className="spin" size={25} />
                <span>Loading menu and checking food safety...</span>
              </div>
            ) : (
              <div className="dish-list">
                {menu.map((dish) => {
                  const safe = dish.safety?.status === "safe";
                  const addedCount = addedCounts[dish.id] || 0;
                  const isAdding = addingDish === dish.id;

                  return (
                    <article className="dish-card" key={dish.id}>
                      <div className="dish-top">
                        <div>
                          <span
                            className={`diet-dot ${dish.veg_type || ""}`}
                          />
                          <h3>{dish.name}</h3>
                        </div>

                        <strong>₹{dish.price}</strong>
                      </div>

                      <div className="dish-details">
                        <span>
                          <Clock size={14} />
                          {dish.prep_minutes} min
                        </span>

                        <span>
                          <Star size={14} />
                          {dish.rating}
                        </span>

                        <span>
                          Spice: {dish.spice_level}/5
                        </span>
                      </div>

                      <div className="dish-details">
                        <span>{dish.veg_type}</span>

                        <span>
                          {dish.jain_friendly
                            ? "Jain friendly"
                            : "Not Jain friendly"}
                        </span>
                      </div>

                      <p className="dish-allergens">
                        Allergens:{" "}
                        {dish.allergens?.length
                          ? dish.allergens.join(", ")
                          : "None listed"}
                      </p>

                      <div
                        className={`dish-safety ${
                          safe ? "safe" : "unsafe"
                        }`}
                      >
                        <ShieldCheck size={16} />
                        {getSafetyLabel(dish.safety)}
                      </div>

                      <button
                        className={`dish-add-button ${
                          addedCount > 0 ? "dish-added" : ""
                        }`}
                        disabled={!safe || isAdding}
                        onClick={() => addToCart(dish)}
                      >
                        {isAdding ? (
                          <LoaderCircle className="spin" size={16} />
                        ) : addedCount > 0 ? (
                          <CheckCircle2 size={16} />
                        ) : (
                          <ShoppingBag size={16} />
                        )}

                        {isAdding
                          ? "Adding..."
                          : !safe
                            ? "Not available for your profile"
                            : addedCount > 0
                              ? `Added ✓ · ${addedCount}`
                              : "Add to cart"}
                      </button>
                    </article>
                  );
                })}

                {!menu.length && (
                  <div className="no-restaurants">
                    <Leaf size={28} />
                    <h3>No menu items available</h3>
                    <p>
                      This restaurant currently has no listed dishes.
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

export default ExploreFood;
