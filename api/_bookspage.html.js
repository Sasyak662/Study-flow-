// The owner's page for putting the book PDFs into the private store. Opened at /api/download?manage=1, signed in as the owner.
module.exports = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>StudyStarX books</title>
<style>body{margin:0;font:17px/1.5 system-ui,sans-serif;background:#0d2a7a;color:#0d1b3d;display:grid;place-items:center;min-height:100vh}main{background:#fff;border-radius:20px;padding:32px;max-width:520px;margin:20px}h1{margin:0 0 8px;font-size:26px}label{display:block;border:3px dashed #1d4ed8;border-radius:16px;padding:34px 16px;text-align:center;font-weight:700;color:#1d4ed8;cursor:pointer;margin:18px 0}label:focus-within{outline:3px solid #ffb020}input{position:absolute;opacity:0;width:1px;height:1px}progress{width:100%;height:16px}#s{min-height:52px;white-space:pre-line}</style>
<main><h1>Add the books</h1><p>Click the box, choose the folder called <b>_books</b>, then press Upload.</p><label id="l">Choose the _books folder<input id="f" type="file" webkitdirectory multiple></label><progress id="p" value="0" max="1"></progress><p id="s" role="status">Checking what is already saved…</p></main>
<script>
var S=document.getElementById('s'),P=document.getElementById('p'),have={},busy=0;
function load(){return fetch('/api/download?have=1',{cache:'no-store'}).then(function(r){return r.json()}).then(function(j){if(j.error)throw Error(j.error);have=j.have;P.max=j.total;P.value=j.n;S.textContent=j.n+' of '+j.total+' books are saved.';return j})}
load().catch(function(e){S.textContent=e.message});
document.getElementById('f').onchange=async function(){
  if(busy)return;busy=1;var q=[],bad=[],n=0;
  Array.from(this.files).forEach(function(f){var m=/^([a-z0-9-]+)\\.pdf$/.exec(f.name);if(m&&have[m[1]]!==f.size)q.push([m[1],f])});
  var tot=q.length;P.max=tot||1;P.value=tot?0:1;
  async function run(){for(var x;x=q.shift();){var ok=0;for(var t=0;t<4&&!ok;t++){try{var r=await fetch('/api/download?put='+x[0],{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:x[1]});ok=r.ok}catch(e){}if(!ok)await new Promise(function(k){setTimeout(k,900*(t+1))})}if(!ok)bad.push(x[0]);n++;P.value=n;S.textContent='Saving '+n+' of '+tot+'… keep this page open.'}}
  await Promise.all([run(),run(),run(),run(),run(),run()]);busy=0;
  await load().catch(function(){});if(bad.length)S.textContent+='\\n'+bad.length+' did not save. Choose the folder again to retry.';else S.textContent+='\\nFinished. You can close this page.';
};
</script></html>`;
