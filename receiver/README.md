# 仓库实用插件接收工具

适用 Python 3.9 及以上版本，使用标准库和 SQLite。可使用自有中台代替本工具。Tavisowms安装清单时不会自动安装此服务。请在自有服务器保留仓库目录结构，以下命令从仓库根目录执行。

## 首次运行

1. 运行 `python3 receiver/test_app.py`，用合成事件验证 6 款插件的 7 种投递组合。测试使用临时数据库。
2. 为每个启用的插件生成独立随机密钥。通过运行环境的密钥管理工具注入环境变量 TAVISO_KEYS，值为 JSON 对象，键是插件 ID，值是相应密钥。下方仅演示结构。

```json
{"reorder-planner":"请替换为独立随机值","count-followup":"请使用另一个独立随机值"}
```

3. 设置 TAVISO_DB 为持久化数据库绝对路径，服务账户需有目录读写权。每个Tavisowms使用独立数据库和密钥。未指定路径会在当前工作目录创建 warehouse.sqlite3。
4. 本地试运行用 `python3 receiver/app.py serve`，只监听 127.0.0.1 的 8765 端口。正式使用请用生产级 WSGI 服务加载 receiver.app:application，通过 HTTPS 反向代理公开 POST /events，传递原始请求体及签名头，关闭请求体日志。仅允许授权人员访问数据库、配置和导出文件。
5. 在插件中心安装所需插件，填写自己的公网 HTTPS 接收地址及对应密钥，先测试再启用。测试投递只验证接收，返回 test，不写业务行。用实际过账或定时任务核实数据。测试消息也可能含真实数据。

## 导出

同一环境下设置相同的 TAVISO_DB，按需导出 UTF-8 CSV。文件含事件时间与编号。没有匹配的业务行时输出为空。电子表格打开时请按文本导入编码列以保留前导零。

```sh
umask 077
python3 receiver/app.py export reorder-planner > replenishment.csv
python3 receiver/app.py export receipt-cost-check > costs.csv
python3 receiver/app.py export department-issues > departments.csv
python3 receiver/app.py export count-followup > counts.csv
python3 receiver/app.py export daily-operations > daily.csv
python3 receiver/app.py export movement-register > movements.csv
```

服务按原始请求体和毫秒时间戳验证 HMAC-SHA256，允许 5 分钟时钟差，单条请求最多 4 MiB。按插件和事件编号去重，同一业务的不同事件编号需另行核对。服务只保存输出字段和事件标识。清理时先停用相应插件，按保留策略备份后由管理员删除 reports 表中对应 plugin 的记录，并处理导出副本。不要把数据库、导出或密钥提交到 Git。

本工具不回写Tavisowms，不保证补发停机时漏收的消息。定期与原单核对。只安装实际需要的插件，出入库事件可能包含成本及人员信息。
