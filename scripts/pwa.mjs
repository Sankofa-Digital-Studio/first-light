import {readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const root='dist/client/'
const files=readdirSync(root,{recursive:true,withFileTypes:true})
  .filter(entry=>entry.isFile() && entry.name!=='sw.js')
  .map(entry=>entry.parentPath.replaceAll('\\','/').slice(root.length)+'/'+entry.name)
  .map(path=>'/'+path.replace(/^\//,'')).sort()
const worker=readFileSync('scripts/offline.js','utf8')
const hash=createHash('sha256').update(worker)
for(const file of files) hash.update(file).update(readFileSync(root+file))
const key='first-light-'+hash.digest('hex').slice(0,16)
writeFileSync(root+'sw.js','const key='+JSON.stringify(key)+', files='+JSON.stringify(files)+';\n'+worker)
