import csv
import io
import math
import random
import uuid
from datetime import datetime

from flask import Flask, jsonify, request, send_from_directory

from database import get_db, init_db

app = Flask(__name__, static_folder="static")


# ---------------------------------------------------------------------------
# Методы обнаружения аномалий
# ---------------------------------------------------------------------------

def percentile(sorted_vals: list[float], p: float) -> float:
    if not sorted_vals:
        return 0.0
    if len(sorted_vals) == 1:
        return float(sorted_vals[0])
    k = (len(sorted_vals) - 1) * p
    f = int(math.floor(k))
    c = int(math.ceil(k))
    if f == c:
        return float(sorted_vals[f])
    return float(sorted_vals[f] + (sorted_vals[c] - sorted_vals[f]) * (k - f))


def detect_anomalies_iqr(values: list[float]) -> list[bool]:
    if len(values) < 4:
        return [False] * len(values)
    sorted_vals = sorted(values)
    q1 = percentile(sorted_vals, 0.25)
    q3 = percentile(sorted_vals, 0.75)
    iqr = q3 - q1
    if iqr == 0:
        return [False] * len(values)
    lower = q1 - 1.5 * iqr
    upper = q3 + 1.5 * iqr
    return [v < lower or v > upper for v in values]


def detect_anomalies_zscore(values: list[float], threshold: float = 2.5) -> list[bool]:
    if len(values) < 2:
        return [False] * len(values)
    mean = sum(values) / len(values)
    variance = sum((v - mean) ** 2 for v in values) / len(values)
    std = math.sqrt(variance)
    if std == 0:
        return [False] * len(values)
    return [abs((v - mean) / std) > threshold for v in values]


def detect_anomalies_threshold(values: list[float], lower: float = 0.05, upper: float = 0.25) -> list[bool]:
    return [v < lower or v > upper for v in values]


def apply_detection_method(values: list[float], method: str) -> list[bool]:
    method = (method or "iqr").lower().strip()

    if method == "zscore":
        return detect_anomalies_zscore(values)
    if method == "threshold":
        return detect_anomalies_threshold(values)
    return detect_anomalies_iqr(values)


# ---------------------------------------------------------------------------
# CSV column auto-detection
# ---------------------------------------------------------------------------

TIME_HINTS = {"time", "date", "timestamp", "datetime", "время", "дата", "час"}
VALUE_HINTS = {
    "value", "val", "values", "значение", "показание", "данные", "data",
    "vibration", "vib", "vibration_value", "vibration_level", "вибрация"
}


def pick_columns(columns: list[str]) -> tuple[str, str]:
    time_col = None
    value_col = None
    for col in columns:
        low = col.lower().strip()
        if time_col is None and any(h in low for h in TIME_HINTS):
            time_col = col
        if value_col is None and any(h in low for h in VALUE_HINTS):
            value_col = col
    if time_col is None:
        time_col = columns[0]
    if value_col is None:
        value_col = columns[1] if len(columns) > 1 else columns[0]
    return time_col, value_col


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.route("/")
def index():
    return send_from_directory("static", "index.html")


@app.route("/upload", methods=["POST"])
def upload():
    if "file" not in request.files:
        return jsonify({"error": "Файл не передан"}), 400

    method = request.form.get("method", "iqr").strip().lower()
    if method not in {"iqr", "zscore", "threshold"}:
        method = "iqr"

    f = request.files["file"]
    raw = f.read()

    for enc in ("utf-8-sig", "utf-8", "cp1251", "latin-1"):
        try:
            content = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        return jsonify({"error": "Не удалось определить кодировку файла"}), 400

    sample = content[:4096]
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel

    reader = csv.DictReader(io.StringIO(content), dialect=dialect)
    rows = list(reader)

    if not rows:
        return jsonify({"error": "Файл пустой"}), 400

    columns = list(rows[0].keys())
    if len(columns) < 2:
        return jsonify({"error": "В файле должно быть минимум 2 колонки (время и значение вибрации)"}), 400

    time_col, value_col = pick_columns(columns)

    timestamps, values = [], []
    for row in rows:
        try:
            timestamps.append(str(row[time_col]).strip())
            values.append(float(str(row[value_col]).replace(",", ".")))
        except (ValueError, KeyError, AttributeError, TypeError):
            continue

    if not values:
        return jsonify({"error": "Не удалось прочитать данные из файла"}), 400

    anomalies = apply_detection_method(values, method)
    upload_id = str(uuid.uuid4())
    upload_time = datetime.now().isoformat(timespec="seconds")
    anomaly_count = sum(anomalies)

    with get_db() as conn:
        conn.execute(
            "INSERT INTO uploads (id, filename, upload_time, row_count, anomaly_count) VALUES (?, ?, ?, ?, ?)",
            (upload_id, f.filename, upload_time, len(values), anomaly_count),
        )
        conn.executemany(
            "INSERT INTO measurements (upload_id, timestamp, value, is_anomaly) VALUES (?, ?, ?, ?)",
            [
                (upload_id, ts, v, 1 if a else 0)
                for ts, v, a in zip(timestamps, values, anomalies)
            ],
        )

    return jsonify(
        {
            "upload_id": upload_id,
            "filename": f.filename,
            "upload_time": upload_time,
            "row_count": len(values),
            "anomaly_count": anomaly_count,
            "time_col": time_col,
            "value_col": value_col,
            "method": method,
        }
    )


@app.route("/data/<upload_id>")
def get_data(upload_id: str):
    with get_db() as conn:
        upload = conn.execute(
            "SELECT * FROM uploads WHERE id = ?", (upload_id,)
        ).fetchone()
        if upload is None:
            return jsonify({"error": "Загрузка не найдена"}), 404

        rows = conn.execute(
            "SELECT timestamp, value, is_anomaly FROM measurements WHERE upload_id = ? ORDER BY id",
            (upload_id,),
        ).fetchall()

    return jsonify(
        {
            "upload": dict(upload),
            "measurements": [dict(r) for r in rows],
        }
    )


@app.route("/history")
def history():
    date_from = request.args.get("from", "").strip()
    date_to = request.args.get("to", "").strip()

    query = "SELECT * FROM uploads"
    params = []
    conds = []

    if date_from:
        conds.append("upload_time >= ?")
        params.append(date_from + "T00:00:00")
    if date_to:
        conds.append("upload_time <= ?")
        params.append(date_to + "T23:59:59")

    if conds:
        query += " WHERE " + " AND ".join(conds)
    query += " ORDER BY upload_time DESC"

    with get_db() as conn:
        rows = conn.execute(query, params).fetchall()

    return jsonify([dict(r) for r in rows])


@app.route("/history/clear", methods=["POST"])
def clear_history():
    with get_db() as conn:
        conn.execute("DELETE FROM measurements")
        conn.execute("DELETE FROM uploads")
    return jsonify({"ok": True})


# ---------------------------------------------------------------------------
# Online emulation
# ---------------------------------------------------------------------------

online_state = {
    "tick": 0,
}


def detect_online_anomaly(value: float, method: str, tick: int) -> int:
    method = (method or "iqr").lower().strip()

    if method == "threshold":
        return 1 if value < 0.05 or value > 0.25 else 0

    if method == "zscore":
        center = 0.14 + 0.02 * math.sin(tick / 5)
        return 1 if abs(value - center) > 0.07 else 0

    center = 0.14 + 0.02 * math.sin(tick / 5)
    return 1 if value < center - 0.06 or value > center + 0.06 else 0


@app.route("/online/point")
def online_point():
    online_state["tick"] += 1
    t = online_state["tick"]

    method = request.args.get("method", "iqr").strip().lower()
    if method not in {"iqr", "zscore", "threshold"}:
        method = "iqr"

    base = 0.14 + 0.02 * math.sin(t / 5)
    noise = random.uniform(-0.008, 0.008)
    value = base + noise

    if random.random() < 0.08:
        value += random.choice([-0.09, 0.10, 0.12, -0.07])

    value = max(0.01, round(value, 3))
    is_anomaly = detect_online_anomaly(value, method, t)
    timestamp = datetime.now().isoformat(timespec="seconds")

    return jsonify(
        {
            "timestamp": timestamp,
            "value": value,
            "is_anomaly": is_anomaly,
            "method": method,
        }
    )


@app.route("/online/save", methods=["POST"])
def save_online():
    data = request.get_json(silent=True) or {}
    measurements = data.get("measurements", [])
    method = str(data.get("method", "iqr")).strip().lower()

    if not measurements:
        return jsonify({"error": "Нет данных для сохранения"}), 400

    upload_id = str(uuid.uuid4())
    upload_time = datetime.now().isoformat(timespec="seconds")
    filename = f'online_vibration_session_{method}_{datetime.now().strftime("%Y-%m-%d_%H-%M-%S")}'
    anomaly_count = sum(1 for m in measurements if int(m.get("is_anomaly", 0)) == 1)

    with get_db() as conn:
        conn.execute(
            "INSERT INTO uploads (id, filename, upload_time, row_count, anomaly_count) VALUES (?, ?, ?, ?, ?)",
            (upload_id, filename, upload_time, len(measurements), anomaly_count),
        )
        conn.executemany(
            "INSERT INTO measurements (upload_id, timestamp, value, is_anomaly) VALUES (?, ?, ?, ?)",
            [
                (
                    upload_id,
                    str(m["timestamp"]),
                    float(m["value"]),
                    1 if int(m.get("is_anomaly", 0)) == 1 else 0,
                )
                for m in measurements
            ],
        )

    return jsonify(
        {
            "upload_id": upload_id,
            "filename": filename,
            "upload_time": upload_time,
            "row_count": len(measurements),
            "anomaly_count": anomaly_count,
            "method": method,
        }
    )


if __name__ == "__main__":
    init_db()
    app.run(debug=True, port=5000)
