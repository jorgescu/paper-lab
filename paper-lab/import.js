// Review never transfers status or code from a supplied document.
function review(){
  $('view').innerHTML=`<section class="flow panel pad"><div class="tag pink">Private workspace · nothing uploaded</div>
    <h2>Review a source</h2>
    <p>Import a SEP specification, Markdown notes, Crossref metadata or a CLI extraction. For a text PDF run <code>python study.py ingest article.pdf review.json</code> locally. Open-access links belong in the source record. No remote fetch or OCR.</p>
    <label>Local text or JSON · up to 2 MB <input type="file" accept=".md,.txt,.yaml,.json" id="upload"></label>
    <label>Literal excerpts or imported metadata<textarea id="notes" maxlength="2000000" placeholder="Keep the original wording and page or section numbers here."></textarea></label>
    <div class="row"><button id="tpl0">Copy interface template</button><button id="tpl1">Copy scheduling template</button></div>
    <p>Template values belong to the original study. Replace the citation, claim, assumptions and parameters. Leave unknowns blank. Select literal, manual interpretation or inferred in claim.review.</p>
    <label>Editable model_spec.yaml · JSON syntax<textarea id="draft" maxlength="64000"></textarea></label>
    <div class="actions"><button id="notesSave">Save review notes</button><button id="draftSave">Save draft</button><button class="primary" id="test">Check & execute template</button></div>
    <div id="msg" class="error" role="status"></div><div id="imported"></div></section>`
  const clear=()=>{$('imported').replaceChildren();$('msg').textContent='UNEXAMINED · changes have no verified evidence.'}
  $('draft').oninput=clear
  $('notesSave').onclick=()=>save('notes.txt',$('notes').value)
  $('draftSave').onclick=()=>save('model_spec.yaml',$('draft').value)
  for(const [i,s] of [db.schneider,db.liu].entries())$('tpl'+i).onclick=()=>{
    const draft=structuredClone(s.study)
    draft.model_spec.parameters=draft.model_spec.parameters.slice(0,1)
    draft.id='draft';draft.claim.id='draft-01'
    draft.source={authors:'',title:'',year:null,identifier:'',url:'',location:''}
    draft.claim.statement='';draft.claim.parameterOrigin=''
    $('draft').value=pretty(draft);clear()
  }
  $('upload').onchange=async e=>{
    const f=e.target.files?.[0]
    if(!f)return
    clear();$('draft').value=''
    if(f.size>2000000){$('msg').textContent='File exceeds 2 MB';return}
    const text=await f.text()
    $('notes').value=text
    const block=text.match(/^```model_spec.yaml\s*\n([\s\S]*?)^```/m)
    try{
      const j=JSON.parse(block?block[1]:text)
      const s=j.draft??j.study??j
      if(s.schemaVersion==='sep/1')$('draft').value=pretty(s)
    }catch{}
    $('msg').textContent='Imported as untrusted text. Any existing result or status is ignored.'
  }
  $('test').onclick=()=>{
    clear()
    try{
      const t=$('draft').value
      if(t.length>64000)throw Error('Draft exceeds 64,000 characters')
      const s=JSON.parse(t), m=s.model_spec
      const em=m?.solver==='yee/1'
      const base=(em?db.schneider:db.liu).study
      const keys=o=>JSON.stringify(Object.keys(o).sort())
      function shape(x,y){
        if(Array.isArray(y)){
          if(!Array.isArray(x)||x.length<1||x.length>16)throw Error('Missing or oversized list')
          x.forEach(v=>shape(v,y[0]))
        }else if(y && typeof y==='object'){
          if(!x||keys(x)!==keys(y))throw Error('Missing or unexpected keys')
          Object.keys(y).forEach(k=>shape(x[k],y[k]))
        }else if(typeof x!==typeof y || (typeof y==='string'?(!x.trim()||x.length>2000):!Number.isFinite(x))){
          throw Error('Missing or invalid value')
        }
      }
      shape(s,base)
      if(!['literal','manual interpretation','inferred'].includes(s.claim.review)||
        !['mathematical','computational','comparative','methodological'].includes(s.claim.type))
        throw Error('Unsupported review or claim type. Causal and empirical claims need different evidence.')
      if(!Number.isSafeInteger(s.source.year)||!s.source.url.startsWith('https://')||s.source.url.length>500||/\s/.test(s.source.url)||
        ![s.id,s.claim.id].every(x=>/^[a-z][a-z0-9-]{1,39}$/.test(x))||!s.claim.id.startsWith(s.id+'-'))
        throw Error('Missing source or orphan claim')
      if(s.schemaVersion!=='sep/1'||['geometry','excitation','solver'].some(k=>m[k]!==base.model_spec[k])||
        Object.entries(m.units).some(([k,u])=>u!==base.model_spec.units[k])||m.parameters.length>10)
        throw Error('Incompatible geometry, solver, units or batch size')
      const params=m.parameters.map(p=>{
        if(em)return Field.validate(p)
        for(const [k,lo,hi] of [['periodA',2,12],['periodB',2,12],['cost',1,5],['costA',1,5],['horizon',2,60]])
          if(!Number.isSafeInteger(p[k])||p[k]<lo||p[k]>hi)throw Error('Invalid '+k)
        return Chronos.validate({version:1,policy:p.policy,horizon:p.horizon,unit:'ticks',
          tasks:['A','B'].map((id,i)=>({id,T:p['period'+id],D:p['period'+id],C:i?p.cost:p.costA,priority:2-i,offset:0}))})
      })
      const started=new Date().toISOString(),time=performance.now()
      const results=params.map(p=>em?Field.run(p,limits):{...Chronos.simulate(p),analysis:Chronos.analyze(p)})
      const seconds=(performance.now()-time)/1000
      $('msg').textContent='UNEXAMINED · '+results.length+' local template runs. No semantic verification of supplied text or equations. Use the CLI for strict parsing, formula checks and the tick oracle.'
      $('imported').innerHTML=raw('Template results',results)+'<button id="localExport">Export local runs</button>'
      $('localExport').onclick=()=>evidenceExport('local.json',s,results,started,seconds,{})
    }catch(e){$('msg').textContent='INSUFFICIENT INFORMATION · '+e.message}
  }
}
