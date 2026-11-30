/* Local prototype records. No authentication or shared server storage. */
(() => {
const config = {
 suppliers:['Supplier','Country','Category','Contact','Status'],
 products:['SKU','Product','Supplier','Cost','MOQ','CBM','Certificate'],
 orders:['PO','Supplier','Value','Progress','Ready Date','Payment','Status'],
 shipments:['Shipment','Container','Route','ETD','ETA','CBM','Status'],
 payments:['PO','Supplier','Type','Amount','Due','Status'],
 issues:['Claim','PO','Supplier','Description','Quantity','Status'],
 rfqs:['RFQ','Supplier','SKU','Quantity','Target Price','Due Date','Status']
};
const key='supplyflow-records-v1'; let data;
try {data=JSON.parse(localStorage.getItem(key)||'{}');} catch {data={};}
const save=()=>localStorage.setItem(key,JSON.stringify(data));
const make=(tag,txt)=>{const x=document.createElement(tag); if(txt!==undefined)x.textContent=txt;return x;};
const rfq=make('section'); rfq.id='rfqs';rfq.className='view';document.querySelector('.content').append(rfq);
const head=make('div');head.className='page-head';head.append(make('h1','Requests for Quotation'));rfq.append(head);
const nav=make('button','RFQs');nav.dataset.view='rfqs';document.querySelector('#nav').append(nav);nav.onclick=()=>{document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id==='rfqs'));document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b===nav));};
function edit(id,index=-1){const fields=config[id], old=data[id][index]||{};const dialog=make('dialog');const form=make('form');form.className='card';form.append(make('h2',(index<0?'Create ':'Edit ')+id));const inputs={};for(const name of fields){const label=make('label',name);label.className='field';const input=make('input');input.value=old[name]||'';input.required=name===fields[0];if(['ETA','ETD','Ready Date','Due Date','Due'].includes(name))input.type='date';label.append(input);form.append(label);inputs[name]=input;}const submit=make('button','Save');submit.className='btn primary';const cancel=make('button','Cancel');cancel.type='button';cancel.className='btn light';cancel.onclick=()=>dialog.close();form.append(submit,cancel);dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());form.onsubmit=e=>{e.preventDefault();const row=Object.fromEntries(fields.map(f=>[f,inputs[f].value.trim()]));if(index<0)data[id].push(row);else data[id][index]=row;try{save();}catch(e){alert('Unable to save: '+e.message);return;}render(id);dialog.close();};dialog.showModal();}
function render(id){const body=document.querySelector('#records-'+id);body.replaceChildren();data[id].forEach((row,i)=>{const tr=make('tr');for(const f of config[id])tr.append(make('td',row[f]||''));const td=make('td');const b=make('button','Edit');b.className='btn light';b.onclick=()=>edit(id,i);const d=make('button','Delete');d.className='btn danger';d.onclick=()=>{if(confirm('Delete this record?')){data[id].splice(i,1);save();render(id);}};td.append(b,d);tr.append(td);body.append(tr);});}
for(const [id,fields] of Object.entries(config)){data[id] ||= [];const section=document.getElementById(id);let button=section.querySelector('.page-head button');if(!button){button=make('button','+ Create RFQ');button.className='btn primary';section.querySelector('.page-head').append(button);}button.removeAttribute('onclick');button.onclick=()=>edit(id);const card=make('div');card.className='card';card.style.marginTop='16px';card.style.overflowX='auto';card.append(make('h3','Saved local records'));const table=make('table');const thead=make('thead');const tr=make('tr');for(const f of [...fields,'Actions'])tr.append(make('th',f));thead.append(tr);const body=make('tbody');body.id='records-'+id;table.append(thead,body);card.append(table);section.append(card);render(id);}
const newPO=document.querySelector('#dashboard .page-head button');newPO.onclick=()=>edit('orders');
const notice=make('div','DEMO • Sample dashboard data is illustrative. New records are saved only in this browser. Do not enter confidential supplier information.');notice.className='demo-notice';document.querySelector('.content').prepend(notice);
})();
