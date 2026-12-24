import hashlib
import hmac
import io
import json
import os
import tempfile
import time
import unittest
from unittest.mock import patch
import app

order = {"orderNo":"demo","warehouse":"W","items":[
    {"商品编码":"01","数量":2,"成本价":0,"使用部门":"生产","金额":4},
    {"商品编码":"01","数量":3,"成本价":2,"使用部门":"生产","金额":6}]}
cases = [
    ("receipt-cost-check","stock_in.posted",order,"任务","核对成本"),
    ("movement-register","stock_in.posted",order,"变动量","2"),
    ("movement-register","stock_out.posted",order,"变动量","-2"),
    ("department-issues","stock_out.posted",order,"领用量","5"),
    ("count-followup","stocktake.adjusted",{"orderNo":"S1","orderId":"9"},"盘点单","S1"),
    ("reorder-planner","inventory.low_stock",{"items":[
        {"code":"A","name":"A","threshold":10,"onHand":7},
        {"code":"B","name":"B","threshold":10,"onHand":1}]},"建议补货","9"),
    ("daily-operations","report.daily",dict(date="2026-01-01",inboundQty=10,outboundQty=3,
        inventoryValue=123,productCount=2,totalOnHand=7,lowStock=[]),"净变动","7"),
]


class Reports(unittest.TestCase):
    def test_events(self):
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ, {
            "TAVISO_DB": directory+"/test.sqlite3",
            "TAVISO_KEYS":json.dumps({p:"fixture" for p in app.HOOKS})}):
            for plugin,event,data,key,expected in cases:
                with self.subTest(plugin=plugin,event=event):
                    message=dict(plugin=plugin,event=event,eventId=event,at="2026-01-01T12:00:00Z")
                    def send(body):
                        raw=json.dumps(dict(message,data=body),ensure_ascii=False).encode()
                        ts=str(int(time.time()*1000))
                        sig=hmac.new(b"fixture",ts.encode()+b"."+raw,hashlib.sha256).hexdigest()
                        env=dict(REQUEST_METHOD="POST",PATH_INFO="/events",CONTENT_LENGTH=str(len(raw)),
                                 HTTP_X_TAVISOWMS_TIMESTAMP=ts,HTTP_X_TAVISOWMS_SIGNATURE=sig)
                        env["wsgi.input"]=io.BytesIO(raw)
                        return app.application(env,lambda status,headers:self.assertEqual(status,"200 OK"))[0]
                    self.assertEqual(send({"test":True}),b"test")
                    self.assertEqual(send(data),b"saved")
                    self.assertEqual(send(data),b"duplicate")
                    output=io.StringIO()
                    app.export(plugin,output)
                    rows=list(app.csv.DictReader(io.StringIO(output.getvalue())))
                    matching=[r for r in rows if r["事件编号"]==event]
                    self.assertEqual(matching[0][key],expected)
                    self.assertEqual(len(matching),2 if plugin in ("movement-register","reorder-planner") else 1)


if __name__=="__main__":
    unittest.main()
