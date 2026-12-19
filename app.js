let allQuotes = [], activeFilter = "today", connected = false;
const $ = id => document.getElementById(id);
const esc = s => String(s || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function quoteText(q){return `"${q.quote}"${q.author ? "\n— "+q.author : ""}${q.book ? "\nBook: "+q.book : ""}`;}
async function status(){
 const r=await fetch("/api/status"); const d=await r.json(); connected=d.connected;
 $("connectionTitle").textContent=connected?"Connected to Notion":"Not connected yet";
 $("connectionText").textContent=connected?"Your quote library is ready to sync.":"Connect Notion to bring in your daily quotes.";
 $("connectBtn").textContent=connected?"Reconnect Notion":"Connect Notion";
 document.querySelector(".dot").classList.toggle("on",connected);
}
async function load(){
 $("status").textContent="Fetching your quotes from Notion…";
 try{
  const r=await fetch("/api/quotes"); const d=await r.json();
  if(!r.ok) throw new Error(d.error||"Unable to load quotes");
  allQuotes=d.quotes||[]; $("status").textContent="";
  $("count").textContent=`${allQuotes.length} saved`;
  $("copyAll").disabled=!allQuotes.length;
  render();
 }catch(e){$("status").textContent=e.message; $("quotes").innerHTML="";}
}
function render(){
 const term=$("search").value.toLowerCase();
 let qs=allQuotes.filter(q=>(q.quote+" "+q.author+" "+q.book+" "+q.theme.join(" ")).toLowerCase().includes(term));
 if(activeFilter==="today" && qs.length){
  const newest=qs[0].created?.slice(0,10);
  qs=qs.filter(q=>q.created?.slice(0,10)===newest);
  $("sectionTitle").textContent="Latest collection";
 } else $("sectionTitle").textContent="All saved quotes";
 $("quotes").innerHTML=qs.length?qs.map((q,i)=>`<article class="quote">
  <div class="quotehead"><span class="number">${String(i+1).padStart(2,"0")} / ${String(qs.length).padStart(2,"0")}</span><div class="tags">${q.theme.map(t=>`<span class="tag">${esc(t)}</span>`).join("")}</div></div>
  <blockquote>${esc(q.quote)}</blockquote>
  ${q.author?`<div class="author">${esc(q.author)}</div>`:""}
  ${q.book?`<div class="book">${esc(q.book)}</div>`:""}
  <div class="quotefoot">${q.url?`<a href="${esc(q.url)}" target="_blank" rel="noopener">Source ↗</a>`:"<span></span>"}<button class="copy" data-copy="${esc(q.id)}">Copy quote</button></div>
 </article>`).join(""):`<div class="empty">${allQuotes.length?"No quotes match your search.":"No quotes found yet. Your daily collection will appear here after it is saved in Notion."}</div>`;
}
$("connectBtn").onclick=()=>location.href="/auth/notion";
$("refresh").onclick=load;
$("search").oninput=render;
$("copyAll").onclick=async()=>{const newest=activeFilter==="today"&&allQuotes.length?allQuotes[0].created?.slice(0,10):null;const qs=allQuotes.filter(q=>!newest||q.created?.slice(0,10)===newest);await navigator.clipboard.writeText(qs.map(quoteText).join("\n\n"));$("copyAll").textContent="Copied ✓";setTimeout(()=>$("copyAll").textContent="Copy all ↗",1400);};
document.querySelectorAll(".filter").forEach(b=>b.onclick=()=>{document.querySelectorAll(".filter").forEach(x=>x.classList.remove("active"));b.classList.add("active");activeFilter=b.dataset.filter;render();});
$("quotes").addEventListener("click",async e=>{const b=e.target.closest("[data-copy]");if(!b)return;const q=allQuotes.find(x=>x.id===b.dataset.copy);if(!q)return;await navigator.clipboard.writeText(quoteText(q));b.textContent="Copied ✓";setTimeout(()=>b.textContent="Copy quote",1300);});
status().then(()=>{if(connected)load();});
if("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
