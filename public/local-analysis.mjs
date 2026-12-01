// SPDX-License-Identifier: AGPL-3.0-or-later
// Extractive graph-based ranking. All input remains in the browser process.
const stop=new Set(('a à às o os as e é em de da das do dos d um uma uns umas para por pelo pela pelas pelos com como que quem qual quais seus suas seu sua minha nosso nossa este esta estes estas esse essa esses essas aquele aquela se sem sobre entre até ao aos não sim ser são ou mais muito já assim também ainda mas pois enquanto nas nos na no num numa há tem têm foi foram era eram são sendo acordo cada dessa desse disso neste nesta isto isso muito muitos tanto outras outros outra outro pode podem tais todo todos toda todas').normalize('NFD').replace(/\p{M}/gu,'').split(' '));
const clean=t=>t.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
function terms(s){
 return (s.match(/\p{L}[\p{L}\p{M}-]*/gu)||[]).map(word=>({word,key:clean(word)})).filter(x=>x.key.length>2&&!stop.has(x.key));
}
function rank(edges){
 const n=edges.length;if(!n)return [];
 let scores=Array(n).fill(1/n);
 const totals=edges.map(row=>row.reduce((a,b)=>a+b,0));
 for(let iteration=0;iteration<35;iteration++){
  const dangling=scores.reduce((sum,x,i)=>sum+(totals[i]?0:x),0);
  const next=Array(n).fill((0.15+0.85*dangling)/n);
  for(let i=0;i<n;i++)if(totals[i])for(let j=0;j<n;j++)if(edges[i][j])next[j]+=.85*scores[i]*edges[i][j]/totals[i];
  const change=next.reduce((sum,x,i)=>sum+Math.abs(x-scores[i]),0);scores=next;if(change<1e-7)break;
 }return scores;
}
export function extractIdeas(text,limit=3){
 const body=String(text||'').trim();
 if(body.length<30||body.length>20000)throw Error('Use um texto entre 30 e 20.000 caracteres.');
 const segments=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('pt-BR',{granularity:'sentence'}).segment(body)].map(s=>s.segment):body.split(/(?<=[.!?])\s+/u);
 const sentences=segments.flatMap(s=>s.split(/\n+/)).map(s=>s.trim()).filter(Boolean);
 if(sentences.length>180)throw Error('Analise até 180 frases por vez. Selecione uma seção do material.');
 const tokens=sentences.map(terms),sets=tokens.map(x=>new Set(x.map(t=>t.key))),df=new Map(),counts=new Map();
 for(const [i,list] of tokens.entries()){for(const key of sets[i])df.set(key,(df.get(key)||0)+1);
  for(const t of list){const prev=counts.get(t.key)||{word:t.word,count:0,first:i};prev.count++;counts.set(t.key,prev);}}
 if(!counts.size)throw Error('Inclua algumas frases com conceitos para analisar.');
 const n=sentences.length,weights=new Map([...df].map(([key,f])=>[key,1+Math.log((n+1)/(f+1))]));
 const norms=sets.map(s=>Math.sqrt([...s].reduce((v,k)=>v+weights.get(k)**2,0)));
 const edges=Array.from({length:n},()=>Array(n).fill(0));
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
  let overlap=0;for(const key of sets[i])if(sets[j].has(key))overlap+=weights.get(key)**2;
  edges[i][j]=edges[j][i]=overlap/((norms[i]*norms[j])||1);
 }
 const scores=rank(edges),distinct=new Set();
 const selected=scores.map((value,index)=>({value,index})).sort((a,b)=>b.value-a.value||a.index-b.index).filter(({index})=>{const k=clean(sentences[index]);if(distinct.has(k))return false;distinct.add(k);return true;}).slice(0,Math.max(1,Math.min(6,Number(limit)||3))).sort((a,b)=>a.index-b.index);
 const keywords=[...counts].map(([key,item])=>({key,word:item.word,weight:sets.reduce((a,s,i)=>a+(s.has(key)?scores[i]:0),0)*Math.log2(item.count+1)*weights.get(key)})).sort((a,b)=>b.weight-a.weight||a.word.localeCompare(b.word,'pt-BR')).slice(0,6).map(x=>({word:x.word,sentence:sentences[sets.findIndex(set=>set.has(x.key))]}));
 return {sentences:selected.map(({index})=>({number:index+1,text:sentences[index]})),keywords};
}
