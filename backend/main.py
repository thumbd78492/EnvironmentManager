import json
from pathlib import Path
from typing import List, Dict

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# --- Pydantic Models ---
class ServerConfig(BaseModel):
    url: str
    name: str

class ServerListResponse(BaseModel):
    message: str
    messageId: str
    servers: List[ServerConfig]

# --- Config --- 
CONFIG_FILE = Path("servers.json")
# Update default to new structure
DEFAULT_SERVERS = [{"url": "http://localhost:8000", "name": "Default Mock Server"}]

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def on_startup():
    if not CONFIG_FILE.exists():
        CONFIG_FILE.write_text(json.dumps(DEFAULT_SERVERS, indent=4))

@app.get("/api/servers", response_model=ServerListResponse)
def get_servers():
    """Reads the list of server objects from the JSON file."""
    if not CONFIG_FILE.exists():
        return JSONResponse(
            status_code=404,
            content={"message": "Configuration file not found.", "messageId": "E0018", "servers": []}
        )
    
    server_list = json.loads(CONFIG_FILE.read_text())
    
    if not server_list:
        return JSONResponse(
            status_code=404,
            content={"message": "Not found any server.", "messageId": "E0017", "servers": []}
        )

    return {"message": "NORMAL END.", "messageId": "0000000I", "servers": server_list}

@app.post("/api/servers")
async def save_servers(request: Request):
    """Receives a list of server objects and saves it."""
    server_configs = await request.json()
    # Basic validation
    if isinstance(server_configs, list) and all('url' in s and 'name' in s for s in server_configs):
        CONFIG_FILE.write_text(json.dumps(server_configs, indent=4))
        return {"message": "Configuration saved successfully."}
    return JSONResponse(status_code=400, content={"message": "Invalid data format."})

if __name__ == "__main__":
    print("Starting personal backend server on http://localhost:8080")
    uvicorn.run(app, host="0.0.0.0", port=8080)