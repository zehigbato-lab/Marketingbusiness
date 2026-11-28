require('dotenv').config();
const express=require('express'),Database=require('better-sqlite3'),bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken'),
cookie=require('cookie-parser'),multer=require('multer'),nodemailer=require('nodemailer'),helmet=require('helmet'),
rate=require('express-rate-limit'),crypto=require('crypto'),path=require('path'),fs=require('fs');
const E=process.env,PORT=E.PORT||3000,BASE=(E.BASE_URL||`http://localhost:${PORT}`).replace(/\/$/,'');
if(!E.JWT_SECRET||E.JWT_SECRET.length<32){console.error('JWT_SECRET (32 caractères min.) requis dans .env');process.exit(1)}
const DATA=E.DATA_DIR||path.join(__dirname,'data'),PRIV=path.join(DATA,'private'),UP=path.join(DATA,'uploads');
[PRIV,UP].forEach(d=>fs.mkdirSync(d,{recursive:true}));
fs.readdirSync(__dirname).filter(f=>/^seed-.*\.jpg$/.test(f)).forEach(f=>{const d=path.join(UP,f);if(!fs.existsSync(d))fs.copyFileSync(path.join(__dirname,f),d)});
const CATS=['Formation en achat en Chine','Formation en création de vidéo avec l’IA','Comment faire du marketing ?','Création de compte TikTok monétisé','Art oratoire','Création de bot WhatsApp','Formation en trading'];
const IMG=['.png','.jpg','.jpeg','.webp'],DOC=['.pdf','.zip','.mp4','.mov','.mp3','.epub','.docx','.xlsx','.pptx','.psd','.fig','.txt'];
const MAXDL=5,DLDAYS=7;
const db=new Database(path.join(DATA,'shop.db'));db.pragma('journal_mode=WAL');db.pragma('foreign_keys=ON');
db.exec(`create table if not exists admins(id integer primary key,email text unique,hash text);
create table if not exists products(id integer primary key,name text,category text,description text,price integer,image text,file text,created integer);
create table if not exists orders(id integer primary key,ref text unique,name text,email text,phone text,total integer,status text default 'pending',method text,created integer,paid_at integer);
create table if not exists order_items(id integer primary key,order_id integer references orders(id),product_id integer,name text,price integer);
create table if not exists downloads(token text primary key,order_id integer references orders(id),product_id integer,expires integer,count integer default 0);`);
try{db.exec('alter table orders add column proof text')}catch{}
try{db.exec('alter table orders add column txref text')}catch{}
if(!db.prepare('select 1 from admins').get()){
  if(!E.ADMIN_EMAIL||(E.ADMIN_PASSWORD||'').length<10){console.error('ADMIN_EMAIL et ADMIN_PASSWORD (10 car. min.) requis au premier démarrage');process.exit(1)}
  db.prepare('insert into admins(email,hash) values(?,?)').run(E.ADMIN_EMAIL.toLowerCase(),bcrypt.hashSync(E.ADMIN_PASSWORD,12));
}

if(!db.prepare('select 1 from products').get()){
  const SEED=[['Formation en achat en Chine','Apprenez à acheter facilement en Chine.','seed-chine.jpg'],['Formation en création de vidéo avec l’IA','Créez des vidéos professionnelles avec l’IA.','seed-video.jpg'],['Comment faire du marketing ?','Maîtrisez les stratégies marketing efficaces.','seed-marketing.jpg'],['Création de compte TikTok monétisé','Activez votre compte et gagnez de l’argent.','seed-tiktok.jpg'],['Art oratoire','Parlez en public avec confiance et impact.','seed-oratoire.jpg'],['Création de bot WhatsApp','Automatisez votre WhatsApp facilement.','seed-bot.jpg'],['Formation en trading','Apprenez les bases du trading pas à pas.','seed-trading.jpg']];
  SEED.reverse().forEach(p=>db.prepare('insert into products(name,category,description,price,image,created) values(?,?,?,?,?,?)').run(p[0],p[0],p[1],5000,p[2],Date.now()));
}
const mail=E.SMTP_HOST?nodemailer.createTransport({host:E.SMTP_HOST,port:+E.SMTP_PORT||587,secure:E.SMTP_PORT==='465',auth:{user:E.SMTP_USER,pass:E.SMTP_PASS}}):null;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const app=express();app.set('trust proxy',1);
app.use(helmet({contentSecurityPolicy:{useDefaults:true,directives:{'upgrade-insecure-requests':null}}}));
app.use(express.json({limit:'100kb'}));app.use(express.urlencoded({extended:false}));app.use(cookie());
app.use('/uploads',express.static(UP));
const ALLOW=new Set(fs.readdirSync(__dirname).filter(f=>/\.(html|css|png|jpe?g|webp)$/i.test(f)||f==='app.js'||f==='admin.js'));
app.get('/',(q,s)=>s.sendFile(path.join(__dirname,'index.html')));
app.get('/:f',(q,s,n)=>ALLOW.has(q.params.f)?s.sendFile(path.join(__dirname,q.params.f)):n());

/* ---------- Paiement : TOUT passe par la vérification auprès de CinetPay ---------- */
const CP='https://api-checkout.cinetpay.com/v2/payment';
async function markPaid(o,method){
  const ok=db.transaction(()=>{
    const r=db.prepare("update orders set status='paid',paid_at=?,method=? where id=? and status!='paid'").run(Date.now(),method||null,o.id);
    if(!r.changes)return false;
    const ins=db.prepare('insert into downloads(token,order_id,product_id,expires) values(?,?,?,?)');
    db.prepare('select product_id from order_items where order_id=?').all(o.id).forEach(i=>ins.run(crypto.randomBytes(32).toString('hex'),o.id,i.product_id,Date.now()+DLDAYS*864e5));
    return true})();
  if(ok&&mail){
    const links=links4(o.id).map(l=>`<li><a href="${BASE}${l.url}">${esc(l.name)}</a></li>`).join('');
    mail.sendMail({from:E.MAIL_FROM||E.SMTP_USER,to:o.email,subject:`Votre commande ${o.ref} est confirmée`,
      html:`<p>Bonjour ${esc(o.name)},</p><p>Merci pour votre achat sur DIGITAL MARKET. Votre paiement de ${o.total} FCFA est confirmé.</p><p>Vos téléchargements (valables ${DLDAYS} jours, ${MAXDL} téléchargements max) :</p><ul>${links}</ul><p>Retrouvez-les aussi ici : <a href="${BASE}/#/confirmation?ref=${o.ref}">${BASE}/#/confirmation?ref=${o.ref}</a></p>`})
      .catch(e=>console.error('mail',e.message));
  }
}
const links4=id=>db.prepare('select d.token,p.name from downloads d left join products p on p.id=d.product_id where d.order_id=?').all(id).map(d=>({name:d.name||'Produit',url:'/download/'+d.token}));
async function verify(o){
  if(o.status==='paid'||o.method==='manual'||!E.CINETPAY_API_KEY)return o;
  try{
    const r=await fetch(CP+'/check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({apikey:E.CINETPAY_API_KEY,site_id:E.CINETPAY_SITE_ID,transaction_id:o.ref})});
    const j=await r.json(),d=j.data||{};
    if(j.code==='00'&&d.status==='ACCEPTED'&&Number(d.amount)===o.total&&d.currency==='XOF')await markPaid(o,d.payment_method);
    else if(d.status==='REFUSED')db.prepare("update orders set status='failed' where id=? and status='pending'").run(o.id);
  }catch(e){console.error('verify',e.message)}
  return db.prepare('select * from orders where id=?').get(o.id);
}

/* ---------- API publique ---------- */
app.get('/api/config',(q,s)=>s.json({whatsapp:E.WHATSAPP_NUMBER||'',categories:CATS,online:!!E.CINETPAY_API_KEY,manual:!!(E.ORANGE_LINK||E.WAVE_NUMBER)}));
app.get('/api/products',(q,s)=>s.json(db.prepare(`select p.id,p.name,p.category,p.description,p.price,p.image,(p.file is not null) available,
 (select count(*) from order_items i join orders o on o.id=i.order_id where i.product_id=p.id and o.status='paid') sales from products p order by p.id desc`).all()));
app.post('/api/checkout',rate({windowMs:10*60e3,max:20}),async(q,s)=>{
  try{
    const{items,name,email,phone}=q.body||{};
    if(!name||!/^\S+@\S+\.\S+$/.test(email||'')||!/^[+\d\s-]{8,20}$/.test(phone||''))throw Error('Nom, e-mail et téléphone valides requis.');
    if(!Array.isArray(items)||!items.length)throw Error('Panier vide.');
    const manual=q.body.method==='manual';
    if(manual?!(E.ORANGE_LINK||E.WAVE_NUMBER):!E.CINETPAY_API_KEY)throw Error('Ce mode de paiement n’est pas encore configuré.');
    const ids=[...new Set(items.map(i=>+i.id))].slice(0,50);
    const ps=ids.map(id=>db.prepare('select * from products where id=?').get(id));
    if(ps.some(p=>!p||!p.file))throw Error('Une formation est indisponible.');
    const total=ps.reduce((a,p)=>a+p.price,0),ref='DM'+crypto.randomBytes(9).toString('hex');
    const o=db.prepare('insert into orders(ref,name,email,phone,total,created,method,status) values(?,?,?,?,?,?,?,?)').run(ref,String(name).slice(0,100),email.toLowerCase(),phone,total,Date.now(),manual?'manual':null,manual?'awaiting':'pending');
    ps.forEach(p=>db.prepare('insert into order_items(order_id,product_id,name,price) values(?,?,?,?)').run(o.lastInsertRowid,p.id,p.name,p.price));
    if(manual)return s.json({ref});
    const r=await fetch(CP,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({apikey:E.CINETPAY_API_KEY,site_id:E.CINETPAY_SITE_ID,transaction_id:ref,amount:total,currency:'XOF',
      description:'Commande '+ref,notify_url:BASE+'/api/webhook',return_url:BASE+'/retour?ref='+ref,channels:'MOBILE_MONEY',lang:'fr',customer_name:name,customer_surname:name,
      customer_email:email,customer_phone_number:phone,customer_address:'Abidjan',customer_city:'Abidjan',customer_country:'CI',customer_state:'CI',customer_zip_code:'00225'})});
    const j=await r.json();
    if(j.code!=='201'||!j.data?.payment_url)throw Error('Le prestataire de paiement a refusé la demande.');
    s.json({url:j.data.payment_url});
  }catch(e){s.status(400).json({error:e.message})}
});
app.get('/api/webhook',(q,s)=>s.sendStatus(200));
app.post('/api/webhook',async(q,s)=>{ // la notification n'est qu'un signal : on revérifie toujours chez CinetPay
  s.sendStatus(200);const o=db.prepare('select * from orders where ref=?').get(String(q.body.cpm_trans_id||''));if(o)await verify(o)});
app.all('/retour',(q,s)=>s.redirect(303,'/#/confirmation?ref='+encodeURIComponent(String(q.query.ref||''))));
app.get('/api/order/:ref',async(q,s)=>{
  let o=db.prepare('select * from orders where ref=?').get(q.params.ref);if(!o)return s.status(404).json({error:'Commande introuvable'});
  o=await verify(o);
  s.json({manual:o.method==='manual',pay:o.method==='manual'?{orange:E.ORANGE_LINK?E.ORANGE_LINK.replace(/amount=\d+/,'amount='+o.total):'',wave:E.WAVE_NUMBER||'',name:E.WAVE_NAME||''}:null,ref:o.ref,status:o.status,total:o.total,items:db.prepare('select name,price from order_items where order_id=?').all(o.id),downloads:o.status==='paid'?links4(o.id):[]});
});
app.get('/download/:token',(q,s)=>{
  const d=db.prepare(`select d.*,o.status,p.file,p.name from downloads d join orders o on o.id=d.order_id left join products p on p.id=d.product_id where d.token=?`).get(q.params.token);
  if(!d||d.status!=='paid'||!d.file)return s.status(404).send('Lien invalide.');
  if(Date.now()>d.expires||d.count>=MAXDL)return s.status(410).send('Lien expiré. Contactez-nous sur WhatsApp.');
  db.prepare('update downloads set count=count+1 where token=?').run(d.token);
  s.download(path.join(PRIV,path.basename(d.file)),d.name+path.extname(d.file));
});

const PROOF=path.join(DATA,'proofs');fs.mkdirSync(PROOF,{recursive:true});
const upProof=multer({storage:multer.diskStorage({destination:(q,f,cb)=>cb(null,PROOF),filename:(q,f,cb)=>cb(null,crypto.randomBytes(12).toString('hex')+path.extname(f.originalname).toLowerCase())}),
  limits:{fileSize:6*1048576},fileFilter:(q,f,cb)=>cb(null,IMG.includes(path.extname(f.originalname).toLowerCase()))}).single('proof');
app.post('/api/order/:ref/proof',rate({windowMs:10*60e3,max:15}),(q,s)=>upProof(q,s,err=>{
  try{if(err)throw Error('Image invalide (png, jpg, webp, 6 Mo max).');
    const o=db.prepare('select * from orders where ref=?').get(q.params.ref);
    if(!o||o.method!=='manual'||!['awaiting','failed'].includes(o.status))throw Error('Commande introuvable ou déjà en cours de vérification.');
    const tx=String(q.body.txref||'').trim().toUpperCase().slice(0,40);
    if(tx.length<6)throw Error('Indiquez la référence de la transaction (reçue par SMS).');
    if(!q.file)throw Error('Ajoutez la capture d’écran.');
    if(db.prepare('select 1 from orders where txref=? and id!=?').get(tx,o.id))throw Error('Cette référence de transaction a déjà été utilisée.');
    if(o.proof)fs.unlink(path.join(PROOF,path.basename(o.proof)),()=>{});
    db.prepare("update orders set proof=?,txref=?,status='review' where id=?").run(q.file.filename,tx,o.id);
    if(mail&&E.ADMIN_EMAIL)mail.sendMail({from:E.MAIL_FROM||E.SMTP_USER,to:E.ADMIN_EMAIL,subject:'Paiement à vérifier : '+o.ref,text:`Commande ${o.ref}, ${o.total} FCFA, réf. ${tx}. Vérifiez dans votre application Orange Money/Wave, puis validez dans /admin.html`}).catch(()=>{});
    s.json({ok:1})}catch(e){s.status(400).json({error:e.message})}}));
/* ---------- Administration ---------- */
const auth=(q,s,n)=>{try{q.adm=jwt.verify(q.cookies.adm,E.JWT_SECRET);n()}catch{s.status(401).json({error:'Non autorisé'})}};
app.post('/api/admin/login',rate({windowMs:15*60e3,max:10}),(q,s)=>{
  const{email,password}=q.body||{},a=db.prepare('select * from admins where email=?').get(String(email||'').toLowerCase());
  if(!a||!bcrypt.compareSync(String(password||''),a.hash))return s.status(401).json({error:'Identifiants invalides'});
  s.cookie('adm',jwt.sign({id:a.id},E.JWT_SECRET,{expiresIn:'8h'}),{httpOnly:true,sameSite:'strict',secure:E.NODE_ENV==='production',maxAge:8*36e5});s.json({ok:1})});
app.post('/api/admin/logout',(q,s)=>{s.clearCookie('adm');s.json({ok:1})});
app.get('/api/admin/me',auth,(q,s)=>s.json({ok:1}));
const up=multer({storage:multer.diskStorage({destination:(q,f,cb)=>cb(null,f.fieldname==='image'?UP:PRIV),
  filename:(q,f,cb)=>cb(null,crypto.randomBytes(12).toString('hex')+path.extname(f.originalname).toLowerCase())}),
  limits:{fileSize:(+E.MAX_FILE_MB||500)*1048576},
  fileFilter:(q,f,cb)=>cb(null,(f.fieldname==='image'?IMG:DOC).includes(path.extname(f.originalname).toLowerCase()))
}).fields([{name:'image',maxCount:1},{name:'file',maxCount:1}]);
const rm=(dir,f)=>f&&fs.unlink(path.join(dir,path.basename(f)),()=>{});
function fields(q){const b=q.body,price=parseInt(b.price);
  if(!b.name||!CATS.includes(b.category)||!(price>=100)||price%5)throw Error('Nom, catégorie et prix requis (minimum 100 FCFA, multiple de 5).');
  return{name:b.name.trim().slice(0,150),category:b.category,description:(b.description||'').trim().slice(0,2000),price}}
app.get('/api/admin/products',auth,(q,s)=>s.json(db.prepare('select * from products order by id desc').all()));
app.post('/api/admin/products',auth,up,(q,s)=>{try{const f=fields(q),im=q.files?.image?.[0]?.filename,fl=q.files?.file?.[0]?.filename;
  s.json({id:db.prepare('insert into products(name,category,description,price,image,file,created) values(?,?,?,?,?,?,?)').run(f.name,f.category,f.description,f.price,im||null,fl||null,Date.now()).lastInsertRowid})}
  catch(e){s.status(400).json({error:e.message})}});
app.put('/api/admin/products/:id',auth,up,(q,s)=>{try{const p=db.prepare('select * from products where id=?').get(q.params.id);if(!p)throw Error('Introuvable');
  const f=fields(q),im=q.files?.image?.[0]?.filename,fl=q.files?.file?.[0]?.filename;
  db.prepare('update products set name=?,category=?,description=?,price=?,image=?,file=? where id=?').run(f.name,f.category,f.description,f.price,im||p.image,fl||p.file,p.id);
  if(im)rm(UP,p.image);if(fl)rm(PRIV,p.file);s.json({ok:1})}catch(e){s.status(400).json({error:e.message})}});
app.delete('/api/admin/products/:id',auth,(q,s)=>{const p=db.prepare('select * from products where id=?').get(q.params.id);
  if(p){db.prepare('delete from products where id=?').run(p.id);rm(UP,p.image);rm(PRIV,p.file)}s.json({ok:1})});
app.get('/api/admin/orders',auth,(q,s)=>s.json(db.prepare(`select o.*,(select group_concat(name,', ') from order_items where order_id=o.id) items from orders o order by id desc limit 300`).all()));
app.post('/api/admin/orders/:id/verify',auth,async(q,s)=>{const o=db.prepare('select * from orders where id=?').get(q.params.id);
  if(!o)return s.status(404).json({error:'Introuvable'});s.json({status:(await verify(o)).status})});
app.get('/api/admin/orders/:id/proof',auth,(q,s)=>{const o=db.prepare('select proof from orders where id=?').get(q.params.id);
  if(!o||!o.proof)return s.status(404).send('Aucune preuve');s.sendFile(path.join(PROOF,path.basename(o.proof)))});
app.post('/api/admin/orders/:id/approve',auth,async(q,s)=>{const o=db.prepare('select * from orders where id=?').get(q.params.id);
  if(!o||o.method!=='manual'||!['review','awaiting'].includes(o.status))return s.status(400).json({error:'Commande non valable'});
  await markPaid(o,'manual');s.json({ok:1})});
app.post('/api/admin/orders/:id/reject',auth,(q,s)=>{db.prepare("update orders set status='failed' where id=? and method='manual' and status in ('review','awaiting')").run(q.params.id);s.json({ok:1})});
app.get('/api/admin/stats',auth,(q,s)=>{const g=x=>db.prepare(x).all();
  s.json({revenue:g("select coalesce(sum(total),0) v from orders where status='paid'")[0].v,paid:g("select count(*) v from orders where status='paid'")[0].v,
  pending:g("select count(*) v from orders where status in ('pending','awaiting','review')")[0].v,
  byDay:g("select date(paid_at/1000,'unixepoch') d,sum(total) v from orders where status='paid' group by d order by d desc limit 14"),
  top:g("select i.name,count(*) n,sum(i.price) v from order_items i join orders o on o.id=i.order_id where o.status='paid' group by i.name order by v desc limit 5")})});
app.use((e,q,s,n)=>{console.error(e);s.status(500).json({error:'Erreur serveur'})});
app.listen(PORT,()=>console.log('DIGITAL MARKET sur '+BASE));
