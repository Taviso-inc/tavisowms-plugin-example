#!/usr/bin/env node
// 校验 taviso-plugin.json 是否符合 Tavisowms 外部插件 manifest 规范。
// 规则与宿主 validateManifest（src/lib/plugin-core.ts）保持一致，另要求 developerId。
// 用法：node scripts/validate-manifest.mjs [manifest 路径，默认 ./taviso-plugin.json]
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const PERMISSIONS = [
  'inventory:read', 'stock_in:read', 'stock_out:read', 'products:read',
  'reports:read', 'webhook:send', 'label:render', 'notify:send',
];
const HOOKS = [
  'stock_in.posted', 'stock_out.posted', 'inventory.low_stock',
  'stocktake.adjusted', 'report.daily', 'label.before_print',
];
// 每个钩子分发时要求插件同时声明的权限（缺一宿主不分发）
const HOOK_PERMISSION = {
  'stock_in.posted': 'stock_in:read',
  'stock_out.posted': 'stock_out:read',
  'inventory.low_stock': 'inventory:read',
  'stocktake.adjusted': 'inventory:read',
  'report.daily': 'reports:read',
  'label.before_print': 'label:render',
};
const CONFIG_TYPES = ['string', 'number', 'boolean', 'url'];
const FORBIDDEN_FIELDS = ['code', 'script', 'entry', 'main', 'command', 'exec'];

const path = process.argv[2] || 'taviso-plugin.json';
const errors = [];
const fail = (msg) => errors.push(msg);

let manifest;
try {
  manifest = JSON.parse(readFileSync(path, 'utf8'));
} catch (e) {
  console.error(`✗ ${path} 不是合法 JSON：${e.message}`);
  process.exit(1);
}

if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
  console.error('✗ manifest 必须是 JSON 对象');
  process.exit(1);
}
const m = manifest;

// 沙箱：声明式插件禁止携带任何可执行字段
for (const k of FORBIDDEN_FIELDS) {
  if (k in m) fail(`沙箱禁止插件携带可执行字段：${k}`);
}

if (!/^[a-z0-9][a-z0-9-]{1,48}$/.test(String(m.id || ''))) {
  fail('id 必填，须为小写字母/数字/连字符，2–49 位，且不能以连字符开头');
}
if (!String(m.name || '').trim()) fail('name 必填');
if (!/^\d+\.\d+\.\d+$/.test(String(m.version || ''))) fail('version 必填，须为 x.y.z 三段数字');
if (!String(m.description || '').trim()) fail('description 必填（插件中心展示用）');
// 外部插件开发者 ID：dev-<GitHub owner 小写> 或反域名，发布后不要变更
if (!/^dev-[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(String(m.developerId || ''))
  && !/^[a-z]{2,}(\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(String(m.developerId || ''))) {
  fail('developerId 必填，须为 dev-<GitHub 用户名小写> 或反域名（如 com.example）');
}
if (!m.engines || !String(m.engines.tavisowms || '').trim()) fail('engines.tavisowms 必填（宿主兼容范围）');
// integrity 必填且须与规范化载荷（去 integrity/signature、键排序）sha256 一致，无哈希宿主拒绝安装
const stable = (v) => Array.isArray(v) ? '[' + v.map(stable).join(',') + ']'
  : v && typeof v === 'object'
    ? '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}'
    : JSON.stringify(v);
const { integrity, signature, ...payload } = m;
const expect = 'sha256:' + createHash('sha256').update(stable(payload), 'utf8').digest('hex');
if (!integrity) fail('integrity 必填（sha256 哈希，无哈希宿主拒绝安装）');
else if (integrity !== expect) fail(`integrity 与内容不一致（应为 ${expect}，改 manifest 后须重算）`);

const permissions = Array.isArray(m.permissions) ? m.permissions.map(String) : null;
if (!permissions || permissions.length === 0) fail('permissions 必填且至少声明一项');
for (const p of permissions || []) {
  if (!PERMISSIONS.includes(p)) fail(`不允许的插件权限：${p}（白名单：${PERMISSIONS.join(', ')}）`);
}
if (new Set(permissions || []).size !== (permissions || []).length) fail('permissions 不得重复');

const hooks = Array.isArray(m.hooks) ? m.hooks.map(String) : null;
if (!hooks || hooks.length === 0) fail('hooks 必填且至少声明一项');
for (const h of hooks || []) {
  if (!HOOKS.includes(h)) {
    fail(`不允许的插件钩子：${h}（白名单：${HOOKS.join(', ')}）`);
  } else if (permissions && !permissions.includes(HOOK_PERMISSION[h])) {
    fail(`钩子 ${h} 要求同时声明权限 ${HOOK_PERMISSION[h]}，否则宿主不会分发`);
  }
}
if (new Set(hooks || []).size !== (hooks || []).length) fail('hooks 不得重复');

const schema = Array.isArray(m.configSchema) ? m.configSchema : null;
if (!schema) fail('configSchema 必填（无配置项时填空数组 []）');
const seenKeys = new Set();
for (const f of schema || []) {
  if (!f || typeof f !== 'object') { fail('configSchema 每项必须是对象'); continue; }
  const key = String(f.key || '');
  if (!/^[a-zA-Z][a-zA-Z0-9_]{0,40}$/.test(key)) fail(`配置项 key 不合法：${key || '(空)'}`);
  if (seenKeys.has(key)) fail(`配置项 key 重复：${key}`);
  seenKeys.add(key);
  if (!String(f.label || '').trim()) fail(`配置项 ${key} 缺 label`);
  const type = String(f.type || 'string');
  if (!CONFIG_TYPES.includes(type)) fail(`配置项 ${key} 类型不合法：${type}（仅 ${CONFIG_TYPES.join(' / ')}）`);
  if (f.default !== undefined && !['string', 'number', 'boolean'].includes(typeof f.default)) {
    fail(`配置项 ${key} 的 default 须为 string / number / boolean`);
  }
  if (type === 'number' && f.min !== undefined && f.max !== undefined && f.min > f.max) {
    fail(`配置项 ${key} 的 min 不能大于 max`);
  }
  if (type === 'url' && f.default) {
    try {
      const u = new URL(String(f.default));
      if (!['http:', 'https:'].includes(u.protocol)) throw new Error('protocol');
    } catch { fail(`配置项 ${key} 的 default 须为 http(s) 地址`); }
  }
}

if (errors.length > 0) {
  console.error(`✗ ${path} 校验失败（${errors.length} 项）：`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`✓ ${path} 校验通过：${m.id}@${m.version}（developerId=${m.developerId}，权限 ${permissions.join(', ')}，钩子 ${hooks.join(', ')}）`);
