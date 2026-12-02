const MATERIALS = 2960, LABOR = 1245;
const QUARTERS = ["Α","Β","Γ","Δ"];
const STORAGE_KEY = "hn-manager-v2";
let currentPage = "homeView", otherPage = "expenses";
let db = loadDB(), activeQuarter = 0, activeCategory = "materials";

const $ = id => document.getElementById(id);
const euro = n => new Intl.NumberFormat("el-GR",{style:"currency",currency:"EUR"}).format(n);
const fmt = n => euro(n);
const qName = i => `Τρίμηνο ${QUARTERS[i]}`;

function blankYear(year){
  const quarters = QUARTERS.map((_,i)=>({
    closed:false, transferred:false,
    balances:{
      materials:{cash:MATERIALS*.2,credit:MATERIALS*.8},
      labor:{cash:LABOR*.2,credit:LABOR*.8}
    },
    expenses:[]
  }));
  return {year,quarters};
}
function loadDB(){try{const v=JSON.parse(localStorage.getItem(STORAGE_KEY));if(v)return v;const old=JSON.parse(localStorage.getItem("hn-manager-prototype-v1"));return {active:"default",companies:[{id:"default",name:"Κύρια εταιρεία",funds:[],years:old?.years||{}}]}}catch{return {active:"default",companies:[{id:"default",name:"Κύρια εταιρεία",funds:[],years:{}}]}}}
function company(){return db.companies.find(c=>c.id===db.active)}
function save(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db))}catch{alert("Η αποθήκευση απέτυχε. Μην κλείσεις τη σελίδα.")}}
function yearData(){const y=Number($("yearSelect").value);return company().years[y]||(company().years[y]=blankYear(y))}
function base(){return {materials:{cash:592,credit:2368},labor:{cash:249,credit:996}}}
function rebuild(y){y.quarters.forEach((q,i)=>{q.opening=base();if(i&&y.quarters[i-1].closed){const prev=y.quarters[i-1];for(const c of ["materials","labor"])for(const t of ["cash","credit"])q.opening[c][t]+=i===3?Math.min(0,prev.balances[c][t]):prev.balances[c][t]}recalcQuarter(q)})}
function companyOptions(){const el=$("companySelect");el.replaceChildren();db.companies.forEach(c=>el.add(new Option(c.name,c.id)));el.value=db.active}
function funds(){const el=$("fundSelect");el.replaceChildren(new Option("Χωρίς φορέα",""));company().funds.forEach(f=>el.add(new Option(f,f)))}
function stats(){const sums=new Map(company().funds.map(f=>[f,0]));yearData().quarters.forEach(q=>q.expenses.filter(e=>(!e.status||e.status==="posted")).forEach(e=>{const f=e.fund||"Χωρίς φορέα";sums.set(f,(sums.get(f)||0)+e.amount)}));$("fundStats").innerHTML=[...sums].sort((a,b)=>b[1]-a[1]).map(([f,v])=>`<div class="statrow"><strong>${escapeHTML(f)}</strong><span>${fmt(v)} · ${(v/16820*100).toFixed(1)}%</span><div class="statbar"><i style="width:${Math.min(100,v/16820*100)}%"></i></div></div>`).join("")||"Δεν υπάρχουν φορείς ακόμη."}
function sumAnnual(){
  let cash=0,credit=0;
  yearData().quarters.forEach((q,i)=>{
    // Closed quarters A-C have already transferred their balances forward.
    // Keep the final quarter's closing balance visible in the annual summary.
    if(!q.closed || i===3){
      ["materials","labor"].forEach(c=>{cash+=q.balances[c].cash;credit+=q.balances[c].credit});
    }
  });
  return {cash,credit,total:cash+credit};
}
function paintAnnual(){
  const b=sumAnnual();
  for(const [c,id] of [["materials","annualMaterials"],["labor","annualLabor"]]) $(id).textContent=fmt(yearData().quarters.reduce((n,q,i)=>n+(!q.closed||i===3?q.balances[c].cash+q.balances[c].credit:0),0));
  $("annualCash").textContent=fmt(b.cash);
  $("annualCredit").textContent=fmt(b.credit);
  $("annualTotal").textContent=fmt(b.total);
  [$("annualCash"),$("annualCredit"),$("annualTotal")].forEach(el=>el.classList.toggle("negative",parseFloat(el.textContent.replace(/[^\d,-]/g,"").replace(".","").replace(",","."))<0));
}
function initYears(){
  const sel=$("yearSelect"), current=new Date().getFullYear();
  const existingYears=db.companies.flatMap(c=>Object.keys(c.years).map(Number));
  for(let y=Math.min(2024,current-2,...existingYears);y<=Math.max(2032,current+6,...existingYears);y++){const o=document.createElement("option");o.value=y;o.textContent=y;sel.append(o)}
  sel.value=current;
  if(!company().years[current]) company().years[current]=blankYear(current);
  save();
}
function renderHome(){ showPage("homeView"); $("companyHeading").textContent=company().name;
  rebuild(yearData());companyOptions();stats();
  $("homeView").classList.remove("hidden");$("quarterView").classList.add("hidden");
  paintAnnual(); $("annualBreakdown").innerHTML=balanceCards(annualBreakdown(yearData()));
  const grid=$("quarterGrid");grid.innerHTML="";
  yearData().quarters.forEach((q,i)=>{
    const total=q.balances.materials.cash+q.balances.materials.credit+q.balances.labor.cash+q.balances.labor.credit;
    const btn=document.createElement("button");btn.className="quarter-card"+(q.closed?" closed":"");
    btn.innerHTML=`<strong>${qName(i)}</strong><span>${q.expenses.length} καταχωρημένες δαπάνες</span>${balanceCards(q.balances)}<b class="mini-total">${fmt(Math.max(0,total))}</b>`;
    btn.addEventListener("click",()=>openQuarter(i));grid.append(btn);
  });
}
function openQuarter(i){
  showPage("quarterView");activeQuarter=i;$("homeView").classList.add("hidden");$("quarterView").classList.remove("hidden");
  const q=yearData().quarters[i];
  $("quarterTitle").textContent=qName(i);$("quarterEyebrow").textContent=qName(i).toUpperCase();
  $("quarterStatus").textContent=q.closed?"Οριστικοποιημένο":"Σε εξέλιξη";
  $("quarterStatus").style.background=q.closed?"#e8f4ee":"#edf2f7";
  $("finalizeButton").disabled=q.closed;
  $("undoQuarterButton").classList.toggle("hidden",!q.closed);
  $("undoQuarterButton").disabled=!!yearData().quarters[activeQuarter+1]?.closed;
  $("finalizeButton").textContent=q.closed?"Το τρίμηνο έχει οριστικοποιηθεί":"Έλεγχος και οριστικοποίηση";
  renderQuarter();
}
function setBalance(id,n){const el=$(id);el.textContent=fmt(Math.max(0,n))+(n<0?" · Οφειλή "+fmt(-n):"");el.classList.toggle("negative",n<0)}
function renderQuarter(){
  const q=yearData().quarters[activeQuarter];
  setBalance("materialsCash",q.balances.materials.cash);setBalance("materialsCredit",q.balances.materials.credit);
  setBalance("materialsTotal",Math.max(0,q.balances.materials.cash)+Math.max(0,q.balances.materials.credit));
  setBalance("laborCash",q.balances.labor.cash);setBalance("laborCredit",q.balances.labor.credit);
  setBalance("laborTotal",Math.max(0,q.balances.labor.cash)+Math.max(0,q.balances.labor.credit));
  $("expenseCount").textContent=`${q.expenses.length} δαπάνες`;
  const list=$("expenseList");list.innerHTML="";
  if(!q.expenses.length){list.innerHTML='<div class="empty-state">Δεν υπάρχουν ακόμη δαπάνες σε αυτό το τρίμηνο.</div>';return}
  [...q.expenses].reverse().forEach(e=>{
    const row=document.createElement("div");row.className="expense-item";
    const category=e.category==="materials"?"Υλικά":"Εργασία", payment=e.payment==="cash"?"Μετρητά":"Επί πιστώσει";
    if(!e.status)e.status="posted";
    const status=e.status==="draft"?"Πρόχειρη":e.status==="reversed"?"Αναιρεμένη":"Οριστικοποιημένη";
    row.innerHTML=`<div class="expense-main"><b class="category-tag ${e.category}">${category.toUpperCase()}</b><strong>${escapeHTML(e.description)}</strong><span>${category} · ${payment} · ${escapeHTML(e.date)} · ${status} · ${escapeHTML(e.fund||"Χωρίς φορέα")}${e.notes?" · "+escapeHTML(e.notes):""}${e.receiptName?" · 📎 "+escapeHTML(e.receiptName):""}</span></div><div class="expense-amount">${fmt(e.amount)}</div><button class="text-button" data-view="${e.id}">Προβολή</button><div class="expense-actions"><button class="text-button" data-edit="${e.id}">Επεξεργασία</button>${e.status==="draft"?`<button class="text-button" data-post="${e.id}">Οριστικοποίηση</button>`:e.status==="posted"?`<button class="text-button" data-undo="${e.id}">Αναίρεση</button>`:""}<button class="text-button" data-delete="${e.id}">Διαγραφή</button></div>`;
    if(q.closed)row.querySelector(".expense-actions").remove();
    list.append(row);
  });
  list.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>viewExpense(b.dataset.view));
  list.querySelectorAll("[data-post]").forEach(b=>b.addEventListener("click",()=>postExpense(b.dataset.post)));
  list.querySelectorAll("[data-undo]").forEach(b=>b.addEventListener("click",()=>undoExpense(b.dataset.undo)));
  list.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editExpense(b.dataset.edit)));
  list.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>deleteExpense(b.dataset.delete)));
}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function openExpense(category,id=null){
  extraMode=false; $("extraFields").hidden=true; $("budgetCategory").hidden=false;
  const q=yearData().quarters[activeQuarter];if(q.closed)return;
  activeCategory=category;
  $("expenseForm").reset();funds();$("expenseId").value="";
  $("expenseDate").value=new Date().toISOString().slice(0,10);
  $("receipt").value="";
  if(id){
    const e=q.expenses.find(x=>x.id===id);if(!e)return;
    $("expenseId").value=e.id;$("description").value=e.description;$("amount").value=e.amount;
    $("expenseDate").value=e.date;$("paymentType").value=e.payment;$("notes").value=e.notes||"";
    activeCategory=e.category;$("fundSelect").value=e.fund||"";
  }
  $("expenseCategory").value=activeCategory;
  const posted=id&&q.expenses.find(x=>x.id===id)?.status!=="draft";
  $("draftButton").hidden=!!posted;$("postButton").textContent=posted?"Επιβεβαίωση αλλαγών":"Οριστικοποίηση";
  fillDocs(id?q.expenses.find(x=>x.id===id):null); $("expenseDialog").showModal();renderProjection();
}
function editExpense(id){const e=yearData().quarters[activeQuarter].expenses.find(x=>x.id===id);if(e)openExpense(e.category,id)}
function recalcQuarter(q){
  // Rebuild balances from the quarter's opening allocations and recorded expenses.
  // Stored opening balances include transfers from the previous quarter.
  const opening=q.opening || {materials:{cash:MATERIALS*.2,credit:MATERIALS*.8},labor:{cash:LABOR*.2,credit:LABOR*.8}};
  q.balances=JSON.parse(JSON.stringify(opening));
  q.expenses.filter(e=>(!e.status||e.status==="posted")).forEach(e=>{
    let cash=q.balances[e.category].cash, credit=q.balances[e.category].credit, left=e.amount;
    if(e.payment==="credit"){
      const used=Math.min(Math.max(credit,0),left);credit-=used;left-=used;
      const cashUsed=Math.min(Math.max(cash,0),left);cash-=cashUsed;left-=cashUsed;
      if(left>0)credit-=left; // debt retains the requested payment type
    }else{
      const used=Math.min(Math.max(cash,0),left);cash-=used;left-=used;
      const creditUsed=Math.min(Math.max(credit,0),left);credit-=creditUsed;left-=creditUsed;
      if(left>0)cash-=left;
    }
    q.balances[e.category]={cash,credit};
  });
}
function saveExpense(ev,docs={}){
  ev.preventDefault();const q=yearData().quarters[activeQuarter];if(q.closed)return;
  const id=$("expenseId").value, file=$("receipt").files[0];
  const existing=id?q.expenses.find(x=>x.id===id):null;
  const e={...docs,id:id||crypto.randomUUID(),description:$("description").value.trim(),amount:Number($("amount").value),date:$("expenseDate").value,payment:$("paymentType").value,category:activeCategory,fund:$("fundSelect").value,notes:$("notes").value.trim(),receiptName:file?file.name:(existing?.receiptName||""),status:ev.submitter?.value==="posted"?"posted":"draft"};
  if(!e.description||!e.date||!Number.isFinite(e.amount)||e.amount<=0)return;
  if(existing&&existing.status!=="draft")e.status="posted";if(existing)Object.assign(existing,e);else q.expenses.push(e);
  rebuild(yearData());save();$("expenseDialog").close();refreshExpenses();toast(e.status==="posted"?"Η δαπάνη οριστικοποιήθηκε.":"Η δαπάνη αποθηκεύτηκε.");
}
function projectedBalances(q, candidate){
  const copy=JSON.parse(JSON.stringify(q));
  if(candidate){
    const ix=copy.expenses.findIndex(x=>x.id===candidate.id);
    if(ix>=0)copy.expenses[ix]={...candidate,status:"posted"};
    else copy.expenses.push({...candidate,status:"posted"});
  }
  recalcQuarter(copy);return copy.balances;
}
function simulate(e){const y=JSON.parse(JSON.stringify(yearData()));const q=y.quarters[activeQuarter];const ix=q.expenses.findIndex(x=>x.id===e.id);if(ix>=0)q.expenses[ix]={...e,status:"posted"};else q.expenses.push({...e,status:"posted"});rebuild(y);return y}
function projectionHTML(e){const y=simulate(e);return `<h3>Προβλεπόμενα · Τρίμηνο</h3>${balanceCards(y.quarters[activeQuarter].balances,[e.category])}<h3>Προβλεπόμενα · Έτος</h3>${balanceCards(annualBreakdown(y),[e.category])}`}
function renderProjection(){if(extraMode){$("projectionBox").textContent="Εκτός προϋπολογισμού · χωρίς υπόλοιπα";return;}const amount=Number($("amount").value);$("projectionBox").innerHTML=amount>0?projectionHTML({id:$("expenseId").value||"preview",amount,payment:$("paymentType").value,category:activeCategory}):"Συμπλήρωσε ποσό για την πρόβλεψη."}
function projectionText(q,e){const y=simulate(e);return ["Τρίμηνο", "Έτος"].map((n,i)=>{const b=i?annualBreakdown(y):y.quarters[activeQuarter].balances;return n+": "+[e.category].map(c=>(c==="materials"?"Υλικά":"Εργασία")+" "+["cash","credit"].map(t=>fmt(Math.max(0,b[c][t]))+(b[c][t]<0?" (οφειλή "+fmt(-b[c][t])+")":"")).join(" / ")).join(" · ")}).join("\n")}
function postExpense(id){
 const q=yearData().quarters[activeQuarter],e=q.expenses.find(x=>x.id===id);if(!e||q.closed)return;
 if(!confirm("Οριστικοποίηση δαπάνης;\n"+projectionText(q,e)))return; e.status="posted";rebuild(yearData());save();refreshExpenses();toast("Η δαπάνη οριστικοποιήθηκε.");
}
function undoExpense(id){
 const q=yearData().quarters[activeQuarter],e=q.expenses.find(x=>x.id===id);if(!e||q.closed)return;
 if(!confirm("Να αναιρεθεί η οριστικοποίηση αυτής της δαπάνης; Θα επιστρέψει στα πρόχειρα."))return;
 e.status="draft";rebuild(yearData());save();refreshExpenses();toast("Η οριστικοποίηση αναιρέθηκε.");
}
function deleteExpense(id){
  if(!confirm("Να διαγραφεί αυτή η δαπάνη;"))return;
  const q=yearData().quarters[activeQuarter];if(q.closed)return;q.expenses=q.expenses.filter(e=>e.id!==id);recalcQuarter(q);save();refreshExpenses();toast("Η δαπάνη διαγράφηκε.");
}
function canClose(){const qs=yearData().quarters,q=qs[activeQuarter];if(q.closed)return false;if(qs.slice(0,activeQuarter).some(x=>!x.closed)){alert("Κλείσε πρώτα τα προηγούμενα τρίμηνα.");return false}if(q.expenses.some(e=>e.status==="draft")){alert("Οριστικοποίησε ή διέγραψε πρώτα τις πρόχειρες δαπάνες.");return false}return true}
function finalizePreview(){if(!canClose())return;const q=yearData().quarters[activeQuarter];let lost=0,rows="";for(const c of ["materials","labor"])for(const t of ["cash","credit"]){const v=q.balances[c][t],transfer=activeQuarter===3?0:activeQuarter===2?Math.min(0,v):v;if(activeQuarter===2)lost+=Math.max(0,v);rows+=`<tr><td>${c==="materials"?"Υλικά":"Εργασία"} / ${t==="cash"?"Μετρητά":"Πίστωση"}</td><td>${fmt(v)}</td><td>${fmt(transfer)}</td></tr>`}$("finalizeIntro").textContent="Έλεγχος "+qName(activeQuarter);$("finalizeDetails").innerHTML=`<table class="review-table"><tr><th>Κατηγορία</th><th>Υπόλοιπο</th><th>Μεταφορά</th></tr>${rows}</table><p>Πλεόνασμα που χάνεται: ${fmt(lost)}</p>`;$("previewAnnualTotal").textContent=fmt(sumAnnual().total-lost);$("finalizeDialog").showModal()}
function confirmFinalize(){if(!canClose())return;yearData().quarters[activeQuarter].closed=true;rebuild(yearData());save();$("finalizeDialog").close();openQuarter(activeQuarter);toast("Το τρίμηνο οριστικοποιήθηκε.")}
function undoQuarter(){const qs=yearData().quarters;if(!qs[activeQuarter].closed)return;if(qs.slice(activeQuarter+1).some(q=>q.closed)){alert("Αναίρεσε πρώτα τα επόμενα τρίμηνα.");return}if(!confirm("Αναίρεση κλεισίματος;"))return;qs[activeQuarter].closed=false;rebuild(yearData());save();openQuarter(activeQuarter);toast("Το κλείσιμο αναιρέθηκε.")}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300)}
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>$(b.dataset.close).close()));
document.querySelectorAll(".add-expense").forEach(b=>b.addEventListener("click",()=>openExpense(b.dataset.category)));
$("expenseForm").addEventListener("submit",saveV5);
$("backHome").addEventListener("click",renderHome);
$("finalizeButton").addEventListener("click",finalizePreview);
$("confirmFinalize").addEventListener("click",confirmFinalize);
$("undoQuarterButton").addEventListener("click",undoQuarter);
["amount","description","paymentType"].forEach(id=>$(id).addEventListener("input",renderProjection));
["amount","description","paymentType"].forEach(id=>$(id).addEventListener("change",renderProjection));
$("yearSelect").addEventListener("change",()=>{if(!company().years[$("yearSelect").value])company().years[$("yearSelect").value]=blankYear(Number($("yearSelect").value));save();renderHome()});
$("addCompany").onclick=()=>{const name=prompt("Όνομα εταιρείας")?.trim();if(!name)return;const id=crypto.randomUUID();db.companies.push({id,name,funds:[],years:{}});db.active=id;renderHome();save()};$("companySelect").onchange=()=>{db.active=$("companySelect").value;renderHome();save()};$("addFund").onclick=()=>{const f=prompt("Όνομα φορέα")?.trim();if(f&&!company().funds.includes(f)){company().funds.push(f);save();stats()}};initYears();showCompanies();

function annualBreakdown(y){const b={materials:{cash:0,credit:0},labor:{cash:0,credit:0}};y.quarters.forEach((q,i)=>{if(!q.closed||i===3)for(const c of ["materials","labor"])for(const t of ["cash","credit"])b[c][t]+=q.balances[c][t]});return b}
function balanceCards(b,categories=["materials","labor"]){return categories.map(c=>{const x=b[c];return `<div class="balance-mini"><b>${c==="materials"?"Υλικά":"Εργασία"}</b><strong>${fmt(Math.max(0,x.cash)+Math.max(0,x.credit))}</strong><small>Μετρητοίς: ${fmt(Math.max(0,x.cash))}</small><small>Επί πιστώσει: ${fmt(Math.max(0,x.credit))}</small>${x.cash<0||x.credit<0?`<small class="negative">Οφειλή μετρητοίς: ${fmt(Math.max(0,-x.cash))} · πίστωση: ${fmt(Math.max(0,-x.credit))}</small>`:""}</div>`}).join("")}
function showPage(id){currentPage=id;$("companyBar").classList.toggle("hidden",id==="companiesView");for(const x of ["companiesView","homeView","quarterView","otherView"])$(x).classList.toggle("hidden",x!==id);$("navigation").classList.toggle("hidden",id==="companiesView");document.querySelector(".year-control").classList.toggle("hidden",id==="companiesView")}
function showCompanies(){showPage("companiesView");const list=$("companyList");list.replaceChildren();db.companies.forEach(c=>{const row=document.createElement("div");row.className="company-row";const b=document.createElement("button");b.textContent=c.name;b.onclick=()=>{db.active=c.id;save();renderHome()};const edit=document.createElement("button");edit.textContent="✎";edit.title="Μετονομασία";edit.setAttribute("aria-label","Μετονομασία εταιρείας");edit.onclick=()=>{const n=prompt("Όνομα εταιρείας",c.name)?.trim();if(n){c.name=n;save();showCompanies()}};row.append(b,edit);list.append(row)})}
$("newCompany").onclick=()=>{const name=prompt("Όνομα εταιρείας")?.trim();if(name){db.companies.push({id:crypto.randomUUID(),name,funds:[],years:{}});save();showCompanies()}};
function oldOther(page){otherPage=page;rebuild(yearData());showPage("otherView");const el=$("otherContent");el.replaceChildren();$("otherTitle").textContent={expenses:"Δαπάνες",stats:"Στατιστικά",funds:"Φορείς",balances:"Υπόλοιπα"}[page];if(page==="balances"){renderFundBalances(el)}else if(page==="stats"){stats();el.innerHTML='<p>Ποσοστό αρχικού ετήσιου προϋπολογισμού (16.820 €)</p>'+$("fundStats").innerHTML}else if(page==="funds"){const add=document.createElement("button");add.textContent="＋ Νέος φορέας";add.onclick=()=>{const n=prompt("Όνομα φορέα")?.trim();if(n&&!company().funds.includes(n)){company().funds.push(n);save();other(page)}};el.append(add);company().funds.forEach((f,i)=>{const row=document.createElement("div");row.className="company-row";const name=document.createElement("span");name.textContent=f;const b=document.createElement("button");b.textContent="Μετονομασία";b.onclick=()=>{const n=prompt("Όνομα φορέα",f)?.trim();if(n&&n!==f&&!company().funds.includes(n)){const balances=manualBalances();if(Object.hasOwn(balances,f)){balances[n]=balances[f];delete balances[f];}company().funds[i]=n;Object.values(company().years).forEach(y=>y.quarters.forEach(q=>q.expenses.forEach(e=>{if(e.fund===f)e.fund=n})));save();other(page)}};row.append(name,b);el.append(row)})}else{yearData().quarters.forEach((q,i)=>{const head=document.createElement("h2");head.textContent=qName(i);el.append(head);for(const c of ["materials","labor"]){const title=document.createElement("h3");title.textContent=c==="materials"?"Υλικά":"Εργασία";el.append(title);q.expenses.filter(e=>e.category===c).forEach(e=>{const b=document.createElement("button");b.className="company-row";b.textContent=e.description+" · "+fmt(e.amount)+" · "+(e.status==="draft"?"Πρόχειρη":"Οριστικοποιημένη");b.onclick=()=>{activeQuarter=i;viewExpense(e.id)};el.append(b);const actions=document.createElement("div");actions.className="expense-actions";if(!q.closed){for(const [label,fn] of [["Επεξεργασία",editExpense],[e.status==="draft"?"Οριστικοποίηση":"Αναίρεση",e.status==="draft"?postExpense:undoExpense],["Διαγραφή",deleteExpense]]){const a=document.createElement("button");a.className="text-button";a.textContent=label;a.onclick=()=>{activeQuarter=i;fn(e.id)};actions.append(a)}}el.append(actions)})}const b=document.createElement("button");b.textContent="Διαχείριση τριμήνου";b.onclick=()=>openQuarter(i);el.append(b)})}}
function oldViewExpense(id){const e=yearData().quarters[activeQuarter].expenses.find(x=>x.id===id);if(!e)return;$("detailContent").innerHTML=`<p><b>${escapeHTML(e.description)}</b> · ${fmt(e.amount)}</p><p>${e.category==="materials"?"Υλικά":"Εργασία"} · ${e.payment==="credit"?"Επί πιστώσει":"Μετρητοίς"}</p><p>${escapeHTML(e.date)} · ${escapeHTML(e.fund||"Χωρίς φορέα")}</p><p>${escapeHTML(e.notes||"")} ${escapeHTML(e.receiptName||"")}</p>${e.status==="draft"?projectionHTML(e):""}`;$("detailDialog").showModal()}
document.querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>{const p=b.dataset.page;if(p==="companies")showCompanies();else if(p==="home")renderHome();else other(p)});

function refreshExpenses(){if(currentPage==="otherView")other(otherPage);else{renderQuarter();paintAnnual();}}
function manualBalances(){const c=company();if(!c.manualBalances)c.manualBalances=Object.create(null);else if(Object.getPrototypeOf(c.manualBalances)!==null)c.manualBalances=Object.assign(Object.create(null),c.manualBalances);return c.manualBalances;}
function renderFundBalances(el){const b=manualBalances(), total=document.createElement("h2");const update=()=>{total.textContent="Συνολικό υπόλοιπο: "+fmt(company().funds.reduce((sum,f)=>sum+(Number(b[f])||0),0));};el.append(total);const note=document.createElement("p");note.textContent="Ανεξάρτητα ποσά, χωρίς σύνδεση με τις δαπάνες.";el.append(note);company().funds.forEach(f=>{const row=document.createElement("label");row.className="company-row";const name=document.createElement("span");name.textContent=f;const input=document.createElement("input");input.type="number";input.step="0.01";input.value=b[f]??0;input.setAttribute("aria-label",f+" – υπόλοιπο σε ευρώ");input.onchange=()=>{const v=Number(input.value);if(!Number.isFinite(v))return;b[f]=Math.round(v*100)/100;input.value=b[f];save();update()};row.append(name,input);el.append(row)});update();}
$("expenseCategory").onchange=()=>{activeCategory=$("expenseCategory").value;renderProjection()};
$("companySettings").onclick=showCompanies;

let extraMode=false, expenseFilter='budget', pendingFilter='all';
const posted=e=>!e.status||e.status==='posted';
const extraList=()=>yearData().extraExpenses ||= [];
const registry=k=>db[k] ||= (k==='ales'?['Υλικά','Εργασία']:[]);
const allEntries=()=>[...yearData().quarters.flatMap((q,i)=>q.expenses.map(e=>({e,q,i}))),...extraList().map(e=>({e,q:null,i:-1}))];
const allCompanyExpenses=c=>Object.values(c.years).flatMap(y=>[...y.quarters.flatMap(q=>q.expenses),...(y.extraExpenses||[])]);
function fillDocs(e){$('approved').value=e?.approved?'yes':'no';$('invoice').value=e?.invoice?'yes':'no';$('approvalPhoto').value='';}
function options(id,values,current){const el=$(id);el.replaceChildren(new Option('Επιλογή',''));for(const v of new Set([...values,...(current?[current]:[])]))el.add(new Option(v,v));el.value=current||'';}
function openExtra(e){extraMode=true;$('expenseForm').reset();funds();$('extraFields').hidden=false;$('budgetCategory').hidden=true;options('allocation',registry('allocations'),e?.allocation);options('ale',registry('ales'),e?.ale);$('expenseId').value=e?.id||'';$('description').value=e?.description||'';$('amount').value=e?.amount||'';$('expenseDate').value=e?.date||`${$('yearSelect').value}-01-01`;$('paymentType').value=e?.payment||'credit';$('fundSelect').value=e?.fund||'';$('notes').value=e?.notes||'';fillDocs(e);$('draftButton').hidden=!!e&&posted(e);$('postButton').textContent='Οριστικοποίηση';$('expenseDialog').showModal();renderProjection();}
async function photo(file){if(!file)return undefined;const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const scale=Math.min(1,1200/Math.max(img.width,img.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',.72);}finally{URL.revokeObjectURL(url)}}
async function saveV5(ev){ev.preventDefault();const submit=ev.submitter;const list=extraMode?extraList():yearData().quarters[activeQuarter].expenses;const old=list.find(e=>e.id===$('expenseId').value);if(extraMode&&(!$('allocation').value||!$('ale').value)){alert('Επίλεξε Κατανομή και ΑΛΕ.');return}if(extraMode&&$('expenseDate').value.slice(0,4)!==$('yearSelect').value){alert('Η ημερομηνία πρέπει να ανήκει στο επιλεγμένο έτος.');return}const snapshot=JSON.stringify(db);try{const docs={approved:$('approved').value==='yes',invoice:$('invoice').value==='yes',approvalImage:await photo($('approvalPhoto').files[0])??old?.approvalImage,receiptImage:await photo($('receipt').files[0])??old?.receiptImage};if(!extraMode){saveExpense(ev,docs);return}const e={...old,...docs,id:old?.id||crypto.randomUUID(),description:$('description').value.trim(),amount:Number($('amount').value),date:$('expenseDate').value,payment:$('paymentType').value,fund:$('fundSelect').value,notes:$('notes').value,allocation:$('allocation').value,ale:$('ale').value,status:old&&posted(old)||submit?.value==='posted'?'posted':'draft',receiptName:$('receipt').files[0]?.name||old?.receiptName||''};if(!e.description||!Number.isFinite(e.amount)||e.amount<=0)return;if(old)Object.assign(old,e);else list.push(e);localStorage.setItem(STORAGE_KEY,JSON.stringify(db));$('expenseDialog').close();other('expenses');}catch(err){db=JSON.parse(snapshot);alert('Αποτυχία αποθήκευσης ή ανάγνωσης φωτογραφίας. Δοκίμασε μικρότερη εικόνα.')}}
function button(label,fn){const b=document.createElement('button');b.textContent=label;b.className='secondary-button';b.onclick=fn;return b;}
function block(el,html){const d=document.createElement('div');d.className='v5card';d.innerHTML=html;el.append(d);return d;}
function pending(e){return `${!e.approved?'Εκκρεμεί έγκριση · ':''}${!e.invoice?'Εκκρεμεί τιμολόγιο':''}`.replace(/ · $/,'')||'Χωρίς εκκρεμότητες';}
function expenseRow(el,r){const {e,q,i}=r;const d=block(el,`<div class="v5line"><strong>${escapeHTML(e.description)}</strong><strong>${fmt(e.amount)}</strong></div><small>${escapeHTML(q?(e.category==='materials'?'Υλικά':'Εργασία'):e.allocation+' · '+e.ale)} · ${escapeHTML(e.date)} · ${q?qName(i)+' · ':''}${posted(e)?'Οριστικοποιημένη':'Πρόχειρη'}</small><p class="${e.approved&&e.invoice?'':'pending'}">${pending(e)}</p>`);d.append(button('Προβολή / δικαιολογητικά',()=>detail(r)));if(!q?.closed){d.append(button('Επεξεργασία',()=>{if(q){activeQuarter=i;editExpense(e.id)}else openExtra(e)}));d.append(button(posted(e)?'Αναίρεση':'Οριστικοποίηση',()=>{if(q){activeQuarter=i;posted(e)?undoExpense(e.id):postExpense(e.id)}else{e.status=posted(e)?'draft':'posted';save();other('expenses')}}));d.append(button('Διαγραφή',()=>{if(q){activeQuarter=i;deleteExpense(e.id)}else if(confirm('Διαγραφή δαπάνης;')){yearData().extraExpenses=extraList().filter(x=>x!==e);save();other('expenses')}}));}}
function viewExpense(id){const q=yearData().quarters[activeQuarter],e=q.expenses.find(x=>x.id===id);if(e)detail({e,q,i:activeQuarter});}
function detail({e,q,i}){const el=$('detailContent');el.replaceChildren();const d=block(el,`<small>${posted(e)?'Οριστικοποιημένη':'Πρόχειρη'}</small><h2>${escapeHTML(e.description)}</h2><h1>${fmt(e.amount)}</h1>`);for(const [k,v] of [['Είδος',q?'Εντός προϋπολογισμού':'Εκτός προϋπολογισμού'],...(q?[['Κατηγορία',e.category==='materials'?'Υλικά':'Εργασία'],['Τρίμηνο',qName(i)]]:[['Κατανομή',e.allocation],['ΑΛΕ',e.ale]]),['Ημερομηνία',e.date],['Φορέας',e.fund||'—'],['Πληρωμή',e.payment==='cash'?'Μετρητοίς':'Επί πιστώσει'],['Σημειώσεις',e.notes||'—']])block(d,`<small>${k}</small><div>${escapeHTML(v)}</div>`);if(q&&!posted(e)&&!q.closed){activeQuarter=i;block(el,projectionHTML(e));}const docs=block(el,`<h3>Δικαιολογητικά</h3><label>Έγκριση <select id="detailApproved"><option value="no">Όχι</option><option value="yes">Ναι</option></select></label><label>Φωτογραφία έγκρισης<input id="detailApproval" type="file" accept="image/*"></label><label>Έκδοση τιμολογίου<select id="detailInvoice"><option value="no">Όχι</option><option value="yes">Ναι</option></select></label><label>Φωτογραφία παραστατικού<input id="detailReceipt" type="file" accept="image/*"></label>`);$('detailApproved').value=e.approved?'yes':'no';$('detailInvoice').value=e.invoice?'yes':'no';for(const [key,label] of [['approvalImage','Έγκριση'],['receiptImage','Παραστατικό']]){if(e[key]?.startsWith('data:image/')){const img=document.createElement('img');img.src=e[key];img.alt=label;docs.append(img,button('Αφαίρεση φωτογραφίας '+label,()=>{if(confirm('Αφαίρεση φωτογραφίας;')){delete e[key];save();detail({e,q,i})}}));}}if(e.receiptName&&!e.receiptImage)block(docs,'Παλιό παραστατικό: '+escapeHTML(e.receiptName)+' (μόνο όνομα αρχείου)');docs.append(button('Αποθήκευση δικαιολογητικών',async()=>{try{const a=await photo($('detailApproval').files[0]),b=await photo($('detailReceipt').files[0]);const old={...e};Object.assign(e,{approved:$('detailApproved').value==='yes',invoice:$('detailInvoice').value==='yes',approvalImage:a??e.approvalImage,receiptImage:b??e.receiptImage});try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db))}catch(err){Object.assign(e,old);throw err}$('detailDialog').close();refreshExpenses();}catch{alert('Αποτυχία αποθήκευσης φωτογραφίας.')}}));if(!$('detailDialog').open)$('detailDialog').showModal();}
function pie(el,title,entries,denom){const d=block(el,`<h3>${title}</h3>`);const values=entries.filter(x=>x[1]>0),total=values.reduce((s,x)=>s+x[1],0);if(!total){d.append('Δεν υπάρχουν οριστικοποιημένες δαπάνες.');return}const colors=['#315d8a','#158477','#d49b36','#7958a6','#bc6371','#5889aa'];let pos=0;const segments=values.map(([n,v],i)=>{const start=pos;pos+=v/total*100;return `${colors[i%colors.length]} ${start}% ${pos}%`});const chart=document.createElement('div');chart.className='pie5';chart.style.background=`conic-gradient(${segments.join(',')})`;d.append(chart);values.forEach(([n,v],i)=>block(d,`<div class="v5line"><span><i style="color:${colors[i%colors.length]}">●</i> ${escapeHTML(n)}</span><b>${fmt(v)} · ${(v/(denom||total)*100).toFixed(1)}%</b></div>`));}
function grouped(es,key){const m=new Map();es.filter(posted).forEach(e=>{const k=e[key]||'Χωρίς επιλογή';m.set(k,(m.get(k)||0)+e.amount)});return [...m];}
function other(page){if(page==='balances'){oldOther(page);return}otherPage=page;rebuild(yearData());showPage('otherView');const el=$('otherContent');el.replaceChildren();$('otherTitle').textContent={expenses:'Δαπάνες',stats:'Στατιστικά',funds:'Φορείς',ales:'ΑΛΕ',allocations:'Κατανομές'}[page];if(page==='stats'){const es=allEntries();pie(el,'Εντός · ανά φορέα (% αρχικού προϋπολογισμού)',grouped(es.filter(r=>r.q).map(r=>r.e),'fund'),16820);for(const [k,t] of [['allocation','Κατανομή'],['ale','ΑΛΕ'],['fund','Φορείς']])pie(el,'Εκτός · '+t,grouped(extraList(),k));return}if(['ales','allocations','funds'].includes(page)){for(const [k,title] of page==='funds'?[['fund','Φορείς']]:[[page,page==='ales'?'ΑΛΕ':'Κατανομές']]){const arr=k==='fund'?company().funds:registry(k);const d=block(el,`<h2>${title}</h2>`);d.append(button('＋ Προσθήκη',()=>{const n=prompt('Όνομα')?.trim();if(n&&!arr.includes(n)){arr.push(n);save();other(page)}}));for(const n of arr){const row=block(d,`<strong>${escapeHTML(n)}</strong>`);row.classList.add("registry-row");const field=k==='allocations'?'allocation':k==='ales'?'ale':'fund';const records=(k==='fund'?[company()]:db.companies).flatMap(allCompanyExpenses);row.append(iconAction('✎','Μετονομασία',()=>{const v=prompt('Νέο όνομα',n)?.trim();if(!v||arr.includes(v))return;arr[arr.indexOf(n)]=v;records.forEach(e=>{if(e[field]===n)e[field]=v});if(k==='fund'){const b=manualBalances();if(Object.hasOwn(b,n)){b[v]=b[n];delete b[n]}}save();other(page)}),iconAction('🗑','Διαγραφή',()=>{if(!confirm('Αφαίρεση από το μητρώο; Οι παλιές δαπάνες διατηρούνται.'))return;arr.splice(arr.indexOf(n),1);save();other(page)}));}}return}renderExpensePage(el);}
function iconAction(symbol,label,fn){const b=button(symbol,fn);b.title=label;b.setAttribute('aria-label',label);b.classList.add('registry-icon');return b;}
function renderExpensePage(el){
 const tabs=block(el,'');tabs.classList.add('expense-tabs');
 for(const [k,label] of [['budget','Εντός προϋπολογισμού'],['extra','Εκτός προϋπολογισμού']]){const b=button(label,()=>{expenseFilter=k;pendingFilter='all';other('expenses')});b.classList.toggle('selected',expenseFilter===k);b.setAttribute('aria-pressed',String(expenseFilter===k));tabs.append(b);}
 const entries=allEntries().filter(r=>expenseFilter==='budget'?!!r.q:!r.q);
 const header=block(el,'<h3>Καταχωρίσεις</h3>');header.classList.add('expense-header');
 header.append(button('＋ Νέα δαπάνη',()=>{if(expenseFilter==='extra'){openExtra();return;}const dialog=document.createElement('dialog');dialog.innerHTML='<h2>Επιλογή τριμήνου</h2>';yearData().quarters.forEach((q,i)=>{if(!q.closed)dialog.append(button(qName(i),()=>{dialog.close();dialog.remove();activeQuarter=i;openExpense('materials')}));});dialog.append(button('Ακύρωση',()=>{dialog.close();dialog.remove()}));document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();}));
 const controls=block(el,'<h3>Εκκρεμότητες</h3>');const grid=document.createElement('div');grid.className='expense-tabs';controls.append(grid);
 for(const [k,label] of [['approved','Εγκρίσεις'],['invoice','Τιμολόγια']]){const b=button(label+' · '+entries.filter(r=>!r.e[k]).length,()=>{pendingFilter=pendingFilter===k?'all':k;other('expenses')});b.classList.toggle('selected',pendingFilter===k);b.setAttribute('aria-pressed',String(pendingFilter===k));grid.append(b);}
 if(pendingFilter!=='all'){const results=block(el,`<h2>${pendingFilter==='approved'?'Εκκρεμείς εγκρίσεις':'Εκκρεμή τιμολόγια'}</h2>`);results.append(button('Όλες οι δαπάνες',()=>{pendingFilter='all';other('expenses')}));const matches=entries.filter(r=>!r.e[pendingFilter]);if(!matches.length)results.append('Δεν υπάρχουν εκκρεμότητες.');matches.forEach(r=>expenseRow(results,r));return;}
 if(expenseFilter==='budget')yearData().quarters.forEach((q,i)=>{const d=block(el,`<h2>${qName(i)}</h2>`);for(const c of ['materials','labor']){const group=block(d,balanceCards(q.balances,[c]));entries.filter(r=>r.i===i&&r.e.category===c).forEach(r=>expenseRow(group,r));}d.append(button('Διαχείριση τριμήνου',()=>openQuarter(i)));});
 else{const d=block(el,`<h2>Εκτός προϋπολογισμού</h2><p>Σύνολο οριστικών: ${fmt(extraList().filter(posted).reduce((s,e)=>s+e.amount,0))}</p>`);if(!entries.length)d.append('Δεν υπάρχουν δαπάνες.');entries.forEach(r=>expenseRow(d,r));}
}
