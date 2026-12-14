'use strict';
const $=id=>document.getElementById(id), audio=$('audio');
let token=null, expires=0, client, tracks=[], current=-1, objectUrl=null, controller=null, generation=0, account='', shuffle=false, repeat=false, onlyFavorites=false, favorites=new Set(), installPrompt;
const SESSION_KEY='drive-music:oauth-session';
const status=s=>$('status').textContent=s;
const key=s=>`drive-music:${account}:${s}`;
function readFavorites(){
 try{return new Set(JSON.parse(localStorage.getItem(key('favorites'))||'[]'));}
 catch{return new Set();}
}
function authUI(){const connected=!!account&&!!token&&Date.now()<expires-30000;$('login').textContent=connected?'Trocar conta':'Entrar com Google';$('logout').hidden=!account;$('browse').disabled=!connected;$('load').disabled=!connected;}
let expiryTimer;
function valid(){return token && Date.now()<expires-30000;}
function clearSession(){sessionStorage.removeItem(SESSION_KEY);token=null;expires=0;clearTimeout(expiryTimer);}
function saveSession(){sessionStorage.setItem(SESSION_KEY,JSON.stringify({token,expires}));}
function scheduleExpiry(){clearTimeout(expiryTimer);expiryTimer=setTimeout(()=>{clearSession();authUI();status('Sessão expirada. Entre novamente para acessar o Drive.');},Math.max(0,expires-Date.now()-30000));}
function setAccount(data){const nextAccount=data.user.permissionId;if(account!==nextAccount){stop();tracks=[];current=-1;account=nextAccount;$('folder').value=localStorage.getItem(key('folder'))||'';favorites=readFavorites();render();}}
async function api(path,signal){if(!valid())throw Error('Sessão expirada. Entre com Google novamente.');const r=await fetch('https://www.googleapis.com/drive/v3/'+path,{headers:{Authorization:'Bearer '+token},signal,cache:'no-store'});if(!r.ok){if(r.status===401){clearSession();authUI();throw Error('Sessão expirada. Entre novamente.');}throw Error(`Google Drive: erro ${r.status}. Verifique a permissão e a pasta.`);}return r;}
$('login').onclick=()=>{if(!window.google?.accounts?.oauth2){status('Login ainda indisponível. Verifique a conexão.');return;}if(CLIENT_ID.startsWith('SEU_')){status('Configure o CLIENT_ID em config.js.');return;}client??=google.accounts.oauth2.initTokenClient({client_id:CLIENT_ID,scope:'https://www.googleapis.com/auth/drive.readonly',callback:async r=>{if(r.error){status(r.error);return;}token=r.access_token;expires=Date.now()+Number(r.expires_in)*1000;try{const data=await (await api('about?fields=user(permissionId,displayName,emailAddress)')).json();setAccount(data);saveSession();authUI();scheduleExpiry();status('Conectado: '+data.user.displayName);if($('folder').value)await load();}catch(e){clearSession();authUI();status(e.message);}},error_callback:e=>status('Login não concluído: '+e.type)});client.requestAccessToken({prompt:valid()?'select_account':''});};
function stop(){generation++;controller?.abort();audio.pause();audio.removeAttribute('src');audio.load();if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=null;$('track').textContent='Escolha uma música';}
$('logout').onclick=()=>{stop();if(token&&window.google)google.accounts.oauth2.revoke(token,()=>{});clearSession();account='';tracks=[];current=-1;favorites=new Set();$('folder').value='';render();if($('picker').open)$('picker').close();authUI();status('Desconectado.');};
async function load(){try{const raw=$('folder').value.trim();const id=raw.match(/\/folders\/([\w-]+)/)?.[1]||raw;if(!/^[\w-]+$/.test(id))throw Error('Informe um link ou ID válido.');const owner=account;const folder=await (await api(`files/${id}?fields=id,mimeType,name`)).json();if(folder.mimeType!=='application/vnd.google-apps.folder')throw Error('O ID não corresponde a uma pasta.');let all=[],page;do{const p=new URLSearchParams({q:`'${id}' in parents and trashed = false`,fields:'nextPageToken,files(id,name,mimeType,size)',pageSize:'1000',orderBy:'name'});if(page)p.set('pageToken',page);const d=await(await api('files?'+p)).json();all.push(...(d.files||[]).filter(f=>/\.mp3$/i.test(f.name)));page=d.nextPageToken;}while(page);if(owner!==account)return;stop();tracks=all;current=-1;localStorage.setItem(key('folder'),id);$('folder').value='';render();status(`${all.length} músicas · ${folder.name}`);}catch(e){status(e.message);}}
$('load').onclick=load;
authUI();
async function restoreSession(){const saved=sessionStorage.getItem(SESSION_KEY);if(!saved)return;try{const session=JSON.parse(saved);if(typeof session.token!=='string'||!Number.isFinite(session.expires))throw Error();token=session.token;expires=session.expires;if(!valid())throw Error();const data=await(await api('about?fields=user(permissionId,displayName,emailAddress)')).json();setAccount(data);authUI();scheduleExpiry();status('Conectado: '+data.user.displayName);if($('folder').value)await load();}catch{clearSession();account='';authUI();status('Sua sessão anterior expirou. Entre novamente.');}}
restoreSession();
let folderStack=[], folderRequest=0;
async function showFolders(){
 const request=++folderRequest, here=folderStack.at(-1), owner=account;
 $('folderPath').textContent=folderStack.map(f=>f.name).join(' / ');
 $('up').disabled=folderStack.length<2; $('choose').disabled=true;
 $('folders').replaceChildren(); $('pickerStatus').textContent='Carregando pastas…';
 try{
  let page, all=[];
  do{
   const q="trashed = false and mimeType = 'application/vnd.google-apps.folder' and "+(here.id==='shared'?'sharedWithMe = true':`'${here.id}' in parents`);
   const p=new URLSearchParams({q,fields:'nextPageToken,files(id,name)',pageSize:'1000',orderBy:'name'});
   if(page)p.set('pageToken',page);
   const d=await(await api('files?'+p)).json();all.push(...(d.files||[]));page=d.nextPageToken;
  }while(page);
  if(request!==folderRequest||owner!==account||!$('picker').open)return;
  for(const f of all){const li=document.createElement('li'),b=document.createElement('button');b.textContent='📁 '+f.name+' ›';b.onclick=()=>{folderStack.push(f);showFolders();};li.append(b);$('folders').append(li);}
  $('pickerStatus').textContent=all.length?'Abra uma pasta ou selecione a pasta atual.':'Nenhuma subpasta encontrada.';
  $('choose').disabled=here.id==='shared';
 }catch(e){if(request===folderRequest)$('pickerStatus').textContent=e.message;}
}
function openRoot(shared=false){folderStack=[{id:shared?'shared':'root',name:shared?'Compartilhadas comigo':'Meu Drive'}];showFolders();}
$('browse').onclick=()=>{if(!valid()){authUI();status('Entre novamente com Google.');return;}$('picker').showModal();openRoot();};
$('root').onclick=()=>openRoot();$('shared').onclick=()=>openRoot(true);
$('up').onclick=()=>{if(folderStack.length>1){folderStack.pop();showFolders();}};
$('closePicker').onclick=()=>$('picker').close();
$('picker').addEventListener('close',()=>folderRequest++);
$('choose').onclick=()=>{const f=folderStack.at(-1);if(!f||f.id==='shared')return;$('folder').value=f.id;$('picker').close();load();};

function render(){const list=$('list');list.replaceChildren();const q=$('search').value.toLocaleLowerCase('pt-BR');tracks.forEach((t,i)=>{if(!t.name.toLocaleLowerCase('pt-BR').includes(q)||(onlyFavorites&&!favorites.has(t.id)))return;const li=document.createElement('li'), play=document.createElement('button'), fav=document.createElement('button');li.classList.toggle('active',i===current);play.textContent=t.name;play.onclick=()=>playTrack(i);fav.textContent=favorites.has(t.id)?'♥':'♡';fav.setAttribute('aria-label','Alternar favorito: '+t.name);fav.onclick=()=>{favorites.has(t.id)?favorites.delete(t.id):favorites.add(t.id);localStorage.setItem(key('favorites'),JSON.stringify([...favorites]));render();};li.append(play,fav);list.append(li);});}
async function playTrack(i){if(!tracks[i])return;stop();const g=generation;controller=new AbortController();current=i;const t=tracks[i];$('track').textContent=t.name;render();status('Carregando áudio…');try{const r=await api(`files/${encodeURIComponent(t.id)}?alt=media`,controller.signal);const blob=await r.blob();if(g!==generation)return;objectUrl=URL.createObjectURL(new Blob([blob],{type:'audio/mpeg'}));audio.src=objectUrl;status(t.name);try{await audio.play();}catch(e){if(g===generation)status('Pressione Play para iniciar a reprodução.');}if('mediaSession' in navigator&&window.MediaMetadata)navigator.mediaSession.metadata=new MediaMetadata({title:t.name,artist:'Drive Music'});}catch(e){if(g===generation&&e.name!=='AbortError')status(e.message);}}
function next(){if(!tracks.length)return;let i=(current+1)%tracks.length;if(shuffle&&tracks.length>1){do{i=Math.floor(Math.random()*tracks.length);}while(i===current);}playTrack(i);}
function prev(){if(tracks.length)playTrack(current<=0?tracks.length-1:current-1);}
$('next').onclick=next;$('prev').onclick=prev;audio.onended=()=>{if(repeat){audio.currentTime=0;audio.play().catch(()=>status('Pressione Play.'));}else next();};
for(const [id,fn] of [['shuffle',()=>shuffle=!shuffle],['repeat',()=>repeat=!repeat],['favorites',()=>{onlyFavorites=!onlyFavorites;render();return onlyFavorites;}]])$(id).onclick=()=>$(id).setAttribute('aria-pressed',String(fn()));
$('search').oninput=render;if('mediaSession' in navigator){for(const [a,f] of [['nexttrack',next],['previoustrack',prev],['play',()=>audio.play().catch(()=>{})],['pause',()=>audio.pause()]])try{navigator.mediaSession.setActionHandler(a,f);}catch{}}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('install').hidden=false;});$('install').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;$('install').hidden=true;}};if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(console.error);
