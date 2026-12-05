const $=id=>document.getElementById(id)
const db=JSON.parse($('archive').textContent),limits=db.schneider.verification.targets
const git='https://github.com/jorgescu/jorgescu.github.io/blob/'
const revision=db.schneider.execution.commit
const link=(path,label,rev=revision)=>'<a href="'+git+rev+'/science/'+path+'">'+label+' ↗</a>'
const pretty=v=>JSON.stringify(v,null,2)
const escapeHTML=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const raw=(t,x)=>'<details><summary>'+t+'</summary><pre tabindex="0">'+escapeHTML(pretty(x))+'</pre></details>'
const num=(x,d=5)=>x==null?'—':x===0?'0':Math.abs(x)<10**(-d)?x.toExponential(2):String(+x.toFixed(d))
const dl=rows=>'<dl>'+rows.map(([a,b])=>'<dt>'+a+'</dt><dd>'+b+'</dd>').join('')+'</dl>'
const table=(headers,rows)=>'<div class="scroll" tabindex="0" role="region" aria-label="Scrollable data table"><table><thead><tr>'+headers.map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const pass=b=>b==null?'Unresolved':b?'<span class="good">Pass</span>':'<span class="warn">Outside</span>'
function matrix(checks){
  return table(['Metric','Observed Re','Im','Reference','Unit','|Δ|','Tolerance','Check'],checks.map(x=>
    [x.name,num(x.observed,7),num(x.imag),num(x.expected,7),x.unit,num(x.error),num(x.tolerance),pass(x.passed)]))
}
function save(name,value){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([typeof value==='string'?value:pretty(value)],{type:'application/octet-stream'}))
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
async function evidenceExport(name,input,observation,started,seconds,diff){
  const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),i=>i.toString(16).padStart(2,'0')).join('')
  const payload={schemaVersion:'sep-browser/1',kind:'simulation',code:revision,mode:'local browser',
    started,seconds,engine:navigator.userAgent,seed:null,targets:limits,input,observation,diff,status:'UNEXAMINED'}
  save(name,{...payload,inputHash:await hash(input),payloadHash:await hash(payload)})
}
const diff=(p,b)=>Object.fromEntries(Object.keys(p).filter(k=>p[k]!==b[k]).map(k=>[k,[b[k],p[k]]]))
const changes=d=>Object.entries(d).map(([k,v])=>k+' '+v.join(' → ')).join(' · ')||'No parameter change'
const pink='#ff709e',blue='#80dcd6',ink='#dedbd8',dim='#b9b6b2'
function chart(id){
  const el=$(id), w=el.clientWidth,h=el.clientHeight,r=Math.min(devicePixelRatio,2)
  el.width=w*r;el.height=h*r
  const g=el.getContext('2d')
  g.scale(r,r)
  function label(s,x,y,color=dim,align='center'){
    g.font='13px monospace';g.textAlign=align;g.fillStyle=color;g.fillText(s,x,y)
  }
  function line(x1,y1,x2,y2,col='#343437',dash=[],size=1){
    g.strokeStyle=col;g.lineWidth=size;g.beginPath();g.setLineDash(dash);g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.setLineDash([])
  }
  return {g,w,h,label,line}
}
function palette(v){
  const a=Math.min(1,Math.abs(v))
  return [19+(v>0?235:63)*a,20+(v>0?65:183)*a,25+(v>0?116:176)*a]
}
const buttons=(opts,sel,cls='')=>opts.map((s,i)=>'<button class="'+cls+'" data-id="'+i+'" aria-pressed="'+(sel===i)+'">'+s+'</button>').join('')
function bind(id,fn){
  $(id).onclick=e=>{let b=e.target.closest('[data-id]');if(b){const i=+b.dataset.id;fn(i);$(id)?.querySelector('[data-id="'+i+'"]')?.focus({preventScroll:true})}}
}
function tabs(names,i,fn){
  $('tabs').innerHTML=buttons(names.map((n,j)=>'<span class="n">0'+(j+1)+'</span>'+n),i)
  bind('tabs',fn)
}
const stat=(label,id)=>'<div class="stat"><small>'+label+'</small><output id="'+id+'"></output></div>'
function lens(values){
  const names=['Claim','Origin','Assumptions','Equation','Parameters','Experiment','Method','Cross-check','Falsifier','Still unknown']
  return dl(names.map((s,i)=>[s,values[i]]))
}
const refLink=s=>'<a href="'+s.url+'">'+s.authors+' · '+s.year+' ↗</a> · '+s.location
