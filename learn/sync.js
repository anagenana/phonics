'use strict';
// Only the explicitly selected learner for this class can submit new activity.
// The fragment is consumed before any page navigation or publication of a class link.
window.YQSync = (() => {
 const api='https://yiqi-submit.scentedpaper128.chatgpt.site/api/submit';
 const clean=s=>String(s||'').toUpperCase().replace(/[\s-]+/g,'');
 const valid=s=>/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{16}$/.test(s);
 const hex=arr=>Array.from(arr,x=>x.toString(16).padStart(2,'0')).join('');
 const uid=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
 const root='yiqi:submit:';
 const activeName=c=>root+'active:'+c;
 const pendingName=p=>root+'pending:'+p.c+':'+p.scope+':';
 const stampName=(p,s)=>root+'sent:'+p.c+':'+p.scope+':'+s.w+':'+(s.l?.version||1);
 const keySuffix=p=>p.code.slice(-4);
 const cleanName=v=>String(v||'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,12);
 const localLabel=p=>(cleanName(p.nick)?esc(cleanName(p.nick))+' · 码尾 ':'学习码 · ')+keySuffix(p);
 const nameField=(v='')=>`<label for="local-nickname">孩子的本机昵称（选填）</label>
  <div class="codebox"><input id="local-nickname" value="${esc(cleanName(v))}" maxlength="12" autocomplete="off" spellcheck="false" placeholder="可以填小名，不用真实姓名"></div>
  <small>昵称只保存在本机，不上传。老师按学习码识别孩子。</small>`;
 const errors=new Map(),requests=new Set(),ram=new Map();
 const profile=c=>{
  try{
   const p=JSON.parse(localStorage.getItem(activeName(c)));
   if(p?.consent===1&&p.c===c&&valid(p.code)&&/^[a-f0-9]{64}$/.test(p.scope))return p;
  }catch{}
  return null;
 };
 const current=p=>!!p&&profile(p.c)?.scope===p.scope;
 const matching=s=>s?.p?.scope===profile(s.c.id)?.scope;
 let invite=null;
 function consume(){
  const hash=new URLSearchParams(location.hash.slice(1));
  if(!hash.has('join'))return;
  const code=clean(hash.get('join'));
  const c=(new URLSearchParams(location.search).get('c')||'').toUpperCase();
  try{history.replaceState(null,'',location.pathname+location.search);}catch{location.hash='';}
  if(c)invite={c,code:valid(code)?code:''};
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
  if(!pending(p)&&p.verified)return;
  requests.add(p.scope);errors.delete(p.scope);refresh();
  try{
   while(current(p)){
    const events=queue(p).slice(0,20);
    if(events.length===0&&p.verified)break;
    const status=await post({code:p.code,c:p.c,...events.length?{events}:{check:true}});
    if(status!=='ok'){errors.set(p.scope,status);break;}
    if(!p.verified&&current(p)){
     p.verified=true;
     try{saveProfile(p);}catch{}
    }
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
  if(!box)return;
  const s=round?.s||chosen;
  if(s&&matching(s))box.innerHTML=panelContent(s,!!round);
 }
 function panelContent(s,quiz){
  const p=profile(s.c.id);
  if(!p){
   return `<div class="sync-label">${ic('book',19)}<div><b>游客练习</b><small>${quiz?'成绩仅保存在本机。':'先绑定学习码，老师才能收到之后的练习记录。'}</small></div></div>
    ${quiz?'<a data-route class="sync-link" href="'+link(s.c)+'">去班级绑定</a>':'<button data-sync="bind" class="sync-action">绑定学习码</button>'}`;
  }
  const n=pending(p), busy=requests.has(p.scope),failed=errors.get(p.scope);
  let last;
  try{last=Number(localStorage.getItem(stampName(p,s)));}catch{}
  const state=busy?'正在提交…':failed==='error'?'未通过校验，请核对班级和学习码。':!p.verified?'学习码待验证':n?'保留在本机，联网后自动重试。':last?'本期练习已提交':'新勾选和答题记录将自动提交。';
  return `<div class="sync-label ${!busy&&(n||!p.verified)?'hold':''}">${ic(n||!p.verified?'info':'check',19)}<div><b>${localLabel(p)}${n&&!busy?'　'+n+' 条待补交':''}</b><small role="status">${state}</small></div></div>
   <div class="sync-actions">${!busy&&(!p.verified||n)?'<button data-sync="retry" class="sync-action">重试</button>':''}${!busy&&n?'<button data-sync="receipt" class="sync-link">微信回执</button>':''}
   ${quiz?'<a data-route class="sync-link" href="'+link(s.c)+'">回班级</a>':'<button data-sync="manage" class="sync-link">切换或退出</button>'}</div>`;
 }
 const panel=(s,quiz=false)=>`<section id="learner" class="learner" aria-label="学习码与提交状态">${panelContent(s,quiz)}</section>`;
 function manage(){
  const p=chosen?.p;
  if(!current(p))return;
  const n=pending(p);
  openDialog(`<h2 id="modal-title">管理学习码</h2><div class="sync-form"><b>${p.c} · ${localLabel(p)}</b>
   <button class="sync-link" data-sync="rename">修改本机昵称</button>
   <p>切换或退出会移除这个班的学习码，停止后续自动提交。已提交的记录仍保留在老师的后台。用原学习码重新绑定，可以继续查看当前设备保存的进度。</p>
   ${n?'<p class="hold">还有 '+n+' 条待补交。请先复制回执，或之后绑定原学习码再提交。</p><button data-sync="receipt" class="btn">查看微信回执</button>':''}
   <button data-sync="bind" class="btn">切换到另一个孩子</button>
   <button data-sync="logout" class="btn soft">退出并恢复游客练习</button></div>`);
 }
 function rename(){
  const p=chosen?.p;
  if(!current(p))return;
  openDialog(`<h2 id="modal-title">修改本机昵称</h2><form class="sync-form" id="rename-form">${nameField(p.nick)}<p>修改昵称不会切换孩子。要切换孩子，请重新绑定学习码。</p><button class="btn" type="submit">保存到本机</button></form>`);
  $('#rename-form').onsubmit=e=>{
   e.preventDefault();
   if(!current(p)){closeDialog();route(false);return;}
   try{
    saveProfile({...profile(p.c),nick:cleanName($('#local-nickname').value)});
    closeDialog();route(false);toast('本机昵称已更新。');
   }catch{toast('当前设备无法保存，请稍后重试。');}
  };
 }
 async function makeProfile(c,code,verified){
  // The local partition and ordinary WeChat receipts omit the reusable learning code.
  const scope=crypto.subtle?hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code)))):hex(crypto.getRandomValues(new Uint8Array(32)));
  return {c,code,scope,verified,consent:1,digest:!!crypto.subtle};
 }
 function bind(c,prefill=''){
  if(!data.classes.some(k=>k.id===c))return;
  openDialog(`<h2 id="modal-title">${c} · 绑定学习码</h2>
  <form id="bind-form" class="sync-form" autocomplete="off">
   ${nameField()}
   <label for="code">${prefill?'学习码已填好，请确认是老师私发给孩子的链接。':'请输入老师私发的 16 位学习码'}</label>
   <div class="codebox"><input type="password" id="code" value="${esc(prefill)}" placeholder="每个孩子使用自己的码" spellcheck="false" autocapitalize="characters" autocomplete="off" maxlength="32"><button type="button" id="reveal">显示</button></div>
   <p>绑定后，班号、学习码、任务勾选、游戏答题和练习时间将发送至境外云服务，供老师查看成绩和错题。不提交姓名，不上传之前的游客记录。</p>
   <p>本机会记住学习码，共用设备请切换或退出。不绑定也能练习。</p>
   <label class="consent"><input type="checkbox" id="consent"><span>我是监护人，同意将上述记录传至境外云服务，供老师跟进学习。</span></label>
   <div id="bind-message" role="status"></div>
   <button type="submit" id="confirm-bind" class="btn">同意并绑定</button>
   <button type="button" id="offline-bind" class="btn soft" hidden>先在本机暂存，联网后验证</button>
  </form>`);
  const form=$('#bind-form'), input=$('#code'), show=$('#reveal'), consent=$('#consent'), confirm=$('#confirm-bind'), msg=$('#bind-message'), offline=$('#offline-bind');
  show.onclick=()=>{input.type=input.type==='text'?'password':'text';show.textContent=input.type==='text'?'隐藏':'显示';};
  input.oninput=consent.onchange=()=>{msg.textContent='';offline.hidden=true;};
  const sign=async deferred=>{
   const code=clean(input.value);
   if(!valid(code)){msg.textContent='请核对 16 位学习码，注意不含 I、O、0 或 1。';return;}
   if(!consent.checked){msg.textContent='请监护人阅读并勾选同意后再绑定。';return;}
   if(!window.crypto?.getRandomValues){msg.textContent='当前浏览器版本较旧，请升级后再试。';return;}
   try{
    input.disabled=consent.disabled=offline.disabled=confirm.disabled=true;
    msg.textContent=deferred?'正在保存…':'正在验证学习码…';
    const status=deferred?'offline':await post({code,c,check:true});
    if(status==='error'){msg.textContent='验证未通过，请核对班级和学习码，或联系老师。';return;}
    if(!deferred&&status==='offline'){
     msg.textContent='暂时无法连接。可重试，或将练习暂存到本机。未验证时请核对学习码，再发回执给老师。';
     offline.hidden=false;return;
    }
    const p=await makeProfile(c,code,status==='ok');
    if(!form.isConnected||modal.hidden||chosen?.c.id!==c)return;
    p.nick=cleanName($('#local-nickname').value);
    saveProfile(p);
    closeDialog();route(false);
    toast(p.verified?'已绑定，之后的练习会自动提交。':'已暂存，请联网后验证或用回执补交。');
    if(p.verified)flush(p);
   }catch{msg.textContent='当前设备无法保存学习码，请允许浏览器存储后重试。';}
   finally{input.disabled=consent.disabled=offline.disabled=confirm.disabled=false;}
  };
  form.onsubmit=e=>{e.preventDefault();sign(false);};
  offline.onclick=()=>sign(true);
 }
 function receipts(p){
  const batches=[];
  let list=[];
  const encode=events=>'YQ1.'+btoa(JSON.stringify({...p.digest?{key:p.scope}:{code:p.code},c:p.c,events}));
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
    <p>请完整复制${list.length>1?'每一段':'下方'}回执，单独发给授课老师。回执含${p.digest?'学习记录':'完整学习码与学习记录'}，请勿转发到群里。</p>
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
 function inviteDialog(){
  if(!invite||!chosen||invite.c!==chosen.c.id)return;
  const {c,code}=invite;
  invite=null;
  const old=profile(c);
  if(old&&old.code===code){toast('正在使用已绑定的学习码 · '+keySuffix(old));return;}
  // Never let a different child inherit an already active session on a shared phone.
  if(old){localStorage.removeItem(activeName(c));route(false);}
  bind(c,code);
 }
 function resume(){
  if(!data)return;
  const s=round?.s||chosen;
  if(s&&!matching(s)){closeDialog();route(false);}
  consume();inviteDialog();takePost();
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
   case 'bind':bind(chosen.c.id);break;
   case 'manage':manage();break;
   case 'rename':rename();break;
   case 'logout':{
    const p=chosen.p;
    if(current(p)){
     localStorage.removeItem(activeName(p.c));
     try{sessionStorage.removeItem('yiqi:postctx');}catch{}
     closeDialog();$('#dialog').innerHTML='';route(false);
     toast('已退出本班学习码。');
    }
    break;
   }
   case 'retry':flush(profile(s.c.id));break;
   case 'receipt':receipt(s.p);break;
   case 'post':chosen?enterPost(chosen):selectPost();break;
   case 'enter-post':enterPost(edition(data.classes.find(c=>c.id===b.dataset.course)));break;
  }
 });
 window.addEventListener('hashchange',()=>{consume();if(data)inviteDialog();});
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
 return {profile,matching,record,panel,resume,refresh,localLabel};
})();
