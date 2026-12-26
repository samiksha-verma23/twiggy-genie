import json
import sqlite3
from pathlib import Path
from uuid import uuid4
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field

from app.routers.auth import get_current_user, DB_PATH
from app.agent import generate_response

router = APIRouter(prefix="/api/chat", tags=["Genie Chat"])

security = HTTPBearer()


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)


class ConversationRequest(BaseModel):
    title: str = Field(default="New Chat", max_length=100)


def initialize_chat_database():
    with sqlite3.connect(DB_PATH) as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS conversations (
                conversation_id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                title TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS chat_messages (
                message_id TEXT PRIMARY KEY,
                conversation_id TEXT NOT NULL,
                user_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY(conversation_id)
                    REFERENCES conversations(conversation_id)
            )
        """)

        columns = [
            row[1]
            for row in connection.execute(
                "PRAGMA table_info(chat_messages)"
            ).fetchall()
        ]

                # Migrate older databases that do not have message_id.
        if "message_id" not in columns:
            connection.execute("""
                ALTER TABLE chat_messages
                ADD COLUMN message_id TEXT
            """)

        # Assign IDs to older messages with missing IDs.
        rows = connection.execute("""
            SELECT rowid
            FROM chat_messages
            WHERE message_id IS NULL OR message_id = ''
        """).fetchall()

        for row in rows:
            connection.execute("""
                UPDATE chat_messages
                SET message_id = ?
                WHERE rowid = ?
            """, (str(uuid4()), row[0]))

        if "restaurants" not in columns:
            connection.execute("""
                ALTER TABLE chat_messages
                ADD COLUMN restaurants TEXT NOT NULL DEFAULT '[]'
            """)


initialize_chat_database()


def save_message(conversation_id, user_id, role, content, restaurants=None):
    now = datetime.now(timezone.utc).isoformat()

    with sqlite3.connect(DB_PATH) as connection:
        connection.execute("""
            INSERT INTO chat_messages
            (message_id, conversation_id, user_id, role, content, created_at, restaurants)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (
            str(uuid4()),
            conversation_id,
            user_id,
            role,
            content,
            now,
            json.dumps(restaurants or [])
        ))

        connection.execute("""
            UPDATE conversations
            SET updated_at = ?
            WHERE conversation_id = ? AND user_id = ?
        """, (now, conversation_id, user_id))

@router.patch("/conversations/{conversation_id}/messages/{message_id}")
async def edit_chat_message(
    conversation_id: str,
    message_id: str,
    request: ChatRequest,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    user: dict = Depends(get_current_user)
):
    with sqlite3.connect(DB_PATH) as connection:
        connection.row_factory = sqlite3.Row

        conversation = connection.execute("""
            SELECT conversation_id
            FROM conversations
            WHERE conversation_id = ? AND user_id = ?
        """, (conversation_id, user["user_id"])).fetchone()

        if not conversation:
            raise HTTPException(
                status_code=404,
                detail="Conversation not found"
            )

        original = connection.execute("""
            SELECT rowid, role
            FROM chat_messages
            WHERE message_id = ?
            AND conversation_id = ?
            AND user_id = ?
        """, (
            message_id,
            conversation_id,
            user["user_id"]
        )).fetchone()

        if not original:
            raise HTTPException(
                status_code=404,
                detail="Message not found"
            )

        if original["role"] != "user":
            raise HTTPException(
                status_code=400,
                detail="Only your own messages can be edited"
            )

        original_rowid = original["rowid"]

    try:
        reply = await generate_response(
            request.message,
            user=user,
            token=credentials.credentials
        )

        if isinstance(reply, dict):
            assistant_text = reply.get("reply", "How can I help you?")
            restaurants = reply.get("restaurants", [])
        else:
            assistant_text = reply
            restaurants = []

        now = datetime.now(timezone.utc).isoformat()

        with sqlite3.connect(DB_PATH) as connection:
            connection.execute("""
                UPDATE chat_messages
                SET content = ?
                WHERE message_id = ?
                AND conversation_id = ?
                AND user_id = ?
            """, (
                request.message,
                message_id,
                conversation_id,
                user["user_id"]
            ))

            # Remove outdated assistant replies and later turns.
            connection.execute("""
                DELETE FROM chat_messages
                WHERE conversation_id = ?
                AND user_id = ?
                AND rowid > ?
            """, (
                conversation_id,
                user["user_id"],
                original_rowid
            ))

            # Save the newly generated reply.
            connection.execute("""
                INSERT INTO chat_messages
                (message_id, conversation_id, user_id,
                 role, content, created_at, restaurants)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                str(uuid4()),
                conversation_id,
                user["user_id"],
                "assistant",
                assistant_text,
                now,
                json.dumps(restaurants or [])
            ))

            connection.execute("""
                UPDATE conversations
                SET updated_at = ?
                WHERE conversation_id = ? AND user_id = ?
            """, (
                now,
                conversation_id,
                user["user_id"]
            ))

        return {
            "reply": assistant_text,
            "restaurants": restaurants,
            "conversation_id": conversation_id
        }

    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))

@router.post("/conversations")
def create_conversation(
    request: ConversationRequest,
    user: dict = Depends(get_current_user)
):
    conversation_id = str(uuid4())
    now = datetime.now(timezone.utc).isoformat()

    with sqlite3.connect(DB_PATH) as connection:
        connection.execute("""
            INSERT INTO conversations
            (conversation_id, user_id, title, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?)
        """, (
            conversation_id,
            user["user_id"],
            request.title,
            now,
            now
        ))

    return {
        "conversation_id": conversation_id,
        "title": request.title
    }



@router.get("/conversations")
def get_conversations(user: dict = Depends(get_current_user)):
    with sqlite3.connect(DB_PATH) as connection:
        connection.row_factory = sqlite3.Row

        rows = connection.execute("""
            SELECT conversation_id, title, created_at, updated_at
            FROM conversations
            WHERE user_id = ?
            ORDER BY updated_at DESC
        """, (user["user_id"],)).fetchall()

    return {"conversations": [dict(row) for row in rows]}


@router.get("/conversations/{conversation_id}")
def get_conversation(
    conversation_id: str,
    user: dict = Depends(get_current_user)
):
    with sqlite3.connect(DB_PATH) as connection:
        connection.row_factory = sqlite3.Row

        conversation = connection.execute("""
            SELECT * FROM conversations
            WHERE conversation_id = ? AND user_id = ?
        """, (conversation_id, user["user_id"])).fetchone()

        if not conversation:
            raise HTTPException(
                status_code=404,
                detail="Conversation not found"
            )

        # Repair messages with missing IDs
        old_messages = connection.execute("""
            SELECT rowid
            FROM chat_messages
            WHERE conversation_id = ? AND user_id = ?
            AND (message_id IS NULL OR message_id = '')
        """, (conversation_id, user["user_id"])).fetchall()

        for row in old_messages:
            connection.execute("""
                UPDATE chat_messages
                SET message_id = ?
                WHERE rowid = ?
            """, (str(uuid4()), row["rowid"]))

        connection.commit()

        messages = connection.execute("""
            SELECT message_id, role, content, created_at, restaurants
            FROM chat_messages
            WHERE conversation_id = ? AND user_id = ?
            ORDER BY rowid ASC
        """, (conversation_id, user["user_id"])).fetchall()

    result_messages = []

    for row in messages:
        try:
            restaurants = json.loads(row["restaurants"] or "[]")
            if not isinstance(restaurants, list):
                restaurants = []
        except (json.JSONDecodeError, TypeError):
            restaurants = []

        result_messages.append({
            "message_id": row["message_id"],
            "role": row["role"],
            "text": row["content"],
            "restaurants": restaurants,
            "created_at": row["created_at"]
        })

    return {
        "conversation": dict(conversation),
        "messages": result_messages
    }


@router.get("/debug/conversation/{conversation_id}")
def debug_conversation(
    conversation_id: str,
    user: dict = Depends(get_current_user)
):
    try:
        with sqlite3.connect(DB_PATH) as connection:
            connection.row_factory = sqlite3.Row

            rows = connection.execute("""
                SELECT *
                FROM chat_messages
                WHERE conversation_id = ? AND user_id = ?
            """, (conversation_id, user["user_id"])).fetchall()

            return {
                "count": len(rows),
                "messages": [dict(row) for row in rows]
            }

    except Exception as error:
        return {"debug_error": repr(error)}


@router.delete("/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: str,
    user: dict = Depends(get_current_user)
):
    with sqlite3.connect(DB_PATH) as connection:
        connection.execute("""
            DELETE FROM chat_messages
            WHERE conversation_id = ? AND user_id = ?
        """, (conversation_id, user["user_id"]))

        cursor = connection.execute("""
            DELETE FROM conversations
            WHERE conversation_id = ? AND user_id = ?
        """, (conversation_id, user["user_id"]))

        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Conversation not found")

    return {"message": "Conversation deleted"}

@router.patch("/conversations/{conversation_id}")
def rename_conversation(
    conversation_id: str,
    title: str,
    user: dict = Depends(get_current_user)
):
    title = title.strip()

    if not title:
        raise HTTPException(
            status_code=400,
            detail="Chat title cannot be empty"
        )

    if len(title) > 60:
        raise HTTPException(
            status_code=400,
            detail="Chat title must be under 60 characters"
        )

    with sqlite3.connect(DB_PATH) as connection:
        cursor = connection.execute("""
            UPDATE conversations
            SET title = ?
            WHERE conversation_id = ? AND user_id = ?
        """, (title, conversation_id, user["user_id"]))

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Conversation not found"
            )

    return {
        "message": "Conversation renamed",
        "title": title
    }

@router.post("/")
async def chat(
    request: ChatRequest,
    conversation_id: str,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    user: dict = Depends(get_current_user)
):
    with sqlite3.connect(DB_PATH) as connection:
        conversation = connection.execute("""
            SELECT conversation_id
            FROM conversations
            WHERE conversation_id = ? AND user_id = ?
        """, (conversation_id, user["user_id"])).fetchone()

        if not conversation:
            raise HTTPException(status_code=404, detail="Conversation not found")

    try:
        reply = await generate_response(
            request.message,
            user=user,
            token=credentials.credentials
        )

        if isinstance(reply, dict):
            assistant_text = reply.get("reply", "How can I help you?")
            restaurants = reply.get("restaurants", [])
        else:
            assistant_text = reply
            restaurants = []

        save_message(
            conversation_id, user["user_id"], "user", request.message
        )

        save_message(
            conversation_id, user["user_id"], "assistant", assistant_text,restaurants=restaurants
        )

        # Set conversation title from its first message.
        with sqlite3.connect(DB_PATH) as connection:
            connection.execute("""
                UPDATE conversations
                SET title = ?
                WHERE conversation_id = ?
                AND user_id = ?
                AND title = 'New Chat'
            """, (
                request.message[:45],
                conversation_id,
                user["user_id"]
            ))

        return {
            "reply": assistant_text,
            "restaurants": restaurants,
            "user": user["name"],
            "conversation_id": conversation_id
        }

    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))
