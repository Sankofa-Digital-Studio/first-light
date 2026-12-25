import {useState,useEffect} from 'react'
type Prompt=Event & {prompt:()=>Promise<void>}
let install:Prompt|undefined
let status='Preparing offline access…'
function update(){window.dispatchEvent(new Event('light-status'))}
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault()
  install=event as Prompt
  update()
})
window.addEventListener('appinstalled',()=>{install=undefined;update()})
const portable=location.protocol==='file:'
if(portable) status='Offline file · No server required'
else if('serviceWorker' in navigator && !document.querySelector('script[src="/src/responsive.tsx"]')){
  navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'})
    .then(()=>navigator.serviceWorker.ready)
    .then(()=>{status='Ready offline on this device';update()})
    .catch(()=>{status='Offline setup failed. Reconnect and reload.';update()})
}else status='Offline access needs a secure production build.'
export const standalone=portable||matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & {standalone?:boolean}).standalone)
export function Install(){
 const [,refresh]=useState(0)
 useEffect(()=>{
   const sync=()=>refresh(n=>n+1)
   window.addEventListener('light-status',sync)
   return ()=>window.removeEventListener('light-status',sync)
 },[])
 return <section><h3>First Light</h3><small>{status}</small>
 {!standalone&&(install?<button onClick={async()=>{const p=install;install=undefined;update();await p?.prompt()}}>Install First Light</button>:<p>Use your browser’s install menu. On iPhone, use Share → Add to Home Screen.</p>)}
 <p>Messages stay in this browser profile. Anyone using the profile can read them.</p></section>
}

