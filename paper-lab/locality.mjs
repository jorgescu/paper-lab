import {simulateCache} from './cache.ts'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const hash=p=>createHash('sha256').update(readFileSync(new URL(p,import.meta.url))).digest('hex')
const date=new Date().toISOString(),start=performance.now()
// Same four-byte capacity for the second comparison. 0 and 5 share no one-byte line.
const rows=[[4,1,[0,1,2,3,0,1,2,3],4],[4,4,[0,1,2,3,0,1,2,3],7],
            [4,1,[0,5,0,5],2],[1,4,[0,5,0,5],0]].map(([lines,block,addresses,expected])=>{
  const accesses=simulateCache(addresses,{lines,block})
  const hits=accesses.filter(a=>a.hit).length
  return {lines,block,addresses,expected,hits,accesses}
})
console.log(JSON.stringify({date,ms:performance.now()-start,version:process.version,rows,
  kind:'simulation',commit:'b14c399d65ad74205b4846aff8f81a617ce05995',
  files:[hash('cache.ts'),hash('locality.mjs')]}))
if(!rows.every(r=>r.hits===r.expected))process.exitCode=1
