
import MyCart from "./pages/MyCart";
import MyOrders from "./pages/MyOrders";
import MyProfile from "./pages/MyProfile";
import ExploreFood from "./pages/ExploreFood";
import { useEffect, useState } from "react";
import {
  Sparkles, Send, ShoppingBag, Utensils,
  Leaf, ShieldCheck, Clock, Plus,
  ChefHat, MessageCircle, Eye, EyeOff,
  RotateCcw, ClipboardCheck,
  House, Compass, ClipboardList, UserRound, LogOut,
  MoreHorizontal, Pencil, Trash2, Copy, Check
} from "lucide-react";
import "./App.css";

const API = "http://127.0.0.1:8000";

function decodeHtmlEntities(value) {
  const textarea = document.createElement("textarea");
  textarea.innerHTML = value ?? "";
  return textarea.value;
}

export default function App() {
  const [token, setToken] = useState(
    () => localStorage.getItem("twiggy_token") || ""
  );

  const [loggedIn, setLoggedIn] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [openChatMenu, setOpenChatMenu] = useState(null);
  const [editingConversationId, setEditingConversationId] = useState(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [copiedMessageId, setCopiedMessageId] = useState(null);

  // Authentication
  const [authMode, setAuthMode] = useState("login");
  const [authLoading, setAuthLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [diet, setDiet] = useState("veg");
  const [allergens, setAllergens] = useState("");
  const [budget, setBudget] = useState("500");

  // Dashboard
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [cart, setCart] = useState(null);
  const [activePage, setActivePage] = useState("home");
  const [selectedRestaurant, setSelectedRestaurant] = useState(null);

  function openRestaurant(restaurant) {
    setSelectedRestaurant(restaurant);
    setActivePage("explore");
  }

  // Chat history
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Restore session
  useEffect(() => {
    const savedToken = localStorage.getItem("twiggy_token");

    if (!savedToken) {
      setCheckingSession(false);
      return;
    }

    let active = true;

    async function verifySession() {
      try {
        const response = await fetch(`${API}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${savedToken}`
          }
        });

        if (!response.ok) {
          throw new Error("Session expired");
        }

        if (active) {
          setToken(savedToken);
          setLoggedIn(true);
        }
      } catch {
        localStorage.removeItem("twiggy_token");

        if (active) {
          setToken("");
          setLoggedIn(false);
        }
      } finally {
        if (active) setCheckingSession(false);
      }
    }

    verifySession();

    return () => {
      active = false;
    };
  }, []);

  // Load data after authentication
  useEffect(() => {
    if (loggedIn && token) {
      loadCart();
      loadConversations();
    }
  }, [loggedIn, token]);

  // Shared login helper
  async function authenticateUser(userEmail, userPassword) {
    const response = await fetch(`${API}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email: userEmail,
        password: userPassword
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Sign in failed");
    }

    localStorage.setItem("twiggy_token", data.access_token);
    setToken(data.access_token);
    setLoggedIn(true);
    setPassword("");
  }

  // Sign in
  async function login(e) {
    e.preventDefault();
    setError("");
    setAuthLoading(true);

    try {
      await authenticateUser(email.trim(), password);
    } catch (err) {
      setError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  // Create account
  async function signup(e) {
    e.preventDefault();
    setError("");
    setAuthLoading(true);

    try {
      const signupResponse = await fetch(`${API}/api/auth/signup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password
        })
      });

      const signupData = await signupResponse.json();

      if (!signupResponse.ok) {
        throw new Error(
          signupData.detail || "Could not create your account"
        );
      }

      await authenticateUser(email.trim(), password);
    } catch (err) {
      setError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function switchAuthMode(mode) {
    setAuthMode(mode);
    setError("");
    setPassword("");
  }

  // Load cart
  async function loadCart() {
    try {
      const response = await fetch(`${API}/api/cart/`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (response.ok) {
        setCart(await response.json());
      }
    } catch {
      // Keep dashboard available if cart API is unavailable.
    }
  }

  // Load saved conversations
  async function loadConversations() {
    setHistoryLoading(true);

    try {
      const response = await fetch(
        `${API}/api/chat/conversations`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (!response.ok) {
        throw new Error("Could not load chat history");
      }

      const data = await response.json();
      setConversations(data.conversations || []);
    } catch (err) {
      console.error("Chat history:", err.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  // Create a new conversation
  async function createConversation() {
    const response = await fetch(
      `${API}/api/chat/conversations`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title: "New Chat"
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Could not create chat");
    }

    return data.conversation_id;
  }

  // Reload messages with their database IDs
  async function refreshConversationMessages(conversationId) {
    const response = await fetch(
      `${API}/api/chat/conversations/${conversationId}`,
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Could not refresh chat");
    }

    setMessages(
      (data.messages || []).map(item => ({
        ...item,
        restaurants: item.restaurants || []
      }))
    );
  }

  // Copy a sent message
  async function copyMessage(item) {
    try {
      await navigator.clipboard.writeText(item.text || "");
      setCopiedMessageId(item.message_id);

      setTimeout(() => {
        setCopiedMessageId(current =>
          current === item.message_id ? null : current
        );
      }, 1800);
    } catch {
      setError("Could not copy this message.");
    }
  }

  // Load a sent message into the composer for editing
  function editMessage(item) {
    console.log("Message selected for editing:", item);

    if (loading) return;

    if (!item.message_id) {
      setError("Message ID is missing. Please refresh this conversation.");
      return;
    }

    setEditingMessageId(item.message_id);
    setMessage(item.text || "");
    setError("");
  }

  // Cancel message editing
  function cancelMessageEdit() {
    setEditingMessageId(null);
    setMessage("");
    setError("");
  }

  // Chat with Genie — supports both new messages and edits
  async function sendMessage(e) {
    e.preventDefault();

    if (!message.trim() || loading) return;

    const userMessage = message.trim();
    const messageToEdit = editingMessageId;

    setLoading(true);
    setError("");

    try {
      let conversationId = activeConversation;

      if (!messageToEdit && !conversationId) {
        conversationId = await createConversation();
        setActiveConversation(conversationId);
      }

      let response;

      if (messageToEdit) {
        response = await fetch(
          `${API}/api/chat/conversations/${conversationId}/messages/${messageToEdit}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              message: userMessage
            })
          }
        );
      } else {
        setMessages(prev => [
          ...prev,
          {
            role: "user",
            text: userMessage
          }
        ]);

        setMessage("");

        response = await fetch(
          `${API}/api/chat/?conversation_id=${conversationId}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              message: userMessage
            })
          }
        );
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Request failed");
      }

      await refreshConversationMessages(conversationId);

      setMessage("");
      setEditingMessageId(null);
      setCopiedMessageId(null);

      await loadCart();
      await loadConversations();
    } catch (err) {
      setError(err.message);
      setMessage(userMessage);
    } finally {
      setLoading(false);
    }
  }

  // Start a new chat
  async function startNewChat() {
    try {
      const conversationId = await createConversation();

      setActiveConversation(conversationId);
      setMessages([]);
      setEditingMessageId(null);
      setCopiedMessageId(null);
      setMessage("");
      setError("");

      await loadConversations();
    } catch (err) {
      setError(err.message);
    }
  }

  // Open an existing conversation
  async function openConversation(conversationId) {
    try {
      const response = await fetch(
        `${API}/api/chat/conversations/${conversationId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not open chat");
      }

      setActiveConversation(conversationId);

      setMessages(
        (data.messages || []).map(item => ({
          ...item,
          restaurants: item.restaurants || []
        }))
      );

      setMessage("");
      setEditingMessageId(null);
      setCopiedMessageId(null);
      setError("");
      setActivePage("home");
    } catch (err) {
      setError(err.message);
    }
  }

  // Start renaming a conversation
  function startRenameChat(chat) {
    setEditingConversationId(chat.conversation_id);
    setEditingTitle(chat.title);
    setOpenChatMenu(null);
  }

  // Save renamed conversation
  async function saveRenameChat(conversationId) {
    const newTitle = editingTitle.trim();

    if (!newTitle) {
      setError("Chat title cannot be empty.");
      return;
    }

    try {
      const response = await fetch(
        `${API}/api/chat/conversations/${conversationId}?title=${encodeURIComponent(newTitle)}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not rename chat");
      }

      setConversations(prev =>
        prev.map(chat =>
          chat.conversation_id === conversationId
            ? { ...chat, title: data.title }
            : chat
        )
      );

      setEditingConversationId(null);
      setEditingTitle("");
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  // Delete a conversation
  async function deleteChat(conversationId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this conversation?"
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `${API}/api/chat/conversations/${conversationId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not delete chat");
      }

      setConversations(prev =>
        prev.filter(chat => chat.conversation_id !== conversationId)
      );

      if (activeConversation === conversationId) {
        setActiveConversation(null);
        setMessages([]);
        setMessage("");
        setActivePage("home");
      }

      setOpenChatMenu(null);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  // Sign out
  function logout() {
    localStorage.removeItem("twiggy_token");

    setToken("");
    setLoggedIn(false);
    setMessages([]);
    setCart(null);
    setPassword("");
    setMessage("");
    setError("");
    setAuthMode("login");

    setEditingMessageId(null);
    setCopiedMessageId(null);

    setConversations([]);
    setActiveConversation(null);
    setName("");
  }

  // Session loading
  if (checkingSession) {
    return (
      <main className="login-page">
        <div className="login-card">
          <div className="brand-mark">
            <Sparkles size={30} />
          </div>

          <h2>Welcome back!</h2>

          <p className="muted">
            Restoring your Twiggy Genie session...
          </p>
        </div>
      </main>
    );
  }

  // Authentication screens
  if (!loggedIn) {
    return (
      <main className="login-page">
        <div className="login-card">
          <div className="brand-mark">
            <ChefHat size={30} />
          </div>

          <p className="eyebrow">
            YOUR PERSONAL FOOD COMPANION
          </p>

          <h1>
            Meet <span>Twiggy Genie.</span>
          </h1>

          <p className="muted">
            Cravings understood. Choices verified.
          </p>

          <div className="auth-tabs">
            <button
              type="button"
              className={authMode === "login" ? "active" : ""}
              onClick={() => switchAuthMode("login")}
            >
              Sign in
            </button>

            <button
              type="button"
              className={authMode === "signup" ? "active" : ""}
              onClick={() => switchAuthMode("signup")}
            >
              Create account
            </button>
          </div>

          <form
            onSubmit={authMode === "login" ? login : signup}
            className="login-form"
          >
            {authMode === "signup" && (
              <>
                <label>Full name</label>

                <input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Your name"
                  required
                />
              </>
            )}

            <label>Email</label>

            <input
              value={email}
              onChange={e => setEmail(e.target.value)}
              type="email"
              placeholder="you@example.com"
              required
            />

            <label>Password</label>

            <div className="password-wrapper">
              <input
                value={password}
                onChange={e => setPassword(e.target.value)}
                type={showPassword ? "text" : "password"}
                placeholder="At least 8 characters"
                minLength={authMode === "signup" ? 8 : undefined}
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label="Toggle password visibility"
              >
                {showPassword
                  ? <EyeOff size={19} />
                  : <Eye size={19} />}
              </button>
            </div>

            {error && <p className="error">{error}</p>}

            <button
              className="primary-button"
              type="submit"
              disabled={authLoading}
            >
              {authLoading
                ? "Please wait..."
                : authMode === "login"
                  ? "Sign in"
                  : "Create my account"}

              {!authLoading && <Sparkles size={17} />}
            </button>
          </form>

          <p className="muted small">
            {authMode === "login"
              ? "New to Twiggy Genie? Create your account to get started."
              : "Already have an account? Sign in instead."}
          </p>
        </div>
      </main>
    );
  }

  // Application sidebar
  const sidebar = (
    <aside className="app-sidebar">
      <div className="sidebar-brand">
        <div className="sidebar-logo">
          <Utensils size={22} />
        </div>

        <div>
          <h2>Twiggy Genie</h2>
          <span>Your food companion</span>
        </div>
      </div>

      <div className="sidebar-section-label">
        WORKSPACE
      </div>

      <nav className="sidebar-nav">
        <button
          className={activePage === "home" ? "active" : ""}
          onClick={() => setActivePage("home")}
        >
          <House size={19} />
          <span>Home / Genie</span>
        </button>

        <button
          className={activePage === "explore" ? "active" : ""}
          onClick={() => setActivePage("explore")}
        >
          <Compass size={19} />
          <span>Explore Food</span>
        </button>

        <button
          className={activePage === "cart" ? "active" : ""}
          onClick={() => setActivePage("cart")}
        >
          <ShoppingBag size={19} />
          <span>My Cart</span>
        </button>

        <button
          className={activePage === "orders" ? "active" : ""}
          onClick={() => setActivePage("orders")}
        >
          <ClipboardList size={19} />
          <span>My Orders</span>
        </button>

        <button
          className={activePage === "profile" ? "active" : ""}
          onClick={() => setActivePage("profile")}
        >
          <UserRound size={19} />
          <span>My Profile</span>
        </button>
      </nav>

      {/* Recent chats */}
      <div className="recent-chats-section">
        <div className="recent-chats-heading">
          <span>RECENT CHATS</span>
        </div>

        <div className="recent-chats-list">
          {historyLoading ? (
            <p className="recent-chats-empty">
              Loading chats...
            </p>
          ) : conversations.length === 0 ? (
            <p className="recent-chats-empty">
              Your conversations will appear here.
            </p>
          ) : (
            conversations.map(chat => (
              <div
                className="recent-chat-row"
                key={chat.conversation_id}
              >
                {editingConversationId === chat.conversation_id ? (
                  <div className="chat-rename-form">
                    <input
                      value={editingTitle}
                      onChange={e => setEditingTitle(e.target.value)}
                      maxLength={60}
                      autoFocus
                    />

                    <button
                      type="button"
                      onClick={() => saveRenameChat(chat.conversation_id)}
                      title="Save name"
                    >
                      ✓
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingConversationId(null);
                        setEditingTitle("");
                      }}
                      title="Cancel"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      className={`recent-chat-item ${
                        activeConversation === chat.conversation_id
                          ? "active"
                          : ""
                      }`}
                      onClick={() => openConversation(chat.conversation_id)}
                      title={chat.title}
                    >
                      <MessageCircle size={16} />
                      <span>{chat.title}</span>
                    </button>

                    <button
                      type="button"
                      className="chat-menu-trigger"
                      onClick={() =>
                        setOpenChatMenu(
                          openChatMenu === chat.conversation_id
                            ? null
                            : chat.conversation_id
                        )
                      }
                      title="Chat options"
                    >
                      <MoreHorizontal size={18} />
                    </button>

                    {openChatMenu === chat.conversation_id && (
                      <div className="chat-action-menu">
                        <button
                          type="button"
                          onClick={() => startRenameChat(chat)}
                        >
                          <Pencil size={14} />
                          Rename
                        </button>

                        <button
                          type="button"
                          className="delete-chat-action"
                          onClick={() => deleteChat(chat.conversation_id)}
                        >
                          <Trash2 size={14} />
                          Delete
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="sidebar-bottom">
        <div className="sidebar-user">
          <UserRound size={20} />
          <span>{name || "Your Account"}</span>
        </div>

        <button
          className="sidebar-logout"
          onClick={logout}
        >
          <LogOut size={18} />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  );

  // Main dashboard
  return (
    <div className="app-layout">
      {sidebar}

      <div className="app-main">
        {activePage === "explore" ? (
          <ExploreFood
            selectedRestaurant={selectedRestaurant}
            onRestaurantOpened={() => setSelectedRestaurant(null)}
          />
        ) : activePage === "cart" ? (
          <MyCart token={token} onCartUpdate={loadCart} />
        ) : activePage === "orders" ? (
          <MyOrders token={token} />
        ) : activePage === "profile" ? (
          <MyProfile token={token} />
        ) : (
          <main className="app-shell">
            {/* HEADER */}
            <header className="topbar topbar-status-only">
              <div className="top-status">
                <span className="online-dot" />
                Genie is online
              </div>
            </header>

            {/* WELCOME HERO */}
            <section className="welcome">
              <div className="welcome-content">
                <p className="eyebrow">
                  <Sparkles size={14} />
                  YOUR CRAVINGS, DECODED
                </p>

                <h1>
                  What sounds <span>delicious?</span>
                </h1>

                <p>
                  Tell Genie what you're craving. Every choice
                  is checked before it reaches your cart.
                </p>
              </div>

              <div
                className="welcome-image"
                aria-hidden="true"
              >
                <img src="/food/hero.webp" alt="" />
              </div>
            </section>

            {/* MAIN WORKSPACE */}
            <section className="workspace">
              {/* CHAT PANEL */}
              <section className="chat-panel">
                <div className="panel-heading">
                  <div className="heading-icon">
                    <MessageCircle size={20} />
                  </div>

                  <div className="heading-copy">
                    <strong>Chat with Genie</strong>
                    <small>Your food journey starts here</small>
                  </div>

                  <button
                    className="new-chat-button"
                    onClick={startNewChat}
                    title="Start a new chat"
                  >
                    <RotateCcw size={15} />
                    <span>New chat</span>
                  </button>
                </div>

                <div className="chat-messages" role="log">
                  <div className="today-divider">
                    <span>Today</span>
                  </div>

                  {messages.length === 0 && (
                    <div className="empty-chat">
                      <div className="genie-orb">
                        <Sparkles size={27} />
                      </div>

                      <h2>Hey there! I'm Twiggy.</h2>

                      <p>
                        I can discover restaurants, check menus,
                        verify food preferences and build your cart.
                      </p>

                      <div className="suggestions">
                        {[
                          "Find restaurants in Bengaluru",
                          "Show me vegetarian food",
                          "Suggest something under ₹500"
                        ].map(item => (
                          <button
                            key={item}
                            onClick={() => setMessage(item)}
                          >
                            {item}
                            <Plus size={14} />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {messages.map((item, index) => (
                    <div
                      className={`message ${item.role}`}
                      key={item.message_id || index}
                    >
                      <div className="message-avatar">
                        {item.role === "assistant"
                          ? <Sparkles size={15} />
                          : "Y"}
                      </div>

                      <div className="message-content">
                        <span className="message-role">
                          {item.role === "assistant"
                            ? "Genie"
                            : "You"}
                        </span>

                        {(item.role === "user" || !item.restaurants?.length) && (
                          <div className="message-bubble">
                            {item.text}
                          </div>
                        )}

                        {/* User message actions */}
                        {item.role === "user" && (
                          <div className="message-actions">
                            <button
                              type="button"
                              onClick={() => copyMessage(item)}
                              title="Copy message"
                              aria-label="Copy message"
                            >
                              {copiedMessageId === item.message_id
                                ? <Check size={14} />
                                : <Copy size={14} />}

                              <span>
                                {copiedMessageId === item.message_id
                                  ? "Copied"
                                  : "Copy"}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => editMessage(item)}
                              disabled={loading}
                              title="Edit message"
                              aria-label="Edit message"
                            >
                              <Pencil size={14} />
                              <span>Edit</span>
                            </button>
                          </div>
                        )}

                        {/* Restaurant recommendations from Genie */}
                        {item.role === "assistant" &&
                          item.restaurants?.length > 0 && (
                            <div className="recommendation-list">
                              {item.restaurants.map(recommendation => {
                                const restaurant = recommendation.restaurant;

                                if (!restaurant) return null;

                                const restaurantName = decodeHtmlEntities(
                                  restaurant.name
                                );

                                const restaurantCuisine = decodeHtmlEntities(
                                  restaurant.cuisine
                                );

                                const seenDishes = new Set();

                                const uniqueDishes = (
                                  recommendation.matching_dishes || []
                                )
                                  .map(dish => ({
                                    ...dish,
                                    name: decodeHtmlEntities(dish.name)
                                  }))
                                  .filter(dish => {
                                    const normalizedName = dish.name
                                      .trim()
                                      .toLowerCase();

                                    if (seenDishes.has(normalizedName)) {
                                      return false;
                                    }

                                    seenDishes.add(normalizedName);
                                    return true;
                                  })
                                  .slice(0, 3);

                                return (
                                  <button
                                    type="button"
                                    className="recommendation-card"
                                    key={restaurant.id}
                                    onClick={() => openRestaurant(restaurant)}
                                  >
                                    <div className="recommendation-header">
                                      <strong>{restaurantName}</strong>
                                      <span>View menu →</span>
                                    </div>

                                    <p>{restaurantCuisine}</p>

                                    <div className="recommended-dishes">
                                      {uniqueDishes.map(dish => {
                                        const safetyStatus =
                                          dish.safety?.status || "unknown";

                                        const safetyLabel = {
                                          safe: "Safe for profile",
                                          unsafe: "Not suitable",
                                          unknown: "Needs verification"
                                        }[safetyStatus] || "Needs verification";

                                        return (
                                          <div
                                            className="recommended-dish"
                                            key={dish.id}
                                          >
                                            <div className="recommended-dish-info">
                                              <span>{dish.name}</span>

                                              <span
                                                className={`recommendation-safety ${safetyStatus}`}
                                              >
                                                <ShieldCheck size={12} />
                                                {safetyLabel}
                                              </span>
                                            </div>

                                            <strong>₹{dish.price}</strong>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                      </div>
                    </div>
                  ))}

                  {loading && (
                    <div className="typing">
                      <span />
                      <span />
                      <span />
                      Genie is thinking...
                    </div>
                  )}
                </div>

                {error && (
                  <p className="error chat-error">
                    {error}
                  </p>
                )}

                {editingMessageId && (
                  <div className="message-edit-indicator">
                    <span>
                      <Pencil size={14} />
                      Editing your message
                    </span>

                    <button
                      type="button"
                      onClick={cancelMessageEdit}
                      disabled={loading}
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <form
                  className="composer"
                  onSubmit={sendMessage}
                >
                  <input
                    value={message}
                    onChange={e => setMessage(e.target.value)}
                    placeholder={
                      editingMessageId
                        ? "Edit your message..."
                        : "Tell Genie what you're craving..."
                    }
                  />

                  <button
                    type="submit"
                    disabled={loading || !message.trim()}
                    aria-label={
                      editingMessageId
                        ? "Save edited message"
                        : "Send message"
                    }
                  >
                    {editingMessageId
                      ? <Check size={19} />
                      : <Send size={19} />}
                  </button>
                </form>

                <p className="privacy-note">
                  <ShieldCheck size={14} />
                  Your food preferences are checked before cart actions.
                </p>
              </section>

              {/* RIGHT SIDEBAR */}
              <aside className="side-column">
                {/* CART */}
                <section className="side-card cart-card">
                  <div className="side-title">
                    <div className="cart-heading-icon">
                      <ShoppingBag size={18} />
                    </div>

                    <div>
                      <strong>Your cart</strong>
                      <small>Your delicious picks</small>
                    </div>
                  </div>

                  {!cart?.items?.length ? (
                    <div className="empty-cart">
                      <ShoppingBag size={31} />
                      <strong>Your cart is waiting</strong>
                      <p>Ask Genie to add something delicious.</p>
                    </div>
                  ) : (
                    <>
                      <p className="restaurant-label">
                        RESTAURANT
                      </p>

                      <strong className="restaurant-name">
                        {cart.restaurant_id}
                      </strong>

                      <div className="cart-items">
                        {cart.items.map(item => (
                          <div
                            className="cart-item"
                            key={item.dish_id}
                          >
                            <div className="cart-food-image">
                              {item.name?.toLowerCase().includes("naan") ? (
                                <img src="/food/naan.webp" alt="" />
                              ) : item.name?.toLowerCase().includes("paneer") ? (
                                <img src="/food/paneer.webp" alt="" />
                              ) : (
                                <Utensils size={19} />
                              )}
                            </div>

                            <div className="cart-item-info">
                              <strong>{item.name}</strong>
                              <small>Qty: {item.quantity}</small>
                            </div>

                            <span className="cart-item-price">
                              ₹{item.price * item.quantity}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="cart-total">
                        <span>Total</span>
                        <strong>₹{cart.total}</strong>
                      </div>
                    </>
                  )}
                </section>

                {/* SAFEMATCH */}
                <section className="side-card trust-card">
                  <div className="side-title">
                    <div className="safematch-icon">
                      <ShieldCheck size={19} />
                    </div>

                    <div>
                      <strong>SafeMatch</strong>
                      <small>Your food, your preferences</small>
                    </div>
                  </div>

                  <p>
                    Your choices are checked against your dietary
                    preferences and declared allergens.
                  </p>

                  <div className="trust-row">
                    <Leaf size={17} />
                    <span>Diet preference checks</span>
                  </div>

                  <div className="trust-row">
                    <ShieldCheck size={17} />
                    <span>Allergen verification</span>
                  </div>

                  <div className="trust-row">
                    <Clock size={17} />
                    <span>Order confirmation required</span>
                  </div>

                  <p className="safety-note">
                    Missing ingredient information is not treated
                    as proof of safety.
                  </p>
                </section>

                {/* ORDER REVIEW */}
                <section className="side-card order-card">
                  <div className="side-title">
                    <div className="order-icon">
                      <ClipboardCheck size={19} />
                    </div>

                    <div>
                      <strong>Order confirmation</strong>
                      <small>Review before you order</small>
                    </div>
                  </div>

                  <p>
                    Your order details will be reviewed before
                    any order is placed.
                  </p>

                  <div className="order-status">
                    <span className="order-status-dot" />
                    Awaiting order review
                  </div>
                </section>

                <div className="side-footer">
                  POWERED BY GEMINI + MCP
                </div>
              </aside>
            </section>
          </main>
        )}
      </div>
    </div>
  );
}
