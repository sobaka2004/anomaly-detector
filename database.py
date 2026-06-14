import sqlite3

DB_PATH = "data.db"


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS uploads (
                id            TEXT PRIMARY KEY,
                filename      TEXT NOT NULL,
                upload_time   TEXT NOT NULL,
                row_count     INTEGER NOT NULL DEFAULT 0,
                anomaly_count INTEGER NOT NULL DEFAULT 0
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS measurements (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                upload_id   TEXT    NOT NULL,
                timestamp   TEXT    NOT NULL,
                value       REAL    NOT NULL,
                is_anomaly  INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (upload_id) REFERENCES uploads(id) ON DELETE CASCADE
            )
        """)
        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_measurements_upload
            ON measurements(upload_id)
        """)