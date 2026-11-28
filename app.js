const $=s=>document.querySelector(s),app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fcfa=n=>new Intl.NumberFormat('fr-FR').format(n)+' FCFA';
let P=[],CFG={categories:[]},cat='Tous',q='',timer;
let cart=[];try{cart=JSON.parse(localStorage.getItem('dm_cart')||'[]')}catch{}
const save=()=>{try{localStorage.setItem('dm_cart',JSON.stringify(cart))}catch{}$('#n').textContent=cart.length};
// À REMPLACER par de vrais avis de vos clients avant la mise en ligne
const TESTI=[['Nom du client','Abidjan','Votre premier vrai témoignage ici.'],['Nom du client','Bouaké','Votre deuxième vrai témoignage ici.'],['Nom du client','Dakar','Votre troisième vrai témoignage ici.']];
const FAQ=[['Comment je reçois ma formation ?','Dès que votre paiement est validé par notre prestataire, vos liens d’accès s’affichent et vous les recevez par e-mail.'],
['Quels moyens de paiement acceptez-vous ?','Orange Money et Wave.'],
['Mon paiement est fait mais je n’ai rien reçu.','Ouvrez le lien de la page de confirmation : la transaction est revérifiée automatiquement. Sinon, écrivez-nous sur WhatsApp avec votre numéro de commande.'],
['Combien de temps les liens restent-ils valides ?','7 jours, avec 5 téléchargements maximum par produit.'],
['Puis-je être remboursé ?','Les formations en ligne ne sont pas remboursables une fois téléchargés, sauf fichier défectueux. Voir les conditions de vente.']];
const img=p=>p.image?`<img class="pim" src="/uploads/${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">`:`<div class="ph pim" aria-hidden="true">${esc(p.name[0]||'D')}</div>`;
const card=p=>`<article class="pc"><div class="pci">${img(p)}</div><div class="pcb"><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p><div class="price">${fcfa(p.price)}</div>
<div class="act">${p.available?`<button class="btn" data-act="buy" data-id="${p.id}">Acheter maintenant</button><button class="btn add" data-act="add" data-id="${p.id}" aria-label="Ajouter ${esc(p.name)} au panier">+</button>`:'<button class="btn" disabled>Bientôt disponible</button>'}</div></div></article>`;
const pages={
home:()=>`<div class="hero2"><img class="hp" src="/hero-person.jpg" alt=""><div class="ht"><h1>Bienvenue dans votre <span>boutique digitale</span></h1><p>Découvrez des formations et des outils digitaux pour développer vos compétences et vos projets.</p><a class="btn big" href="#/boutique">Découvrir nos produits →</a></div><img class="hl" src="/hero-laptop.jpg" alt=""></div>
<section><div class="wrap"><h2 class="ttl">Nos catégories</h2><div class="grid2">${P.map(card).join('')||'<p>Les formations arrivent bientôt.</p>'}</div></div></section>
<section style="padding-top:0"><div class="wrap"><div class="payband"><h2 class="ttl sm">Paiements disponibles</h2><div class="payrow"><div class="pm"><img src="/om.png" alt="Orange Money"><p>Payez directement par <b class="o">Orange Money</b>.</p></div><div class="pm"><img src="/wave.png" alt="Wave"><p>Ou par <b class="w">Wave</b>. Envoyez votre paiement et recevez votre formation.</p></div></div></div></div></section>`,
boutique:()=>{const l=P.filter(p=>(cat==='Tous'||p.category===cat)&&(p.name+' '+p.description).toLowerCase().includes(q.toLowerCase()));
 return `<section><div class="wrap"><h2 class="ttl">Nos formations</h2><div class="chips">${['Tous',...CFG.categories].map(c=>`<button class="chip ${c===cat?'on':''}" data-act="cat" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
 <div class="grid2">${l.map(card).join('')||'<p>Aucune formation trouvée.</p>'}</div></div></section>`},
faq:()=>`<section><div class="wrap narrow"><h2>Questions fréquentes</h2>${FAQ.map(f=>`<details><summary>${esc(f[0])}</summary><p>${esc(f[1])}</p></details>`).join('')}</div></section>`,
cgv:()=>`<section><div class="wrap narrow"><h2>Conditions générales de vente</h2>
<p><b>1. Objet.</b> Ces conditions régissent la vente de produits numériques par DIGITAL MARKET.</p><p><b>2. Prix.</b> Les prix sont en francs CFA (FCFA), toutes taxes comprises.</p>
<p><b>3. Paiement.</b> Le paiement s’effectue par Orange Money ou Wave. La commande n’est validée qu’après confirmation du paiement par le prestataire.</p>
<p><b>4. Livraison.</b> Les produits sont accessibles par lien de téléchargement personnel, valable 7 jours et limité à 5 téléchargements.</p>
<p><b>5. Droit de rétractation.</b> Un produit numérique téléchargé ne peut être remboursé, sauf fichier défectueux ou non conforme signalé sous 7 jours.</p>
<p><b>6. Propriété intellectuelle.</b> Les formations sont réservées à un usage personnel ; toute revente ou diffusion est interdite.</p>
<p><b>7. Support.</b> Contact par WhatsApp. Ce texte est un modèle : faites-le valider selon votre situation juridique.</p></div></section>`,
contact:()=>`<section><div class="wrap narrow"><h2>Nous contacter</h2><p>Une question avant d’acheter, un souci de téléchargement ? Écrivez-nous sur WhatsApp, nous répondons rapidement.</p>
${CFG.whatsapp?`<a class="btn" href="https://wa.me/${esc(CFG.whatsapp)}?text=${encodeURIComponent('Bonjour DIGITAL MARKET,')}" target="_blank" rel="noopener">Discuter sur WhatsApp</a>`:'<p class="err">Numéro WhatsApp non configuré.</p>'}</div></section>`,
commande:()=>{const it=cart.map(id=>P.find(p=>p.id===id)).filter(Boolean),t=it.reduce((a,p)=>a+p.price,0);
 if(!it.length)return '<section><div class="wrap"><h2>Votre panier est vide</h2><a class="btn" href="#/boutique">Voir la boutique</a></div></section>';
 return `<section><div class="wrap narrow"><h2>Finaliser la commande</h2><div class="box">${it.map(p=>`<div class="line"><span>${esc(p.name)}</span><b>${fcfa(p.price)}</b></div>`).join('')}<div class="line"><b>Total</b><b>${fcfa(t)}</b></div></div>
 <form id="co" class="box" style="margin-top:20px"><label for="nm">Nom complet</label><input id="nm" required autocomplete="name"><label for="em">E-mail (pour recevoir vos liens)</label><input id="em" type="email" required autocomplete="email">
 ${CFG.online&&CFG.manual?'<label for="mt">Mode de paiement</label><select id="mt"><option value="manual">Orange Money / Wave (paiement direct)</option><option value="online">Paiement en ligne automatique</option></select>':''}<label for="ph">Téléphone</label><input id="ph" type="tel" required autocomplete="tel" placeholder="+225 07 00 00 00 00"><p id="msg" class="err"></p>
 <button class="btn" style="margin-top:16px;width:100%" id="go">Payer ${fcfa(t)}</button><p style="color:var(--m);font-size:14px;margin-top:10px">Vous paierez par Orange Money ou Wave. Votre formation est débloquée une fois le paiement vérifié.</p></form></div></section>`},
confirmation:()=>{const ref=new URLSearchParams(location.hash.split('?')[1]).get('ref');setTimeout(()=>poll(ref,0),0);return '<section><div class="wrap narrow" id="conf"><h2>Vérification du paiement…</h2></div></section>'}
};
async function poll(ref,n){clearTimeout(timer);const el=$('#conf');if(!el||!ref)return;
 try{const o=await (await fetch('/api/order/'+encodeURIComponent(ref))).json();if(!$('#conf'))return;
  if(o.error)el.innerHTML=`<h2>Commande introuvable</h2><p>Vérifiez votre lien.</p>`;
  else if(o.status==='paid'){cart=[];save();el.innerHTML=`<h2 class="ok">Paiement confirmé, merci !</h2><p>Commande ${esc(o.ref)} · ${fcfa(o.total)}. Un e-mail de confirmation vous a été envoyé.</p><div class="box">${o.downloads.map(d=>`<div class="line"><span>${esc(d.name)}</span><a class="btn sm" href="${esc(d.url)}">Télécharger</a></div>`).join('')}</div><p style="color:var(--m);margin-top:12px">Liens valables 7 jours, 5 téléchargements maximum.</p>`}
  else if(o.manual){manualView(el,o,ref);if(o.status==='review'&&n<300)timer=setTimeout(()=>poll(ref,n+1),8000)}
  else if(o.status==='failed')el.innerHTML=`<h2 class="err">Paiement refusé ou annulé</h2><p>Aucun montant n’a été débité pour cette commande. Vous pouvez réessayer.</p><a class="btn" href="#/commande">Réessayer</a>`;
  else{el.innerHTML=`<h2>Paiement en attente de confirmation…</h2><p>Nous interrogeons votre opérateur. Cette page se met à jour toute seule. Ne la fermez pas.</p>`;if(n<60)timer=setTimeout(()=>poll(ref,n+1),4000)}
 }catch{if(n<60)timer=setTimeout(()=>poll(ref,n+1),4000)}}
function manualView(el,o,ref){
 if(o.status==='review'){el.innerHTML=`<h2>Preuve reçue</h2><p>Commande ${esc(o.ref)} · ${fcfa(o.total)}. Nous vérifions votre paiement et votre formation sera débloquée dès validation. Cette page se met à jour toute seule.</p>`;return}
 const p=o.pay||{};
 el.innerHTML=`<h2>Payez ${fcfa(o.total)}</h2>${o.status==='failed'?'<p class="err">Votre précédente preuve a été refusée. Vérifiez et renvoyez-la.</p>':''}
 <div class="box"><p><b>1. Effectuez le paiement</b> du montant exact : ${fcfa(o.total)}.</p>${p.orange?`<p><a class="btn" href="${esc(p.orange)}" target="_blank" rel="noopener">Payer par Orange Money</a></p>`:''}${p.wave?`<p>Wave : envoyez ${fcfa(o.total)} au <b>${esc(p.wave)}</b>${p.name?' ('+esc(p.name)+')':''}.</p>`:''}</div>
 <form id="pf" class="box" style="margin-top:16px"><p><b>2. Envoyez votre preuve</b></p><label for="tx">Référence de la transaction (reçue par SMS)</label><input id="tx" required minlength="6"><label for="pr">Capture d’écran du paiement</label><input id="pr" type="file" accept="image/*" required><p id="pm" class="err"></p><button class="btn" id="ps" style="margin-top:12px">Envoyer ma preuve</button>
 <p style="color:var(--m);font-size:14px;margin-top:10px">Conservez votre numéro de commande : ${esc(o.ref)}.</p></form>`;
 $('#pf').onsubmit=async e=>{e.preventDefault();$('#ps').disabled=true;$('#pm').textContent='';const fd=new FormData();fd.append('txref',$('#tx').value);fd.append('proof',$('#pr').files[0]);
  try{const r=await fetch('/api/order/'+encodeURIComponent(ref)+'/proof',{method:'POST',body:fd}),x=await r.json();if(!r.ok)throw Error(x.error);poll(ref,0)}catch(err){$('#pm').textContent=err.message;$('#ps').disabled=false}}}
function render(){const r=(location.hash.replace(/^#\/?/,'').split('?')[0])||'home';app.innerHTML=(pages[r]||pages.home)();scrollTo(0,0);$('.navp').classList.toggle('on',r==='home');
 const f=$('#co');if(f)f.onsubmit=async e=>{e.preventDefault();$('#go').disabled=true;$('#msg').textContent='';
  try{const r=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:cart.map(id=>({id})),name:$('#nm').value,email:$('#em').value,phone:$('#ph').value,method:$('#mt')?$('#mt').value:(CFG.manual?'manual':'online')})}),j=await r.json();
   if(!r.ok)throw Error(j.error);if(j.ref)location.hash='#/confirmation?ref='+encodeURIComponent(j.ref);else location.href=j.url}catch(x){$('#msg').textContent=x.message;$('#go').disabled=false}}}
function drawCart(){const it=cart.map(id=>P.find(p=>p.id===id)).filter(Boolean),t=it.reduce((a,p)=>a+p.price,0);
 $('#lines').innerHTML=it.map(p=>`<div class="line"><span>${esc(p.name)}<br><small>${fcfa(p.price)}</small></span><button class="btn ghost sm" data-act="rm" data-id="${p.id}">Retirer</button></div>`).join('')||'<p style="margin-top:16px">Votre panier est vide.</p>';
 $('#cartfoot').innerHTML=it.length?`<div class="line"><b>Total</b><b>${fcfa(t)}</b></div><a class="btn" style="display:block;text-align:center;margin-top:12px" href="#/commande" data-act="cart">Commander</a>`:''}
document.addEventListener('click',e=>{const t=e.target.closest('[data-act]');if(!t)return;const id=+t.dataset.id,a=t.dataset.act;
 if(a==='cart'){drawCart();$('#cart').classList.toggle('open',t.tagName==='BUTTON'&&!t.classList.contains('ghost')?true:false)}
 if(a==='add'||a==='buy'){if(!cart.includes(id))cart.push(id);save();drawCart();if(a==='buy')location.hash='#/commande';else $('#cart').classList.add('open')}
 if(a==='rm'){cart=cart.filter(x=>x!==id);save();drawCart();if(location.hash==='#/commande')render()}
 if(a==='cat'){cat=t.dataset.c;const d=document.querySelector('.dd');if(d)d.open=false;if(location.hash!=='#/boutique')location.hash='#/boutique';else render()}});
$('#q').addEventListener('input',e=>{q=e.target.value;if(location.hash!=='#/boutique')location.hash='#/boutique';else render()});
addEventListener('hashchange',render);
(async()=>{try{[P,CFG]=await Promise.all([fetch('/api/products').then(r=>r.json()),fetch('/api/config').then(r=>r.json())])}catch{}
 const wa=$('#wa');if(CFG.whatsapp){wa.href='https://wa.me/'+CFG.whatsapp;wa.target='_blank';wa.rel='noopener';wa.hidden=false}$('#catmenu').innerHTML=(CFG.categories||[]).map(c=>`<button data-act="cat" data-c="${esc(c)}">${esc(c)}</button>`).join('');
 const fw=$('#fwa');if(CFG.whatsapp){fw.href='https://wa.me/'+CFG.whatsapp;fw.target='_blank';fw.rel='noopener'}
 save();drawCart();render()})();
