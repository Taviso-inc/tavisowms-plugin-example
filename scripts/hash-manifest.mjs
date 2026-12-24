import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const file=process.argv[2]
if(!file?.endsWith('taviso-plugin.json')) throw Error('Specify taviso-plugin.json')
const {integrity,signature,...data}=JSON.parse(readFileSync(file,'utf8'))
if(signature) throw Error('Signed manifest requires author re-signing')
const stable=v=>Array.isArray(v)?v.map(stable):v && typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v
data.integrity='sha256:'+createHash('sha256').update(JSON.stringify(stable(data))).digest('hex')
writeFileSync(file,JSON.stringify(data,null,2)+'\n')
