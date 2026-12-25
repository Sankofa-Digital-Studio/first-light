const fs=require('fs'),a=require('node:assert/strict'),path=require('path')
const dir=process.argv[2]||'shell'
if(!process.argv[2]){
 fs.mkdirSync(dir,{recursive:true})
 const data=fs.readFileSync('index.html','utf8')
 a.doesNotMatch(data,/Private-KP|reader\.html|BEGIN\x3aVCARD|data:image|https?:|fetch\(|XMLHttpRequest|WebSocket|\[\d+\/\d+,/i)
 fs.writeFileSync(path.join(dir,'index.html'),data)
}
a.deepEqual(fs.readdirSync(dir),['index.html'])
a.ok(fs.lstatSync(path.join(dir,'index.html')).isFile())
a.deepEqual(fs.readFileSync(path.join(dir,'index.html')),fs.readFileSync('index.html'))
console.log('PASS isolated shell')
