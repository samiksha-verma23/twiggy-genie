
from fastapi import FastAPI
from app.mcp_server import mcp
from contextlib import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from app.routers.orders import router as orders_router
from app.routers.health import router as health_router
from app.routers.cart import router as cart_router
from app.routers.catalogue import router as catalogue_router
from app.routers.auth import router as auth_router, eval_router
from app.routers.chat import router as chat_router
import os
@asynccontextmanager
async def lifespan(app: FastAPI):
    async with mcp.session_manager.run():
        yield
app = FastAPI(
    title="Twiggy Genie",
    description="Cravings understood. Choices verified.",
    version="1.0.0",
    lifespan=lifespan
)


frontend_url = os.getenv("FRONTEND_URL", "")

allowed_origins = ["http://localhost:5173"]

if frontend_url:
    allowed_origins.append(frontend_url.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(catalogue_router)
app.include_router(cart_router)
app.include_router(orders_router)
app.include_router(auth_router)
app.include_router(eval_router)
app.include_router(chat_router)
app.mount("/", mcp.streamable_http_app())


@app.get("/")
def home():
    return {
        "message": "Welcome to Twiggy Genie!",
        "status": "running"
    }


