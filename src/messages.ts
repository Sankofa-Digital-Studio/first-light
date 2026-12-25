export const seed=`[12/10, 08:00] River: Thank you for the walk by the sea.
[12/11, 08:00] River: Keep a place for me at the window.
[12/12, 08:00] River: I saved the first photograph.
[12/13, 08:00] River: The train came in just before sunset.
[12/14, 08:00] River: I found the letter inside the book.
[12/15, 08:00] River: One more weekend in the mountains?
[12/16, 08:00] River: Let us make another memory.`
export function parse(raw:string){
return raw.replace(/\r/g,'').split(/\n(?=\[\d+\/)/).flatMap(row=>{
const m=row.match(/^\[(\d{1,2})\/(\d{1,2})(\/\d{2,4})?,\s*([^\]]+)\] ([^:\n]+): ([\s\S]+)/)
if(!m||+m[1]<1||+m[1]>12||+m[2]<1||+m[2]>31)return []
const [,month,day,year,time,name,body]=m
return [{row,name:name.trim(),body,date:+day+' '+ 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[+month-1]+(year?' '+year.slice(1):'')+' · '+time}]
})}
export const original=parse(seed)
export function parts(body:string){
let joke=false
return body.split(/\n\s*\n/).flatMap(p=>{
if(/^Incoming/.test(p)){joke=true;p=p.replace(/^Incoming.*\n/,'')}
if(/^(I pray|Heavenly|May |Lord |Dear God)/i.test(p)) {joke=false;return [{kind:'Prayers',p}]}
if(joke)return [{kind:'Jokes',p}]
return p.split('\n').map(p=>({kind:/I love you/i.test(p)?'Love notes':'Everyday',p}))
})}
