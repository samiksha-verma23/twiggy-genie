
# Twiggy Genie — System Architecture

## 1. Overview

Twiggy Genie is an AI-powered food discovery and ordering application built using React, FastAPI, Google Gemini, and the Model Context Protocol (MCP).

It allows users to interact with an AI assistant to discover restaurants, explore dishes, manage a shared cart, and place orders.

## 2. High-Level Architecture

```text
              USER
                |
                v
       REACT FRONTEND (Vite)
                |
                | REST API Requests
                v
          FASTAPI BACKEND
                |
        +-------+--------+
        |       |        |
        v       v        v
   AUTH/Profile Cart   Orders
        |       |        |
        +-------+--------+
                |
                v
          AI CHAT ROUTER
                |
                v
          GEMINI API
                |
                | Tool Selection
                v
          MCP CLIENT
                |
                v
          MCP SERVER
                |
                v
     RESTAURANT & DISH DATA
```

## 3. Technology Components

| Component | Technology | Responsibility |
|---|---|---|
| Frontend | React + Vite | User interface and navigation |
| Backend | FastAPI | API endpoints and application logic |
| AI Model | Google Gemini API | Conversational understanding and recommendations |
| MCP Client | MCP Python SDK | Connects the AI workflow to MCP tools |
| MCP Server | FastMCP | Exposes food discovery and ordering tools |
| Data | Restaurant and dish dataset | Provides available catalogue information |
| Authentication | SQLite | User authentication and session storage |
| Deployment | Vercel + Render | Frontend and backend hosting |

## 4. AI and MCP Workflow

1. The user sends a natural-language request through Genie chat.
2. The React frontend sends the request to the FastAPI chat endpoint.
3. The backend communicates with the Gemini API.
4. Gemini can select relevant MCP tools based on the user's request.
5. The MCP client invokes tools exposed by the MCP server.
6. The MCP server retrieves relevant restaurant, dish, cart, or order information.
7. Tool results are returned to the AI workflow.
8. Gemini generates a response that is delivered to the frontend.

## 5. Food Discovery and Safety

- Restaurant and dish recommendations use the available project dataset.
- Dietary preferences and allergen information support food discovery.
- SafeMatch presents available dietary and ingredient safety information.
- Missing allergen information is not treated as proof that a dish is safe.
- Users should verify critical allergy requirements with restaurants.

## 6. Ordering Workflow

```text
Discover Food
     |
     v
Explore Restaurant & Menu
     |
     v
Check Dish Information
     |
     v
Add Items to Cart
     |
     v
Review Order
     |
     v
Explicit User Confirmation
     |
     v
Place Order
     |
     v
View Order History
```

Order placement requires explicit user confirmation.

## 7. Deployment Architecture

| Layer | Hosting |
|---|---|
| Frontend | Vercel |
| Backend API and MCP Server | Render |
| AI Integration | Google Gemini API |

The frontend communicates with the deployed backend through the configured API base URL.

## 8. Design Principles

- Conversational and accessible food discovery.
- Structured tool-based AI interactions through MCP.
- Dataset-grounded restaurant and dish information.
- Explicit confirmation before order placement.
- Clear handling of unavailable dietary and allergen information.

---

**Project:** Twiggy Genie  
**Challenge:** India AI Open — AI Engineer Build
