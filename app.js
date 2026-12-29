const KEY='hoshimaCRM';
const STAGES=['New','Called','Call booked','Call held','Client','Do not contact'];
const TASKS=['Research coaches','Screen phone numbers','Check-in with founder','Make calls','Send follow-ups','Give every lead a next date'];
const today=()=>new Date().toLocaleDateString('en-CA');
let data={leads:[],days:{}};
try{data=JSON.parse(localStorage.getItem(KEY))||data}catch(e){}
const $=id=>document.getElementById(id);
const day=()=>data.days[today()]??={calls:0,done:[]};
function save(){try{localStorage.setItem(KEY,JSON.stringify(data))}catch(e){alert('Could not save. Use “Save JSON file”.')}}
function el(tag,props={},...kids){const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n}
STAGES.forEach(s=>$('filter').append(el('option',{textContent:s,value:s})));
function render(){
  const d=day();
  $('count').textContent=d.calls;$('bar').value=d.calls;
  $('checks').replaceChildren(...TASKS.map((t,i)=>el('label',{},el('input',{type:'checkbox',checked:d.done.includes(i),
    onchange:e=>{d.done=e.target.checked?[...d.done,i]:d.done.filter(x=>x!==i);save();report()}}),' '+t)));
  report();
  const q=$('search').value.toLowerCase(),f=$('filter').value;
  const rows=data.leads.filter(l=>(l.name+l.phone).toLowerCase().includes(q)&&(!f||l.stage===f))
    .sort((a,b)=>(a.next||'9999').localeCompare(b.next||'9999'));
  $('list').replaceChildren(...rows.map(card));
  if(!rows.length)$('list').textContent='No coaches to show. Add one with the form.';
}
const coachRows=()=>[['Coach','Phone','Type','Stage','Calls','Messages','Last message','Next date','Notes'],
  ...data.leads.map(l=>[l.name,l.phone,l.type,l.stage,l.calls||0,(l.log||[]).length,(l.log||[]).at(-1)?.date||'',l.next||'',l.notes||''])];
const dayRows=()=>[['Date','Calls','Messages','Tasks done'],
  ...[...new Set([...Object.keys(data.days),...data.leads.flatMap(l=>(l.log||[]).map(x=>x.date))])].sort().reverse()
  .map(d=>[d,data.days[d]?.calls||0,data.leads.flatMap(l=>l.log||[]).filter(x=>x.date===d).length,`${data.days[d]?.done.length||0} of ${TASKS.length}`])];
function table(id,rows){$(id).replaceChildren(...rows.map((r,i)=>el('tr',{},...r.map(v=>el(i?'td':'th',{textContent:v})))))}
function report(){
  const sum=k=>data.leads.reduce((n,l)=>n+k(l),0);
  $('tiles').replaceChildren(...[['Coaches',data.leads.length],['Calls',sum(l=>l.calls||0)],['Messages',sum(l=>(l.log||[]).length)],['Clients',sum(l=>l.stage==='Client'?1:0)]]
    .map(([t,n])=>el('div',{className:'tile'},el('b',{textContent:n}),el('small',{textContent:t}))));table('coachTable',coachRows());table('dayTable',dayRows())}
function csv(name,rows){const cell=v=>'"'+String(v).replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"';
  el('a',{href:URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv'})),download:name}).click()}
$('coachCsv').onclick=()=>csv('coach-report.csv',coachRows());
$('dayCsv').onclick=()=>csv('daily-report.csv',dayRows());
const CHANNELS={
 'Email':'Hi [name], I’m Hoshima from Falcoon. We build UK coaches a page where clients book and pay on their own. Would a short demo help? Reply “no” and I won’t contact you again.',
 'LinkedIn DM':'Hi [name], Hoshima from Falcoon here. We set up booking and payment pages for coaches. Shall I send an example? Say no and I’ll stop.',
 'Instagram DM':'Hi [name], I’m Hoshima from Falcoon. We build coaches a book-and-pay page. Want to see one? Say no and I’ll stop.',
 'Facebook message':'Hi [name], Hoshima from Falcoon here. We help coaches take bookings and payments without the back and forth. Want an example? Say no and I’ll stop.',
 'Comment reply':'Great point, [name]. How do your clients usually book a session with you?'};
function outreach(l){
  const pick=el('select',{},...Object.keys(CHANNELS).map(c=>el('option',{textContent:c})));
  const msg=el('textarea',{rows:3}),go=el('button',{textContent:'Copy and log'}),note=el('small');
  const update=()=>{const c=pick.value;
    const ok=l.stage!=='Do not contact'&&(c==='Comment reply'||l.type==='Limited company'||l.consent);
    msg.value=CHANNELS[c].replace('[name]',l.name);go.disabled=!ok;
    note.textContent=ok?'':l.stage==='Do not contact'?'Do not contact this coach.':'Sole trader: needs their consent before you message.'};
  pick.onchange=update;update();
  go.onclick=async()=>{try{await navigator.clipboard.writeText(msg.value)}catch(e){msg.select();document.execCommand('copy')}
    (l.log??=[]).push({date:today(),channel:pick.value});save();render()};
  const consent=el('label',{},el('input',{type:'checkbox',checked:!!l.consent,onchange:e=>{l.consent=e.target.checked;save();render()}}),' Agreed to messages');
  const last=(l.log||[]).slice(-3).map(x=>x.channel+' '+x.date).join(', ');
  return el('div',{},el('div',{className:'row'},pick,consent,go),msg,note,el('small',{textContent:last?' Sent: '+last:''}));
}
const opened=new Set();
function more(l){
  const d=el('details',{open:opened.has(l)},el('summary',{textContent:'Message and notes'}),outreach(l),
    el('textarea',{value:l.notes||'',placeholder:'Notes',onchange:e=>{l.notes=e.target.value;save();report()}}));
  d.ontoggle=()=>d.open?opened.add(l):opened.delete(l);
  return d;
}
function card(l){
  const blocked=!l.screened||l.stage==='Do not contact';
  const stage=el('select',{onchange:e=>{l.stage=e.target.value;save();render()}},...STAGES.map(s=>el('option',{textContent:s})));
  stage.value=l.stage;
  return el('div',{className:'lead'+(l.stage==='Client'?' won':'')},
    el('strong',{textContent:l.name}),` — ${l.phone} (${l.type})`,
    el('div',{className:'row'},stage,
      el('input',{type:'date',value:l.next||'',title:'Next date',onchange:e=>{l.next=e.target.value;save();render()}}),
      el('button',{textContent:blocked?(l.screened?'Do not call':'Screen number first'):`Log call (${l.calls})`,disabled:blocked,
        onclick:()=>{l.calls++;day().calls++;if(l.stage==='New')l.stage='Called';save();render()}}),
      ...(l.screened?[]:[el('button',{textContent:'Mark screened',onclick:()=>{l.screened=true;save();render()}})])),
    more(l));
}
$('addForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);
  data.leads.push({name:f.get('name'),phone:f.get('phone'),type:f.get('type'),screened:!!f.get('screened'),stage:'New',calls:0,next:'',notes:''});
  e.target.reset();save();render()};
$('search').oninput=$('filter').onchange=render;
$('exportBtn').onclick=()=>{const a=el('a',{href:URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),download:'data.json'});a.click()};
$('importFile').onchange=async e=>{try{const j=JSON.parse(await e.target.files[0].text());
  if(!Array.isArray(j.leads)||!j.days)throw 0;
  if(confirm('Replace the current data with this file?')){data=j;save();render()}}catch(x){alert('That is not a CRM data file.')}e.target.value=''};
render();
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('[data-tab]').forEach(s=>s.hidden=s.dataset.tab!==b.dataset.go);
  document.querySelectorAll('[data-go]').forEach(x=>x.classList.toggle('on',x===b));
});
