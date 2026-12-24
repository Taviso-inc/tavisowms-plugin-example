# 开发和上架

插件中心读取 main 分支的 catalog.json。每个插件使用自己的目录，多个插件可以同时安装。根目录的低库存示例保留旧链接。云仓自带功能单独随 WMS 发布。

## 开发者

1. 从 connectors/generic-erp 或根目录的示例开始。在 plugins/唯一标识/taviso-plugin.json 新建插件，连接器也可放在 connectors/唯一标识。目录名只用英文字母、数字、下划线和短横线。每个插件的 id 必须全库唯一，发布后保持目录和 id 稳定。
2. 填写 name、description、author、三段 version、engines.tavisowms、permissions、hooks 和 configSchema。官方仓库上架由 dev-taviso-inc 负责发布。作者署名填在 author。最小权限和各事件字段见 README。插件只声明配置，业务代码运行在开发者自己的服务上。
3. 在同目录 README 说明数据去向、最少权限、配置、测试方法、停用和数据删除方式。不要提交真实配置、凭证、私钥或客户数据。任何内容变化须递增插件版本。
4. 在仓库根目录使用 Node 22 执行以下命令。第一步生成规范化 SHA-256，第二步校验全部插件。对单独签名的插件需要作者重新签名。

```sh
node scripts/hash-manifest.mjs plugins/唯一标识/taviso-plugin.json
node scripts/catalog.mjs --lint
```

提交插件目录的合并请求。贡献者无需运营方私钥。

## 运营方

审核权限、事件、数据说明和版本。在可信工作区使用已审核的工具，避免在有签名密钥的环境执行投稿方脚本。设置 TAVISO_CATALOG_KEY 为本机 Ed25519 私钥文件路径。只把公钥随 WMS 分发。私钥须单独离线备份。

```sh
node scripts/catalog.mjs --sign
node scripts/catalog.mjs
```

工具递归发现清单并计算每个文件原始字节的 SHA-256，将元数据和文件路径写入目录，签名内容为 UTF-8 编码的 JSON.stringify(catalog)。同一次提交发布清单和 catalog.json。下架时删除该插件目录并重新签名。既有安装不会被远程卸载。密钥轮换需先协调 WMS 内置信任公钥更新。仓库缓存同步期间如校验失败，稍后刷新，禁止跳过校验。

管理员在云仓的插件中心选择可安装插件，核实权限，安装后进入已安装页面。填写自己的接收端配置并测试后再启用。连接器需要配套中台，不会自动获取第三方平台授权。
