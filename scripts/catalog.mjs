import {readFileSync as read,writeFileSync as write,readdirSync} from 'node:fs'
import {createHash,sign,verify} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {homedir} from 'node:os'
import assert from 'node:assert/strict'
const entries=[], bundled=[], ids=new Set()
function scan(dir=''){
  for(const item of readdirSync(dir||'.',{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
    if(item.name.startsWith('.')||item.name==='node_modules')continue
    const file=dir+item.name
    if(item.isDirectory()){scan(file+'/'); continue}
    if(item.name!=='taviso-plugin.json')continue
    assert.ok(item.isFile() && /^(?:[a-zA-Z0-9_-]+\/)*taviso-plugin\.json$/.test(file),file)
    execFileSync(process.execPath,['scripts/validate-manifest.mjs',file],{stdio:'inherit'})
    const bytes=read(file), {id,name,description,version,developerId,permissions,hooks,engines}=JSON.parse(bytes)
    const embedded=file.startsWith('bundled/')
    assert.ok(!ids.has(id) && bytes.length<=65536 && developerId===(embedded?'dev-taviso':'dev-taviso-inc'),file)
    ids.add(id)
    const list=embedded?bundled:entries
    list.push({id,name,description,version,developerId,permissions,hooks,engines,file,sha256:createHash('sha256').update(bytes).digest('hex')})
  }
}
scan()
const catalog={schema:1,plugins:entries,bundled}
const data=Buffer.from(JSON.stringify(catalog))
assert.ok(entries.length && data.length<450000)
const pub=read('catalog-public.pem')
if(process.argv.includes('--sign')){
  const signature=sign(null,data,read(process.env.TAVISO_CATALOG_KEY||homedir()+'/.config/tavisowms-plugin-center/signing.pem'))
  assert.ok(verify(null,data,pub,signature))
  write('catalog.json',JSON.stringify({catalog,signature:signature.toString('base64')},null,2)+'\n')
}
if(!process.argv.includes('--lint')){
  const saved=JSON.parse(read('catalog.json'))
  assert.deepEqual(saved.catalog,catalog)
  assert.ok(verify(null,data,pub,Buffer.from(saved.signature,'base64')))
  assert.ok(read('catalog.json').length<=524288)
}
console.log(entries.length,'remote and',bundled.length,'bundled plugins OK')
