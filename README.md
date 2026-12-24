# Tavisowms 插件中心

[插件目录](catalog.json) · [插件开发与运营指南](DEVELOPMENT.md)

本仓库同时发布声明式和代码版插件。Tavisowms 默认读取签名目录，管理员在插件中心的「可安装」中选择插件，在「已安装」中配置、升级或卸载。旧版可以沿用下方的单插件链接。

## 选择安装模式

Tavisowms 1.7.6.3 测试版开始，以下六个工具都支持「安装代码版」和「声明式安装」，同一插件一次选择一种。代码版安装后到「已安装」点击「运行」，无需接收器。补货结果显示前 100 条，盘点、成本、部门和流水工具读取最近 100 条明细。声明式模式沿用事件推送，旧安装保留原配置。切换模式前请先自行保存配置，再卸载重装。

14 个外部插件各有独立的 .tvspluge 安装包。签名目录记录包路径和 SHA-256。仅代码版加载经过 WMS 审核的 WebAssembly 模块。内置插件随 WMS 发布。

## 仓库实用工具

声明式安装适用于 Tavisowms 1.7.6.2 起的兼容版本。先部署[接收工具](receiver/README.md)，再到「插件中心 → 可安装」按名称搜索。接收工具支持生成 CSV，不需要修改Tavisowms数据库。

| 插件 | 用途 |
|---|---|
| [补货建议单](plugins/reorder-planner) | 按商品安全库存和现存量计算建议补货量，缺口大的商品排在前面。仅生成建议，不自动下单。 |
| [入库成本复核](plugins/receipt-cost-check) | 筛选成本为零、缺少成本或成本为负的入库明细，按入库单列出待核对项。 |
| [部门领用台账](plugins/department-issues) | 按出库单、使用部门和商品汇总领用数量与金额，标记未登记部门的明细。 |
| [盘点复核清单](plugins/count-followup) | 盘点结算后按单号生成复核任务，方便交接班核对原始盘点单。 |
| [每日经营摘要](plugins/daily-operations) | 在指定小时记录当日截至推送时的库存金额、出入库数量、净变动和低库存品种数。 |
| [出入库流水台账](plugins/movement-register) | 统一整理入库与出库明细，以正负数量区分方向，便于导出后按仓库和商品对账。 |

## 目录范围

- [外部连接器](connectors)与根目录的低库存示例可从Tavisowms在线安装。后续扩展放入 plugins/插件标识/ 目录。
- [内置插件清单](bundled)包含低库存提醒、库存日报、标签增强。目录中的 bundled 字段记录对应版本与文件 SHA-256。Tavisowms直接使用本机版本安装，避免重复下载或覆盖宿主内置功能。

## 兼容示例

一个可直接照着改的 Tavisowms 外部插件仓库示例：**示例：低库存 Webhook 通知**（`example-low-stock-webhook`）。库存低于阈值时，宿主向管理员配置的 Webhook 地址推送 JSON 通知。

此示例是**声明式**的：每个插件使用一个 manifest（`taviso-plugin.json`）声明权限、钩子与配置项，**不携带、不执行任何代码**。事件由宿主按权限白名单分发；插件没有文件系统、进程或数据库直连权限。manifest 含 `code` / `script` / `entry` / `main` / `command` / `exec` 任一字段会被直接拒绝安装。

## 仓库结构

```
.
├── taviso-plugin.json               # 插件 manifest（必需，放在仓库根目录）
├── README.md                        # 本文件
├── LICENSE                          # Apache-2.0
├── connectors/                      # ERP/电商连接器插件（每个子目录一个，见下表）
│   └── <preset>/taviso-plugin.json  #   + README.md（安装/配置/数据流向/签名与 SSRF）
├── scripts/
│   └── validate-manifest.mjs        # 本地校验 manifest（与宿主同一套规则）
└── .github/workflows/validate.yml   # CI：push / PR 时自动校验 manifest
```

## 安装（管理员在 Tavisowms 内操作）

入口：侧边菜单「系统管理 → 插件中心」（`/plugins`），仅管理员可安装 / 启停 / 卸载 / 配置，操作记审计日志。在插件中心选择「通过链接安装」后，粘贴以下任一格式的安装链接：

```text
https://github.com/Taviso-inc/tavisowms-plugin-example
https://raw.githubusercontent.com/Taviso-inc/tavisowms-plugin-example/<branch>/taviso-plugin.json
```

- `Taviso-inc/tavisowms-plugin-example` 为插件所在的 GitHub 仓库；宿主读取该仓库根目录的 `taviso-plugin.json`。
- 第二种为 manifest 的 raw 直链，`<branch>` 一般为 `main`；也可用 tag / commit 锁定版本，例如 `.../Taviso-inc/tavisowms-plugin-example/v1.0.0/taviso-plugin.json`。
- 旧版只拉取清单。新版同时校验安装包，声明式模式不加载代码。安装前插件中心会展示插件声明的权限与钩子，管理员确认后才安装；安装后默认停用，填好必填配置再启用。

以本示例发布到 GitHub 后为例（占位，发布时替换为真实仓库）：

```text
https://github.com/Taviso-inc/tavisowms-plugin-example
https://raw.githubusercontent.com/Taviso-inc/tavisowms-plugin-example/main/taviso-plugin.json
```

## Manifest 字段

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 插件唯一标识，小写字母 / 数字 / 连字符，2–49 位，不能以连字符开头；发布后不要变更 |
| `name` | 是 | 插件名称（插件中心展示） |
| `version` | 是 | 三段数字 `x.y.z`；每次发布新版本递增 |
| `description` | 是 | 一句话说明插件做什么 |
| `developerId` | 是 | 开发者标识，小写字母 / 数字 / 连字符，2–49 位；示例占位为 `dev-taviso-inc`，发布前换成自己的开发者 ID，之后不要变更 |
| `author` | 否 | 作者 / 组织名称 |
| `license` | 否 | 许可证标识，如 `Apache-2.0`，与仓库 `LICENSE` 一致 |
| `permissions` | 是 | 申请的权限，只能取下表白名单，按需最小申请 |
| `hooks` | 是 | 订阅的事件钩子，只能取下表白名单，且须同时声明该钩子要求的权限 |
| `configSchema` | 是 | 管理员可配置项数组；无配置项填 `[]` |

### 权限白名单

`inventory:read`、`stock_in:read`、`stock_out:read`、`products:read`、`reports:read`、`webhook:send`、`label:render`、`notify:send`

### 钩子白名单与所需权限

| 钩子 | 触发时机 | 须同时声明的权限 |
| --- | --- | --- |
| `stock_in.posted` | 入库过账 | `stock_in:read` |
| `stock_out.posted` | 出库过账 | `stock_out:read` |
| `inventory.low_stock` | 低库存检查命中 | `inventory:read` |
| `stocktake.adjusted` | 盘点调整 | `inventory:read` |
| `report.daily` | 每日报表 | `reports:read` |
| `label.before_print` | 标签打印前 | `label:render` |

需要把事件推到外部系统时，再额外声明 `webhook:send` 并在 `configSchema` 里提供 `webhookUrl`（`type: "url"`、必填）与可选的 `secret`（`type: "string"`、`secret: true`）配置项——本示例即如此。

### 配置项（configSchema）

每项含 `key`（字母开头，字母 / 数字 / 下划线，最长 41 位）、`label`、`type`（`string` / `number` / `boolean` / `url`，url 仅 http/https），可选 `required`、`default`、`help`、`placeholder`、`min` / `max`（number）、`secret`（敏感值，界面掩码）。必填配置缺失时插件不允许启用。

## Webhook 推送格式

声明了 `webhook:send` 且配置了 `webhookUrl` 的插件，事件触发时宿主向该地址 `POST` JSON：

```json
{ "event": "inventory.low_stock", "plugin": "example-low-stock-webhook", "at": "2026-12-20T00:00:00.000Z", "data": { } }
```

- 请求头 `x-tavisowms-signature` 为 HMAC-SHA256 签名（密钥为配置的 `secret`，未配置时用插件 `id`），接收方应验签后再处理。
- Webhook 地址指向内网 / 本机（回环、私有网段等）会被宿主 SSRF 防护拦截，请使用公网 https 地址。
- 发送失败只记插件运行日志，不阻断仓库业务；接收方应快速返回 2xx 并做好幂等（同一事件可能重复推送）。

## 开发要求摘要

1. 仓库根目录必须有 `taviso-plugin.json`，且为合法 JSON 对象；字段规则见上表。
2. 只声明用得上的权限与钩子（最小权限）；白名单之外的权限 / 钩子会被拒绝安装。
3. 禁止携带可执行字段（`code` / `script` / `entry` / `main` / `command` / `exec`）；声明式插件逻辑通过宿主分发的事件 + Webhook 在外部系统实现。
4. `id` 与 `developerId` 发布后保持不变；升级时递增 `version`（`x.y.z`），建议同步打 Git tag（如 `v1.0.1`），方便管理员用 tag 链接锁定版本。
5. 配置项给清晰的 `label` 与 `help`；密钥类配置标 `secret: true`；不要在 manifest 里写任何真实密钥、令牌或客户数据。
6. 提交前本地校验：`node scripts/validate-manifest.mjs`（需 Node 18+）；push / PR 时 GitHub Actions 会自动跑同一校验（`.github/workflows/validate.yml`），校验不过不要发布。
7. 仓库附 `LICENSE` 并在 manifest `license` 字段声明一致的许可证。

## ERP/电商连接器插件清单

`connectors/` 下每个子目录是一个可独立安装的连接器插件，与宿主内置连接器预设一一对应（设置 → ERP/电商连接器，7 个预设全覆盖）。插件负责出站事件签名推送到客户中台接收地址；订单/商品/库存入站走宿主内置连接器入站接口（字段映射、幂等建单、对账）。商家凭据与平台签名由客户中台持有，宿主不冒充官方直连——细节见各子目录 README。

| 连接器插件 | 目录 / 宿主预设 | 类型 | 订阅钩子 | 安装链接（发布后替换 `Taviso-inc/tavisowms-plugin-example`） |
| --- | --- | --- | --- | --- |
| 通用 ERP 连接器 `connector-generic-erp` | [connectors/generic-erp](./connectors/generic-erp/) | ERP | 入库/出库过账、盘点调整、每日报表 | `https://github.com/Taviso-inc/tavisowms-plugin-example/tree/main/connectors/generic-erp` |
| 用友连接器 `connector-yonyou` | [connectors/yonyou](./connectors/yonyou/) | ERP | 入库/出库过账、盘点调整、每日报表 | `https://github.com/Taviso-inc/tavisowms-plugin-example/tree/main/connectors/yonyou` |
| 金蝶连接器 `connector-kingdee` | [connectors/kingdee](./connectors/kingdee/) | ERP | 入库/出库过账、盘点调整、每日报表 | `https://github.com/Taviso-inc/tavisowms-plugin-example/tree/main/connectors/kingdee` |
| 通用电商连接器 `connector-generic-ecommerce` | [connectors/generic-ecommerce](./connectors/generic-ecommerce/) | 电商 | 出库/入库过账、低库存、盘点调整 | `https://github.com/Taviso-inc/tavisowms-plugin-example/tree/main/connectors/generic-ecommerce` |
| 淘宝/天猫连接器 `connector-taobao` | [connectors/taobao](./connectors/taobao/) | 电商 | 出库/入库过账、低库存、盘点调整 | `https://github.com/Taviso-inc/tavisowms-plugin-example/tree/main/connectors/taobao` |
| 京东连接器 `connector-jd` | [connectors/jd](./connectors/jd/) | 电商 | 出库/入库过账、低库存、盘点调整 | `https://github.com/Taviso-inc/tavisowms-plugin-example/tree/main/connectors/jd` |
| 拼多多连接器 `connector-pinduoduo` | [connectors/pinduoduo](./connectors/pinduoduo/) | 电商 | 出库/入库过账、低库存、盘点调整 | `https://github.com/Taviso-inc/tavisowms-plugin-example/tree/main/connectors/pinduoduo` |

每个连接器 manifest 均为 v1.0.0、`developerId: dev-taviso-inc`、`engines.tavisowms: >=1.7.4`，配置项含中台接收地址（`webhookUrl`，必填）、签名密钥（`secret`，必填、掩码）、平台 AppKey（登记备查）与账套/店铺、默认仓库登记项。逐个校验：

```bash
for f in connectors/*/taviso-plugin.json; do node scripts/validate-manifest.mjs "$f"; done
```

## 开发要求（必读，审核按此清单）

1. **开发者 ID**：`developerId` 必填，`dev-<GitHub 仓库 owner 小写>`（本仓库为 `dev-taviso-inc`）或自有反域名（如 `com.example`）；与仓库 owner 不一致（dev- 形式）宿主拒绝接入。发布后不得变更，更新时变更会被拒绝。
2. **Manifest**：仓库根目录（或子目录）放 `taviso-plugin.json`，≤64 KB、UTF-8 JSON 对象；必填 `id`（小写/数字/连字符，发布后不变）、`name`、`version`（x.y.z，每次发布递增）、`developerId`、`engines.tavisowms`、`permissions`、`hooks`、`configSchema`。禁止 `code`/`script`/`entry`/`main`/`command`/`exec` 字段，含任一直接拒绝。
3. **权限最小化**：只声明真正需要的权限与钩子（白名单见上表），钩子须同时声明其要求权限；README 写明每个权限的用途。更新时权限/钩子扩张须管理员二次确认。
4. **哈希校验（必填）**：`integrity` 必填，为规范化载荷（manifest 去掉 `integrity`/`signature` 后递归键排序的紧凑 JSON）的 SHA-256，写成 `sha256:<64 位小写 hex>`。无哈希或哈希不符宿主**拒绝安装/更新**；改任何字段后必须重算（`node scripts/validate-manifest.mjs` 会校验并给出应有值）。
5. **签名/握手**：建议提供 Ed25519 `signature`（`{algorithm:"ed25519",publicKey,value}`，对同一规范化载荷签名，私钥只在发布机保管、绝不进仓库）。有签名必验签；未签名安装预览会明确警告且安装后默认停用。首装已签名的插件，更新必须用**同一把公钥**签名，换钥或去掉签名会被拒绝（防仓库被接管冒充原开发者）。`repository` 填写时必须指向接入的 GitHub 仓库。
6. **安全沙箱**：声明式模式不加载插件代码；无文件系统/进程/数据库直连权限，只能接收宿主按权限白名单组装的事件。逻辑运行在开发者自己的服务上，经 Webhook 接收：必须配置 `secret`（必填、掩码）才分发，请求带 `x-tavisowms-timestamp` 与 `x-tavisowms-signature`（HMAC-SHA256，签名串 `<timestamp>.<body>`），body 带唯一 `eventId`；接收方须验签、校验时间戳新鲜度、按 `eventId` 去重防重放。Webhook 地址走 SSRF 防护，内网/本机/云元数据地址被拦截，请用公网 https。manifest 与配置里不要写真实密钥/令牌/客户数据，密钥类配置标 `secret: true`。
7. **版本兼容**：`engines.tavisowms` 声明宿主范围（如 `>=1.7.4 <2.0.0`，支持 `>=`/`<=`/`>`/`<`/`=`、空格与、`||` 或、`^`、`~`、`*`），宿主不在范围内拒绝安装/更新。插件 `version` 每次发布递增，同版本改内容不会被识别为更新且哈希/签名会对不上；破坏性变更（权限/钩子/必填配置）升主版本号并在 Release 说明。
8. **审核清单**：公开仓库且 owner 与 developerId 一致；`id`/`developerId`/签名公钥与以往版本一致；权限最小化且 README 说明用途与数据留存；`engines` 范围合理；配置项有 `help`、密钥标 `secret`；`integrity` 正确、最好有签名；tag/Release 与 manifest `version` 对应且变更说明完整；本地 `node scripts/validate-manifest.mjs` 与 CI 校验通过后再发布。用分支接入可检查更新，用 tag 接入为固定版本。

## 发布到 GitHub

```bash
git init
git add .
git commit -m "feat: tavisowms plugin example-low-stock-webhook v1.0.0"
git branch -M main
git remote add origin https://github.com/Taviso-inc/tavisowms-plugin-example.git
git push -u origin main
```

发布前记得把 `taviso-plugin.json` 里的 `developerId`、`author` 以及本 README 中的示例仓库地址换成自己的。推送后把安装链接（见上）发给 Tavisowms 管理员即可安装。

## License

Apache-2.0，见 [LICENSE](./LICENSE)。
