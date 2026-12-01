import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import * as tus from 'https://esm.sh/tus-js-client@4.3.1';
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
import {workflows} from './workflows.js';
import {mountRFQGrid} from './rfq-grid.js';
const inviteLink = new URLSearchParams(location.hash.slice(1));
const invitation = new URLSearchParams(location.search).get('setup')==='1' || inviteLink.get('type')==='recovery';
const app=document.querySelector('#app'), modal=document.querySelector('#modal'), toast=document.querySelector('#toast');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const db=createClient(SUPABASE_URL,SUPABASE_KEY); let user,profile,permissions=[],records=[],suppliers=[],alerts=[],page='Dashboard',filter=null,query='',channel,refreshTimer;
const kinds={'Purchase Orders':'PO','RFQs':'RFQ','Shipments':'Shipment','Payments':'Payment','Claims':'Claim','Products':'Product'};
const statuses={PO:['Draft','Confirmed','In Production','QC','Ready to Ship','In Transit','Received','Completed','Cancelled'],RFQ:['Open','Quoted','Accepted','Closed'],Shipment:['Planned','Booked','In Transit','Arrived','Received'],Payment:['Due','Part Paid','Paid'],Claim:['Open','Reviewing','Resolved','Closed'],Product:['Active','Inactive']};
const staff=()=>['importer','employee'].includes(profile?.role);
const has=cap=>permissions.includes(cap);
const writeKind=kind=>staff()&&has(({Shipment:'shipping',Payment:'payment_write',Claim:'claims'})[kind]||'orders')&&(kind!=='Payment'||has('payment_view'));
const extra=workflows({db,tus,url:SUPABASE_URL,esc,checked,action,note,current:()=>({profile,user,permissions,records}),show}); const supplierName=id=>suppliers.find(s=>s.id===id)?.name||'Unknown';
function note(t){toast.textContent=t;setTimeout(()=>{if(toast.textContent===t)toast.textContent=''},5000)}
async function checked(p){const {data,error}=await p;if(error)throw Error(error.message);return data}
function action(fn){return async e=>{try{await fn(e)}catch(err){note(err.message)}}}
function bind(id,fn){document.getElementById(id)?.addEventListener('click',action(fn))}
function login(message=''){app.innerHTML=`<div class="login"><h1>SupplyFlow V2.1</h1><p>Global Waves Limited · Secure supplier portal</p><p>${esc(message)}</p><form id="login"><label>Email<input type="email" name="email" required></label><label>Password<input type="password" name="password" required></label><button class="primary">Sign in</button></form></div>`;document.querySelector('#login').onsubmit=action(async e=>{e.preventDefault();const f=new FormData(e.target);await checked(db.auth.signInWithPassword({email:f.get('email'),password:f.get('password')}));await start()})}
async function allRows(makeQuery){
  const rows=[];
  for(let from=0;;from+=200){
    const chunk=await checked(makeQuery().range(from,from+199));
    rows.push(...chunk);
    if(chunk.length<200)return rows;
  }
}
async function load(){permissions=await checked(db.rpc('sf21_context'));[records,suppliers,alerts]=await Promise.all([allRows(()=>db.from('records').select('*').order('created_at',{ascending:false}).order('id')),allRows(()=>db.from('suppliers').select('*').order('name').order('id')),checked(db.from('alerts').select('*').order('created_at',{ascending:false}).limit(200))]);render()}
async function start(){const session=(await db.auth.getSession()).data.session;if(!session){login();return}user=session.user;profile=await checked(db.from('profiles').select('*').eq('id',user.id).maybeSingle());if(!profile){await db.auth.signOut();login('Your administrator must assign your account a role.');return}await load();if(channel)await db.removeChannel(channel);channel=db.channel('portal').on('postgres_changes',{event:'*',schema:'public',table:'records'},schedule).on('postgres_changes',{event:'*',schema:'public',table:'alerts'},schedule).on('postgres_changes',{event:'*',schema:'public',table:'suppliers'},schedule).subscribe()}
function schedule(){clearTimeout(refreshTimer);refreshTimer=setTimeout(action(load),300)}
const metrics=[['Open orders',r=>r.kind==='PO'&&!['Completed','Cancelled','Received'].includes(r.status)],['In production',r=>r.kind==='PO'&&r.status==='In Production'],['Ready to ship',r=>r.kind==='PO'&&r.status==='Ready to Ship'],['In transit',r=>r.kind==='Shipment'&&r.status==='In Transit'],['Payments due',r=>r.kind==='Payment'&&r.status!=='Paid'],['Open claims',r=>r.kind==='Claim'&&!['Resolved','Closed'].includes(r.status)]];
function go(p,f=null){page=p;filter=f;query='';render()}
function table(rows){return `<div class="panel"><table><thead><tr><th>Reference</th><th>Title</th><th>Supplier</th><th>Status</th><th>Amount</th><th>ETA / Due</th><th>Progress</th><th></th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${esc(r.reference)}</b></td><td>${esc(r.title)}</td><td>${esc(supplierName(r.supplier_id))}</td><td><span class="tag">${esc(r.status)}</span></td><td>${esc(r.currency)} ${Number(r.amount).toLocaleString()}</td><td>${esc(r.eta||r.due||'—')}</td><td>${r.progress}%</td><td><button data-record="${r.id}">Open</button></td></tr>`).join('')||'<tr><td colspan="8">No records yet.</td></tr>'}</tbody></table></div>`}
function render(){const nav=['Dashboard','Suppliers','Purchase Orders','RFQs','Shipments','Freight Quotations','Customs Documents',...Object.keys(kinds).slice(3).filter(n=>n!=='Payments'||has('payment_view')),'Alerts'];let body='';if(page==='Dashboard'){body=`<div class="head"><div><h1>Operations overview</h1><p>Live purchasing, production and shipping.</p></div>${writeKind('PO')?'<button class="primary" id="new">+ New purchase order</button>':''}</div><div class="metrics">${metrics.map(([n,f],i)=>`<button class="metric" data-metric="${i}">${n}<b>${records.filter(f).length}</b><span>View records →</span></button>`).join('')}</div><div class="panel"><h2>Needs attention</h2>${alerts.filter(a=>!a.seen).slice(0,5).map(a=>`<p>${esc(a.body)} <button data-record="${a.record_id}">Open</button></p>`).join('')||'<p>No unread alerts.</p>'}</div><h2>Recent purchase orders</h2>${table(records.filter(r=>r.kind==='PO').slice(0,8))}`}
else if(page==='Suppliers'){body=`<div class="head"><h1>Suppliers</h1>${staff()&&has('suppliers')?'<button id="addSupplier" class="primary">+ Add supplier</button>':''}</div><div class="panel"><table><thead><tr><th>Name</th><th>Country</th><th>Email</th><th></th></tr></thead><tbody>${suppliers.map(s=>`<tr><td>${esc(s.name)}</td><td>${esc(s.country)}</td><td>${esc(s.email)}${s.updated_at?`<br><small>${esc(new Date(s.updated_at).toLocaleString())}</small>`:''}</td><td>${staff()&&has('suppliers')?`<button data-supplier="${s.id}">Edit</button>`:''}</td></tr>`).join('')||'<tr><td colspan="4">No suppliers yet.</td></tr>'}</tbody></table></div>`}
else if(page==='Alerts'){body=`<div class="head"><h1>Notifications</h1><button id="readAll">Mark all read</button></div><div class="panel">${alerts.map(a=>`<p>${a.seen?'':'● '}${esc(a.body)} · ${esc(new Date(a.created_at).toLocaleString())} <button data-record="${a.record_id}">Open</button></p>`).join('')||'<p>No alerts yet.</p>'}</div>`}
else if(page==='Customs Documents'||page==='Freight Quotations'){
  const isFreight=page==='Freight Quotations';
  const term=query.toLowerCase();
  const rows=records.filter(r=>(r.kind==='Shipment'||(!isFreight&&r.kind==='PO'))&&[r.reference,r.title,supplierName(r.supplier_id)].some(v=>String(v).toLowerCase().includes(term)));
  body=`<div class="head"><div><h1>${esc(page)}</h1><p>${isFreight?'Choose a shipment to compare its quotes.':'Choose the purchase order or shipment for your documents.'}</p></div></div>
    <form id="searchForm" class="row"><input name="q" value="${esc(query)}" placeholder="Search reference, title or supplier" aria-label="Search records"><button>Search</button></form>
    <div class="panel"><table><thead><tr><th>Reference</th><th>Type</th><th>Title</th><th>Supplier</th><th></th></tr></thead><tbody>${rows.map(r=>
      `<tr><td><b>${esc(r.reference)}</b></td><td>${r.kind==='PO'?'Purchase order':'Shipment'}</td><td>${esc(r.title)}</td><td>${esc(supplierName(r.supplier_id))}</td><td><button data-workflow-record="${r.id}">${isFreight?'Open quotes':'Open documents'}</button></td></tr>`).join('')||'<tr><td colspan="5">No matching records.</td></tr>'}</tbody></table></div>`;
}
else {const rows=records.filter(filter|| (r=>r.kind===kinds[page])).filter(r=>[r.reference,r.title,r.status,supplierName(r.supplier_id)].some(v=>String(v).toLowerCase().includes(query.toLowerCase())));body=`<div class="head"><h1>${esc(page)}</h1>${kinds[page]&&writeKind(kinds[page])?'<button class="primary" id="new">+ Create record</button>':''}</div><form id="searchForm" class="row"><input name="q" value="${esc(query)}" placeholder="Search records"><button>Search</button></form>${table(rows)}`}
app.innerHTML=`<div class="layout"><aside><h2>SupplyFlow<span style="color:#6cafff"> V2.1</span></h2><small>GLOBAL WAVES LIMITED</small><nav>${nav.map(n=>`<button data-page="${n}" class="${page===n?'active':''}">${n}</button>`).join('')}</nav></aside><div><header><b>${esc(profile.name)} · ${esc(profile.role)}</b><div>${has('team')?'<button id="team">Team</button> ':''}<button id="alerts">Alerts (${alerts.filter(a=>!a.seen).length})</button> <button id="refresh">Refresh</button> <button id="logout">Sign out</button></div></header><main>${body}</main></div></div>`;
for(const button of app.querySelectorAll('[data-workflow-record]')) button.onclick=action(()=>{
  const record=records.find(r=>r.id===button.dataset.workflowRecord);
  if(!record)throw Error('This record is no longer available. Refresh and try again.');
  return (page==='Freight Quotations'?extra.freight:extra.customs)(record,supplierName(record.supplier_id));
});
app.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>go(b.dataset.page));app.querySelectorAll('[data-metric]').forEach(b=>b.onclick=()=>{const [n,f]=metrics[Number(b.dataset.metric)];go(n,f)});app.querySelectorAll('[data-record]').forEach(b=>b.onclick=action(()=>openRecord(records.find(r=>r.id===b.dataset.record))));app.querySelectorAll('[data-supplier]').forEach(b=>b.onclick=()=>editSupplier(suppliers.find(s=>s.id===b.dataset.supplier)));bind('new',()=>openRecord(null,kinds[page]||'PO'));bind('addSupplier',()=>editSupplier());bind('team',()=>extra.team(suppliers));bind('alerts',()=>go('Alerts'));bind('refresh',load);bind('logout',async()=>{if(channel)await db.removeChannel(channel);clearTimeout(refreshTimer);await checked(db.auth.signOut());records=[];suppliers=[];alerts=[];profile=null;page='Dashboard';login()});bind('readAll',async()=>{await checked(db.from('alerts').update({seen:true}).eq('user_id',user.id).eq('seen',false));await load()});const sf=document.querySelector('#searchForm');if(sf)sf.onsubmit=e=>{e.preventDefault();query=new FormData(sf).get('q');render()}}
function show(html){modal.innerHTML=html;modal.querySelector('[data-close]').onclick=()=>modal.close();if(!modal.open)modal.showModal()}
function editSupplier(s={}){show(`<div class="head"><h2>Supplier details</h2><button data-close>Close</button></div><form id="supplierForm"><label>Name<input required name="name" value="${esc(s.name)}"></label><label>Country<input name="country" value="${esc(s.country)}"></label><label>Email<input type="email" name="email" value="${esc(s.email)}"></label><button class="primary">Save</button></form>`);document.querySelector('#supplierForm').onsubmit=action(async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));await checked(s.id?db.from('suppliers').update(v).eq('id',s.id):db.from('suppliers').insert(v));modal.close();await load()})}

async function openRecord(record, kind=record?.kind) {
  if (!kind) throw Error('This record is no longer available. Refresh and try again.');
  if (!record && !writeKind(kind)) throw Error('Permission required');
  if (!record && !suppliers.length) { go('Suppliers'); throw Error('Add a supplier first'); }
  const row = record || {kind,status:statuses[kind][0],currency:'USD',progress:0,amount:0};
  const canWrite = writeKind(kind);
  const isRFQ = kind==='RFQ';
  const grid = isRFQ&&record ? await checked(db.rpc('sf21_rfq_grid',{r:row.id})) : {lines:[],version:null};
  if(isRFQ&&!grid)throw Error('This RFQ is no longer available');
  const requestEdit=isRFQ&&canWrite&&['Open','Quoted'].includes(row.status);
  const quoteEdit=isRFQ&&!staff()&&has('quote')&&['Open','Quoted'].includes(row.status)&&grid.lines.length>0;
  const headerEdit=isRFQ?requestEdit:canWrite;
  const supplierStatuses = {
    PO:[...(has('confirm')?['Confirmed']:[]),...(has('production')?['In Production','QC','Ready to Ship']:[])],
    Shipment:has('shipping')?['Booked','In Transit']:[], Claim:has('claims')?['Reviewing']:[],
  }[kind] || [];
  const allowed = canWrite ? statuses[kind].filter(s=>!['Accepted','Part Paid','Paid'].includes(s)) : supplierStatuses;
  const canUpdateStatus = kind==='Payment' ? !record : (kind!=='RFQ' || row.status!=='Accepted');
  const editable = isRFQ ? requestEdit||quoteEdit : canWrite || (!staff() && supplierStatuses.length>0);
  const touchesProduction = kind!=='PO' || !canWrite || !record || has('production');
  const hasParent = ['Shipment','Payment','Claim'].includes(kind);
  const field=(name,type='text',disabled=false,attrs='')=>`<input name="${name}" type="${type}" value="${esc(row[name])}" ${disabled?'disabled':''} ${attrs}>`;
  const select=(name,values,current,disabled=false)=>`<select name="${name}" ${disabled?'disabled':''}>${values.map(v=>`<option ${v===current?'selected':''}>${esc(v)}</option>`).join('')}</select>`;
  const viewLegacy=record && (kind!=='Payment'||has('receipt'));
  show(`<div class="head"><h2>${esc(record?`${kind} · ${row.reference}`:`New ${kind}`)}</h2><button data-close>Close</button></div>
    <form id="recordForm"><div class="row"><label>Reference${field('reference','text',!headerEdit,'required')}</label>
    <label>Supplier<select name="supplier_id" ${record?'disabled':''}>${suppliers.map(s=>`<option value="${s.id}" ${s.id===row.supplier_id?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label></div>
    <label>Title${field('title','text',!headerEdit,'required')}</label>
    ${isRFQ?`<div class="row"><label>Currency${select('currency',['USD','NZD','CNY'],row.currency,!headerEdit||grid.lines.some(line=>line.target!=null||line.price!=null))}</label>
    <label>Respond by${field('due','date',!headerEdit)}</label></div><p>Status <strong>${esc(row.status)}</strong></p>
    <label>Notes<textarea name="details" ${headerEdit?'':'disabled'}>${esc(row.details)}</textarea></label>
    <section class="rfq-products" id="rfq-grid"><h3>Product line items</h3><div data-rfq-lines></div>
    ${requestEdit?'<button type="button" data-rfq-add>+ Add product</button>':''}<p data-rfq-totals></p></section>`:
    `${hasParent?`<label>Linked purchase order<select name="sf21_purchase_order" ${canWrite?'':'disabled'}></select></label>`:''}<div class="row">
    <label>Status${select('status',[...new Set([row.status,...allowed])],row.status,!editable||!canUpdateStatus||!touchesProduction)}</label>
    <label>Progress %${field('progress','number',!editable||!touchesProduction,'min="0" max="100" required')}</label></div>
    <div class="row"><label>Amount${field('amount','number',!canWrite||Boolean(row.sf21_source),'min="0" step="0.01" required')}</label>
    <label>Currency${select('currency',['USD','NZD','CNY'],row.currency,!canWrite||Boolean(row.sf21_source))}</label></div>
    <div class="row"><label>Due date${field('due','date',!canWrite)}</label><label>ETA / Ready date${field('eta','date',!editable)}</label></div>
    <label>Notes<textarea name="details" ${editable?'':'disabled'}>${esc(row.details)}</textarea></label>`}
    ${editable?`<button type="submit" class="primary">${requestEdit?'Save RFQ':quoteEdit?'Save quotation':'Save record'}</button>`:''}
    ${isRFQ&&record&&canWrite&&row.status!=='Accepted'?` <button type="button" id="rfq-status">${row.status==='Closed'?'Reopen RFQ':'Close RFQ'}</button>`:''}</form>
    ${record?`<hr><h3>Messages</h3><div id="messages"></div>${has('chat')?'<form id="messageForm"><label>Message<textarea name="body" required maxlength="10000"></textarea></label><button class="primary">Send</button></form>':''}
    <button id="reloadMessages">Refresh messages</button>${viewLegacy?` <button id="legacyDownload">Download V2 attachment</button>`:''}
    <div id="workflows"></div>`:''}`);
  const form=modal.querySelector('#recordForm');
  const getRFQLines=isRFQ?mountRFQGrid({root:modal.querySelector('#rfq-grid'),lines:grid.lines,currency:form.elements.currency,
    mode:requestEdit?'request':quoteEdit?'quote':'read',importer:staff(),esc}):null;
  bind('rfq-status',async()=>{
    const status=row.status==='Closed'?(grid.lines.some(line=>line.price!=null)?'Quoted':'Open'):'Closed';
    let update=db.from('records').update({status}).eq('id',row.id);
    update=row.updated_at?update.eq('updated_at',row.updated_at):update.is('updated_at',null);
    if(!await checked(update.select('id').maybeSingle()))throw Error('The RFQ changed. Close and reopen it before saving');
    modal.close();await load();note(`RFQ ${status.toLowerCase()}`);
  });
  if (hasParent) {
    const supplier=form.elements.supplier_id, order=form.elements.sf21_purchase_order;
    const showOrders=()=>{
      const selected=order.value||row.sf21_purchase_order;
      order.innerHTML='<option value="">No linked purchase order</option>';
      for(const po of records.filter(item=>item.kind==='PO'&&item.supplier_id===supplier.value)) {
        order.add(new Option(`${po.reference} · ${po.title}`,po.id,false,po.id===selected));
      }
    };
    showOrders();supplier.onchange=showOrders;
  }
  form.onsubmit=action(async event=>{
    event.preventDefault();
    if (!editable) return;
    const button=form.querySelector('[type=submit]');
    button.disabled=true;
    try {
      const values=Object.fromEntries(new FormData(form));
      if(isRFQ) {
        const header=requestEdit?{...values,currency:form.elements.currency.value}:null;
        const saved=await checked(db.rpc('sf21_save_rfq_grid',{r:row.id||null,header,lines:getRFQLines(),expected:grid.version,record_time:row.updated_at||null}));
        await load();
        await openRecord(records.find(item=>item.id===saved),'RFQ');
        note(quoteEdit?'Quotation saved':'RFQ saved');
        return;
      }
      if (canWrite) {
        if ('amount' in values) values.amount ||= '0';
        if ('progress' in values) values.progress=Number(values.progress);
        if ('due' in values) values.due ||= null;
        if ('eta' in values) values.eta ||= null;
        if ('sf21_purchase_order' in values) values.sf21_purchase_order ||= null;
        if (record) {
          let update=db.from('records').update(values).eq('id',row.id);
          update=row.updated_at?update.eq('updated_at',row.updated_at):update.is('updated_at',null);
          const saved=await checked(update.select('id').maybeSingle());
          if (!saved) throw Error('The record changed. Close and reopen it before saving');
        } else {
          await checked(db.from('records').insert({...values,kind,status:values.status||row.status}));
        }
      } else {
        await checked(db.rpc('supplier_update',{r:row.id,new_status:values.status,new_progress:Number(values.progress),new_eta:values.eta||null,new_details:values.details}));
      }
      modal.close();await load();note('Saved');
    } finally {button.disabled=false;}
  });
  if (!record) return;
  const messageBox=modal.querySelector('#messages');
  const workflowRoot=modal.querySelector('#workflows');
  async function refreshDetails() {
    const [messages,latest]=await Promise.all([
      allRows(()=>db.from('messages').select('*').eq('record_id',row.id).order('created_at').order('id')),
      checked(db.from('records').select('*').eq('id',row.id).single()),
    ]);
    messageBox.innerHTML=messages.map(m=>`<div class="message"><b>${m.author===user.id?'You':'Team / supplier'}</b> · ${esc(new Date(m.created_at).toLocaleString())}<br>${esc(m.body)}</div>`).join('')||'<p>No messages yet.</p>';
    await extra.record(latest,workflowRoot);
  }
  bind('reloadMessages',refreshDetails);
  const messageForm=modal.querySelector('#messageForm');
  if (messageForm) messageForm.onsubmit=action(async e=>{
    e.preventDefault();
    const body=new FormData(messageForm).get('body').trim();
    if (!body) return;
    const button=messageForm.querySelector('button');button.disabled=true;
    try {
      await checked(db.from('messages').insert({record_id:row.id,author:user.id,body}));
      messageForm.reset();
      await refreshDetails();
    } finally {button.disabled=false;}
  });
  bind('legacyDownload',async()=>{
    const file=await checked(db.storage.from('record-files').createSignedUrl(row.id,60,{download:true}));
    const link=document.createElement('a');link.href=file.signedUrl;link.click();
  });
  await refreshDetails();
  await checked(db.from('alerts').update({seen:true}).eq('record_id',row.id).eq('user_id',user.id).eq('seen',false));
  await load();
}

async function setInvitationPassword() {
  const session=await checked(db.auth.getSession());
  if (!['invite','recovery'].includes(inviteLink.get('type'))||!inviteLink.get('access_token')||!session.session
    || session.session.access_token!==inviteLink.get('access_token')) {
    login('This invitation is missing, expired or already used. Ask your administrator for a new setup link.');
    return;
  }
  app.innerHTML='<div class="login"><h1>Set your password</h1><form><label>New password<input type="password" name="password" autocomplete="new-password" minlength="12" required></label><label>Confirm password<input type="password" name="confirmation" autocomplete="new-password" minlength="12" required></label><button class="primary">Save password</button></form></div>';
  const form=app.querySelector('form');
  form.onsubmit=action(async e=>{
    e.preventDefault();
    const values=new FormData(form),password=values.get('password');
    if(password!==values.get('confirmation'))throw Error('Passwords do not match');
    const button=form.querySelector('button');button.disabled=true;
    try {
      await checked(db.auth.updateUser({password}));
      history.replaceState(null,'',location.pathname);
      await start();
    } finally {button.disabled=false;}
  });
}

if(SUPABASE_URL.includes('YOUR-PROJECT')) login('Configure Supabase in config.js before signing in.');
else (invitation?setInvitationPassword():start()).catch(e=>login(e.message));
