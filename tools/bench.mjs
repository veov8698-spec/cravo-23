// Comparativo de desempenho (desktop e celular simulados).
// Uso:  npm i --no-save playwright && npx playwright install chromium
//       npm run build && cd tools && QD='?q=ultra' QM='?q=alta' node bench.mjs ../dist depois
// Sem GPU o Chromium renderiza por software: compare versões entre si, não leia como FPS de celular.
import { chromium } from 'playwright'; import { serve } from './serve.mjs';
const root=process.argv[2], tag=process.argv[3], port=+process.argv[4]||8801; const s=await serve(root,port);
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-precise-memory-info']});
const P={desktop:{viewport:{width:1280,height:720},deviceScaleFactor:1},mobile:{viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true}};
for(const [name,o] of Object.entries(P).filter(([n])=>!process.env.ONLY||process.env.ONLY==n)){
 const c=await b.newContext(o); const pg=await c.newPage(); const errs=[]; let bytes=0,reqs=0;
 pg.on('pageerror',e=>errs.push(e.message)); pg.on('console',m=>{if(m.type()=='error')errs.push(m.text())});
 pg.on('response',async r=>{if(r.url().includes('localhost')){try{bytes+=(await r.body()).length;reqs++}catch{}}});
 await pg.route(/fonts\.g/,r=>r.abort()); await pg.addInitScript(()=>{self.__TEST=1;let a=12345;Math.random=()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296}});
 const t0=Date.now(); await pg.goto(`http://localhost:${port}/`+(name=='desktop'?process.env.QD||'':process.env.QM||'')); await pg.waitForFunction(()=>self.G&&G.ready,null,{timeout:400000}); const load=Date.now()-t0;
 const res=await pg.evaluate(async()=>{ const R=G.R, gl=R.getContext(), px=new Uint8Array(4); let calls=0,tris=0,passes=0; const rr=R.render.bind(R); R.render=(a,b)=>{rr(a,b);calls+=R.info.render.calls;tris+=R.info.render.triangles;passes++;};
  const sync=()=>{R.setRenderTarget(null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)};
  const frame=()=>{const a=performance.now();G.tick(1/60);const b=performance.now();G.draw();sync();return [b-a,performance.now()-b]};
  for(let i=0;i<1;i++)frame();
  const run=(n)=>{calls=tris=passes=0;const c=[],d=[];for(let i=0;i<n;i++){const [a,b]=frame();c.push(a);d.push(b)} const avg=x=>+(x.reduce((s,v)=>s+v,0)/x.length).toFixed(1); return {cpuMs:avg(c),drawMs:avg(d),drawMaxMs:+Math.max(...d).toFixed(1),calls:Math.round(calls/n),tris:Math.round(tris/n),passes:+(passes/n).toFixed(1)}};
  const idle=run(2);
  G.V.td=14; G.V.d=14; frame(); const zoom=run(2);
  return {idle,zoom,buffer:[G.post.w,G.post.h],shadow:G.LT.k.shadow.mapSize.x,geo:R.info.memory.geometries,tex:R.info.memory.textures,programs:R.info.programs.length,heapMB:Math.round(performance.memory.usedJSHeapSize/1048576)};
 });
 console.log(tag,name,JSON.stringify({loadMs:load,KB:Math.round(bytes/1024),reqs,...res,errs:errs.slice(0,5)}));
 await pg.screenshot({path:`${tag}-${name}.png`}); await c.close();
}
await b.close(); s.close();
