
async function getJSON(path){const r=await fetch(path);if(!r.ok)throw new Error(path);return r.json()}
async function getText(path){const r=await fetch(path);if(!r.ok)throw new Error(path);return r.text()}
function parseTSV(text){const lines=text.trim().split(/\r?\n/);const h=lines.shift().split("\t");return lines.map(l=>{const v=l.split("\t");return Object.fromEntries(h.map((k,i)=>[k,v[i]??""]))})}
function fmtBp(n){n=Number(n||0);return n>=1e6?(n/1e6).toFixed(2)+" Mb":n>=1e3?(n/1e3).toFixed(1)+" kb":n+" bp"}
function when(e){if(!e.time_start||e.time_start==="nan")return "DATE UNKNOWN";if(e.time_unit==="Ma")return "~"+String(e.time_start).replace(".0","")+" Ma";if(String(e.time_start)===String(e.time_end))return String(e.time_start).replace(".0","");return String(e.time_start).replace(".0","")+"–"+String(e.time_end).replace(".0","")}
function deriveSequenceMeta(s){
  const d=s.description||"";
  const chrom=d.match(/\bchromosome\s+([^,]+)/i);
  const scaffold=d.match(/\b(scaffold\d+)\b/i);
  let type=s.sequence_type||"unknown", name=s.display_name||s.accession;
  if(type==="unknown" && chrom){type="chromosome";name=chrom[1].trim()}
  if((!name || name==="Un" || name===s.accession) && scaffold){name=scaffold[1]}
  if(type!=="chromosome" && scaffold) type="scaffold";
  return {...s, sequence_type:type, display_name:name}
}
let ALL_GENES=[], CURRENT_SEQUENCE=null;

async function init(){
 let genome,assembly,timeline=[];
 try{genome=await getJSON("data/genome_summary.json");assembly=await getJSON("data/assembly_sequences.json")}catch(e){console.error(e)}
 try{timeline=parseTSV(await getText("data/timeline.tsv"))}catch(e){console.warn("Timeline unavailable")}
 try{ALL_GENES=await getJSON("data/genes_index.json")}catch(e){console.warn("Genes unavailable")}
 if(genome){
   document.querySelector("#genomeSize").textContent=(genome.genome_size_bp/1e6).toFixed(1);
   document.querySelector("#geneCount").textContent=Number(genome.gene_count||0).toLocaleString();
 }
 const tl=document.querySelector("#timeline");
 timeline.forEach(e=>{
   let d=document.createElement("article");d.className="event";
   d.innerHTML=`<div class="when">${when(e)}</div>
   <div class="etype">${String(e.evidence_type||e.event_type||"").replaceAll("_"," ")}</div>
   <h3>${e.title}</h3><p>${e.narrative}</p>
   <details><summary>THE WORLD WHEN…</summary><p>${e.earth_context||"Context not yet curated"}</p></details>`;
   tl.appendChild(d)
 });
 if(assembly){
  let seqs=assembly.sequences.map(deriveSequenceMeta);
  const max=Math.max(...seqs.map(s=>Number(s.length_bp))), box=document.querySelector("#sequenceBars");
  const ordered=[...seqs].sort((a,b)=>Number(b.length_bp)-Number(a.length_bp));
  document.querySelector("#assemblyType").textContent=`${ordered.filter(x=>x.sequence_type==="chromosome").length} CHROMOSOME / ${ordered.filter(x=>x.sequence_type==="scaffold").length} SCAFFOLDS`;
  ordered.forEach((s,i)=>{
    const row=document.createElement("div");row.className="seq "+s.sequence_type+(i===0?" active":"");
    row.innerHTML=`<label>${s.display_name}</label><div class="barwrap"><div class="bar" style="width:${Number(s.length_bp)/max*100}%"></div></div><em>${fmtBp(s.length_bp)}</em>`;
    row.onclick=()=>selectSequence(s,row);box.appendChild(row)
  });
  selectSequence(ordered[0],box.firstElementChild)
 }
 setupGeneSearch();
}
function selectSequence(s,row){
 CURRENT_SEQUENCE=s;
 document.querySelectorAll(".seq").forEach(x=>x.classList.remove("active"));
 if(row)row.classList.add("active");
 document.querySelector("#selName").textContent=(s.sequence_type==="chromosome"?"Chromosome ":"")+s.display_name;
 document.querySelector("#selAcc").textContent=s.accession;
 document.querySelector("#selLength").textContent=fmtBp(s.length_bp);
 document.querySelector("#selGC").textContent=Number(s.gc_percent).toFixed(2)+"%";
 document.querySelector("#selGenes").textContent=Number(s.gene_count||0).toLocaleString();
 document.querySelector("#selDensity").textContent=Number(s.genes_per_mb||0).toFixed(1);
 document.querySelector("#selectedInfo").textContent=s.sequence_type.toUpperCase()+" / "+s.accession;
 renderGeneTrack(s);
}
function renderGeneTrack(s){
 const genes=ALL_GENES.filter(g=>g.seqid===s.accession);
 const track=document.querySelector("#geneMiniTrack"); track.innerHTML="";
 const max=Number(s.length_bp||1);
 const sampled=genes.length>1800?genes.filter((_,i)=>i%Math.ceil(genes.length/1800)===0):genes;
 sampled.forEach(g=>{
   const el=document.createElement("button");
   el.className="gene-mark"; el.style.left=(g.start/max*100)+"%";
   el.style.width=Math.max(.12,(g.end-g.start)/max*100)+"%";
   el.title=g.gene_id+" · "+g.start.toLocaleString()+"–"+g.end.toLocaleString();
   el.onclick=()=>showGene(g);
   track.appendChild(el);
 });
 document.querySelector("#trackGeneCount").textContent=`${genes.length.toLocaleString()} genes`;
}
function setupGeneSearch(){
 const input=document.querySelector("#geneSearch");
 input.addEventListener("input",()=>{
   const q=input.value.trim().toLowerCase();
   if(q.length<2){document.querySelector("#geneResults").innerHTML="";return}
   const hits=ALL_GENES.filter(g=>[g.gene_id,g.name,g.product,g.description,g.seqid].join(" ").toLowerCase().includes(q)).slice(0,40);
   document.querySelector("#geneResults").innerHTML=hits.map((g,i)=>`<button class="gene-result" data-i="${i}"><code>${g.gene_id}</code><span>${g.name||g.product||"unannotated gene"}</span><em>${g.seqid}:${Number(g.start).toLocaleString()}–${Number(g.end).toLocaleString()}</em></button>`).join("");
   [...document.querySelectorAll(".gene-result")].forEach((b,i)=>b.onclick=()=>showGene(hits[i]));
 });
}
function showGene(g){
 const modal=document.querySelector("#geneModal");
 modal.classList.add("open");
 document.querySelector("#geneId").textContent=g.gene_id||"Unnamed gene";
 document.querySelector("#geneName").textContent=g.name||g.product||"Functional annotation not yet integrated";
 document.querySelector("#geneLoc").textContent=`${g.seqid}:${Number(g.start).toLocaleString()}–${Number(g.end).toLocaleString()} (${g.strand||"?"})`;
 document.querySelector("#geneLength").textContent=fmtBp(g.length_bp);
 document.querySelector("#geneDesc").textContent=g.description||"No curated functional description is available in the current GENOMEX dataset.";
}
document.addEventListener("click",e=>{if(e.target.matches("[data-close-gene]"))document.querySelector("#geneModal").classList.remove("open")});
init();
