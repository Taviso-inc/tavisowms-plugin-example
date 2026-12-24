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
    const meta={}
    if (!embedded) {
      const path=dir+id+'.tvspluge'
      const binary=file.startsWith('plugins/') && item.isFile() && readdirSync(dir).includes('main.wat')
      const pack={format:'tvspluge/1',manifest:JSON.parse(bytes)}
      if(binary){
        const wasm=read(dir+'main.wasm')
        const mod=new WebAssembly.Module(wasm)
        assert.equal(WebAssembly.Module.imports(mod).length,0)
        assert.deepEqual(WebAssembly.Module.exports(mod),[{name:'compute',kind:'function'}])
        pack.wasm=wasm.toString('base64')
        meta.codeHash=createHash('sha256').update(wasm).digest('hex')
      }
      const content=Buffer.from(JSON.stringify(pack)+'\n')
      assert.ok(content.length<=131072)
      if(process.argv.includes('--sign')) write(path,content)
      if(!process.argv.includes('--lint')) assert.deepEqual(read(path),content)
      meta.packageFile=path
      meta.packageHash=createHash('sha256').update(content).digest('hex')
    }
    list.push({...meta,id,name,description,version,developerId,permissions,hooks,engines,file,sha256:createHash('sha256').update(bytes).digest('hex')})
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
