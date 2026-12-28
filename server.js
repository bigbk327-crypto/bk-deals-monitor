const http=require('http');
const PORT=process.env.PORT||3000;
const FEEDS=[
 {name:'LowEndTalk',url:'https://lowendtalk.com/discussions/feed.rss'},
 {name:'NodeSeek',url:'https://www.nodeseek.com/rss.xml'},
 {name:'V2EX推广',url:'https://www.v2ex.com/feed/tab/deals.xml'}
];
const KEY=/\bfree\b|免费|0元|\$0|白嫖|赠送|giveaway|free tier|免费额度|送额度|promo code|优惠码/i;
let items=[],lastCheck=null,errors=[];
function parse(xml,src){
 const out=[];const blocks=xml.split(/<item[\s>]/).slice(1);
 for(const b of blocks.slice(0,60)){
  const t=(b.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/)||[])[1]||'';
  const l=(b.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/)||[])[1]||'';
  const d=(b.match(/<pubDate>([\s\S]*?)<\/pubDate>/)||[])[1]||'';
  const title=t.replace(/&amp;/g,'&').replace(/<[^>]+>/g,'').trim();
  if(title&&KEY.test(title))out.push({title,link:l.trim(),date:d.trim(),source:src});
 }
 return out;
}
async function check(){
 errors=[];let all=[];
 for(const f of FEEDS){
  try{const r=await fetch(f.url,{headers:{'user-agent':'bk-deals-monitor/1.0'},signal:AbortSignal.timeout(20000)});
   if(!r.ok)throw new Error('HTTP '+r.status);
   all=all.concat(parse(await r.text(),f.name));
  }catch(e){errors.push(f.name+': '+e.message)}
 }
 const seen=new Set();items=all.filter(i=>{const k=i.link||i.title;if(seen.has(k))return false;seen.add(k);return true}).slice(0,100);
 lastCheck=new Date().toISOString();
}
check();setInterval(check,30*60*1000);
http.createServer((req,res)=>{
 if(req.url.startsWith('/api')){
  res.writeHead(200,{'content-type':'application/json; charset=utf-8'});
  return res.end(JSON.stringify({lastCheck,errors,count:items.length,items}));
 }
 res.writeHead(200,{'content-type':'text/html; charset=utf-8'});
 const rows=items.map(i=>`<li><b>[${i.source}]</b> <a href="${i.link}">${i.title.replace(/</g,'&lt;')}</a> <small>${i.date}</small></li>`).join('');
 res.end(`<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JJ 羊毛监控</title><body style="font-family:system-ui;max-width:800px;margin:20px auto;padding:0 16px;line-height:1.6"><h2>免费服务器/域名/额度监控</h2><p>每30分钟检查 LowEndTalk、NodeSeek、V2EX。最近检查：${lastCheck||'启动中'}，命中 ${items.length} 条。${errors.length?'异常：'+errors.join('；'):''}</p><ul>${rows||'<li>暂无命中</li>'}</ul></body></html>`);
}).listen(PORT,'0.0.0.0',()=>console.log('listening',PORT));
