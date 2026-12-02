/* The same parser is used to create a local worker on file:// and HTTP pages. */
(function(root){
function workerMain(){
const clean = v => String(v ?? '').trim();
function phone(v) { let s=clean(v); if(!s || !/^[+\d\s().-]+$/.test(s)) return null; let d=s.replace(/\D/g,''); if(d.startsWith('0062')) d=d.slice(2); else if(d.startsWith('0')) d='62'+d.slice(1); else if(d.startsWith('8')) d='62'+d; return /^62\d{7,13}$/.test(d)?d:null; }
const header = v => clean(v).toLowerCase().replace(/[\s_()-]/g,'');
async function scan(file, kind, targets, stats) {
  let decoder=new TextDecoder('utf-8',{fatal:true}), separator=null, first='', row=[], cell='', quoted=false, afterQuote=false, skipLF=false, columns=null, rowCount=0;
  function consumeRow(){ row.push(cell); cell=''; let values=row; row=[]; if(!values.some(x=>clean(x))) return;
    if(!columns){ let h=values.map(header); let p=h.findIndex(x=>['mobilenumberstandard','phonenumber','phone','usermsisdn','customerphone','mobilenumber'].includes(x)); let id=h.indexOf('id'); if(p<0 || (kind==='master'&&id<0)) throw Error(kind==='master'?'Master CSV requires ID and Mobile Number (Standard) columns.':'Audience CSV requires a phone number column.'); columns={p,id,moe:h.indexOf('moengageid'),name:h.indexOf('name'),email:h.findIndex(x=>['emailstandard','email'].includes(x)),batch:h.indexOf('wabatch')}; return; }
    rowCount++; let raw=clean(values[columns.p]), p=phone(raw); if(!p){stats.invalid++;return;}
    if(kind==='audience'){if(!targets.has(p))targets.set(p,{phone:p,found:false,ids:new Set(),moe:new Set(),profiles:new Map()});}
    else if(targets.has(p)){let x=targets.get(p);x.found=true;let profile={id:clean(values[columns.id]),moe:columns.moe>=0?clean(values[columns.moe]):'',name:columns.name>=0?clean(values[columns.name]):'',email:columns.email>=0?clean(values[columns.email]):'',batch:columns.batch>=0?clean(values[columns.batch]):''};if(profile.id)x.ids.add(profile.id);if(profile.moe)x.moe.add(profile.moe);x.profiles.set(JSON.stringify(profile),profile)}
  }
  function process(text, last=false){for(let i=0;i<text.length;i++){let c=text[i];if(skipLF){skipLF=false;if(c==='\n')continue;}
    if(quoted){if(afterQuote){if(c==='"'){cell+='"';afterQuote=false;continue}quoted=false;afterQuote=false;if(c!==separator&&c!=='\r'&&c!=='\n')throw Error('Invalid CSV quotation.');}else {if(c==='"')afterQuote=true;else cell+=c;continue;}}
    if(c==='"'){if(cell)throw Error('Invalid CSV quotation.');quoted=true;}else if(c===separator){row.push(cell);cell='';}else if(c==='\r'||c==='\n'){consumeRow();if(c==='\r')skipLF=true;}else cell+=c;
  } if(last){if(quoted&&!afterQuote)throw Error('Unclosed quoted CSV field.');if(cell||row.length)consumeRow();if(!columns)throw Error('CSV header is missing.');}}
  const chunk=1024*1024; for(let pos=0;pos<file.size;pos+=chunk){let str=decoder.decode(await file.slice(pos,Math.min(pos+chunk,file.size)).arrayBuffer(),{stream:true});if(separator===null){first+=str;let end=first.search(/[\r\n]/);if(end<0&&pos+chunk<file.size)continue;let head=first.slice(0,end<0?undefined:end);separator=(head.match(/;/g)||[]).length>(head.match(/,/g)||[]).length?';':',';str=first.replace(/^\uFEFF/,'');first='';}process(str);postMessage({type:'progress',kind,percent:Math.min(100,Math.round((pos+chunk)/file.size*100)),rows:rowCount});}
  process(decoder.decode(),true);stats.rows=rowCount;
}
self.onmessage=async e=>{try{let {master,audiences,manual}=e.data,targets=new Map(),a={rows:0,invalid:0},m={rows:0,invalid:0};for(const line of manual.split(/[\r\n,;]+/)){if(!line.trim())continue;let p=phone(line);if(p&&!targets.has(p))targets.set(p,{phone:p,found:false,ids:new Set(),moe:new Set(),profiles:new Map()});else if(!p)a.invalid++;}for(const file of audiences){let s={rows:0,invalid:0};await scan(file,'audience',targets,s);a.rows+=s.rows;a.invalid+=s.invalid;}if(!targets.size)throw Error('Add at least one valid phone number in the audience CSV or search box.');await scan(master,'master',targets,m);postMessage({type:'complete',audience:a,master:m,results:[...targets.values()].map(x=>({...x,ids:[...x.ids],moe:[...x.moe],profiles:[...x.profiles.values()]}))});}catch(error){postMessage({type:'error',message:error.message||'Unable to read CSV.'});}};
}
if(typeof window !== 'undefined') root.moengageWorkerSource='('+workerMain.toString()+')();';
else workerMain();
})(globalThis);
