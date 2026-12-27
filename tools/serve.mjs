import http from 'http'; import fs from 'fs'; import path from 'path';
export function serve(root, port){ const types={'.js':'text/javascript','.html':'text/html; charset=utf-8','.jpg':'image/jpeg','.png':'image/png'};
 const s=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]); if(p.endsWith('/'))p+='index.html'; fs.readFile(path.join(root,p),(e,d)=>{ if(e){r.writeHead(404);return r.end();} r.writeHead(200,{'content-type':types[path.extname(p)]||'application/octet-stream'}); r.end(d);});}); return new Promise(ok=>s.listen(port,()=>ok(s))); }
