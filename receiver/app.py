"""Taviso warehouse reports. Python 3.9+, standard library."""
import csv
import hashlib
import hmac
import json
import os
import re
import sqlite3
import sys
import time
from collections import defaultdict
from contextlib import closing
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOOKS = {p.parent.name: json.loads(p.read_text(encoding="utf8"))["hooks"]
         for p in (ROOT / "plugins").glob("*/taviso-plugin.json")}
LIMIT = 4 * 1024 * 1024


def number(value):
    n = Decimal(str(value))
    if not n.is_finite() or abs(n) > 10**24:
        raise ValueError("invalid quantity")
    return n


def transform(plugin, event, data):
    if plugin == "daily-operations":
        incoming, outgoing = number(data["inboundQty"]), number(data["outboundQty"])
        return [{"日期": data["date"], "商品数": data["productCount"], "库存数量": data["totalOnHand"],
                 "库存金额": data["inventoryValue"], "入库": incoming, "出库": outgoing,
                 "净变动": incoming - outgoing, "低库存品种数": len(data["lowStock"])}]
    if plugin == "count-followup":
        return [{"盘点单": data["orderNo"], "单据ID": data["orderId"], "任务": "核对原单差异及凭证"}]
    items = data["items"]
    if plugin == "reorder-planner":
        rows = []
        for i in items:
            gap = number(i["threshold"]) - number(i["onHand"])
            if gap > 0:
                rows.append({"商品编码": i["code"], "名称": i["name"], "现存": i["onHand"],
                             "阈值": i["threshold"], "建议补货": gap})
        return sorted(rows, key=lambda r: -r["建议补货"])
    base = {"单号": data["orderNo"], "仓库": data["warehouse"]}
    if plugin == "receipt-cost-check":
        return [dict(base, 商品编码=i["商品编码"], 批次=i.get("批次号"), 数量=i["数量"],
                     成本=i.get("成本价"), 任务="核对成本")
                for i in items if number(i.get("成本价") or 0) <= 0]
    if plugin == "department-issues":
        totals = defaultdict(lambda: [Decimal(0), Decimal(0)])
        for i in items:
            pair = totals[(i.get("使用部门") or "未登记", i["商品编码"])]
            pair[0] += number(i.get("领用数量", i["数量"]))
            pair[1] += (number(i["金额"]) if i.get("金额") is not None
                        else number(i["数量"]) * number(i["单价"]))
        return [dict(base, 部门=dept, 商品编码=code, 领用量=q, 金额=a)
                for (dept, code), (q, a) in totals.items()]
    if plugin == "movement-register":
        inbound = event == "stock_in.posted"
        return [dict(base, 商品编码=i["商品编码"], 方向="入库" if inbound else "出库",
                     变动量=number(i["数量"]) * (1 if inbound else -1)) for i in items]
    raise ValueError("unsupported plugin")


def connect():
    db = sqlite3.connect(os.getenv("TAVISO_DB", "warehouse.sqlite3"))
    db.execute("""CREATE TABLE IF NOT EXISTS reports (
        plugin TEXT, event_id TEXT, occurred TEXT, result TEXT,
        PRIMARY KEY(plugin,event_id))""")
    return db


def receive(raw, timestamp, signature, secrets):
    if not timestamp.isdigit() or abs(time.time()*1000 - int(timestamp)) > 300000:
        raise PermissionError
    message = json.loads(raw)
    plugin = message["plugin"]
    secret = secrets.get(plugin)
    if not secret or plugin not in HOOKS:
        raise PermissionError
    digest = hmac.new(secret.encode(), timestamp.encode()+b"."+raw, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(digest, signature) or message["event"] not in HOOKS[plugin]:
        raise PermissionError
    if not message["eventId"]:
        raise ValueError
    if message["data"].get("test") is True:
        return "test"
    rows = transform(plugin, message["event"], message["data"])
    with closing(connect()) as db, db:
        cursor = db.execute("INSERT OR IGNORE INTO reports VALUES(?,?,?,?)",
                            (plugin, message["eventId"], message["at"],
                             json.dumps(rows, ensure_ascii=False, default=str)))
        return "saved" if cursor.rowcount else "duplicate"


def application(env, respond):
    status, result = "400 Bad Request", "invalid"
    try:
        size = int(env.get("CONTENT_LENGTH") or 0)
        if env["REQUEST_METHOD"] != "POST" or env["PATH_INFO"] != "/events":
            status = "404 Not Found"
        elif size > LIMIT:
            status = "413 Payload Too Large"
        elif size > 0:
            result = receive(env["wsgi.input"].read(size), env.get("HTTP_X_TAVISOWMS_TIMESTAMP",""),
                             env.get("HTTP_X_TAVISOWMS_SIGNATURE",""), json.loads(os.environ["TAVISO_KEYS"]))
            status = "200 OK"
    except PermissionError:
        status = "403 Forbidden"
    except (TypeError, ValueError, KeyError, ArithmeticError, AttributeError):
        pass
    except sqlite3.Error:
        status, result = "503 Service Unavailable", "storage unavailable"
    respond(status, [("Content-Type", "text/plain")])
    return [result.encode()]


def export(plugin, output):
    def cell(value):
        if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@")):
            if re.fullmatch(r"-[0-9]+(?:\.[0-9]+)?(?:[Ee][+-]?[0-9]+)?", value):
                return value
            return "'" + value
        return value
    writer = csv.writer(output)
    header = None
    with closing(connect()) as db:
        for at, event_id, saved in db.execute(
                "SELECT occurred,event_id,result FROM reports WHERE plugin=? ORDER BY occurred,event_id", (plugin,)):
            for row in json.loads(saved):
                if header is None:
                    header = list(row)
                    writer.writerow(["时间", "事件编号", *header])
                writer.writerow([cell(at), cell(event_id), *(cell(row[k]) for k in header)])


if __name__ == "__main__":
    os.umask(0o077)
    if sys.argv[1:] == ["serve"]:
        from wsgiref.simple_server import make_server
        if not os.getenv("TAVISO_KEYS"):
            sys.exit("Set TAVISO_KEYS first")
        with make_server("127.0.0.1", 8765, application) as http:
            http.serve_forever()
    elif len(sys.argv) == 3 and sys.argv[1] == "export" and sys.argv[2] in HOOKS:
        export(sys.argv[2], sys.stdout)
    else:
        sys.exit("app.py serve | export PLUGIN_ID")
