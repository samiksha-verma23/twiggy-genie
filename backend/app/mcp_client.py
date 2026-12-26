import json
import httpx
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

from app.config import MCP_SERVER_URL


async def call_mcp_tool(
    tool_name: str,
    arguments: dict,
    token: str
):
    headers = {
        "Authorization": f"Bearer {token}"
    }

    async with httpx.AsyncClient(headers=headers) as client:
        async with streamable_http_client(
            MCP_SERVER_URL,
            http_client=client
        ) as (read_stream, write_stream, _):

            async with ClientSession(
                read_stream,
                write_stream
            ) as session:

                await session.initialize()

                result = await session.call_tool(
                    tool_name,
                    arguments=arguments
                )

                if result.structuredContent is not None:
                    return result.structuredContent

            
                text_content = [
                        item.text
                        for item in result.content
                        if hasattr(item, "text")
                ]
                if len(text_content) == 1:
                    try:
                        return json.loads(text_content[0])
                    except json.JSONDecodeError:
                        pass
                return{
                    "content": text_content,
                    "is_error":result.isError
                }


async def get_mcp_tools(token: str):
    headers = {
        "Authorization": f"Bearer {token}"
    }

    async with httpx.AsyncClient(headers=headers) as client:
        async with streamable_http_client(
            MCP_SERVER_URL,
            http_client=client
        ) as (read_stream, write_stream, _):

            async with ClientSession(
                read_stream,
                write_stream
            ) as session:

                await session.initialize()
                result = await session.list_tools()

                return result.tools
