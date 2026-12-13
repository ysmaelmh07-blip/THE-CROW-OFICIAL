import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getDatabase, ref, onValue, set, update, remove, push } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const $=id=>document.getElementById(id);
const FIELDS=[["descripcion","Sobre el team"],["requisitos","Requisitos de ingreso"],["roles","Roles que buscamos"],["postulaciones","Postulaciones"],["horario","Horario de entrenamiento"],["contacto","Contacto"],["reglas","Reglas del team"]];
const ROLES=["IGL","Rusher","Support","Sniper"];
const PAGES={mod:[["inicio","Inicio"],["ficha","Mi ficha"],["jugadores","Jugadores"],["asistencia","Asistencia"],["partidas","Partidas"],["escuadra","Armar escuadra"],["consejos","Consejos"]],
player:[["inicio","Inicio"],["ficha","Mi ficha"],["jugadores","Plantilla"],["consejos","Consejos"]]};
const DEFAULT_INFO={descripcion:"THE CROW, equipo (sport) de Free Fire.",requisitos:"Rango mínimo: Diamante\nNivel mínimo: 20\nEdad mínima: 12 años",roles:"Rusher, Support, Sniper e IGL",postulaciones:"Abiertas hasta diciembre"};
let requests=[],uid=null,myself=null,offs=[],db=null,info={},players=[],sessions=[],matches=[],recs=[],editing=null,infoRead=false,canEdit=false,asPlayer=false;
const out=new Set();
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const say=t=>$("msg").textContent=t;
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const fmt=f=>String(f).split("-").reverse().join("/");
const pctText=v=>v===null?"—":Math.round(v*100)+"%";
const nickOf=id=>players.find(p=>p.id===id)?.nick||"Ex jugador";
$("aFecha").value=$("mFecha").value=$("sFecha").value=today();
const EXTRA=["Ffid","Nivel","Rol2","Horario"];
const perfil=x=>({nick:$(x+"Nick").value.trim(),rol:$(x+"Rol").value,rango:$(x+"Rango").value,ffid:$(x+"Ffid").value.trim(),nivel:Number($(x+"Nivel").value),rol2:$(x+"Rol2").value,horario:$(x+"Horario").value.trim()});
const detalles=p=>[p.ffid&&"ID "+p.ffid,p.nivel&&"nivel "+p.nivel,p.rol2&&"también "+p.rol2,p.horario].filter(Boolean).join(" · ");
let meDirty=false;
function fillMe(){if(meDirty||!myself)return;for(const k of["Nick","Rol","Rango",...EXTRA])$("y"+k).value=myself[k.toLowerCase()]??""}

async function run(fn){try{await fn();say("");return true}catch(e){say(String(e.code||e.message).toLowerCase().includes("permission")?"No se guardó. Solo los moderadores pueden cambiar datos.":"No se guardó. Revisa tu conexión e inténtalo otra vez.");return false}}
function twice(label,fn){const b=el("button",{type:"button",className:"alt",textContent:label});let t;
b.onclick=()=>{if(t){clearTimeout(t);t=null;b.textContent=label;fn();return}b.textContent="Confirmar";t=setTimeout(()=>{t=null;b.textContent=label},3000)};return b}
const empty=(u,t)=>u.replaceChildren(el("li",{className:"empty",textContent:t}));
const row=(title,detail,...right)=>el("li",{},el("div",{},el("div",{className:"nick",textContent:title}),el("div",{className:"meta",textContent:detail})),...right);
const big=t=>el("div",{className:"big",textContent:t});
function options(s,list){const keep=s.value;s.replaceChildren(...list.map(([v,t])=>el("option",{value:v,textContent:t})));if(list.some(x=>x[0]===keep))s.value=keep}
function copy(t){const fail=()=>{const a=$("copyOut");a.value=t;a.hidden=false;a.select();a.scrollIntoView()};
try{navigator.clipboard.writeText(t).then(()=>say("Copiado."),fail)}catch{fail()}}

/* cálculo */
const avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
function summary(id){
const marks=sessions.filter(s=>["P","T","F"].includes(s.marcas?.[id])).sort((a,b)=>b.fecha.localeCompare(a.fecha)).slice(0,20).map(s=>s.marcas[id]);
const last=matches.filter(m=>m.uid===id).sort((a,b)=>b.fecha.localeCompare(a.fecha)).slice(0,10);
return{si:marks.filter(m=>m!=="F").length,total:marks.length,asistencia:marks.length?marks.filter(m=>m!=="F").length/marks.length:null,
n:last.length,kills:avg(last.map(m=>m.kills)),dano:avg(last.map(m=>m.dano)),puesto:avg(last.filter(m=>m.puesto).map(m=>(12-m.puesto)/11))}}
function rank(pool){
const list=pool.map(p=>({...p,d:summary(p.id)})),media={},max={};
for(const k of["kills","dano","puesto"]){const v=list.filter(j=>j.d.n&&j.d[k]!==null).map(j=>j.d[k]);media[k]=avg(v);max[k]=k==="puesto"?1:Math.max(0,...v)}
const W={asistencia:30,kills:30,dano:25,puesto:15};
for(const j of list){if(!j.d.n){j.score=null;continue}let sum=0,w=0;
for(const k in W){let v=j.d[k];if(v===null)continue;
if(k!=="asistencia"){v=(j.d.n*v+2*media[k])/(j.d.n+2);v=max[k]?v/max[k]:0}sum+=v*W[k];w+=W[k]}
j.score=Math.round(100*sum/w)}
list.sort((a,b)=>(b.score??-1)-(a.score??-1));
const squad=[];for(const r of ROLES){const j=list.find(x=>x.rol===r&&!squad.includes(x));if(j)squad.push(j)}
for(const j of list)if(squad.length<4&&!squad.includes(j))squad.push(j);
return{squad,bench:list.filter(j=>!squad.includes(j)),missing:ROLES.filter(r=>!list.some(j=>j.rol===r))}}

/* vistas */
function drawHome(){
const mod=document.body.classList.contains("mod");
const best=mod?rank(players).squad:players.filter(p=>p.estado==="Titular");
$("slots").replaceChildren(...ROLES.map(r=>{const p=best.find(x=>x.rol===r);
return el("div",{className:"slot"+(p?"":" free")},el("div",{className:"meta",textContent:r}),el("b",{textContent:p?p.nick:"Libre"}),el("div",{className:"meta",textContent:p?p.rango:"Sin jugador"}))}));
const a=avg(players.map(p=>summary(p.id).asistencia).filter(v=>v!==null));
$("resumen").textContent=players.length+" jugadores"+(mod?" · asistencia promedio "+pctText(a)+" · "+matches.length+" partidas registradas":"");
$("info").replaceChildren(...FIELDS.map(([k,n])=>el("div",{},el("dt",{textContent:n}),el("dd",{textContent:info[k]||"Por definir"}))))}

function drawMine(){
fillMe();
const own=matches.filter(m=>m.uid===uid).sort((a,b)=>b.fecha.localeCompare(a.fecha)).slice(0,10);
if(!own.length)empty($("mine"),"Anota tu primera partida.");
else $("mine").replaceChildren(...own.map(m=>row(fmt(m.fecha),m.kills+" kills · "+m.dano+" de daño"+(m.puesto?" · puesto "+m.puesto:""),
el("div",{className:"acts"},twice("Borrar",()=>run(()=>remove(ref(db,"partidas/"+uid+"/"+m.id))))))))
;
const p=players.find(x=>x.id===uid);
if(!p){empty($("ficha"),"Todavía no hay datos.");return}
const d=summary(p.id);
$("ficha").replaceChildren(row("Asistencia",d.total?d.si+" de "+d.total+" sesiones":"Sin registro",big(pctText(d.asistencia))),
row("Kills por partida","Últimas "+d.n+" partidas",big(d.kills===null?"—":d.kills.toFixed(1))),
row("Daño por partida",p.rol+" · "+p.rango+" · "+p.estado,big(d.dano===null?"—":String(Math.round(d.dano)))))}

function drawPlayers(){
$("requests").replaceChildren(...requests.map(p=>row(p.nick,"Quiere unirse · "+p.rol+" · "+p.rango+" · "+detalles(p),el("div",{className:"acts"},
el("button",{textContent:"Aprobar",onclick:()=>run(()=>update(ref(db,"miembros/"+p.id),{acceso:"jugador"}))}),twice("Rechazar",()=>run(()=>remove(ref(db,"miembros/"+p.id))))))));
if(!players.length)empty($("players"),"Aún no hay jugadores.");
else $("players").replaceChildren(...players.map(p=>row(p.nick,[p.rol,p.rango,p.estado,detalles(p)].filter(Boolean).join(" · "),
el("div",{className:"acts edit"},el("button",{className:"alt",textContent:"Editar",onclick:()=>{editing=p.id;$("fPlayer").hidden=false;$("pAcceso").value=p.acceso;$("pAcceso").disabled=p.id===uid;$("pNick").value=p.nick;$("pRol").value=p.rol;$("pRango").value=p.rango;$("pEstado").value=p.estado;$("pTitle").textContent="Editar jugador";$("pCancel").hidden=false;$("fPlayer").scrollIntoView()}}),
p.id===uid?"":twice("Quitar",()=>run(()=>remove(ref(db,"miembros/"+p.id))))))));
options($("rPara"),[["","Todo el team"],...players.map(p=>[p.id,p.nick])]);
options($("mPara"),players.map(p=>[p.id,p.nick]))}

const sid=()=>$("aFecha").value+"_"+$("aTipo").value.normalize("NFD").replace(/[^A-Za-z]/g,"");
function mark(pid,v){if(!db||!$("aFecha").value)return;
run(()=>set(ref(db,"asistencia/"+pid+"/"+sid()),{fecha:$("aFecha").value,tipo:$("aTipo").value,marca:v}))}
function drawAttendance(){const cur=sessions.find(s=>s.id===sid());
if(!players.length){empty($("roll"),"Agrega jugadores para pasar lista.");empty($("stats"),"Sin datos todavía.");return}
$("roll").replaceChildren(...players.map(p=>el("li",{},el("div",{className:"nick",textContent:p.nick}),el("div",{className:"acts marks"},...["P","T","F","J"].map(v=>{const b=el("button",{type:"button",textContent:v,onclick:()=>mark(p.id,v)});b.dataset.v=v;b.ariaPressed=String(cur?.marcas?.[p.id]===v);b.ariaLabel=p.nick+": "+{P:"presente",T:"tarde",F:"falta",J:"justificada"}[v];return b})))));
$("stats").replaceChildren(...players.map(p=>({p,d:summary(p.id)})).sort((a,b)=>(b.d.asistencia??-1)-(a.d.asistencia??-1)).map(({p,d})=>row(p.nick,d.si+" de "+d.total+" sesiones",big(pctText(d.asistencia)))))}

function drawMatches(){
const last=[...matches].sort((a,b)=>b.fecha.localeCompare(a.fecha)).slice(0,30);
if(!last.length){empty($("matches"),"Registra la primera partida para que el recomendador pueda puntuar.");return}
$("matches").replaceChildren(...last.map(m=>row(nickOf(m.uid),fmt(m.fecha)+" · "+m.kills+" kills · "+m.dano+" de daño"+(m.puesto?" · puesto "+m.puesto:"")+(m.por==="jugador"?" · anotada por el jugador":""),
el("div",{className:"acts"},twice("Borrar",()=>run(()=>remove(ref(db,"partidas/"+m.uid+"/"+m.id))))))))}

function drawSquad(){
$("avail").replaceChildren(...players.map(p=>{const c=el("input",{type:"checkbox",checked:!out.has(p.id),onchange:()=>{c.checked?out.delete(p.id):out.add(p.id);drawSquad()}});return el("label",{},c,p.nick)}));
const r=rank(players.filter(p=>!out.has(p.id)));
const card=j=>row(j.nick+" · "+j.rol,j.d.n?j.d.kills.toFixed(1)+" kills · "+Math.round(j.d.dano)+" de daño · "+j.d.n+" partidas · asistencia "+pctText(j.d.asistencia)+(j.d.n<3?" · pocos datos":""):"Sin partidas registradas",big(j.score===null?"—":String(j.score)));
r.squad.length?$("squad").replaceChildren(...r.squad.map(card)):empty($("squad"),"No hay jugadores disponibles.");
r.bench.length?$("bench").replaceChildren(...r.bench.map(card)):empty($("bench"),"Nadie en la banca.");
const a=[];if(r.squad.length<4)a.push("Faltan "+(4-r.squad.length)+" para completar la escuadra.");
if(r.missing.length)a.push("Sin "+r.missing.join(", ")+" disponible. Conviene reclutar o cubrir el rol.");
$("alerts").replaceChildren(...a.map(t=>el("p",{className:"warn",textContent:t})))}

function drawRecs(){
const mod=document.body.classList.contains("mod");
const list=recs.filter(r=>mod||!r.para||r.para===uid).sort((a,b)=>b.creado-a.creado);
if(!list.length){empty($("recs"),"Aún no hay consejos.");return}
$("recs").replaceChildren(...list.map(r=>el("li",{},el("div",{},el("div",{className:"meta",textContent:[r.para?nickOf(r.para):"Todo el team",r.tema,fmt(r.fecha)].join(" · ")}),el("div",{textContent:r.texto})),
el("div",{className:"acts edit"},twice("Borrar",()=>run(()=>remove(ref(db,"consejos/"+(r.para||"team")+"/"+r.id))))))))}

const all=()=>{drawHome();drawMine();drawPlayers();drawAttendance();drawMatches();drawSquad();drawRecs()};
function route(){const dentro=myself&&myself.acceso!=="pendiente";
$("salir").hidden=!uid;$("boxClave").hidden=!myself||myself.acceso==="mod";$("acceso").hidden=!!dentro;$("nav").hidden=!dentro;
const mod=canEdit&&!asPlayer;document.body.classList.toggle("mod",mod);
const pages=PAGES[mod?"mod":"player"],h=location.hash.slice(1),v=pages.some(p=>p[0]===h)?h:"inicio";
$("nav").replaceChildren(...pages.map(([k,t])=>el("a",{href:"#"+k,textContent:t,ariaCurrent:k===v?"page":null})));
for(const s of document.querySelectorAll("section"))s.hidden=!dentro||s.id!=="v-"+v;
$("who").textContent=dentro?myself.nick+" · "+(mod?"Vista de moderador":"Vista de jugador"):"Panel del team de Free Fire";
$("vistaBtn").hidden=!canEdit;$("vistaBtn").textContent=asPlayer?"Volver a moderador":"Ver como jugador";$("copyOut").hidden=true}
addEventListener("hashchange",route);
$("vistaBtn").onclick=()=>{asPlayer=!asPlayer;route();all()};
$("aFecha").onchange=$("aTipo").onchange=drawAttendance;

/* formularios */
$("editInfo").onclick=()=>{if(!infoRead){say("Espera a que cargue la información.");return}
const f=$("fInfo");f.replaceChildren(...FIELDS.map(([k,n])=>el("label",{htmlFor:"i_"+k},n,el("textarea",{id:"i_"+k,value:info[k]||"",maxLength:1000}))),
el("div",{className:"acts"},el("button",{textContent:"Guardar información"}),el("button",{type:"button",className:"alt",textContent:"Cancelar",onclick:()=>f.hidden=true})));f.hidden=false;f.scrollIntoView()};
$("fInfo").onsubmit=async e=>{e.preventDefault();if(!db)return;const d=Object.fromEntries(FIELDS.map(([k])=>[k,$("i_"+k).value.trim()]));if(await run(()=>set(ref(db,"equipo/info"),d)))$("fInfo").hidden=true};
function resetPlayer(){editing=null;$("fPlayer").reset();$("fPlayer").hidden=true}
$("pCancel").onclick=resetPlayer;
$("fPlayer").onsubmit=async e=>{e.preventDefault();if(!db||!editing)return;
const d={nick:$("pNick").value.trim(),rol:$("pRol").value,rango:$("pRango").value,estado:$("pEstado").value,acceso:$("pAcceso").value};if(!d.nick)return;
if(await run(()=>update(ref(db,"miembros/"+editing),d)))resetPlayer()};
$("fMatch").onsubmit=async e=>{e.preventDefault();if(!db||!$("mPara").value)return;
const d={uid:$("mPara").value,fecha:$("mFecha").value,kills:Number($("mKills").value),dano:Number($("mDano").value),puesto:Number($("mPuesto").value)||null};
if(await run(()=>set(push(ref(db,"partidas/"+d.uid)),d))){$("mKills").value=$("mDano").value=$("mPuesto").value="";say("Partida guardada.")}};
$("fRec").onsubmit=async e=>{e.preventDefault();if(!db)return;const texto=$("rTexto").value.trim();if(!texto)return;
if(await run(()=>set(push(ref(db,"consejos/"+($("rPara").value||"team"))),{para:$("rPara").value,tema:$("rCat").value,texto,fecha:today(),creado:Date.now()})))$("rTexto").value=""};
$("copy").onclick=()=>copy("THE CROW · Asistencia al "+fmt(today())+"\n"+players.map(p=>{const d=summary(p.id);return p.nick+": "+(d.total?pctText(d.asistencia)+" ("+d.si+"/"+d.total+")":"sin registro")}).join("\n"));
$("recruit").onclick=()=>{const m=rank(players.filter(p=>!out.has(p.id))).missing;
copy("THE CROW está reclutando.\nBuscamos: "+(m.length?m.join(", "):ROLES.join(", "))+"\n"+(info.requisitos||"")+(info.contacto?"\nContacto: "+info.contacto:""))};

const fail=()=>say("No se pudieron cargar los datos. Revisa las reglas y tu internet.");
const listen=(path,fn)=>offs.push(onValue(ref(db,path),s=>fn(s.val()||{}),fail));
const rows=o=>Object.entries(o).map(([id,v])=>({id,...v}));
function stop(){offs.forEach(f=>f());offs=[];players=[];requests=[];sessions=[];matches=[];recs=[];info=DEFAULT_INFO;infoRead=false}

function loadTeam(mod){
listen("equipo/info",v=>{info=Object.keys(v).length?v:DEFAULT_INFO;infoRead=true;drawHome()});
listen("miembros",v=>{const m=rows(v).sort((a,b)=>String(a.nick).localeCompare(String(b.nick)));
players=m.filter(p=>p.acceso!=="pendiente");requests=m.filter(p=>p.acceso==="pendiente");all()});
// asistencia/{jugador}/{sesion}: se agrupa por sesión para las vistas
const attendance=byUser=>{const g={};for(const[u,list]of Object.entries(byUser))for(const[id,a]of Object.entries(list)){g[id]??={id,fecha:a.fecha,tipo:a.tipo,marcas:{}};g[id].marcas[u]=a.marca}sessions=Object.values(g);all()};
const games=byUser=>{matches=Object.values(byUser).flatMap(rows);all()};
if(mod){listen("asistencia",attendance);listen("partidas",games);listen("consejos",v=>{recs=Object.values(v).flatMap(rows);drawRecs()})}
else{listen("asistencia/"+uid,v=>attendance({[uid]:v}));listen("partidas/"+uid,v=>games({[uid]:v}));
const boxes={};for(const k of["team",uid])listen("consejos/"+k,v=>{boxes[k]=rows(v);recs=Object.values(boxes).flat();drawRecs()})}}

route();
try{
// Firebase Hosting entrega la configuración del proyecto en esta ruta
const res=await fetch("/__/firebase/init.json");if(!res.ok)throw new Error("sin configuración");
const app=initializeApp({...await res.json(),databaseURL:"https://tcorganizacion-default-rtdb.firebaseio.com"});
const auth=getAuth(app);db=getDatabase(app);
$("entrar").onclick=()=>signInWithPopup(auth,new GoogleAuthProvider()).catch(()=>say("No se pudo iniciar sesión."));
$("salir").onclick=()=>signOut(auth);
let offMe=null;
onAuthStateChanged(auth,user=>{offMe?.();offMe=null;stop();uid=user?.uid||null;myself=null;canEdit=asPlayer=false;
const show=()=>{$("login").hidden=!!uid;$("fJoin").hidden=!uid||!!myself;$("espera").hidden=myself?.acceso!=="pendiente";route();all()};
if(!uid){say("");show();return}
meDirty=false;let last;offMe=onValue(ref(db,"miembros/"+uid),s=>{myself=s.val();say("");
if(myself?.acceso!==last){last=myself?.acceso;stop();canEdit=last==="mod";show();if(last==="jugador"||last==="mod")loadTeam(canEdit)}else show()},fail)});
$("fJoin").onsubmit=e=>{e.preventDefault();const d=perfil("j");if(!d.nick)return;
run(()=>set(ref(db,"miembros/"+uid),{...d,estado:"A prueba",acceso:"pendiente"}))};
$("fClave").onsubmit=async e=>{e.preventDefault();const llave=ref(db,"claves/"+uid);
try{await set(llave,$("clave").value)}catch(err){say(String(err.code||err.message).toLowerCase().includes("permission")?"Contraseña incorrecta.":"No se pudo comprobar. Revisa tu internet.");return}
if(await run(()=>update(ref(db,"miembros/"+uid),{acceso:"mod"}))){$("clave").value="";$("boxClave").open=false}
await remove(llave).catch(()=>{})};
$("fMe").oninput=()=>meDirty=true;
$("fMe").onsubmit=async e=>{e.preventDefault();const d=perfil("y");if(!d.nick)return;
if(await run(()=>update(ref(db,"miembros/"+uid),d))){meDirty=false;fillMe();say("Tus datos se guardaron.")}};
$("fMine").onsubmit=async e=>{e.preventDefault();
const d={uid,por:"jugador",fecha:$("sFecha").value,kills:Number($("sKills").value),dano:Number($("sDano").value),puesto:Number($("sPuesto").value)||null};
if(await run(()=>set(push(ref(db,"partidas/"+uid)),d))){$("sKills").value=$("sDano").value=$("sPuesto").value="";say("Partida guardada.")}};
}catch{say("Falta publicar en Firebase Hosting con una app web registrada. Mira el README.")}
