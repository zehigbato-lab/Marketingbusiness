const $=s=>document.querySelector(s),V=$('#v');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f=n=>new Intl.NumberFormat('fr-FR').format(n)+' FCFA',d=t=>t?new Date(t).toLocaleString('fr-FR'):'-';
const api=async(u,o={})=>{const r=await fetch(u,{credentials:'same-origin',...o}),j=await r.json().catch(()=>({}));if(r.status===401&&u!=='/api/admin/login'){login();throw Error('401')}if(!r.ok)throw Error(j.error||'Erreur');return j};
let CATS=[],edit=null;
function login(){$('#nav').hidden=true;V.innerHTML=`<form id="lf" class="box narrow"><h2>Connexion administrateur</h2><label for="e">E-mail</label><input id="e" type="email" required autocomplete="username"><label for="p">Mot de passe</label><input id="p" type="password" required autocomplete="current-password"><p id="m" class="err"></p><button class="btn" style="margin-top:12px">Se connecter</button></form>`;
 $('#lf').onsubmit=async e=>{e.preventDefault();try{await api('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:$('#e').value,password:$('#p').value})});start()}catch(x){$('#m').textContent=x.message}}}
async function start(){try{await api('/api/admin/me');CATS=(await (await fetch('/api/config')).json()).categories;$('#nav').hidden=false;tab('dash')}catch{}}
async function tab(t){try{if(t==='dash'){const s=await api('/api/admin/stats');
 V.innerHTML=`<h2>Ventes et revenus</h2><div class="stat"><div>Revenus<b>${f(s.revenue)}</b></div><div>Commandes payées<b>${s.paid}</b></div><div>En attente<b>${s.pending}</b></div></div>
 <div class="grid"><div class="box"><h3>Meilleurs produits</h3>${s.top.map(x=>`<div class="line"><span>${esc(x.name)} (${x.n})</span><b>${f(x.v)}</b></div>`).join('')||'<p>Aucune vente.</p>'}</div>
 <div class="box"><h3>Revenus par jour</h3>${s.byDay.map(x=>`<div class="line"><span>${esc(x.d)}</span><b>${f(x.v)}</b></div>`).join('')||'<p>Aucune vente.</p>'}</div></div>`}
 if(t==='prod'){const l=await api('/api/admin/products'),e=edit&&l.find(p=>p.id===edit)||{};
 V.innerHTML=`<h2>${e.id?'Modifier le produit':'Ajouter un produit'}</h2><form id="pf" class="box"><label>Nom</label><input name="name" required value="${esc(e.name)}">
 <label>Catégorie</label><select name="category">${CATS.map(c=>`<option ${c===e.category?'selected':''}>${esc(c)}</option>`).join('')}</select>
 <label>Description</label><textarea name="description" rows="3">${esc(e.description)}</textarea><label>Prix (FCFA, multiple de 5)</label><input name="price" type="number" min="100" step="5" required value="${e.price||''}">
 <label>Image (png, jpg, webp)</label><input name="image" type="file" accept=".png,.jpg,.jpeg,.webp"><label>Fichier à livrer (PDF, vidéo, zip…) ${e.file?'– déjà envoyé, laissez vide pour le garder':''}</label><input name="file" type="file">
 <p id="m" class="err"></p><div class="row" style="margin-top:14px"><button class="btn">${e.id?'Enregistrer':'Ajouter'}</button>${e.id?'<button type="button" class="btn ghost" id="cx">Annuler</button>':''}</div></form>
 <h2 style="margin-top:36px">Catalogue</h2><div class="scroll"><table><tr><th>Produit</th><th>Prix</th><th>Fichier</th><th></th></tr>${l.map(p=>`<tr><td>${esc(p.name)}<br><small>${esc(p.category)}</small></td><td>${f(p.price)}</td><td>${p.file?'Oui':'<b class="err">Manquant</b>'}</td><td><button class="btn sm ghost" data-e="${p.id}">Modifier</button> <button class="btn sm dark" data-x="${p.id}">Supprimer</button></td></tr>`).join('')}</table></div>`;
 $('#pf').onsubmit=async ev=>{ev.preventDefault();$('#m').textContent='';try{await api(e.id?'/api/admin/products/'+e.id:'/api/admin/products',{method:e.id?'PUT':'POST',body:new FormData(ev.target)});edit=null;tab('prod')}catch(x){$('#m').textContent=x.message}};
 const c=$('#cx');if(c)c.onclick=()=>{edit=null;tab('prod')};
 V.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{edit=+b.dataset.e;tab('prod');scrollTo(0,0)});
 V.querySelectorAll('[data-x]').forEach(b=>b.onclick=async()=>{if(confirm('Supprimer ce produit et ses fichiers ?')){await api('/api/admin/products/'+b.dataset.x,{method:'DELETE'});tab('prod')}})}
 if(t==='ord'){const l=await api('/api/admin/orders'),L={paid:'Payée',pending:'En attente',awaiting:'Attente de preuve',review:'À vérifier',failed:'Refusée/échouée'};
 V.innerHTML=`<h2>Commandes</h2><div class="scroll"><table><tr><th>Date</th><th>Référence</th><th>Client</th><th>Produits</th><th>Total</th><th>Statut</th><th></th></tr>${l.map(o=>`<tr><td>${d(o.created)}</td><td>${esc(o.ref)}</td><td>${esc(o.name)}<br><small>${esc(o.email)} · ${esc(o.phone)}</small></td><td>${esc(o.items)}</td><td>${f(o.total)}</td><td>${L[o.status]||esc(o.status)}${o.method?'<br><small>'+esc(o.method)+'</small>':''}${o.txref?'<br><small>Réf. '+esc(o.txref)+'</small>':''}</td><td>${o.method==='manual'?(o.proof?`<a class="btn sm ghost" target="_blank" rel="noopener" href="/api/admin/orders/${o.id}/proof">Capture</a> `:'')+(o.status==='review'?`<button class="btn sm" data-a="${o.id}">Valider</button> <button class="btn sm dark" data-r="${o.id}">Refuser</button>`:''):(o.status!=='paid'?`<button class="btn sm ghost" data-v="${o.id}">Vérifier</button>`:'')}</td></tr>`).join('')}</table></div>`;
 V.querySelectorAll('[data-v]').forEach(b=>b.onclick=async()=>{b.disabled=true;await api('/api/admin/orders/'+b.dataset.v+'/verify',{method:'POST'});tab('ord')})
 V.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{if(confirm('Avez-vous bien reçu ce paiement dans votre application Orange Money / Wave ? La formation sera débloquée.')){b.disabled=true;await api('/api/admin/orders/'+b.dataset.a+'/approve',{method:'POST'});tab('ord')}});
 V.querySelectorAll('[data-r]').forEach(b=>b.onclick=async()=>{b.disabled=true;await api('/api/admin/orders/'+b.dataset.r+'/reject',{method:'POST'});tab('ord')})}
}catch{}}
document.querySelectorAll('[data-t]').forEach(a=>a.onclick=e=>{e.preventDefault();edit=null;tab(a.dataset.t)});
$('#out').onclick=async e=>{e.preventDefault();await fetch('/api/admin/logout',{method:'POST'});login()};
start().catch(login);
