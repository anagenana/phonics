'use strict';
// Only the explicitly selected learner for this class can submit new activity.
// The fragment is consumed before any page navigation or publication of a class link.
window.YQSync = (() => {
 const api='https://yiqi-submit.scentedpaper128.chatgpt.site/api/submit';
 const valid=s=>/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{16}$/.test(s);
 const hex=arr=>Array.from(arr,x=>x.toString(16).padStart(2,'0')).join('');
 const uid=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
 const root='yiqi:submit:';
 const activeName=c=>root+'active:'+c;
 const pendingName=p=>root+'pending:'+p.c+':'+p.scope+':';
 const stampName=(p,s)=>root+'sent:'+p.c+':'+p.scope+':'+s.w+':'+(s.l?.version||1);
 const normalize=s=>String(s||'').trim().replace(/\s+/g,' ');
 const validAlias=s=>typeof s==='string'&&s.length<=24&&/^[A-Za-z](?:[A-Za-z '-]*[A-Za-z])?$/.test(s);
 const validIdentity=(p,c)=>p?.consent===2&&p.c===c&&validAlias(p.alias)&&/^[a-f0-9]{32}$/.test(p.token)&&/^[a-f0-9]{64}$/.test(p.scope);
 const localLabel=p=>esc(p.consent===2?p.alias:p.nick||'已登记的孩子');
 const registered=p=>root+'accepted:'+p.c+':'+p.scope;
 const errors=new Map(),requests=new Set(),ram=new Map();
 const profile=c=>{
  try{
   const p=JSON.parse(localStorage.getItem(activeName(c)));
   if(validIdentity(p,c))return p;
   if(p?.consent===1&&p.c===c&&valid(p.code)&&/^[a-f0-9]{64}$/.test(p.scope))return p;
  }catch{}
  return null;
 };
 const current=p=>!!p&&profile(p.c)?.scope===p.scope;
 const matching=s=>s?.p?.scope===profile(s.c.id)?.scope;
 function consume(){
  if(!new URLSearchParams(location.hash.slice(1)).has('join'))return;
  try{history.replaceState(null,'',location.pathname+location.search);}catch{location.hash='';}
 }
 consume();
 function queue(p){
  const prefix=pendingName(p), result=new Map();
  try{
   for(let i=0,n=localStorage.length;i<n;i++){
    const k=localStorage.key(i);
    if(k?.startsWith(prefix)){
     try{const e=JSON.parse(localStorage.getItem(k));if(e.c===p.c&&prefix+e.id===k)result.set(k,e);}catch{}
    }
   }
  }catch{}
  for(const [k,e] of ram)if(k.startsWith(prefix))result.set(k,e);
  return Array.from(result.values()).sort((a,b)=>a.at-b.at);
 }
 function pending(p){return p&&queue(p).length;}
 function saveProfile(p){localStorage.setItem(activeName(p.c),JSON.stringify(p));}
 function setPending(p,e){
  const k=pendingName(p)+e.id;
  try{localStorage.setItem(k,JSON.stringify(e));}
  catch{ram.set(k,e);toast('本机存储空间不足，请在离开前提交或复制回执。');}
 }
 function record(s,k,a,source){
  const p=s?.p;
  if(!p||!s.l||!matching(s))return;
  const e={id:source?.id||uid(),at:source?.at||Date.now(),c:p.c,w:s.w,v:s.l.version||1,k,a};
  setPending(p,e);flush(p);refresh();
 }
 async function post(body){
  if(!window.AbortController||!window.fetch){
   return new Promise(resolve=>{
    try{
     const req=new XMLHttpRequest();req.open('POST',api,true);req.timeout=8500;
     req.setRequestHeader('Content-Type','text/plain;charset=UTF-8');
     req.onerror=req.ontimeout=req.onabort=()=>resolve('offline');
     req.onload=()=>{try{
      const out=JSON.parse(req.responseText);
      if(req.status===200&&out?.ok)resolve('ok');
      else if(req.status>=400&&req.status<500&&req.status!==429&&out?.ok===false)resolve('error');
      else resolve('offline');
     }catch{resolve('offline')}};
     req.send(JSON.stringify(body));
    }catch{resolve('offline');}
   });
  }
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),8500);
  try{
   const response=await fetch(api,{method:'POST',mode:'cors',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
    headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(body),signal:ctrl.signal});
   const out=await response.json();
   if(response.ok&&out?.ok===true)return 'ok';
   if(response.status>=400&&response.status<500&&response.status!==429&&out?.ok===false)return 'error';
   if(response.ok&&out?.ok===false)return 'error';
  }catch{}finally{clearTimeout(timer);}
  return 'offline';
 }
 async function flush(p){
  if(!current(p)||requests.has(p.scope))return;
  if(!pending(p))return;
  requests.add(p.scope);errors.delete(p.scope);refresh();
  try{
   while(current(p)){
    const events=queue(p).slice(0,20);
    if(!events.length)break;
    const body=p.consent===2?{c:p.c,token:p.token,consent:2,events}:{c:p.c,code:p.code,events};
    if(p.consent===2&&!localStorage.getItem(registered(p)))body.alias=p.alias;
    const status=await post(body);
    if(status!=='ok'){errors.set(p.scope,status);break;}
    if(p.consent===2){try{localStorage.setItem(registered(p),'1');}catch{}}
    for(const e of events){
     const k=pendingName(p)+e.id;
     ram.delete(k);
     try{
      localStorage.removeItem(k);
      localStorage.setItem(stampName(p,{w:e.w,l:{version:e.v}}),String(Date.now()));
     }catch{}
    }
    if(events.some(e=>queue(p).some(old=>old.id===e.id))){errors.set(p.scope,'offline');break;}
   }
  }finally{requests.delete(p.scope);refresh();}
 }
 function refresh(){
  const box=$('#learner');
  if(!box||box.querySelector('#join-form'))return;
  const s=round?.s||chosen;
  if(s&&matching(s))box.innerHTML=panelContent(s,!!round);
 }
 const guests=new Set();
 function joinForm(){
  return `<form class="join-form" id="join-form" autocomplete="off">
   <div class="join-name"><label for="learner-name">${ic('book',20)} 孩子的课堂英文名</label>
    <input id="learner-name" lang="en" inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" maxlength="64" placeholder="例如 Lily W" aria-describedby="join-hint">
    <small id="join-hint">请用昵称，勿填真实姓名。同班重名可用 Lily W、Lily M 区分。</small>
   </div>
   <div class="join-confirm">
    <label class="consent"><input type="checkbox" id="consent"><span>我是监护人，同意将英文昵称、班级、设备随机标识、任务勾选、游戏答题和练习时间发送至境外云服务，供老师跟进学习。可联系老师删除。</span></label>
    <div id="bind-message" role="alert"></div>
    <div class="join-actions"><button type="submit" id="confirm-bind" class="sync-action">记住并自动提交</button><button type="button" data-sync="guest" class="sync-link">游客练习，不提交</button></div>
   </div>
  </form>`;
 }
 function panelContent(s,quiz){
  const p=profile(s.c.id);
  if(!p){
   if(!quiz&&!guests.has(s.c.id))return joinForm();
   return `<div class="sync-label">${ic('book',19)}<div><b>游客练习 · 未提交</b><small>仅保存在本机。填写英文名后只提交新记录。</small></div></div>
    ${quiz?'<a data-route class="sync-link" href="'+link(s.c)+'">去班级填英文名</a>':'<button data-sync="bind" class="sync-action">填写英文名</button>'}`;
  }
  const n=pending(p),busy=requests.has(p.scope),failed=errors.get(p.scope);
  let last;
  try{last=Number(localStorage.getItem(stampName(p,s)));}catch{}
  const state=busy?'正在提交…':failed==='error'?'提交未成功，请联系老师或发微信回执。':n?'已保留在本机，联网后自动重试。':last?'本期练习已提交':'之后的勾选和答题会自动提交。';
  return `<div class="sync-label ${!busy&&n?'hold':''}">${ic(n?'info':'check',19)}<div><b>${localLabel(p)}${n&&!busy?'　'+n+' 条待补交':''}</b><small role="status">${state}</small></div></div>
   <div class="sync-actions">${!busy&&n?'<button data-sync="retry" class="sync-action">重试</button><button data-sync="receipt" class="sync-link">微信回执</button>':''}
   ${quiz?'<a data-route class="sync-link" href="'+link(s.c)+'">回班级</a>':'<button data-sync="manage" class="sync-link">切换或退出</button>'}</div>`;
 }
 const panel=(s,quiz=false)=>`<section id="learner" class="learner" aria-label="孩子的英文名与提交状态">${panelContent(s,quiz)}</section>`;
 function manage(){
  const p=chosen?.p;
  if(!current(p))return;
  const n=pending(p);
  openDialog(`<h2 id="modal-title">切换或退出</h2><div class="sync-form"><b>${p.c} · ${localLabel(p)}</b>
   <p>退出后，本班停止自动提交。老师收到的记录会保留，如需删除请联系老师。${p.consent===2?'在这台设备上重新输入相同英文名，可继续原有进度。':'当前使用旧版登记。请先保留待补交的回执，以后填写英文名会从新记录开始。'}</p>
   ${n?'<p class="hold">还有 '+n+' 条待补交，建议先复制回执。</p><button data-sync="receipt" class="btn">查看微信回执</button>':''}
   <button data-sync="switch" class="btn">切换到另一个孩子</button>
   <button data-sync="logout" class="btn soft">退出并恢复游客练习</button></div>`);
 }
 function askGuest(){
  if(!$('#join-form'))return true;
  $('#bind-message').textContent='请先登记英文名，或选择「游客练习，不提交」。';
  $('#learner').scrollIntoView({block:'center',behavior:'smooth'});
  return false;
 }
 async function makeProfile(c,alias){
  const nameKey=root+'identity:'+c+':'+alias.toLowerCase();
  const existing=JSON.parse(localStorage.getItem(nameKey));
  const token=validIdentity(existing,c)&&existing.alias.toLowerCase()===alias.toLowerCase()?existing.token:uid();
  const p={c,token,alias:existing?.token===token?existing.alias:alias,consent:2};
  if(existing?.token===token)return existing;
  p.scope=hex(crypto.getRandomValues(new Uint8Array(32)));
  p.digest=false;
  try{
   p.scope=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
   p.digest=true;
  }catch{}
  const concurrent=JSON.parse(localStorage.getItem(nameKey));
  if(validIdentity(concurrent,c)&&concurrent.alias.toLowerCase()===alias.toLowerCase())return concurrent;
  localStorage.setItem(nameKey,JSON.stringify(p));
  return p;
 }
 document.addEventListener('submit',async e=>{
  if(e.target.id!=='join-form')return;
  e.preventDefault();
  const form=e.target, input=$('#learner-name'), consent=$('#consent'), confirm=$('#confirm-bind'), msg=$('#bind-message');
  const c=chosen?.c.id,alias=normalize(input.value);
  if(!c||!matching(chosen)){route(false);return;}
  if(!validAlias(alias)){msg.textContent='请输入 1 到 24 个字符，首尾用英文字母，中间可用空格、英文短横或撇号。';return;}
  if(!consent.checked){msg.textContent='请监护人阅读并勾选同意，或选游客练习。';return;}
  if(!window.crypto?.getRandomValues){msg.textContent='请更新浏览器后再登记，也可以先使用游客练习。';return;}
  try{
   input.disabled=consent.disabled=confirm.disabled=true;
   const p=await makeProfile(c,alias);
   if(!form.isConnected||chosen?.c.id!==c||!matching(chosen))return;
   saveProfile(p);
   guests.delete(c);
   route(false);toast('已记住 '+p.alias+'，只提交之后的新练习。');
   flush(p);
  }catch{msg.textContent='无法保存，请允许浏览器使用本机存储，或使用游客练习。';}
  finally{input.disabled=consent.disabled=confirm.disabled=false;}
 });

 function receipts(p){
  const batches=[];
  let list=[];
  const who=p.consent===2?{alias:p.alias,consent:2,...(p.digest?{key:p.scope}:{token:p.token})}:(p.digest?{key:p.scope}:{code:p.code});
  const encode=events=>'YQ1.'+btoa(JSON.stringify({...who,c:p.c,events}));
  for(const e of queue(p)){
   if(list.length&&(list.length>=20||encode([...list,e]).length>1600)){batches.push(encode(list));list=[];}
   list.push(e);
  }
  if(list.length)batches.push(encode(list));
  return batches;
 }
 function receipt(p){
  if(!current(p))return;
  const list=receipts(p);
  if(!list.length){closeDialog();toast('没有待补交的记录。');return;}
  let i=0;
  const show=()=>{
   openDialog(`<h2 id="modal-title">微信回执 · ${i+1} / ${list.length}</h2>
   <div class="sync-form">
    <b>${p.c} · ${localLabel(p)}</b>
    <p>请完整复制${list.length>1?'每一段':'下方'}回执，单独发给授课老师。回执含孩子的${p.digest?'学习记录':'随机标识与学习记录'}，请勿转发到群里。</p>
    <textarea id="receipt" readonly aria-label="待补交回执" spellcheck="false">${esc(list[i])}</textarea>
    <button id="copy-receipt" class="btn">${ic('copy',17)} 复制本段回执</button>
    <div class="receipt-actions">${i?'<button id="prev-receipt" class="sync-link">上一段</button>':''}${i+1<list.length?'<button id="next-receipt" class="sync-link">下一段</button>':''}</div>
    <small>复制不会自动发送。联网后仍会重试，老师端会去重。</small>
   </div>`);
   $('#copy-receipt').onclick=async()=>{
    try{await navigator.clipboard.writeText(list[i]);toast('已复制，请私发给老师。');}
    catch{const v=$('#receipt');if(v){v.focus();v.select();v.setSelectionRange(0,v.value.length);toast('长按选中文字，复制给老师。');}}
   };
   if($('#prev-receipt'))$('#prev-receipt').onclick=()=>{i--;show();};
   if($('#next-receipt'))$('#next-receipt').onclick=()=>{i++;show();};
  };
  show();
 }
 function enterPost(s){
  if(!s?.l||!s.c.phonics||!s.p||!matching(s)){location.assign('../');return;}
  try{sessionStorage.setItem('yiqi:postctx',JSON.stringify({c:s.c.id,w:s.w,v:s.l.version||1,scope:s.p.scope}));}
  catch{toast('无法暂存成绩，请允许浏览器存储后再试。');return;}
  location.assign('../#yiqi');
 }
 function selectPost(){
  const list=data.classes.filter(c=>c.phonics&&profile(c.id)&&datesFor(c).length);
  if(!list.length){location.assign('../');return;}
  openDialog(`<h2 id="modal-title">选择成绩所属班级</h2><div class="sync-form">
   ${list.map(c=>`<button class="btn" data-sync="enter-post" data-course="${c.id}">${c.id} · ${localLabel(profile(c.id))}</button>`).join('')}
   <a class="btn soft" href="../">游客练习，不提交成绩</a></div>`);
 }
 function takePost(){
  try{
   for(let n=sessionStorage.length-1;n>=0;n--){
    const k=sessionStorage.key(n);
    if(!k?.startsWith('yiqi:post:'))continue;
    let r;
    try{r=JSON.parse(sessionStorage.getItem(k));}catch{continue;}
    const c=data.classes.find(x=>x.phonics&&x.id===r?.ctx?.c);
    if(!c)continue;
    const s=edition(c,r.ctx.w);
    if(s.p&&r.ctx.scope===s.p.scope&&s.w===r.ctx.w&&s.l&&(s.l.version||1)===r.ctx.v&&k==='yiqi:post:'+r.id&&/^[a-f0-9]{32}$/.test(r.id)&&r.answers?.length===10){
     record(s,'post',r.answers,r);
     sessionStorage.removeItem(k);
    }
   }
  }catch{}
 }
 function resume(){
  if(!data)return;
  const s=round?.s||chosen;
  if(s&&!matching(s)){closeDialog();route(false);}
  consume();takePost();
  for(const c of data.classes){
   const p=profile(c.id);
   if(p)flush(p);
  }
  refresh();
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-sync]');
  if(!b||b.disabled||!data)return;
  const s=round?.s||chosen;
  if(s&&!matching(s)){closeDialog();route(false);return;}
  e.preventDefault();
  switch(b.dataset.sync){
   case 'bind':guests.delete(chosen.c.id);route(false);$('#learner-name')?.focus();break;
   case 'guest':guests.add(chosen.c.id);route(false);toast('游客练习仅保留在本机，不会提交。');break;
   case 'manage':manage();break;
   case 'switch':
   case 'logout':{
    const p=chosen.p;
    if(current(p)){
     localStorage.removeItem(activeName(p.c));
     try{sessionStorage.removeItem('yiqi:postctx');}catch{}
     const switching=b.dataset.sync==='switch';
     if(switching)guests.delete(p.c);else guests.add(p.c);
     closeDialog();route(false);
     if(switching)$('#learner-name')?.focus();else toast('已退出，游客练习不会提交。');
    }
    break;
   }
   case 'retry':flush(profile(s.c.id));break;
   case 'receipt':receipt(s.p);break;
   case 'post':chosen?enterPost(chosen):selectPost();break;
   case 'enter-post':enterPost(edition(data.classes.find(c=>c.id===b.dataset.course)));break;
  }
 });
 window.addEventListener('hashchange',consume);
 window.addEventListener('online',resume);
 window.addEventListener('pageshow',e=>{if(e.persisted)resume();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume();});
 window.addEventListener('storage',e=>{
  if(!data)return;
  if(!e.key||e.key.startsWith(root+'active:')){
   const s=round?.s||chosen;
   if(!s||!matching(s)){closeDialog();route(false);}
   else refresh();
  }else if(e.key.startsWith(root))refresh();
 });
 return {profile,matching,record,panel,resume,refresh,localLabel,askGuest};
})();
