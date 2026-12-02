export const PYTHON_SQLITE_SERVER_CODE = `"""
DENTRA Dental Lab — Standalone Python (Flask + SQLite3) Server
Run locally behind Cloudflare Tunnel (cloudflared tunnel --url http://localhost:5050)
"""
import hmac
import json
import os
import sqlite3
from datetime import datetime, timezone
from flask import Flask, jsonify, request

app = Flask(__name__)
DB_PATH = os.environ.get("DENTRA_DB_PATH", "dentra_lab.db")
API_KEY = os.environ.get("DENTRA_API_KEY", "").strip()

STAGE_NEW = "طلب جديد من العيادة - بانتظار المراجعة/السكان"


@app.after_request
def add_cors_headers(response):
    origin = request.headers.get("Origin", "*")
    response.headers["Access-Control-Allow-Origin"] = origin
    response.headers["Vary"] = "Origin"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PATCH, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, X-API-Key, Authorization"
    return response


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with get_db() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS lab_orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                serial TEXT UNIQUE NOT NULL,
                clinic_name TEXT NOT NULL,
                patient_name TEXT NOT NULL,
                teeth_chart TEXT NOT NULL,
                bridge_mode INTEGER NOT NULL DEFAULT 0,
                protocol TEXT NOT NULL,
                material TEXT NOT NULL,
                shade TEXT NOT NULL,
                pmma_required INTEGER NOT NULL DEFAULT 0,
                model_required INTEGER NOT NULL DEFAULT 0,
                review_design_before_execution INTEGER NOT NULL DEFAULT 1,
                delivery_date TEXT NOT NULL,
                notes TEXT DEFAULT '',
                stage TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )


def verify_key():
    if not API_KEY:
        return True
    provided = request.headers.get("X-API-Key", "").strip()
    if not provided:
        auth = request.headers.get("Authorization", "")
        if auth.lower().startswith("bearer "):
            provided = auth[7:].strip()
    return bool(provided) and hmac.compare_digest(provided, API_KEY)


@app.route("/api/clinic-order", methods=["POST"])
def receive_clinic_order():
    if not verify_key():
        return jsonify({"ok": False, "error": "Invalid API Key"}), 401

    data = request.get_json(silent=True) or {}
    patient_name = str(data.get("patient_name", "")).strip()
    teeth_chart = data.get("teeth_chart", [])
    if not patient_name or not isinstance(teeth_chart, list) or len(teeth_chart) == 0:
        return jsonify({"ok": False, "error": "patient_name and teeth_chart required"}), 400

    clinic_name = str(data.get("clinic_name") or "عيادة د. أحمد قمر").strip()
    created_at = datetime.now(timezone.utc).isoformat()

    with get_db() as conn:
        row = conn.execute("SELECT MAX(id) AS max_id FROM lab_orders").fetchone()
        next_num = (row["max_id"] or 0) + 1
        serial = f"#DNT-{next_num:03d}"

        conn.execute(
            """
            INSERT INTO lab_orders (
                serial, clinic_name, patient_name, teeth_chart, bridge_mode,
                protocol, material, shade, pmma_required, model_required,
                review_design_before_execution, delivery_date, notes, stage, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                serial,
                clinic_name,
                patient_name,
                json.dumps(teeth_chart),
                1 if data.get("bridge_mode") else 0,
                str(data.get("protocol", "Verti-Prep / BOPT")),
                str(data.get("material", "Zircon")),
                str(data.get("shade", "2M2")),
                1 if data.get("pmma_required") else 0,
                1 if data.get("model_required") else 0,
                1 if data.get("review_design_before_execution", True) else 0,
                str(data.get("delivery_date", "")),
                str(data.get("notes", "")),
                STAGE_NEW,
                created_at,
            ),
        )

    return jsonify({"ok": True, "serial": serial, "stage": STAGE_NEW}), 201


if __name__ == "__main__":
    init_db()
    app.run(host="0.0.0.0", port=5050)
`;
