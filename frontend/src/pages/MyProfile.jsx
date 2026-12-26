
import React, { useCallback, useEffect, useState } from "react";
import {
  UserRound,
  MapPin,
  Utensils,
  ShieldCheck,
  Wallet,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Mail,
  Leaf
} from "lucide-react";

import "./MyProfile.css";

const API = "http://127.0.0.1:8000";

const cities = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Pune",
  "Chennai"
];

const diets = [
  { value: "veg", label: "Vegetarian", description: "Vegetarian food only" },
  { value: "jain", label: "Jain", description: "Jain dietary preference" },
  { value: "eggetarian", label: "Eggetarian", description: "Vegetarian food with eggs" },
  { value: "nonveg", label: "Non-Vegetarian", description: "All food categories" }
];

const allergenOptions = [
  "peanuts",
  "tree_nut",
  "dairy",
  "gluten",
  "soy",
  "eggs",
  "shellfish",
  "fish",
  "sesame"
];

export default function MyProfile({ token }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState({
    city: "",
    diet: "",
    allergens: [],
    budget: ""
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadProfile = useCallback(async () => {
    if (!token) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API}/api/auth/me`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not load profile.");
      }

      setUser(data);

      setProfile({
        city: data.profile?.city || "",
        diet: data.profile?.diet || "",
        allergens: data.profile?.allergens || [],
        budget: data.profile?.budget ?? ""
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const updateField = (field, value) => {
    setProfile((previous) => ({
      ...previous,
      [field]: value
    }));

    setMessage("");
  };

  const toggleAllergen = (allergen) => {
    setProfile((previous) => ({
      ...previous,
      allergens: previous.allergens.includes(allergen)
        ? previous.allergens.filter((item) => item !== allergen)
        : [...previous.allergens, allergen]
    }));

    setMessage("");
  };

  const saveProfile = async (event) => {
    event.preventDefault();

    setSaving(true);
    setMessage("");
    setError("");

    if (!profile.city || !profile.diet || !profile.budget) {
      setError("Please complete your city, diet and budget.");
      setSaving(false);
      return;
    }

    if (Number(profile.budget) <= 0) {
      setError("Budget must be greater than zero.");
      setSaving(false);
      return;
    }

    try {
      const response = await fetch(`${API}/api/auth/profile`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          city: profile.city,
          diet: profile.diet,
          allergens: profile.allergens,
          budget: Number(profile.budget)
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not save profile.");
      }

      setProfile((previous) => ({
        ...previous,
        ...data.profile
      }));

      setMessage("Your profile has been updated successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="profile-page">
        <div className="profile-loading">
          <RefreshCw className="profile-spin" size={24} />
          <p>Loading your profile...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="profile-page">
      <header className="profile-header">
        <div>
          <span className="profile-eyebrow">YOUR PERSONAL SPACE</span>
          <h1>My Profile</h1>
          <p>Manage your account and food preferences.</p>
        </div>
      </header>

      {error && (
        <div className="profile-alert profile-alert-error">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {message && (
        <div className="profile-alert profile-alert-success">
          <CheckCircle2 size={17} />
          {message}
        </div>
      )}

      <form className="profile-form" onSubmit={saveProfile}>
        <section className="profile-section">
          <div className="profile-section-heading">
            <div className="profile-section-icon">
              <UserRound size={19} />
            </div>
            <div>
              <h2>Personal Information</h2>
              <p>Your registered account details.</p>
            </div>
          </div>

          <div className="profile-fields">
            <div className="profile-field">
              <label>Full Name</label>
              <div className="profile-input-wrap">
                <UserRound size={16} />
                <input
                  value={user?.name || ""}
                  readOnly
                />
              </div>
            </div>

            <div className="profile-field">
              <label>Email Address</label>
              <div className="profile-input-wrap">
                <Mail size={16} />
                <input
                  value={user?.email || ""}
                  readOnly
                />
              </div>
            </div>
          </div>
        </section>

        <section className="profile-section">
          <div className="profile-section-heading">
            <div className="profile-section-icon">
              <MapPin size={19} />
            </div>
            <div>
              <h2>Location</h2>
              <p>Select your city for food discovery.</p>
            </div>
          </div>

          <div className="profile-field">
            <label>City</label>
            <select
              value={profile.city}
              onChange={(e) => updateField("city", e.target.value)}
              required
            >
              <option value="">Select your city</option>
              {cities.map((city) => (
                <option value={city} key={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="profile-section">
          <div className="profile-section-heading">
            <div className="profile-section-icon">
              <Leaf size={19} />
            </div>
            <div>
              <h2>Dietary Preference</h2>
              <p>Choose the food category that suits you.</p>
            </div>
          </div>

          <div className="diet-options">
            {diets.map((diet) => (
              <button
                type="button"
                key={diet.value}
                className={`diet-option ${
                  profile.diet === diet.value ? "selected" : ""
                }`}
                onClick={() => updateField("diet", diet.value)}
              >
                <span className="diet-radio">
                  {profile.diet === diet.value && (
                    <span />
                  )}
                </span>
                <span>
                  <strong>{diet.label}</strong>
                  <small>{diet.description}</small>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="profile-section">
          <div className="profile-section-heading">
            <div className="profile-section-icon">
              <ShieldCheck size={19} />
            </div>
            <div>
              <h2>Allergen Information</h2>
              <p>
                Select ingredients you need to avoid.
                This information helps SafeMatch evaluate dishes.
              </p>
            </div>
          </div>

          <div className="allergen-options">
            {allergenOptions.map((allergen) => (
              <button
                type="button"
                key={allergen}
                className={`allergen-option ${
                  profile.allergens.includes(allergen)
                    ? "selected"
                    : ""
                }`}
                onClick={() => toggleAllergen(allergen)}
              >
                {allergen.replace("_", " ")}
                {profile.allergens.includes(allergen) && " ✓"}
              </button>
            ))}
          </div>
        </section>

        <section className="profile-section">
          <div className="profile-section-heading">
            <div className="profile-section-icon">
              <Wallet size={19} />
            </div>
            <div>
              <h2>Food Budget</h2>
              <p>Set your preferred budget per order.</p>
            </div>
          </div>

          <div className="profile-field budget-field">
            <label>Maximum budget (INR)</label>
            <div className="profile-input-wrap">
              <span className="rupee-symbol">₹</span>
              <input
                type="number"
                min="1"
                placeholder="e.g. 500"
                value={profile.budget}
                onChange={(e) => updateField("budget", e.target.value)}
                required
              />
            </div>
          </div>
        </section>

        <div className="profile-save-area">
          <button
            className="profile-save-btn"
            type="submit"
            disabled={saving}
          >
            <Save size={17} />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </main>
  );
}
