# 通用 ERP连接器（`connector-generic-erp`）

Tavisowms ERP连接器插件，配合宿主内置「通用 ERP」连接器预设（`generic-erp`，设置 → ERP/电商连接器）使用。插件为**声明式**：只有 manifest，不携带、不执行任何代码；宿主按权限白名单把事件签名推送到管理员配置的中台接收地址。

> 边界（不冒充官方直连）：标准字段：externalId/warehouseCode/items[{code,quantity}]，适合自研 ERP 或集成中台按标准结构转发。商家应用凭据、平台 OAuth/签名与订单拉取调度都在客户中台完成；本插件与宿主内置预设负责字段映射、入站幂等建单与出站事件推送。

## 安装

入口：侧边菜单「系统管理 → 插件中心」（`/plugins`），仅管理员可安装 / 启停 / 卸载 / 配置，操作记审计日志。选择「通过链接安装」后粘贴（发布到 GitHub 后把 `Taviso-inc/tavisowms-plugin-example` 换成真实仓库；宿主支持子目录 manifest）：

```text
https://github.com/Taviso-inc/tavisowms-plugin-example/tree/main/connectors/generic-erp
https://raw.githubusercontent.com/Taviso-inc/tavisowms-plugin-example/main/connectors/generic-erp/taviso-plugin.json
```

宿主只拉取并校验 manifest，不下载、不执行仓库代码；安装前展示权限与钩子，安装后默认停用，填好必填配置再启用。也可用 tag 锁定版本：把链接中的 `main` 换成 tag（如 `v1.0.0`）。

## 配置

| 配置项 | 必填 | 说明 |
| --- | --- | --- |
| `webhookUrl` 通用 ERP中台接收地址（平台地址） | 是 | 事件推送目标，公网 https；内网/本机地址被 SSRF 防护拦截 |
| `secret` 签名密钥 | 是 | HMAC-SHA256 签名密钥（掩码存储）；与内置连接器入站密钥分开设置 |
| `platformAppKey` 平台 AppKey | 否 | 登记备查，宿主不直连平台；AppSecret/令牌只放中台，不要填进 WMS |
| `accountCode` ERP 账套/组织编码（登记备查） | 否 | 登记备查，不做事件过滤；多账套各装一份 |
| `warehouseCode` 默认仓库编码 | 否 | 登记备查；入站默认仓库以宿主内置连接器配置为准 |

## 数据流向

- **入站（通用 ERP → WMS）**：中台把平台报文原样转发到宿主内置连接器入站地址 `POST /api/v1/connectors/inbound/{连接器id}?kind=order|products|inventory`（连接器在「设置 → ERP/电商连接器」中选「通用 ERP」预设创建）。`order` 按外部单号幂等建出库草稿（不自动过账、可用量不足整单 422）；`products` 按编码 upsert（条码冲突跳过并报告）；`inventory` 只对账报差异、不改库存。
- **出站（WMS → 通用 ERP中台）**：本插件订阅的钩子触发时，宿主向 `webhookUrl` POST JSON `{"event","plugin","at","data"}`，中台验签后转发通用 ERP（如回传实收实发）。订阅钩子：

| 钩子 |
| --- |
| `stock_in.posted` |
| `stock_out.posted` |
| `stocktake.adjusted` |
| `report.daily` |

- 发送失败只记插件运行日志，不阻断仓库业务；接收方应快速返回 2xx 并按事件内容做幂等（同一事件可能重复推送）。

## 字段映射（入站预设 `generic-erp`）

| WMS 标准字段 | 通用 ERP报文候选字段（按序取第一个非空） |
| --- | --- |
| 外部单号 externalId | `externalId / orderNo / billNo / code` |
| 仓库 warehouseCode | `warehouseCode / warehouse / stockCode` |
| 明细 items[] | `items / lines / details` |
| 商品编码 code | `code / sku / materialCode / barcode` |
| 数量 quantity | `quantity / qty / num` |
| 单价 price | `price` |

报文可包一层 `data`/`result`/`trade`/`order`，宿主自动下钻；同 SKU 多行明细合并数量。字段对不上时可在宿主内置连接器里配自定义字段映射 JSON 覆盖（如 `{"externalId":"data.bill_no"}`）。

示例入站订单报文（无真实平台数据）：

```json
{
  "externalId": "ERP-DEMO-001",
  "warehouseCode": "WH01",
  "items": [
    {
      "code": "SKU-001",
      "quantity": 2
    }
  ]
}
```

## 签名与 SSRF 说明

- 插件出站：请求头 `x-tavisowms-signature` 为 HMAC-SHA256 签名（密钥为配置的 `secret`），接收方应验签后再处理。
- 内置连接器入站/出站：`x-tvs-connector-signature = hex(HMAC-SHA256(密钥, "时间戳.报文"))`，配 `x-tvs-connector-timestamp`（秒级），5 分钟窗口防重放；未配密钥拒绝入站。
- SSRF：`webhookUrl` 与内置连接器出站地址都经宿主 SSRF 复检，回环/私有网段等内网地址会被拦截；出站不跟随重定向、5 秒超时，失败退避 1m/5m/15m/1h/6h（内置连接器口径）。请使用公网 https 接收地址，地址中不要内嵌凭证。

## 校验

```bash
node scripts/validate-manifest.mjs connectors/generic-erp/taviso-plugin.json   # 在仓库根目录执行
```

## License

Apache-2.0，见仓库根目录 [LICENSE](../../LICENSE)。
