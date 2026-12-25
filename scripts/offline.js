self.addEventListener('install',event=>{
  event.waitUntil(caches.open(key).then(cache=>cache.addAll(files.map(file=>new Request(file,{cache:'reload'})))))
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys()){
      if(name.startsWith('first-light-') && name!==key) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url)
  if(req.method!=='GET'||url.origin!==self.location.origin)return
  const file=req.mode==='navigate' && url.pathname==='/'?'/index.html':url.pathname
  if(!files.includes(file))return
  event.respondWith(caches.open(key).then(async cache=>(await cache.match(file))||fetch(req)))
})
