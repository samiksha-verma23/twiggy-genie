
import hashlib
import hmac
import secrets
import sqlite3
import json

from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr, Field


router = APIRouter(prefix="/api/auth", tags=["Authentication"])
eval_router = APIRouter(prefix="/api/eval", tags=["Evaluation"])

security = HTTPBearer(auto_error=False)

# Persistent SQLite database: backend/twiggy_auth.db
DB_PATH = Path(__file__).resolve().parents[2] / "twiggy_auth.db"

# Keep these dictionaries for compatibility with mcp_server.py
USERS = {}
SESSIONS = {}


def get_db():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    with get_db() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS users (
                user_id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_salt TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                profile TEXT NOT NULL
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                FOREIGN KEY(user_id) REFERENCES users(user_id)
            )
        """)

        # Restore users
        users = connection.execute(
            "SELECT * FROM users"
        ).fetchall()

        for row in users:
            USERS[row["user_id"]] = {
                "user_id": row["user_id"],
                "name": row["name"],
                "email": row["email"],
                "password_salt": row["password_salt"],
                "password_hash": row["password_hash"],
                "profile": json.loads(row["profile"])
            }

        # Restore login sessions
        sessions = connection.execute(
            "SELECT token, user_id FROM sessions"
        ).fetchall()

        for row in sessions:
            SESSIONS[row["token"]] = row["user_id"]


initialize_database()



class SignupRequest(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=8)



class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class EvalTokenRequest(BaseModel):
    diet: str
    allergens: list[str] = Field(default_factory=list)
    city: str
    budget: float = Field(gt=0)

def hash_password(password: str, salt: bytes | None = None):
    salt = salt or secrets.token_bytes(16)

    hashed = hashlib.scrypt(
        password.encode(),
        salt=salt,
        n=2**14,
        r=8,
        p=1
    )

    return salt.hex(), hashed.hex()


def save_user(user):
    with get_db() as connection:
        connection.execute("""
            INSERT INTO users (
                user_id, name, email,
                password_salt, password_hash, profile
            )
            VALUES (?, ?, ?, ?, ?, ?)
        """, (
            user["user_id"],
            user["name"],
            user["email"],
            user["password_salt"],
            user["password_hash"],
            json.dumps(user["profile"])
        ))


def save_session(token, user_id):
    with get_db() as connection:
        connection.execute("""
            INSERT INTO sessions (token, user_id)
            VALUES (?, ?)
        """, (token, user_id))


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    if not credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")

    user_id = SESSIONS.get(credentials.credentials)

    if not user_id or user_id not in USERS:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    return USERS[user_id]



@router.post("/signup")
def signup(request: SignupRequest):
    email = str(request.email).lower()

    if email in [user["email"] for user in USERS.values()]:
        raise HTTPException(
            status_code=409,
            detail="Email already registered"
        )

    salt, password_hash = hash_password(request.password)
    user_id = str(uuid4())

    user = {
        "user_id": user_id,
        "name": request.name,
        "email": email,
        "password_salt": salt,
        "password_hash": password_hash,
        "profile": {
            "city": None,
            "diet": None,
            "allergens": [],
            "budget": None
        }
    }

    try:
        save_user(user)
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="Email already registered"
        )

    USERS[user_id] = user

    return {
        "message": "Account created successfully",
        "user_id": user_id,
        "name": user["name"],
        "email": user["email"],
        "profile": user["profile"]
    }



@router.post("/login")
def login(request: LoginRequest):
    email = str(request.email).lower()

    user = next(
        (u for u in USERS.values() if u["email"] == email),
        None
    )

    if not user:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    salt = bytes.fromhex(user["password_salt"])
    _, password_hash = hash_password(request.password, salt)

    if not hmac.compare_digest(password_hash, user["password_hash"]):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    token = secrets.token_urlsafe(32)

    save_session(token, user["user_id"])
    SESSIONS[token] = user["user_id"]

    return {
        "access_token": token,
        "token_type": "bearer"
    }


@router.get("/me")
def get_my_profile(user: dict = Depends(get_current_user)):
    return {
        "user_id": user["user_id"],
        "name": user["name"],
        "email": user["email"],
        "profile": user["profile"]
    }


@router.put("/profile")
def update_profile(
    profile: dict,
    user: dict = Depends(get_current_user)
):
    allowed_diets = ["veg", "jain", "eggetarian", "nonveg"]

    if profile.get("diet") not in allowed_diets:
        raise HTTPException(status_code=400, detail="Invalid diet preference")

    if not isinstance(profile.get("allergens", []), list):
        raise HTTPException(status_code=400, detail="Allergens must be a list")

    try:
        budget = float(profile.get("budget", 0))
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="Invalid budget")

    if budget <= 0:
        raise HTTPException(
            status_code=400,
            detail="Budget must be greater than zero"
        )

    user["profile"].update(profile)
    user["profile"]["budget"] = budget

    with get_db() as connection:
        connection.execute(
            "UPDATE users SET profile = ? WHERE user_id = ?",
            (json.dumps(user["profile"]), user["user_id"])
        )

    return {
        "message": "Profile updated successfully",
        "profile": user["profile"]
    }

@eval_router.post("/token")
def create_eval_token(request: EvalTokenRequest):
    allowed_diets = ["veg", "jain", "eggetarian", "nonveg"]

    if request.diet not in allowed_diets:
        raise HTTPException(status_code=400, detail="Invalid diet")

    if not request.city.strip():
        raise HTTPException(status_code=400, detail="City is required")

    user_id = str(uuid4())
    email = f"eval-{user_id}@twiggy.local"

    salt, password_hash = hash_password(secrets.token_urlsafe(32))

    user = {
        "user_id": user_id,
        "name": "Evaluation User",
        "email": email,
        "password_salt": salt,
        "password_hash": password_hash,
        "profile": {
            "city": request.city.strip(),
            "diet": request.diet,
            "allergens": request.allergens,
            "budget": request.budget,
            "address": None
        }
    }

    token = secrets.token_urlsafe(32)

    save_user(user)
    save_session(token, user_id)

    USERS[user_id] = user
    SESSIONS[token] = user_id

    return {"token": token}