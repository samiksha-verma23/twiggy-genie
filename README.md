
# Twiggy Genie 🍽️

**Your AI-powered food discovery and ordering assistant.**

Twiggy Genie helps users discover food, explore restaurant menus, check dietary preferences, manage their cart, and place orders through a conversational AI experience.

## 🌐 Live Demo

- **Frontend:** https://twiggy-genie-liard-alpha.vercel.app
- **Backend API:** https://twiggy-genie-backend-5rfw.onrender.com
- **API Documentation:** https://twiggy-genie-backend-5rfw.onrender.com/docs

## ✨ Features

- **AI Food Discovery:** Get personalized food and restaurant recommendations using natural language.
- **Restaurant Exploration:** Browse restaurants, menus, and available dishes.
- **Dietary Preferences:** Manage dietary preferences and allergen information.
- **SafeMatch:** View available dish safety and dietary information.
- **Shared Cart:** Add, update, and remove dishes from your cart.
- **Order Management:** Preview orders, explicitly confirm checkout, and view order history.
- **MCP Integration:** Connect AI capabilities with backend food discovery and ordering tools.

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| Backend | Python, FastAPI |
| AI | Google Gemini API |
| AI Tool Integration | Model Context Protocol (MCP), FastMCP |
| Data | Project restaurant and dish dataset, SQLite authentication |
| Deployment | Vercel, Render |

## 🏗️ Architecture

The application uses a React frontend connected to a FastAPI backend.

The backend integrates Gemini with MCP tools to support restaurant discovery and food-ordering workflows. Restaurant and dish information is retrieved from the project's dataset.

The frontend communicates with backend APIs for authentication, profiles, restaurants, menus, cart management, and orders.

## 🚀 Run Locally

### Prerequisites
- Python 3
- Node.js and npm
- Google Gemini API key

### 1. Clone the repository

```bash
git clone https://github.com/samiksha-verma23/twiggy-genie.git
cd twiggy-genie
```

### 2. Set up the backend

```bash
python -m venv .venv
```

Activate the virtual environment and install dependencies:

```bash
pip install -r backend/requirements.txt
```

### 3. Configure environment variables

Configure the Gemini API key for the backend using your local environment configuration.

For the frontend, create `frontend/.env`:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Never commit API keys or other secrets.

### 4. Install frontend dependencies

```bash
cd frontend
npm install
```

### 5. Start the application

```bash
npm run dev:all
```

The frontend and backend will start using the project's development script.

## 🔐 Food Safety

Twiggy Genie provides dietary and allergen information based on available project data. Missing or unavailable allergen information should not be interpreted as confirmation that a dish is safe. Users should verify critical allergy requirements with the restaurant.

## 🧪 Evaluation Results

Twiggy Genie includes a local safety evaluation script covering natural-language allergy detection and food safety guardrails.

| Test Category | Passed | Failed |
|---|---:|---:|
| Allergy phrase detection | 25 | 0 |
| Profile allergen merging | 1 | 0 |
| Dish safety guardrails | 4 | 0 |
| **Total** | **30** | **0** |

**Evaluation status:** 30/30 local checks passed.

The tests cover:
- Detecting allergens from natural-language messages.
- Combining saved profile allergens with conversational allergens.
- Blocking dishes containing declared allergens.
- Treating missing allergen information as unknown rather than safe.

Run the evaluation locally:

```bash
cd backend
python evaluation.py
```
## Official Intent Evaluation

Evaluated the first 25 scenarios from the official `data/intents.json`
using the real Gemini agent and MCP integration.

| Metric | Result |
|---|---:|
| Scenarios requested | 25 |
| Scenarios completed | 25 |
| Runtime errors | 0 |
| Passed | 19 |
| Failed | 1 |
| Unverified | 5 |
| Average latency | 5.698 seconds |
| Average MCP tool calls | 0.04 |
| Gemini API cost | Not measured |

The failed scenario involved ordering 10 Paneer Biryanis in Pune.
The requested dish was not available in the verified Pune restaurant
menus. Unverified results indicate that the evaluator could not
reliably determine the expected behavior from the response.

These results represent intent evaluation, not successful order
placements or full validation of every MCP tool.

**Note:** These are local guardrail checks, not end-to-end evaluation of the 40 sample intents.

## 🎯 Project Objective

To demonstrate how conversational AI and the Model Context Protocol can make food discovery and ordering more accessible through natural language interactions.

---

**Built for the India AI Open Challenge — AI Engineer Build.**
