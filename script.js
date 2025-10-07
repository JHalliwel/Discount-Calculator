const DEFAULT_RULES = {
  "Main Dishes": { mov: 25, discountType: "percent", discountValue: 15, maxDiscount: 10 },
  "Side Dishes": { mov: 15, discountType: "fixed", discountValue: 3, maxDiscount: 3 },
  "Drinks": { mov: 10, discountType: "percent", discountValue: 10, maxDiscount: 2 }
};

const SAMPLE_ROWS = [
  { id: "001", category: "Main Dishes", value: 30 },
  { id: "002", category: "Drinks", value: 8 },
  { id: "003", category: "Side Dishes", value: 20 }
];

const STORAGE_KEY = "discount_mov_rules_v1";

function loadRules(){
  const raw = localStorage.getItem(STORAGE_KEY);
  if(!raw) return structuredClone(DEFAULT_RULES);
  try { return JSON.parse(raw); }
  catch { return structuredClone(DEFAULT_RULES); }
}

function saveRules(rules){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rules));
}

const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const fmt = n => "$" + (Number(n)||0).toFixed(2);

function calcFor(category, orderValue, rules){
  const rule = rules[category];
  if(!rule) return {eligible:false, mov:0, raw:0, applied:0, final:orderValue};
  if(orderValue < rule.mov) return {eligible:false, mov:rule.mov, raw:0, applied:0, final:orderValue};
  const raw = rule.discountType === "percent"
    ? orderValue * (rule.discountValue / 100)
    : rule.discountValue;
  const applied = Math.min(raw, rule.maxDiscount);
  return {eligible:true, mov:rule.mov, raw, applied, final:orderValue - applied};
}

let RULES = loadRules();

function renderRules(){
  const body = $('#rulesBody');
  body.innerHTML = '';
  Object.entries(RULES).forEach(([cat, r])=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${cat}</strong></td>
      <td><input type="number" value="${r.mov}"></td>
      <td>
        <select>
          <option value="percent" ${r.discountType==='percent'?'selected':''}>Percent</option>
          <option value="fixed" ${r.discountType==='fixed'?'selected':''}>Fixed</option>
        </select>
      </td>
      <td><input type="number" value="${r.discountValue}"></td>
      <td><input type="number" value="${r.maxDiscount}"></td>
    `;
    body.appendChild(tr);
  });
}

function collectRules(){
  const rows = $$('#rulesBody tr');
  const cats = Object.keys(RULES);
  rows.forEach((tr, i)=>{
    const [mov, type, val, cap] = tr.querySelectorAll('input, select');
    RULES[cats[i]] = {
      mov: Number(mov.value),
      discountType: type.value,
      discountValue: Number(val.value),
      maxDiscount: Number(cap.value)
    };
  });
}

function populateSelect(){
  $('#calcCategory').innerHTML = Object.keys(RULES)
    .map(c=>`<option value="${c}">${c}</option>`).join('');
}

function clearCalc(){
  $('#calcOrderValue').value = '';
  $('#kpiRow').hidden = true;
  $('#calcMsg').textContent = '';
}

function renderSample(){
  const body = $('#sampleBody');
  body.innerHTML = '';
  SAMPLE_ROWS.forEach((row, i)=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input value="${row.id}"></td>
      <td>
        <select>
          ${Object.keys(RULES).map(c=>`<option value="${c}" ${row.category===c?'selected':''}>${c}</option>`).join('')}
        </select>
      </td>
      <td><input type="number" value="${row.value}"></td>
      <td class="discountCell">—</td>
      <td class="finalCell">—</td>
      <td><button class="warn" data-rm="${i}">Remove</button></td>
    `;
    body.appendChild(tr);
  });
  body.querySelectorAll('button[data-rm]').forEach(btn=>{
    btn.addEventListener('click', e=>{
      const i = Number(e.currentTarget.dataset.rm);
      SAMPLE_ROWS.splice(i,1);
      renderSample();
    });
  });
}

function recalcSample(){
  $$('#sampleBody tr').forEach((tr, i)=>{
    const [idInput, catSel, valInput] = tr.querySelectorAll('input, select');
    const cat = catSel.value;
    const val = Number(valInput.value)||0;
    SAMPLE_ROWS[i] = {id:idInput.value, category:cat, value:val};
    const res = calcFor(cat,val,RULES);
    tr.querySelector('.discountCell').textContent = fmt(res.applied);
    tr.querySelector('.finalCell').textContent = fmt(res.final);
  });
}

$('#saveRulesBtn').addEventListener('click', ()=>{
  collectRules();
  saveRules(RULES);
  populateSelect();
  renderSample();
  alert('Rules saved.');
});

$('#resetDefaultsBtn').addEventListener('click', ()=>{
  if(confirm('Reset rules?')){
    RULES = structuredClone(DEFAULT_RULES);
    saveRules(RULES);
    renderRules(); populateSelect(); renderSample();
  }
});

$('#calcBtn').addEventListener('click', ()=>{
  const cat = $('#calcCategory').value;
  const val = Number($('#calcOrderValue').value)||0;
  const res = calcFor(cat, val, RULES);
  $('#kpiRow').hidden = false;
  $('#kpiMov').textContent = fmt(res.mov);
  $('#kpiRaw').textContent = fmt(res.raw);
  $('#kpiCap').textContent = fmt(res.applied);
  $('#kpiFinal').textContent = fmt(res.final);
  $('#calcMsg').textContent = res.eligible ? 'Discount applied!' : 'Below MOV; no discount.';
  $('#calcMsg').style.color = res.eligible ? 'var(--good)' : 'var(--bad)';
});

$('#clearBtn').addEventListener('click', clearCalc);
$('#recalcSampleBtn').addEventListener('click', recalcSample);
$('#addSampleRowBtn').addEventListener('click', ()=>{
  SAMPLE_ROWS.push({id:String(Math.random()).slice(2,6),category:Object.keys(RULES)[0],value:0});
  renderSample();
});
$('#downloadCsvBtn').addEventListener('click', ()=>{
  const headers = ['Order ID','Category','Order Value','Discount','Final Price'];
  const rows = [headers.join(',')];
  $$('#sampleBody tr').forEach(tr=>{
    const [idInput, catSel, valInput] = tr.querySelectorAll('input, select');
    const disc = tr.querySelector('.discountCell').textContent;
    const fin = tr.querySelector('.finalCell').textContent;
    rows.push([idInput.value,catSel.value,valInput.value,disc,fin].join(','));
  });
  const blob = new Blob([rows.join('\\n')],{type:'text/csv'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'discount_results.csv';
  a.click();
});

(function init(){
  renderRules();
  populateSelect();
  renderSample();
  recalcSample();
})();
