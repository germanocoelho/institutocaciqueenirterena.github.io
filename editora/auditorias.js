/* Registro de auditorias da Editora Cacique Enir Terena (painel ADM).
   Os registros ficam cifrados (AES-GCM 256) com a chave do acervo; a chave só é aberta com a senha do ADM. */
(function(){
'use strict';
var BASE='editora/auditorias/';
var OBRAS=[{id:'autodeterminacao-cultural',nome:'Autodeterminação Cultural'}];
var V='20261217b';
var K=null;
function I(){return window.EBOOK_ICET&&window.EBOOK_ICET._interno;}
function deB64(t){var x=atob(t),u=new Uint8Array(x.length);for(var i=0;i<x.length;i++)u[i]=x.charCodeAt(i);return u;}
async function chave(){
  if(K)return K;
  var pw=I()&&I().senhaAdm?I().senhaAdm():'';
  if(!pw)throw new Error('entre no ADM com a senha para abrir os registros');
  var env=await fetch('editora/acervo/catalogo.cifrado.json?t='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('acervo '+r.status);return r.json();});
  var raw=await I().decifrarSegredo(env.chave,pw);
  if(!raw)throw new Error('a senha do ADM não abre o acervo');
  K=await crypto.subtle.importKey('raw',deB64(raw),'AES-GCM',false,['decrypt']);return K;
}
async function lerCifrado(url){
  var k=await chave();
  var r=await fetch(url+'?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error('arquivo '+r.status);
  var u=new Uint8Array(await r.arrayBuffer());
  return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12)},k,u.subarray(12)));
}
var urls={};
function tipoMime(n){return /\.pdf$/i.test(n)?'application/pdf':/\.html$/i.test(n)?'text/html;charset=utf-8':/\.json$/i.test(n)?'application/json':'text/plain;charset=utf-8';}
async function blobUrl(a){if(urls[a.id])return urls[a.id];var b=await lerCifrado(BASE+estado.obra+'/arquivos/'+a.id+'.bin');return urls[a.id]=URL.createObjectURL(new Blob([b],{type:tipoMime(a.nome)}));}
function el(t,a,h){var e=document.createElement(t);if(a)for(var k in a){if(k==='style')e.style.cssText=a[k];else if(k.slice(0,2)==='on')e.addEventListener(k.slice(2),a[k]);else e.setAttribute(k,a[k]);}if(h!=null){if(typeof h==='string')e.textContent=h;else h.forEach(function(x){if(x)e.appendChild(typeof x==='string'?document.createTextNode(x):x);});}return e;}
function kb(n){return n>1048576?(n/1048576).toFixed(1).replace('.',',')+' MB':Math.max(1,Math.round(n/1024))+' KB';}
var css=''+
'#aud-modal{position:fixed;inset:0;z-index:99990;background:rgba(5,10,18,.82);display:none;align-items:stretch;justify-content:center;padding:2vh 2vw}'+
'#aud-modal.on{display:flex}'+
'#aud-box{background:#FAF5EC;color:#1F1712;width:100%;max-width:1180px;border-radius:14px;display:flex;flex-direction:column;overflow:hidden;font:15px/1.55 Lora,Georgia,serif}'+
'#aud-box header{display:flex;gap:1rem;align-items:center;justify-content:space-between;padding:1rem 1.4rem;background:#0E1A2B;color:#F4EEE3}'+
'#aud-box header h3{margin:0;font:600 1.15rem Cinzel,serif;color:#E2A93B}'+
'#aud-box header button{background:none;border:1px solid rgba(244,238,227,.3);color:#F4EEE3;border-radius:8px;padding:.35rem .7rem;cursor:pointer;font:inherit}'+
'#aud-nav{display:flex;flex-wrap:wrap;gap:.4rem;padding:.7rem 1.4rem;border-bottom:1px solid rgba(31,23,18,.12);background:#F3EADB}'+
'#aud-nav button{border:1px solid rgba(31,23,18,.2);background:#FAF5EC;border-radius:999px;padding:.3rem .85rem;cursor:pointer;font:500 .85rem Inter,sans-serif;color:#1F1712}'+
'#aud-nav button.on{background:#9A6A12;color:#fff;border-color:#9A6A12}'+
'#aud-corpo{overflow:auto;padding:1.2rem 1.4rem 2rem;flex:1}'+
'#aud-corpo h4{font:600 1rem Cinzel,serif;color:#7A2E1C;margin:1.4rem 0 .5rem}'+
'#aud-corpo table{width:100%;border-collapse:collapse;font-size:.9rem;margin:.4rem 0 1rem}'+
'#aud-corpo th,#aud-corpo td{border-bottom:1px solid rgba(31,23,18,.12);padding:.45rem .5rem;text-align:left;vertical-align:top}'+
'#aud-corpo th{background:#F3EADB;font-family:Inter,sans-serif;font-weight:600;font-size:.8rem}'+
'.aud-card{border:1px solid rgba(31,23,18,.14);border-radius:10px;padding:.9rem 1.1rem;margin:.8rem 0;background:#fff}'+
'.aud-card h5{margin:0 0 .3rem;font:600 1rem Inter,sans-serif}'+
'.aud-meta{font:.8rem Inter,sans-serif;color:#6b5a4a}'+
'.aud-tag{display:inline-block;font:500 .72rem Inter,sans-serif;background:#0E1A2B;color:#F4EEE3;border-radius:999px;padding:.1rem .55rem;margin:.1rem .2rem .1rem 0}'+
'.aud-ln{color:#9A6A12;cursor:pointer;text-decoration:underline;background:none;border:0;padding:0;font:inherit}'+
'#aud-ver{position:fixed;inset:3vh 3vw;z-index:99995;background:#fff;border-radius:12px;display:none;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.5)}'+
'#aud-ver.on{display:flex}'+
'#aud-ver header{display:flex;justify-content:space-between;align-items:center;padding:.7rem 1rem;background:#0E1A2B;color:#F4EEE3;border-radius:12px 12px 0 0;gap:1rem}'+
'#aud-ver header span{font:500 .9rem Inter,sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
'#aud-ver header a,#aud-ver header button{color:#E2A93B;background:none;border:0;cursor:pointer;font:500 .85rem Inter,sans-serif;margin-left:.8rem}'+
'#aud-ver pre{margin:0;padding:1rem;overflow:auto;flex:1;white-space:pre-wrap;word-break:break-word;font:12.5px/1.5 ui-monospace,Menlo,Consolas,monospace;color:#1F1712}'+
'#aud-ver iframe{flex:1;border:0;width:100%}'+
'#aud-abrir{margin:.9rem 0 0;background:#9A6A12;color:#fff;border:0;border-radius:8px;padding:.55rem 1rem;cursor:pointer;font:600 .9rem Inter,sans-serif}';
var estado={obra:null,reg:null,aba:'resumo'};
function montar(){
  if(document.getElementById('aud-modal'))return;
  document.head.appendChild(el('style',null,css));
  var m=el('div',{id:'aud-modal',role:'dialog','aria-modal':'true','aria-label':'Registro de auditorias'});
  var box=el('div',{id:'aud-box'});
  var sel=el('select',{id:'aud-obra',style:'font:inherit;border-radius:6px;padding:.2rem .4rem'},OBRAS.map(function(o){return el('option',{value:o.id},o.nome);}));
  sel.addEventListener('change',function(){carregar(sel.value);});
  box.appendChild(el('header',null,[el('h3',null,'Registro de auditorias'),el('div',null,[sel,' ',el('button',{onclick:fechar},'Fechar ✕')])]));
  var nav=el('div',{id:'aud-nav'});
  [['resumo','Resumo'],['rodadas','Rodadas'],['ferramentas','Ferramentas e método'],['pendencias','Pendências'],['arquivos','Arquivos integrais'],['integridade','Integridade'],['relatorio','Relatório oficial']].forEach(function(a){nav.appendChild(el('button',{'data-a':a[0],onclick:function(){estado.aba=a[0];desenhar();}},a[1]));});
  box.appendChild(nav);box.appendChild(el('div',{id:'aud-corpo'}));m.appendChild(box);
  m.addEventListener('click',function(e){if(e.target===m)fechar();});
  document.body.appendChild(m);
  var v=el('div',{id:'aud-ver'},[el('header',null,[el('span',{id:'aud-ver-t'}),el('div',null,[el('a',{id:'aud-ver-a',target:'_blank',rel:'noopener'},'Baixar'),el('button',{onclick:function(){v.classList.remove('on');}},'Fechar ✕')])]),el('div',{id:'aud-ver-c',style:'flex:1;display:flex;flex-direction:column;overflow:hidden'})]);
  document.body.appendChild(v);
  document.addEventListener('keydown',function(e){if(e.key==='Escape'){if(v.classList.contains('on'))v.classList.remove('on');else fechar();}});
}
function abrir(){montar();document.getElementById('aud-modal').classList.add('on');carregar(document.getElementById('aud-obra').value);}
function fechar(){var m=document.getElementById('aud-modal');if(m)m.classList.remove('on');}
function carregar(id){
  estado.obra=id;var c=document.getElementById('aud-corpo');c.textContent='Carregando...';
  lerCifrado(BASE+id+'/registro.bin').then(function(u){estado.reg=JSON.parse(new TextDecoder().decode(u));desenhar();}).catch(function(e){c.textContent='Não foi possível abrir o registro: '+e.message+'.';});
}
function ver(a,nome){
  var v=document.getElementById('aud-ver');
  document.getElementById('aud-ver-t').textContent=nome||a.nome;var lk=document.getElementById('aud-ver-a');lk.removeAttribute('href');lk.setAttribute('download',a.nome);
  var c=document.getElementById('aud-ver-c');c.innerHTML='';v.classList.add('on');
  var pre=el('pre',null,'Decifrando...');c.appendChild(pre);
  blobUrl(a).then(function(url){
    lk.href=url;
    if(/\.(html|pdf)$/i.test(a.nome)){c.innerHTML='';c.appendChild(el('iframe',{src:url,title:nome||a.nome}));return;}
    return fetch(url).then(function(r){return r.text();}).then(function(t){
      if(/\.json$/i.test(a.nome)){try{t=JSON.stringify(JSON.parse(t),null,1);}catch(e){}}
      if(/\.jsonl$/i.test(a.nome)){t=t.split('\n').filter(Boolean).map(function(l){try{return JSON.stringify(JSON.parse(l),null,1);}catch(e){return l;}}).join('\n\n');}
      pre.textContent=t;});
  }).catch(function(e){pre.textContent='Não foi possível abrir o arquivo: '+e.message+'.';});
}
function lnk(a,txt){return el('button',{'class':'aud-ln',onclick:function(){ver(a,txt);}},txt);}
function tabela(cab,linhas){var t=el('table');t.appendChild(el('tr',null,cab.map(function(h){return el('th',null,h);})));linhas.forEach(function(l){t.appendChild(el('tr',null,l.map(function(x){return el('td',null,typeof x==='string'||typeof x==='number'?String(x):[x]);})));});return t;}
function desenhar(){
  var j=estado.reg,c=document.getElementById('aud-corpo');if(!j)return;c.innerHTML='';
  Array.prototype.forEach.call(document.querySelectorAll('#aud-nav button'),function(b){b.classList.toggle('on',b.getAttribute('data-a')===estado.aba);});
  var fer={};j.ferramentas.forEach(function(f){fer[f.id]=f;});
  if(estado.aba==='resumo'){
    c.appendChild(el('p',null,[el('b',null,j.obra.titulo)]));
    c.appendChild(el('p',{'class':'aud-meta'},j.obra.autores.join(', ')+'. '+j.obra.edicao+'. '+j.obra.editora+'.'));
    if(j.nota_edicao)c.appendChild(el('p',null,[el('b',null,'Sobre a edição. '),j.nota_edicao]));
    c.appendChild(el('p',null,'Período das auditorias: '+j.registro.periodo+'. Registro emitido em '+j.registro.emitido_em+'. Responsável técnico: '+j.registro.responsavel_tecnico+'.'));
    var t=j.totais;
    c.appendChild(el('h4',null,'Números'));
    c.appendChild(tabela(['Item','Total'],[['Rodadas de auditoria',String(j.rodadas.length)],['Substituições de texto na edição em português',String(t.substituicoes_pt)],['Inclusões (sobretudo referências)',String(t.inclusoes_pt)],['Exclusões (sobretudo referências)',String(t.exclusoes_pt)],['Apontamentos da auditoria independente da tradução',String(t.apontamentos_auditoria_traducao)],['Referências verificadas na rodada 2.7',String(t.referencias_verificadas_2_7)],['Atos normativos conferidos na publicação oficial',String(t.atos_normativos_verificados)],['Dados numéricos conferidos',String(t.dados_numericos_verificados)],['Segmentos traduzidos para o inglês',String(t.segmentos_traduzidos)],['Parágrafos em cada edição (português e inglês)',String(t.paragrafos_por_edicao)],['Arquivos guardados neste registro',String(j.arquivos.length)]]));
    c.appendChild(el('button',{id:'aud-abrir',onclick:function(){ver(j.registro.relatorio_oficial,'Relatório circunstanciado (PDF)');}},'Abrir o relatório circunstanciado (PDF)'));
  }
  if(estado.aba==='rodadas'){
    j.rodadas.forEach(function(r){
      var arqs=j.arquivos.filter(function(a){return a.rodada===r.id;});
      var card=el('div',{'class':'aud-card'},[
        el('h5',null,(r.id==='1'?'Etapa 1':r.id==='1ed'?'1ª edição, versão 1.0':r.id==='1.1'?'1ª edição, versão 1.1':'Rodada '+r.id)+': '+r.titulo),
        el('div',{'class':'aud-meta'},r.data+' · registros: '+r.commits.join('; ')),
        el('p',null,[el('b',null,'Objetivo. '),r.objetivo]),
        el('p',{style:'margin-bottom:.2rem'},[el('b',null,'Método.')]),el('ul',null,r.metodo.map(function(x){return el('li',null,x);})),
        el('p',{style:'margin-bottom:.2rem'},[el('b',null,'Resultado.')]),el('ul',null,r.resultado.map(function(x){return el('li',null,x);})),
        el('div',null,[el('b',null,'Ferramentas: ')].concat(r.ferramentas.map(function(f){return el('span',{'class':'aud-tag'},fer[f]?fer[f].nome.split(' (')[0].split(',')[0]:f);}))),
        arqs.length?el('div',{style:'margin-top:.5rem'},[el('b',null,'Arquivos: ')].concat(arqs.map(function(a,i){return el('span',null,[i?' · ':'',lnk(a,a.nome)]);}))):null]);
      c.appendChild(card);
    });
  }
  if(estado.aba==='ferramentas'){
    c.appendChild(el('p',null,'O que foi usado em cada auditoria, para que e de que forma.'));
    c.appendChild(tabela(['Ferramenta','O que fez','Como foi usada'],j.ferramentas.map(function(f){return [el('b',null,f.nome),f.o_que,f.como];})));
  }
  if(estado.aba==='pendencias'){
    c.appendChild(el('p',null,'Pontos em aberto na data do registro.'));
    c.appendChild(tabela(['Item','Situação e providência'],j.pendencias.map(function(p){return [el('b',null,p.item),p.situacao];})));
  }
  if(estado.aba==='arquivos'){
    c.appendChild(el('p',null,'Cópia integral de cada registro, script, relatório e resultado de verificação, com o hash SHA-256 para conferência de integridade. Os arquivos ficam cifrados no site e são decifrados aqui, com a senha do ADM.'));
    c.appendChild(tabela(['Rodada','Arquivo','Descrição','Tamanho'],j.arquivos.map(function(a){return [a.rodada,lnk(a,a.nome),a.descricao,kb(a.bytes)];})));
  }
  if(estado.aba==='integridade'){
    c.appendChild(el('p',null,'Hash SHA-256 dos arquivos finais da 1ª edição. Qualquer alteração no arquivo muda o hash.'));
    c.appendChild(tabela(['Arquivo','Descrição','Tamanho','SHA-256'],j.finais.map(function(a){return [a.arquivo,a.descricao,kb(a.bytes),el('code',{style:'font-size:.75rem;word-break:break-all'},a.sha256)];})));
    c.appendChild(el('h4',null,'Arquivos do registro'));
    c.appendChild(tabela(['Arquivo','SHA-256'],j.arquivos.map(function(a){return [a.nome,el('code',{style:'font-size:.75rem;word-break:break-all'},a.sha256)];})));
  }
  if(estado.aba==='relatorio'){
    c.appendChild(el('p',null,'Relatório circunstanciado, datado e assinado pelo responsável técnico, com o histórico completo das auditorias.'));
    var fr=el('iframe',{style:'width:100%;height:72vh;border:1px solid rgba(31,23,18,.2);border-radius:8px',title:'Relatório circunstanciado'});c.appendChild(fr);
    blobUrl(j.registro.relatorio_oficial).then(function(u){fr.src=u;}).catch(function(e){c.appendChild(el('p',null,'Não foi possível abrir: '+e.message));});
  }
}
function botao(){
  var s=document.getElementById('editora-ebook-icet');if(!s||document.getElementById('aud-btn'))return;
  var h=s.querySelector('h2');
  var b=el('button',{id:'aud-btn',type:'button',style:'margin:.8rem 0 0;background:#9A6A12;color:#fff;border:0;border-radius:8px;padding:.55rem 1rem;cursor:pointer;font:600 .9rem Inter,sans-serif',onclick:abrir},'🗂 Registro de auditorias');
  h.parentNode.insertBefore(b,h.nextSibling);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',botao);else botao();
window.abrirRegistroAuditorias=abrir;
})();
