import {Install} from './install'
import {useState,useRef} from 'react'

import {Archive,BookOpen,Layers,ChevronDown,Volume2,VolumeX,ArrowUpRight,ChevronLeft} from 'lucide-react'
import {original,parts,parse} from './messages'
import '@fontsource/inter/300.css'
import '@fontsource/inter/400.css'
import './prototype.css'
type Msg=typeof original[number]
const theme=['Sunrise','Moonlight','Ember']
const filters=['',' hue-rotate(162deg) saturate(.62)',' sepia(.65) hue-rotate(-25deg)']
const first='Shine your light in his life and keep him steady.'
function read<T,>(key:string,fallback:T):T{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}}
export default function Prototype(){



const [all,setAll]=useState<Msg[]>(()=>[...original,...read<Msg[]>('light-import',[])])
const [m,pick]=useState(original[2]),[page,set]=useState('Home'),[line,edit]=useState(first),[level,sun]=useState(50),[style,tone]=useState(0),[font,type]=useState('Light'),[raw,paste]=useState(''),[tab,filter]=useState('Prayers'),[title,name]=useState(''),[notice,say]=useState('')
const [saved,save]=useState(()=>read<{title:string,style:number,font:string,level:number,owner:string}[]>('light-design',[]))
const audio=useRef<AudioContext|null>(null),[on,mute]=useState(false)
function sound(){
if(audio.current){audio.current.close();audio.current=null;mute(false);return}
const a=audio.current=new AudioContext()
a.resume()
for(const f of [146.83,220,293.66,369.99,440.4]){
const o=a.createOscillator(),g=a.createGain()
o.frequency.value=f;g.gain.value=0;g.gain.linearRampToValueAtTime(.021,a.currentTime+1.4)
o.connect(g).connect(a.destination);o.start()}
mute(true)}
const list=all.filter(x=>x.name===m.name)
const items=list.flatMap(x=>parts(x.body).map(y=>({...y,x})))
const who=false?'River':m.name
const home=page==='Home'||page==='Preview'
function go(p:string){set(p);say('')}
function choose(x:Msg){if(x.name!==m.name){tone(0);type('Light');sun(50);name('')}pick(x);edit(x===original[2]?first:(parts(x.body).find(t=>t.kind==='Prayers')?.p||x.body).split(/[.?!](?=\s)/)[0].slice(0,125));go('Original')}
const incoming=parse(raw.trim()),fresh=incoming.filter((x,i)=>!all.some(y=>y.row===x.row)&&incoming.findIndex(y=>y.row===x.row)===i)
const valid=incoming.map(x=>x.row).join('\n')===raw.trim().replace(/\r/g,'')
function store(key:string,value:unknown){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{say('Browser storage unavailable.');return false}}
const fx='brightness('+(.4+level*.012)+')'+filters[style]
async function download(){
const c=document.createElement('canvas');c.width=1080;c.height=2340
const g=c.getContext('2d')!,im=new Image();im.src='/dawn.png';await im.decode()
g.filter=fx;g.drawImage(im,0,0,1080,2340);g.filter='none'
g.fillStyle='#00151c99';g.fillRect(0,0,1080,675)
let rows:string[]=[],size=88
do{size-=2;g.font=(font==='Light'?'300 ':'400 ')+size+'px Inter, sans-serif';rows=['']
for(const word of line.trim().split(/\s+/)){let i=rows.length-1;if(g.measureText(rows[i]+word).width>945)rows.push(word+' ');else rows[i]+=word+' '}
}while(size>22&&(rows.length*size*1.2>550||rows.some(r=>g.measureText(r).width>965)))
if(rows.some(r=>g.measureText(r).width>965)||rows.length*size*1.2>550){say('Shorten this line for export.');return}
g.fillStyle='white';rows.forEach((r,i)=>g.fillText(r,60,65+(i+1)*size*1.18))
const a=document.createElement('a');a.href=c.toDataURL();a.download='First-Light.png';a.click()}
const back=page==='Preview'?'Studio':page==='Original'?'Archive':'Home'
return <div className="dawn" data-home={home}>
<div className="scene"><img src="/dawn.png" alt="" style={{filter:fx}}/>
<div className="shine" style={{top:(53-level*.19)+'%',opacity:level/130}}/>
</div><div className={home?'veil':'veil dim'}/>
<header>{!home&&<button aria-label="Back" onClick={()=>go(back)}><ChevronLeft/></button>}<button onClick={()=>go('People')}>{who} <ChevronDown size={20}/></button></header>
{home?<><section className="verse"><div>{m.date}<button aria-label={on?'Mute':'Play ambient chord'} onClick={sound}>{on?<Volume2/>:<VolumeX/>}</button></div>
<h1 style={{fontWeight:font==='Light'?300:400,fontSize:line.length>85?'2.85cqh':line.length>58?'3.4cqh':'4.15cqh'}}>{line}</h1></section>
<section className="rise"><input type="range" aria-label="Sunrise" value={level} onChange={e=>sun(+e.target.value)}/><div>Slide to bring up the sun</div>
<button onClick={()=>go(page==='Preview'?'Studio':'Original')}>{page==='Preview'?'Return to Studio':m===original[2]?'Read original prayer':'Read original message'} <ArrowUpRight size={19}/></button></section></>:
<div className="body"><div key={page+tab} className="app-screen"><article><h2>{page==='Original'?m.date:page}</h2>
{page==='People'&&<><Install/>{Array.from(new Set(all.map(x=>x.name))).map(n=><button key={n} onClick={()=>{choose(all.find(x=>x.name===n)!);go('Archive')}}>{n} · {all.filter(x=>x.name===n).length} messages</button>)}
<h3>Add WhatsApp messages</h3><p>Paste one or more messages. Use month/day and a distinct name for each speaker. Saved in this browser only.</p>
<textarea placeholder="[12/19, 08:00] Name: Message" value={raw} onChange={e=>paste(e.target.value)}/>
{raw&&<p>{valid?fresh.length+' new messages · '+Array.from(new Set(fresh.map(x=>x.name))).join(', '):'Check the format of each message.'}</p>}
<button disabled={!valid||!fresh.length} onClick={()=>{if(store('light-import',[...all.slice(7),...fresh])){setAll([...all,...fresh]);paste('');choose(fresh[0]);go('Archive')}}}>Import messages</button></>}
{page==='Archive'&&<>{list.map(x=><button key={x.row} onClick={()=>choose(x)}><small>{x.date}</small>{x.body.split('\n')[0]}</button>)}<button onClick={()=>go('People')}>+ Import messages</button></>}
{page==='Original'&&<><small>{m.name} · Original WhatsApp message</small><p className="original">{m.body}</p><button onClick={()=>go('Studio')}>Make a card from this message</button></>}
{page==='Library'&&<><div className="tabs">{['Prayers','Jokes','Love notes','Everyday'].map(t=><button key={t} aria-pressed={t===tab} onClick={()=>filter(t)}>{t} · {items.filter(x=>x.kind===t).length}</button>)}</div>
<p>Explore the messages you select.</p>
{items.filter(x=>x.kind===tab).map(({p,x},i)=><div key={i}><button onClick={()=>choose(x)}><small>{x.date} ↗</small>{p}</button><button onClick={()=>{pick(x);edit(p);go('Studio')}}>Use in Studio →</button></div>)}</>}
{page==='Studio'&&<><small>{m.name} · {m.date} · Editable copy</small>
<textarea value={line} onChange={e=>edit(e.target.value)}/>
<div className="tabs">{parts(m.body).map(({p,kind},i)=><button key={i} onClick={()=>edit(p)}>{p.slice(0,18)}…</button>)}</div>
<h3>Light & type</h3><div className="tabs">{theme.map((t,i)=><button key={t} aria-pressed={style===i} onClick={()=>tone(i)}>{t}</button>)}{['Light','Regular'].map(t=><button key={t} aria-pressed={font===t} onClick={()=>type(t)}>{t}</button>)}</div>
<input aria-label="Light level" data-scroll-drag="ignore" type="range" value={level} onChange={e=>sun(+e.target.value)}/>
<button disabled={!line.trim()} onClick={()=>go('Preview')}>Preview interactive card ↗</button>
<button disabled={!line.trim()} onClick={download}>Download PNG</button>
<h3>Reusable designs</h3><input placeholder="Template name" value={title} onChange={e=>name(e.target.value)}/>
<button disabled={!title.trim()} onClick={()=>{const next=[...saved,{title,level,font,style,owner:m.name}];if(store('light-design',next)){save(next);name('');say('Design saved without message text.')}}}>Save template</button>
{saved.filter(s=>s.owner===m.name).map((s,i)=><button key={i} onClick={()=>{sun(s.level);type(s.font);tone(s.style);say('Applied '+s.title)}}>Apply {s.title}</button>)}</>}
<p role="status">{notice}</p></article></div></div>}
<nav>{[Archive,BookOpen,Layers].map((Icon,i)=>{const t=['Archive','Library','Studio'][i];return <button key={t} aria-pressed={(page==='Home'||page==='Original'?'Archive':page==='Preview'?'Studio':page)===t} onClick={()=>go(t)}><Icon strokeWidth={1.55}/>{t}</button>})}</nav></div>}

