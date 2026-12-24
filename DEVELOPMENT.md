# 开发和上架

插件中心读取 main 分支的 catalog.json。每个插件使用自己的目录，多个插件可以同时安装。根目录的低库存示例保留旧链接。Tavisowms自带功能单独随 WMS 发布。

## .tvspluge 规范

每个外部插件的安装包是 UTF-8 JSON，格式为 tvspluge/1，包含 manifest 对象和可选的 wasm 字段（Base64）。不要将代码放进 manifest。仅提供清单即可开发声明式插件。签名工具按目录自动生成安装包，包含原始清单的语义内容。

代码版参考 plugins/reorder-planner/main.wat。使用 WABT 的 wat2wasm，执行 sh scripts/build-modules.sh 并提交源码和对应 main.wasm。导出 compute(f64,f64) -> f64，只允许无导入、无循环、无递归、无内存的简单运算，模块上限 4096 字节。WMS 仅执行随版本审核并固定哈希的六个模块，新增模块或改变计算逻辑需同步审核 WMS 数据适配器和内置目录。仅发布到 GitHub 不会获得运行权限。

每次修改后由运营方按下文重新生成安装包并签名。目录签名覆盖 packageFile、packageHash、codeHash 和清单哈希。安装时同时比对包和清单，运行前重新核对代码哈希。声明式模式继续支持旧版清单链接和外部接收器。

## 开发者

1. 从 connectors/generic-erp 或根目录的示例开始。在 plugins/唯一标识/taviso-plugin.json 新建插件，连接器也可放在 connectors/唯一标识。目录名只用英文字母、数字、下划线和短横线。每个插件的 id 必须全库唯一，发布后保持目录和 id 稳定。
2. 填写 name、description、author、三段 version、engines.tavisowms、permissions、hooks 和 configSchema。官方仓库上架由 dev-taviso-inc 负责发布。作者署名填在 author。最小权限和各事件字段见 README。声明式模式只声明配置，业务代码运行在开发者自己的服务上。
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

管理员在Tavisowms的插件中心选择可安装插件，核实权限，安装后进入已安装页面。填写自己的接收端配置并测试后再启用。连接器需要配套中台，不会自动获取第三方平台授权。
