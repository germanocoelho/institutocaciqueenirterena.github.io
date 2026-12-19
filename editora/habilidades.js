/* Habilidades do motor editorial da Editora Cacique Enir Terena.
   Uma habilidade é um processo registrado (etapas, regras, instruções, verificações, glossário base,
   ferramentas e histórico de versões) que o motor aplica ao executar uma tarefa. As habilidades de
   tradução (inglês, espanhol e francês) herdam o processo comum (traducao-base).
   Atualização: o manifesto do site é consultado a cada abertura do motor; o ADM pode registrar novas
   regras, verificações e termos, importar uma versão nova e publicá-la para todos os ADM. */
(function () {
'use strict';
if (window.HAB_TRAD) return;
var BASE = 'editora/habilidades/', LS_CACHE = 'icet_habilidades_cache', LS_LOCAIS = 'icet_habilidades_locais';
var st = { hab: {}, manifesto: null, origem: {}, carregado: null, erro: '' };

function I() { return window.EBOOK_ICET && window.EBOOK_ICET._interno; }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function lerLS(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
function gravarLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function hoje() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dataBr(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : (s || ''); }
/* comparação de versões x.y.z */
function cmpVer(a, b) { a = String(a || '0').split('.').map(Number); b = String(b || '0').split('.').map(Number); for (var i = 0; i < 3; i++) { var d = (a[i] || 0) - (b[i] || 0); if (d) return d > 0 ? 1 : -1; } return 0; }
function proxVer(v, nivel) { var p = String(v || '1.0.0').split('.').map(Number); while (p.length < 3) p.push(0); if (nivel === 'menor') { p[1]++; p[2] = 0; } else p[2]++; return p.join('.'); }

/* ───────── carga ───────── */
function valida(h) {
  if (!h || typeof h !== 'object') return 'arquivo sem conteúdo';
  if (!/^[a-z0-9-]+$/.test(h.id || '')) return 'id ausente ou inválido';
  if (!/^\d+\.\d+\.\d+$/.test(h.versao || '')) return 'versão ausente (use 1.0.0)';
  if (h.tipo !== 'traducao') return 'tipo de habilidade desconhecido: ' + h.tipo;
  if (h.id !== 'traducao-base' && !h.idioma) return 'idioma ausente';
  if (h.verificacoes) for (var i = 0; i < h.verificacoes.length; i++) { var v = h.verificacoes[i]; try { if (v.regex) rx(v.regex, v.flags); if (v.exige) rx(v.exige); if (v.semPadrao) rx(v.semPadrao); } catch (e) { return 'verificação "' + v.id + '" com expressão inválida'; } }
  return '';
}
function aceitar(h, origem) {
  var at = st.hab[h.id];
  if (!at || cmpVer(h.versao, at.versao) > 0 || (cmpVer(h.versao, at.versao) === 0 && origem === 'site')) { st.hab[h.id] = h; st.origem[h.id] = origem; }
}
async function carregar(forcar) {
  st.erro = '';
  var cache = lerLS(LS_CACHE);
  if (cache && cache.hab && !forcar) Object.keys(cache.hab).forEach(function (k) { aceitar(cache.hab[k], 'cache'); });
  try {
    var man = await fetch(BASE + 'manifesto.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('manifesto ' + r.status); return r.json(); });
    st.manifesto = man;
    for (var i = 0; i < man.habilidades.length; i++) {
      var m = man.habilidades[i], at = st.hab[m.id];
      if (at && st.origem[m.id] !== 'cache' && cmpVer(at.versao, m.versao) > 0) continue;
      if (at && !forcar && cmpVer(at.versao, m.versao) === 0) { st.origem[m.id] = 'site'; continue; }
      var h = await fetch(m.arquivo.replace(/^habilidades\//, BASE) + '?v=' + encodeURIComponent(m.versao), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(m.arquivo + ' ' + r.status); return r.json(); });
      if (!valida(h)) { delete st.hab[m.id]; aceitar(h, 'site'); }
    }
  } catch (e) { st.erro = 'Não foi possível consultar as habilidades no site (' + e.message + '); em uso a última versão guardada neste navegador.'; }
  var loc = lerLS(LS_LOCAIS) || {};
  Object.keys(loc).forEach(function (k) { if (!valida(loc[k])) aceitar(loc[k], 'local'); });
  gravarLS(LS_CACHE, { quando: new Date().toISOString(), hab: st.hab });
  st.carregado = new Date();
  return st.hab;
}

/* ───────── composição: base + idioma ───────── */
function paraIdioma(b) {
  var base = st.hab['traducao-base'], lang = Object.keys(st.hab).map(function (k) { return st.hab[k]; }).filter(function (h) { return h.idioma === b; })[0];
  if (!base && !lang) return null;
  base = base || {}; lang = lang || {};
  var gl = {}, ordem = [];
  (base.glossarioBase || []).concat(lang.glossarioBase || []).forEach(function (t) { var k = String(t.pt || '').toLowerCase(); if (!k) return; if (!gl[k]) ordem.push(k); gl[k] = t; });
  var par = Object.assign({}, base.parametros || {}, lang.parametros || {});
  return {
    id: lang.id || base.id, nome: lang.nome || base.nome, idioma: b, versao: lang.versao || '', base: base.versao || '', data: lang.data || base.data,
    descricao: lang.descricao || base.descricao, variantes: lang.variantes || [], varianteRecomendada: lang.varianteRecomendada,
    etapas: base.etapas || [], regras: (base.regras || []).concat(lang.regras || []), ferramentas: base.ferramentas || [],
    instrucoes: ['glossario', 'traducao', 'revisao', 'auditoria', 'fatos'].reduce(function (o, k) { o[k] = [base.instrucoes && base.instrucoes[k], lang.instrucoes && lang.instrucoes[k]].filter(Boolean).join('\n\n'); return o; }, {}),
    verificacoes: (base.verificacoes || []).concat(lang.verificacoes || []), glossario: ordem.map(function (k) { return gl[k]; }), parametros: par,
    historico: (lang.historico || []).concat(base.historico || [])
  };
}
function rotulo(b) { var h = paraIdioma(b); return h ? h.id + ' ' + h.versao + (h.base ? ' (processo comum ' + h.base + ')' : '') : ''; }

/* ───────── verificações declarativas ───────── */
var LIMITE = '(?:(?<![\\p{L}\\p{N}_])(?=[\\p{L}\\p{N}_])|(?<=[\\p{L}\\p{N}_])(?![\\p{L}\\p{N}_]))';
function rx(fonte, flags) { var f = String(flags || '').replace(/[gu]/g, ''); return new RegExp(String(fonte).replace(/\\b/g, LIMITE), f + 'gu'); }
function plano(s) { return String(s || '').replace(/<\/?[gx]\d+\/?>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'); }
var GLOS = {};
function definirGlossario(b, termos) { GLOS[b] = (termos || []).filter(function (t) { return t && t.pt && t.alvo && /traduzir|manter-sigla/.test(t.decisao || '') && /juridico|instituicao|conceito/.test(t.categoria || '') && t.alvo !== t.pt && t.pt.trim().split(/\s+/).length >= 2; }); }
function verificar(b, src, t, tipo) {
  var h = paraIdioma(b), prob = []; if (!h || !t) return prob;
  var ps = plano(src), pt = plano(t).replace(/\[[^\]]*\]/g, ' '), pc = plano(t).toLowerCase();
  // referências bibliográficas (reproduzidas como no original, ABNT) e listas de siglas ficam fora das verificações de idioma
  var ref = /^\s*(?:\d+\.\s*)?[A-ZÀ-Ý]{2,}[A-ZÀ-Ý'’\- ]{0,60}[.,;](?:\s|$)/.test(ps);
  h.verificacoes.forEach(function (v) {
    if (v.tipos && v.tipos.indexOf(tipo) < 0) return;
    if (ref && !v.referencias) return;
    try {
      if (v.exige) { if (rx(v.exige).test(pt) && !rx(v.semPadrao || '$^').test(pt)) prob.push(v.descricao); return; }
      var achados = pt.match(rx(v.regex, v.flags)) || [];
      if (!achados.length || achados.length < (v.minimo || 1)) return;
      if (v.seOriginalSem && rx(v.regex, v.flags).test(ps)) return;
      prob.push(v.descricao + ': ' + achados.slice(0, 3).join(', '));
    } catch (e) {}
  });
  // aderência ao glossário: as palavras plenas da solução do glossário precisam aparecer no trecho (a ordem pode mudar com a sintaxe)
  if (!ref && tipo !== 'sigla') (GLOS[b] || []).forEach(function (g) {
    var alvo = String(g.alvo).replace(/\s*\([^)]*\)\s*$/, '').trim(); if (!alvo) return;
    var pal = alvo.toLowerCase().split(/[\s,;:'’-]+/).slice(0, 6).filter(function (w) { return w.length >= 4; }); if (!pal.length) return;
    try { if (rx('\\b' + g.pt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(ps) && pal.some(function (w) { return pc.indexOf(w.slice(0, Math.min(w.length, 5))) < 0; })) prob.push('desvio do glossário: ' + g.pt + ' ⇒ ' + alvo); } catch (e) {}
  });
  return prob;
}

/* ───────── textos para os prompts ───────── */
function texto(b, chave) {
  var h = paraIdioma(b); if (!h) return '';
  var t = h.instrucoes[chave] || '';
  if (chave === 'glossario' && h.glossario.length) t += '\n\nGLOSSÁRIO BASE DA HABILIDADE (já confirmado; mantenha estas soluções e não pesquise de novo):\n' + h.glossario.map(function (x) { return x.pt + ' ⇒ ' + x.alvo + ' [' + x.categoria + '; ' + x.decisao + ']'; }).join('\n');
  return t ? '\n\n' + t : '';
}
function parametro(b, k, padrao) { var h = paraIdioma(b); var v = h && h.parametros ? h.parametros[k] : undefined; return v === undefined || v === '' || v === null ? padrao : v; }
function glossarioBase(b) { var h = paraIdioma(b); return h ? clone(h.glossario) : []; }

/* ───────── evolução pelo motor ───────── */
function locais() { return lerLS(LS_LOCAIS) || {}; }
function guardarLocal(h) { var l = locais(); l[h.id] = h; gravarLS(LS_LOCAIS, l); aceitar(h, 'local'); st.hab[h.id] = h; st.origem[h.id] = 'local'; gravarLS(LS_CACHE, { quando: new Date().toISOString(), hab: st.hab }); }
function idDe(b) { var h = Object.keys(st.hab).map(function (k) { return st.hab[k]; }).filter(function (x) { return x.idioma === b; })[0]; return h ? h.id : null; }
function novaVersao(id, mudancas, alterar, nivel) {
  var h = clone(st.hab[id]); if (!h) throw new Error('habilidade não encontrada: ' + id);
  alterar(h);
  h.versao = proxVer(h.versao, nivel); h.data = hoje();
  h.historico = [{ versao: h.versao, data: h.data, mudancas: mudancas }].concat(h.historico || []);
  var e = valida(h); if (e) throw new Error(e);
  guardarLocal(h); return h;
}
function registrarRegra(id, textoRegra) { return novaVersao(id, 'Regra incluída: ' + textoRegra, function (h) { h.regras = (h.regras || []).concat([{ texto: textoRegra, origem: 'registrada no motor em ' + dataBr(hoje()) }]); }); }
function registrarTermos(b, termos) {
  var id = idDe(b); if (!id) throw new Error('sem habilidade para o idioma ' + b);
  var n = 0;
  var h = novaVersao(id, 'Glossário base: termos definidos pela Editora incorporados', function (x) {
    var ex = {}; (x.glossarioBase || []).forEach(function (t, i) { ex[String(t.pt).toLowerCase()] = i; });
    termos.forEach(function (t) { var k = String(t.pt).toLowerCase(), i = ex[k]; if (i !== undefined) { if (x.glossarioBase[i].alvo !== t.alvo) { x.glossarioBase[i] = t; n++; } } else { (x.glossarioBase = x.glossarioBase || []).push(t); n++; } });
  });
  return { h: h, n: n };
}
function registrarVerificacao(id, v) { return novaVersao(id, 'Verificação incluída: ' + v.descricao, function (h) { h.verificacoes = (h.verificacoes || []).concat([v]); }); }
async function publicar(id) {
  var h = st.hab[id]; if (!h) throw new Error('habilidade não encontrada');
  if (!(window.GH && window.GH.token && window.GH.repo)) throw new Error('entre no ADM com acesso de gravação para publicar');
  var api = function (p) { return 'https://api.github.com/repos/' + window.GH.repo + '/contents/' + p; };
  var cab = { 'Authorization': 'token ' + window.GH.token, 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json' };
  async function put(p, obj, msg) {
    var at = await fetch(api(p) + '?ref=main&t=' + Date.now(), { headers: cab, cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : {}; });
    var b64 = btoa(unescape(encodeURIComponent(JSON.stringify(obj, null, 1) + '\n')));
    var r = await fetch(api(p), { method: 'PUT', headers: cab, body: JSON.stringify({ message: msg, content: b64, sha: at.sha || undefined, branch: 'main' }) });
    var j = await r.json().catch(function () { return {}; }); if (!r.ok) throw new Error(j.message || ('GitHub ' + r.status));
  }
  await put('editora/habilidades/' + id + '.json', h, 'Habilidade ' + id + ' ' + h.versao);
  var man = st.manifesto ? clone(st.manifesto) : { formato: 1, habilidades: [] };
  var m = man.habilidades.filter(function (x) { return x.id === id; })[0];
  if (!m) { m = { id: id, arquivo: 'habilidades/' + id + '.json' }; man.habilidades.push(m); }
  m.versao = h.versao; m.data = h.data; m.nome = h.nome; man.atualizado = hoje();
  await put('editora/habilidades/manifesto.json', man, 'Habilidades: manifesto com ' + id + ' ' + h.versao);
  st.manifesto = man; st.origem[id] = 'site';
  var l = locais(); delete l[id]; gravarLS(LS_LOCAIS, l);
  return h;
}
function exportar(id) { var h = st.hab[id]; var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(h, null, 1)], { type: 'application/json' })); a.download = id + '-' + h.versao + '.json'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
function importar(json) { var h = typeof json === 'string' ? JSON.parse(json) : json; var e = valida(h); if (e) throw new Error(e); var at = st.hab[h.id]; if (at && cmpVer(h.versao, at.versao) <= 0) throw new Error('a versão ' + h.versao + ' não é mais nova que a ' + at.versao + ' em uso'); guardarLocal(h); return h; }

/* ───────── interface (aba Tradução, ADM) ───────── */
var IDIOMAS = [['en', 'Inglês'], ['es', 'Espanhol'], ['fr', 'Francês']];
var css = '.hab-box{border:1px solid rgba(242,196,90,.45);border-radius:8px;padding:.7rem .8rem;margin:.6rem 0;display:grid;gap:.5rem}.hab-box h4{margin:0;color:#F2C45A;font-size:.92rem}.hab-box table{width:100%;border-collapse:collapse;font-size:.76rem}.hab-box td,.hab-box th{border-bottom:1px solid rgba(242,196,90,.18);padding:.3rem .35rem;text-align:left;vertical-align:top}.hab-box th{color:#F2C45A;font-weight:600}.hab-box .bt{font-size:.72rem;margin:.1rem .15rem .1rem 0}.hab-box small{color:rgba(247,242,232,.7)}.hab-box .alerta{color:#fca5a5}' +
  '#hab-modal{position:fixed;inset:0;z-index:99990;background:rgba(5,10,18,.82);display:none;align-items:stretch;justify-content:center;padding:2vh 2vw}#hab-modal.on{display:flex}#hab-caixa{background:#FAF5EC;color:#1F1712;width:100%;max-width:1100px;border-radius:14px;display:flex;flex-direction:column;overflow:hidden;font:15px/1.55 Lora,Georgia,serif}#hab-caixa header{display:flex;gap:1rem;align-items:center;justify-content:space-between;padding:1rem 1.4rem;background:#0E1A2B;color:#F4EEE3}#hab-caixa header h3{margin:0;font:600 1.1rem Cinzel,serif;color:#E2A93B}#hab-caixa header button{background:none;border:1px solid rgba(244,238,227,.3);color:#F4EEE3;border-radius:8px;padding:.35rem .7rem;cursor:pointer;font:inherit}#hab-corpo{overflow:auto;padding:1.2rem 1.4rem 2rem;flex:1}#hab-corpo h4{font:600 1rem Cinzel,serif;color:#7A2E1C;margin:1.4rem 0 .5rem}#hab-corpo table{width:100%;border-collapse:collapse;font-size:.88rem;margin:.4rem 0 1rem}#hab-corpo th,#hab-corpo td{border-bottom:1px solid rgba(31,23,18,.12);padding:.4rem .5rem;text-align:left;vertical-align:top}#hab-corpo th{background:#F3EADB;font:600 .8rem Inter,sans-serif}#hab-corpo .tag{display:inline-block;font:500 .72rem Inter,sans-serif;background:#0E1A2B;color:#F4EEE3;border-radius:999px;padding:.1rem .55rem;margin-right:.3rem}#hab-corpo ol li{margin:.5rem 0}';
function estilo() { if (document.getElementById('hab-css')) return; var s = document.createElement('style'); s.id = 'hab-css'; s.textContent = css; document.head.appendChild(s); }
function modal(titulo, html) {
  estilo();
  var m = document.getElementById('hab-modal');
  if (!m) { m = document.createElement('div'); m.id = 'hab-modal'; m.innerHTML = '<div id="hab-caixa"><header><h3></h3><span><button type="button" data-h="imp">Imprimir</button> <button type="button" data-h="x">Fechar ✕</button></span></header><div id="hab-corpo"></div></div>'; document.body.appendChild(m);
    m.querySelector('[data-h="x"]').addEventListener('click', function () { m.classList.remove('on'); });
    m.querySelector('[data-h="imp"]').addEventListener('click', function () { var w = window.open('', '_blank'); if (!w) return; w.document.write('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>' + esc(m.querySelector('h3').textContent) + '</title><style>body{font:14px/1.5 Georgia,serif;max-width:60em;margin:2em auto;color:#1F1712}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ccc;padding:.3em;text-align:left;vertical-align:top}h4{margin-top:1.6em}.tag{font-size:.8em;border:1px solid #999;border-radius:1em;padding:0 .5em;margin-right:.3em}</style></head><body><h3>' + esc(m.querySelector('h3').textContent) + '</h3>' + document.getElementById('hab-corpo').innerHTML + '</body></html>'); w.document.close(); w.focus(); w.print(); });
  }
  m.querySelector('h3').textContent = titulo; document.getElementById('hab-corpo').innerHTML = html; m.classList.add('on');
}
function verProcesso(b) {
  var h = paraIdioma(b); if (!h) return;
  var ferr = {}; h.ferramentas.forEach(function (f) { ferr[f.id] = f; });
  var html = '<p>' + esc(h.descricao) + '</p><p><span class="tag">' + esc(h.id) + ' ' + esc(h.versao) + '</span><span class="tag">processo comum ' + esc(h.base) + '</span><span class="tag">' + esc(dataBr(h.data)) + '</span>' + (h.variantes.length ? '<span class="tag">variantes: ' + esc(h.variantes.join(', ')) + '</span>' : '') + '</p>' +
    '<h4>Etapas do processo</h4><ol>' + h.etapas.map(function (e) { return '<li><b>' + esc(e.nome) + '</b> ' + (e.automatica ? '<span class="tag">executada pelo motor</span>' : '<span class="tag">com o responsável técnico</span>') + '<br>' + esc(e.objetivo) + '<br><small><b>Como:</b> ' + esc(e.como) + '</small><br><small><b>Concluída quando:</b> ' + esc(e.conclusao) + '</small><br><small><b>Ferramentas:</b> ' + esc((e.ferramentas || []).map(function (f) { return ferr[f] ? ferr[f].nome : f; }).join('; ')) + '</small></li>'; }).join('') + '</ol>' +
    '<h4>Regras</h4><table><tr><th>Regra</th><th>Origem</th></tr>' + h.regras.map(function (r) { return '<tr><td>' + esc(r.texto) + '</td><td><small>' + esc(r.origem) + '</small></td></tr>'; }).join('') + '</table>' +
    '<h4>Verificações automáticas próprias da habilidade</h4><table><tr><th>Verificação</th><th>Gravidade</th></tr>' + h.verificacoes.map(function (v) { return '<tr><td>' + esc(v.descricao) + '</td><td>' + esc(v.gravidade || '') + '</td></tr>'; }).join('') + '<tr><td>Aderência ao glossário (termo jurídico ou institucional traduzido fora do glossário)</td><td>media</td></tr></table>' +
    '<h4>Parâmetros</h4><table>' + Object.keys(h.parametros).map(function (k) { return '<tr><td>' + esc(k) + '</td><td>' + esc(JSON.stringify(h.parametros[k])) + '</td></tr>'; }).join('') + '</table>' +
    '<h4>Ferramentas</h4><table><tr><th>Ferramenta</th><th>O que faz</th></tr>' + h.ferramentas.map(function (f) { return '<tr><td>' + esc(f.nome) + '</td><td>' + esc(f.descricao) + '</td></tr>'; }).join('') + '</table>' +
    '<h4>Glossário base (' + h.glossario.length + ' termos)</h4><table><tr><th>Português</th><th>Idioma</th><th>Categoria</th><th>Decisão</th><th>Fonte</th></tr>' + h.glossario.map(function (t) { return '<tr><td>' + esc(t.pt) + '</td><td>' + esc(t.alvo) + '</td><td>' + esc(t.categoria) + '</td><td>' + esc(t.decisao) + '</td><td><small>' + esc(t.fonte) + '</small></td></tr>'; }).join('') + '</table>' +
    '<h4>Histórico de versões</h4><table>' + h.historico.map(function (x) { return '<tr><td>' + esc(x.versao) + '</td><td>' + esc(dataBr(x.data)) + '</td><td>' + esc(x.mudancas) + '</td></tr>'; }).join('') + '</table>';
  modal('Habilidade de tradução: ' + h.nome, html);
}
function renderPainel(box, ui) {
  if (!box) return; estilo();
  var linhas = IDIOMAS.map(function (x) {
    var h = paraIdioma(x[0]), id = idDe(x[0]);
    if (!h || !id) return '<tr><td>' + x[1] + '</td><td colspan="4" class="alerta">sem habilidade registrada</td></tr>';
    var o = st.origem[id], aviso = o === 'local' ? ' <small class="alerta">(versão deste navegador, ainda não publicada)</small>' : '';
    return '<tr><td><b>' + x[1] + '</b><br><small>' + esc(h.nome) + '</small></td><td>' + esc(h.versao) + aviso + '<br><small>' + esc(dataBr(h.data)) + '</small></td><td><small>' + h.etapas.length + ' etapas, ' + h.regras.length + ' regras, ' + (h.verificacoes.length + 1) + ' verificações, ' + h.glossario.length + ' termos</small></td><td>' +
      '<button class="bt" type="button" data-hv="' + x[0] + '">Ver processo</button>' +
      '<button class="bt" type="button" data-hr="' + id + '">Registrar regra</button>' +
      '<button class="bt" type="button" data-ht="' + x[0] + '">Levar o glossário da Editora</button>' +
      '<button class="bt" type="button" data-he="' + id + '">Exportar</button>' +
      (o === 'local' ? '<button class="bt pri" type="button" data-hp="' + id + '">Publicar para todos os ADM</button>' : '') + '</td></tr>';
  }).join('');
  var b = st.hab['traducao-base'];
  box.innerHTML = '<div class="hab-box"><h4>🧭 Habilidades de tradução do motor</h4><small>Cada tradução segue o processo registrado da Editora (glossário, tradução, verificação, revisão, auditoria independente, verificação em fonte primária e composição). O motor aplica a versão mais nova do site e as melhorias registradas aqui.</small>' +
    (st.erro ? '<small class="alerta">' + esc(st.erro) + '</small>' : '') +
    '<table><tr><th>Idioma</th><th>Versão</th><th>Conteúdo</th><th>Ações</th></tr>' + linhas +
    (b ? '<tr><td><b>Processo comum</b></td><td>' + esc(b.versao) + (st.origem[b.id] === 'local' ? ' <small class="alerta">(não publicada)</small>' : '') + '</td><td><small>herdado por todos os idiomas</small></td><td><button class="bt" type="button" data-hr="traducao-base">Registrar regra</button><button class="bt" type="button" data-he="traducao-base">Exportar</button>' + (st.origem[b.id] === 'local' ? '<button class="bt pri" type="button" data-hp="traducao-base">Publicar para todos os ADM</button>' : '') + '</td></tr>' : '') +
    '</table><div class="linha"><button class="bt" type="button" data-hu>🔄 Verificar atualizações</button> <label class="bt" style="cursor:pointer">📥 Importar habilidade (.json)<input type="file" accept="application/json,.json" data-hi hidden></label> <label style="font-size:.74rem"><input type="checkbox" data-hf' + (lerLS('icet_hab_fatos') ? ' checked' : '') + '> Verificar fatos em fonte primária na web durante a tradução (mais demorado)</label></div>' +
    '<small>Carregadas em ' + (st.carregado ? st.carregado.toLocaleString('pt-BR') : '…') + (st.manifesto ? '; manifesto do site de ' + esc(dataBr(st.manifesto.atualizado)) : '') + '.</small></div>';
  var msg = function (t, k) { if (ui && ui.msg) ui.msg(t, k); else alert(t); };
  box.querySelectorAll('[data-hv]').forEach(function (e) { e.addEventListener('click', function () { verProcesso(e.getAttribute('data-hv')); }); });
  box.querySelectorAll('[data-he]').forEach(function (e) { e.addEventListener('click', function () { exportar(e.getAttribute('data-he')); }); });
  box.querySelectorAll('[data-hr]').forEach(function (e) { e.addEventListener('click', function () {
    var t = prompt('Nova regra para "' + e.getAttribute('data-hr') + '" (uma frase; vale para as próximas traduções):'); if (!t || !t.trim()) return;
    try { var h = registrarRegra(e.getAttribute('data-hr'), t.trim()); msg('Regra registrada na versão ' + h.versao + '. Publique para valer para todos os ADM.', 'ok'); renderPainel(box, ui); } catch (er) { msg(er.message, 'err'); }
  }); });
  box.querySelectorAll('[data-ht]').forEach(function (e) { e.addEventListener('click', function () {
    var bb = e.getAttribute('data-ht'), cfgT = I() && I().obra ? ((I().obra().traducoes || {})[bb] || {}) : {}, termos = [];
    String(cfgT.glossario || '').split('\n').forEach(function (l) { var m = /^\s*(.+?)\s*(?:=|⇒|=>|->)\s*(.+?)\s*$/.exec(l); if (m) termos.push({ pt: m[1], alvo: m[2], categoria: m[1] === m[2] ? 'indigena' : 'juridico', decisao: m[1] === m[2] ? 'manter' : 'traduzir', fonte: 'definido pela Editora em ' + dataBr(hoje()) }); });
    if (!termos.length) { msg('O glossário da Editora neste idioma está vazio (campo no cartão do idioma).', 'err'); return; }
    try { var r = registrarTermos(bb, termos); msg(r.n ? r.n + ' termo(s) levados ao glossário base (versão ' + r.h.versao + '). Publique para valer para todos os ADM.' : 'Os termos já estavam no glossário base.', 'ok'); renderPainel(box, ui); } catch (er) { msg(er.message, 'err'); }
  }); });
  box.querySelectorAll('[data-hp]').forEach(function (e) { e.addEventListener('click', function () {
    e.disabled = true; publicar(e.getAttribute('data-hp')).then(function (h) { msg('Habilidade ' + h.id + ' ' + h.versao + ' publicada no site.', 'ok'); renderPainel(box, ui); }, function (er) { e.disabled = false; msg('Não publicada: ' + er.message, 'err'); });
  }); });
  var u = box.querySelector('[data-hu]'); u.addEventListener('click', function () { u.disabled = true; var antes = JSON.stringify(Object.keys(st.hab).map(function (k) { return k + st.hab[k].versao; })); carregar(true).then(function () { var depois = JSON.stringify(Object.keys(st.hab).map(function (k) { return k + st.hab[k].versao; })); msg(antes === depois ? 'As habilidades já estão na versão mais nova.' : 'Habilidades atualizadas.', 'ok'); renderPainel(box, ui); }); });
  box.querySelector('[data-hi]').addEventListener('change', function (ev) { var f = ev.target.files[0]; if (!f) return; f.text().then(function (t) { try { var h = importar(t); msg('Habilidade ' + h.id + ' ' + h.versao + ' importada. Publique para valer para todos os ADM.', 'ok'); renderPainel(box, ui); } catch (er) { msg('Habilidade não importada: ' + er.message, 'err'); } }); });
  box.querySelector('[data-hf]').addEventListener('change', function (ev) { gravarLS('icet_hab_fatos', ev.target.checked); });
}

window.HAB_TRAD = { carregar: carregar, paraIdioma: paraIdioma, rotulo: rotulo, texto: texto, verificar: verificar, definirGlossario: definirGlossario, parametro: parametro, glossarioBase: glossarioBase,
  verificarFatos: function () { return !!lerLS('icet_hab_fatos'); }, registrarRegra: registrarRegra, registrarTermos: registrarTermos, registrarVerificacao: registrarVerificacao, publicar: publicar, importar: importar, exportar: exportar, renderPainel: renderPainel, verProcesso: verProcesso, estado: st };
carregar(false).then(function () { if (window.__habPainel) window.__habPainel(); });
})();
