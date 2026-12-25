const {JSDOM}=require('jsdom'),assert=require('node:assert/strict')
const html=require('fs').readFileSync('index.html','utf8')
assert.doesNotMatch(html,/Private-KP|B\x6fips|reader\.html|https?:|BEGIN\x3aVCARD|data:image/i)
const w=new JSDOM(html,{url:'https://localhost',runScripts:'outside-only'}).window
Object.defineProperty(w,'crypto',{value:crypto})
Object.assign(w,{TextEncoder,TextDecoder})
w.eval(w.document.querySelector('script').textContent)
const el=id=>w.document.getElementById(id)
for(const action of ['block','stop','publish']){
for(const id of ['reset','approve','publish','key','pin','approve']){el(id).click();assert.equal(el('view').textContent,'Access denied')}
el('publish').click();assert.equal(el('view').textContent,'Sample visible')
el(action).click();assert.equal(el('view').textContent,'Access denied')
}
w.trial().then(console.log).catch(e=>{console.error(e);process.exitCode=1})
