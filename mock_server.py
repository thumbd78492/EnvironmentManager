import asyncio
import argparse
import json
from pathlib import Path
from typing import Dict, Any, List

import uvicorn
from fastapi import FastAPI, Request, HTTPException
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

class CreateServerRequest(BaseModel):
    serverPackage: str

# --- State Management ---
class ServerState(str, Enum):
    SHUTDOWN = "SHUTDOWN"
    CREATING = "CREATING"
    RUNNING = "RUNNING"
    CLOSING = "CLOSING"
    ROLLING_BACK = "ROLLING_BACK"

server_db: Dict[str, Any] = {
    "state": ServerState.SHUTDOWN,
    "status_details": {},
    "connection_details": {}
}

# ... (State definition functions remain the same) ...
def get_shutdown_status():
    return {
        "HasServer": {
            "status": "DEAD",
            "subsystem": {
                "MM": {"status": "DEAD", "subsystem": {}},
                "T01": {"status": "DEAD", "subsystem": {}},
                "BS": {"status": "DEAD", "subsystem": {}},
            }
        },
        "MMDB": {"status": "DEAD", "subsystem": {}}
    }

def get_shutdown_connection():
    return {
        "HasServer": {
            "MM": {"status": "DEAD", "IP": None, "port": None, "serverName": None},
            "T01": {"status": "DEAD", "IP": None, "port": None, "serverName": None},
            "BS": {"status": "DEAD", "IP": None, "port": None, "serverName": None},
        },
        "MMDB": {"status": "DEAD", "IP": None, "port": None, "databaseName": None}
    }

def get_creating_status():
    return {
        "HasServer": {
            "status": "DEAD",
            "subsystem": {
                "MM": {"status": "DEAD", "subsystem": {}},
                "T01": {"status": "DEAD", "subsystem": {}},
                "BS": {"status": "ALIVE", "subsystem": {}},
            }
        },
        "MMDB": {"status": "CREATING", "subsystem": {}}
    }
    
def get_creating_connection():
    return {
        "HasServer": {
            "MM": {"status": "DEAD", "IP": None, "port": None, "serverName": None},
            "T01": {"status": "DEAD", "IP": None, "port": None, "serverName": None},
            "BS": {"status": "ALIVE", "IP": "127.0.0.1", "port": 20596, "serverName": "BSServer"},
        },
        "MMDB": {"status": "CREATING", "IP": None, "port": None, "databaseName": None}
    }

def get_running_status():
    return {
        "HasServer": {
            "status": "ALIVE",
            "subsystem": {
                "MM": {"status": "ALIVE", "subsystem": {}},
                "T01": {"status": "ALIVE", "subsystem": {}},
                "BS": {"status": "ALIVE", "subsystem": {}},
            }
        },
        "MMDB": {"status": "ALIVE", "subsystem": {}}
    }

def get_running_connection():
    return {
        "HasServer": {
            "MM": {"status": "ALIVE", "IP": "127.0.0.1", "port": 20594, "serverName": "MMServer"},
            "T01": {"status": "ALIVE", "IP": "127.0.0.1", "port": 20595, "serverName": "T01Server"},
            "BS": {"status": "ALIVE", "IP": "127.0.0.1", "port": 20596, "serverName": "BSServer"},
        },
        "MMDB": {"status": "ALIVE", "IP": "127.0.0.1", "port": 5432, "databaseName": "mmdb"}
    }

def set_initial_state():
    server_db["state"] = ServerState.SHUTDOWN
    server_db["status_details"] = get_shutdown_status()
    server_db["connection_details"] = get_shutdown_connection()

async def simulate_creation_process():
    print("Starting background creation process...")
    server_db["state"] = ServerState.CREATING
    server_db["status_details"] = get_creating_status()
    server_db["connection_details"] = get_creating_connection()
    await asyncio.sleep(15)
    server_db["state"] = ServerState.RUNNING
    server_db["status_details"] = get_running_status()
    server_db["connection_details"] = get_running_connection()
    print("Background creation process finished. Server is now RUNNING.")

async def simulate_rollback_process():
    print("Starting background rollback process...")
    server_db["state"] = ServerState.ROLLING_BACK
    await asyncio.sleep(5)
    set_initial_state()
    print("Background rollback process finished. Server is now SHUTDOWN.")

# --- Config File --- 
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

# --- Existing Mock API Endpoints ---
@app.get("/list")
def get_list():
    return {
        "message": "Normal end.",
        "messageId": "0000000I",
        "serverPackage": {
            "latest": {
                "MM": "latest",
                "T01": "latest",
                "BS": "latest",
                "MMDB": "Golden"
            },
            "v1.0": {
                "MM": "v1.0",
                "T01": "v1.0",
                "BS": "v1.0",
                "MMDB": "Golden"
            },
            "v1.1": {
                "MM": "v1.1",
                "T01": "v1.1",
                "BS": "v1.1",
                "MMDB": "Golden"
            }
        }
    }

@app.get("/list/{package_name}")
def get_list_package(package_name: str):
    all_packages = get_list()["serverPackage"]
    if package_name in all_packages:
        return {
            "message": "Normal end.",
            "messageId": "0000000I",
            "serverPackage": all_packages[package_name]
        }
    raise HTTPException(status_code=404, detail="Package not found")

@app.post("/create")
def create_server(request: CreateServerRequest, background_tasks: BackgroundTasks):
    if server_db["state"] != ServerState.SHUTDOWN:
        raise HTTPException(status_code=400, detail=f"Cannot create server when in {server_db['state']} state.")
    
    # Here you could use request.serverPackage to influence the creation process
    print(f"Creating server with package: {request.serverPackage}")

    background_tasks.add_task(simulate_creation_process)
    return {
        "message": f"The container is start creating with package {request.serverPackage}.",
        "messageId": "0000000I"
    }

@app.post("/rollback")
def rollback_server(background_tasks: BackgroundTasks):
    if server_db["state"] != ServerState.RUNNING:
        raise HTTPException(status_code=400, detail=f"Cannot rollback server when in {server_db['state']} state.")
        
    background_tasks.add_task(simulate_rollback_process)
    return {"message": "Normal end.", "messageId": "0000000I"}

@app.get("/status")
def get_status():
    return {
        "message": "Normal end.",
        "messageId": "0000000I",
        "serverStatus": server_db["status_details"]
    }

@app.get("/connection")
def get_connection():
    return {
        "message": "Normal end.",
        "messageId": "0000000I",
        "connectionInfo": server_db["connection_details"]
    }

@app.delete("/close")
def close_server():
    print("Closing server...")
    set_initial_state()
    return {"message": "Normal end.", "messageId": "0000000I"}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run the mock API server.")
    parser.add_argument("--port", type=int, default=8000, help="Port to run the server on.")
    args = parser.parse_args()

    print(f"Starting server on port {args.port}")
    uvicorn.run(app, host="0.0.0.0", port=args.port)