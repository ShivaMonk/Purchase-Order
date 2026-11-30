
const views=[...document.querySelectorAll('.view')];
const navButtons=[...document.querySelectorAll('#nav button')];
function showView(id){
  views.forEach(v=>v.classList.toggle('active',v.id===id));
  navButtons.forEach(b=>b.classList.toggle('active',b.dataset.view===id));
  window.scrollTo({top:0,behavior:'smooth'});
}
navButtons.forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
function openOrder(){ showView('poWorkspace'); }
document.querySelectorAll('#poTabs button').forEach(btn=>{
  btn.addEventListener('click',()=>{
    document.querySelectorAll('#poTabs button').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.poTab').forEach(t=>t.style.display='none');
    document.getElementById(btn.dataset.tab).style.display='block';
  })
});
function sendMessage(){
  const input=document.getElementById('chatInput');
  if(!input.value.trim()) return;
  const box=document.getElementById('chatBox');
  const div=document.createElement('div');
  div.className='msg me';
  div.innerHTML='<b>Importer</b><br/>'+input.value.replace(/</g,'&lt;');
  box.appendChild(div); box.scrollTop=box.scrollHeight; input.value='';
}
let supplierMode=false;
document.getElementById('roleToggle').addEventListener('click',function(){
  supplierMode=!supplierMode;
  this.textContent=supplierMode?'Supplier View':'Importer View';
  this.classList.toggle('active',supplierMode);
  if(supplierMode){ showView('supplierDashboard'); }
  else { showView('dashboard'); }
});
