function decimal(value) {
  const match = String(value ?? '').match(/^(\d*)(?:\.(\d*))?$/);
  if (!match || !(match[1] || match[2])) return null;
  return {value: BigInt((match[1] || '0') + (match[2] || '')), places: (match[2] || '').length};
}

function roundedCents(quantity, price) {
  if (!quantity || !price) return null;
  const factor = 10n ** BigInt(quantity.places + price.places);
  return (quantity.value * price.value * 100n + factor / 2n) / factor;
}

function numberText(value, places) {
  const digits = String(value).padStart(places + 1, '0');
  const whole = places ? digits.slice(0,-places) : digits;
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (places ? `.${digits.slice(-places)}` : '');
}

export function summarizeRFQ(lines) {
  let target = 0n, quote = 0n, priced = 0, targets = 0;
  const quantities = new Map();
  const details = lines.map(line => {
    const qty = decimal(line.quantity);
    const targetLine = roundedCents(qty, decimal(line.target));
    const quoteLine = roundedCents(qty, decimal(line.price));
    if (qty) {
      const unit = line.unit?.trim() || 'each';
      const prior = quantities.get(unit) || {value:0n,places:0};
      const places = Math.max(prior.places,qty.places);
      quantities.set(unit,{places,value:prior.value * 10n ** BigInt(places-prior.places) + qty.value * 10n ** BigInt(places-qty.places)});
    }
    if (targetLine !== null) {target += targetLine; targets++;}
    if (quoteLine !== null) {quote += quoteLine; priced++;}
    return {target:targetLine,quote:quoteLine};
  });
  return {details,target,quote,priced,targets,quantity:[...quantities].map(([unit,{value,places}])=>{
    const text=numberText(value,places);
    return `${places?text.replace(/\.?0+$/,''):text} ${unit}`;
  }).join(' · ')};
}

export function mountRFQGrid({root, lines, currency, mode, importer, esc}) {
  const lineList=root.querySelector('[data-rfq-lines]');
  const totals=root.querySelector('[data-rfq-totals]');
  const add=root.querySelector('[data-rfq-add]');
  const working=lines.map(line=>({...line}));
  const pending=()=>({sku:'',description:'',quantity:'',unit:'each',target:'',price:''});
  if(mode==='request'&&!working.length) working.push(pending());
  const amount=value=>value===null?'—':`${currency.value} ${numberText(value,2)}`;
  function summarize() {
    const summary=summarizeRFQ(working);
    const selectedCurrency=currency.value;
    for(const [index, row] of [...lineList.children].entries()) {
      const detail=summary.details[index];
      if(!detail)continue;
      row.querySelector('[data-line-total]').textContent=[
        ...(importer?[`Target ${amount(detail.target)}`]:[]),`Quote ${amount(detail.quote)}`,
      ].join(' · ');
      row.querySelector('[data-price-currency]').textContent=selectedCurrency;
    }
    totals.textContent=[`Total quantity ${summary.quantity||'—'}`,
      ...(importer?[`Target total ${summary.targets?amount(summary.target):'—'}`]:[]),
      `Quoted total ${summary.priced?amount(summary.quote):'—'} (${summary.priced}/${working.length} priced)`].join('  |  ');
    if(add) add.disabled=working.length>=100;
  }

  function render() {
    const input=(label,key,line,editable,type='text',rules='')=>`<label>${label}<input data-field="${key}" type="${type}" value="${esc(line[key])}" ${editable?rules:'readonly'}></label>`;
    lineList.innerHTML=working.map((line,index)=>{
      const unlocked=mode==='request'&&(line.price==null||line.price==='');
      return `<fieldset data-product-row="${index}"><legend>Product ${index+1}</legend><div class="row">
        ${input('SKU','sku',line,unlocked,'text','required maxlength="200"')}
        ${input('Product name','description',line,unlocked,'text','required maxlength="1000"')}</div><div class="row">
        ${input('Quantity','quantity',line,unlocked,'number','required min="0.000001" max="1000000000" step="any"')}
        ${input('Unit','unit',line,unlocked,'text','required maxlength="50"')}</div><div class="row">
        ${importer?input('Private target unit price','target',line,mode==='request','number','min="0" max="1000000000" step="any"'):''}
        ${input('Supplier unit price','price',line,mode==='quote','number','min="0" max="1000000000" step="any"')}
        <div><small>Currency <span data-price-currency></span></small><p data-line-total></p></div></div>
        ${mode==='quote'||line.lead_time?input('Supplier lead time / terms','lead_time',line,mode==='quote','text','maxlength="1000"'):''}
        ${unlocked?'<button type="button" data-remove-product>Remove product</button>':''}</fieldset>`;
    }).join('')||'<p>No structured products have been added.</p>';
    for(const [index,row] of [...lineList.children].entries()) {
      if(!working[index])continue;
      row.addEventListener('input',event=>{
        if(!event.target.dataset.field)return;
        working[index][event.target.dataset.field]=event.target.value;
        summarize();
      });
      row.querySelector('[data-remove-product]')?.addEventListener('click',()=>{
        working.splice(index,1);
        if(!working.length)working.push(pending());
        render();
      });
    }
    summarize();
  }
  if(add)add.onclick=()=>{working.push(pending());render();lineList.lastElementChild?.querySelector('input')?.focus();};
  currency.addEventListener('change',summarize);
  render();
  return ()=>working.map(line=>mode==='quote'?{sku:line.sku,price:line.price??'',lead_time:line.lead_time??''}:{
    sku:line.sku,description:line.description,quantity:line.quantity,unit:line.unit,target:line.target??'',
  });
}
