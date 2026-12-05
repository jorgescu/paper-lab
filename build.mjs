import {readFileSync as read,writeFileSync,mkdirSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {createHash} from 'node:crypto'
const file=p=>read(p,'utf8')
function chronos(){
  const src=['validate','simulate','analysis'].map(k=>{
    const body=stripTypeScriptTypes(file('vendor/chronos/packages/scheduler-core/src/'+k+'.ts'))
    return body.replace(/^import \{ validate \} from ".\/validate.ts";/m,'').replace(/^export /gm,'')
  })
  return 'const Chronos=(()=>{\n'+src.join('\n')+'\nreturn {validate,simulate,analyze}})();'
}
const parts=['field-lab','paper-lab']
for(const [i,lab] of parts.entries()){
  if(process.argv[2]&&process.argv[2]!==lab)continue
  const js=[file('common.js'),file('field-lab/yee.js'),...(i?[chronos(),file('paper-lab/import.js')]:[file('field-lab/loop.js')]),file(lab+'/app.js')].join('\n;\n')
  const data=Object.fromEntries((i?['schneider','liu','evaluation','locality']:['schneider','square']).map(f=>[f,JSON.parse(file('evidence/'+f+'.json'))]))
  const hash=createHash('sha256').update(js).digest('base64')
  const name=['Field Lab','Paper Lab'],tag=['Inspectable Electromagnetic Systems','From Scientific Claims to Executable Evidence'][i]
  const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${hash}'; img-src data:; base-uri 'none'; form-action 'none'">
<title>${name[i]} — ${tag}</title>
<meta name="description" content="${tag} · Inspectable Systems"><meta property="og:title" content="${name[i]} · ${tag}"><meta property="og:image" content="https://jorgescu.github.io/instruments/${lab}/preview.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(file('mark.svg'))}">
<style>${file('lab.css')}</style></head><body>
<a class="skip" href="#main">Skip to lab</a>
<header class="mast"><a class="brand" aria-label="Inspectable Systems" href="https://jorgescu.github.io/">${file('mark.svg')}<span>Inspectable Systems</span></a><nav>${parts.map((k,j)=>'<a '+(j===i?'aria-current="page"':'')+' href="../'+k+'/index.html">'+name[j]+'</a>').join('')}<a href="https://github.com/jorgescu/${lab}">Code ↗</a></nav></header>
<main id="main"><div class="bar title"><div class="row"><h1>${name[i]}<em>.</em></h1><p>${tag}</p></div><span class="status blue" id="modeLabel"></span></div>
<div role="group" class="strip" id="tabs" aria-label="Experiments"></div><div id="view"></div>
<noscript>Enable JavaScript for local calculations. Recorded evidence is available in the repository.</noscript></main>
<footer class="bar foot small"><span>Jorge / Inspectable Systems</span><span>Computational evidence · No physical measurements</span></footer>
<script id="archive" type="application/json">${JSON.stringify(data).replaceAll('<','\\u003c')}</script><script>${js}</script></body></html>`
  mkdirSync('dist/'+lab,{recursive:true})
  writeFileSync('dist/'+lab+'/index.html',html)
}
