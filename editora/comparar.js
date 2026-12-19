/* Comparação entre versões de uma obra (motor editorial da Editora Cacique Enir Terena).
   Lê dois EPUB (a versão anterior e a atual), alinha os parágrafos pelo algoritmo de Myers e, nos parágrafos
   alterados, marca palavra a palavra o que saiu e o que entrou. Gera o relatório das mudanças, o rascunho
   da errata ("onde se lê / leia-se") e um resumo para o histórico de versões. */
(function () {
'use strict';
if (window.COMPARAR_ICET) return;
var BLOCOS = 'h1,h2,h3,h4,h5,h6,p,li,td,th,dt,dd,figcaption,caption,blockquote';
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

async function blocosDoEpub(blob) {
  var zip = await window.JSZip.loadAsync(blob);
  var cont = await zip.file('META-INF/container.xml').async('string');
  var opfPath = /full-path="([^"]+)"/.exec(cont)[1], base = opfPath.replace(/[^/]*$/, '');
  var opf = new DOMParser().parseFromString(await zip.file(opfPath).async('string'), 'application/xml');
  var itens = {}; Array.prototype.forEach.call(opf.getElementsByTagName('item'), function (i) { itens[i.getAttribute('id')] = i.getAttribute('href'); });
  var spine = Array.prototype.map.call(opf.getElementsByTagName('itemref'), function (r) { return itens[r.getAttribute('idref')]; });
  var out = [];
  for (var k = 0; k < spine.length; k++) {
    var f = zip.file(base + spine[k]); if (!f) continue;
    var d = new DOMParser().parseFromString(await f.async('string'), 'application/xhtml+xml');
    var body = d.getElementsByTagName('body')[0]; if (!body) continue;
    var tipo = body.getAttribute('epub:type') || '';
    if (/cover|halftitlepage|toc|index|copyright-page/.test(tipo) || /^(nav|sumario|indice)/.test(spine[k].replace(/^.*\//, ''))) continue;
    var secao = '';
    Array.prototype.forEach.call(body.querySelectorAll(BLOCOS), function (b) {
      if (b.querySelector(BLOCOS)) return;
      var t = b.textContent.replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim(); if (!t) return;
      var tag = b.tagName.toUpperCase();
      if (/^H[1-3]$/.test(tag)) {
        var rot = tag === 'H1' && b.parentNode ? b.parentNode.querySelector('.rotulo-cap') : null;
        var tt = Array.prototype.map.call(b.childNodes, function (c) { return c.textContent.replace(/\u00ad/g, '').trim(); }).filter(Boolean).join(' ');
        secao = ((rot ? rot.textContent.trim() + '. ' : '') + tt).slice(0, 140);
      }
      out.push({ t: t, secao: secao || spine[k].replace(/^.*\//, '').replace(/\.xhtml$/, ''), titulo: /^H\d$/.test(tag) });
    });
  }
  return out;
}

/* Myers O((N+M)D): devolve a sequência de operações ' ' (igual), '-' (só em a), '+' (só em b) */
function diff(a, b, igual) {
  var n = a.length, m = b.length, max = n + m, v = new Int32Array(2 * max + 2), hist = [], d, k, x, y;
  igual = igual || function (p, q) { return p === q; };
  outer: for (d = 0; d <= max; d++) {
    var off = Math.max(0, max - d - 1); hist.push({ o: off, v: v.slice(off, Math.min(v.length, max + d + 2)) }); // só a faixa usada no passo d
    for (k = -d; k <= d; k += 2) {
      if (k === -d || (k !== d && v[k - 1 + max] < v[k + 1 + max])) x = v[k + 1 + max]; else x = v[k - 1 + max] + 1;
      y = x - k;
      while (x < n && y < m && igual(a[x], b[y])) { x++; y++; }
      v[k + max] = x;
      if (x >= n && y >= m) break outer;
    }
  }
  var ops = []; x = n; y = m;
  for (var dd = hist.length - 1; dd >= 0 && (x > 0 || y > 0); dd--) {
    var hh = hist[dd], vv = function (i) { return hh.v[i - hh.o]; }; k = x - y;
    var pk = (k === -dd || (k !== dd && vv(k - 1 + max) < vv(k + 1 + max))) ? k + 1 : k - 1;
    var px = dd ? vv(pk + max) : 0, py = dd ? px - pk : 0;
    while (x > px && y > py) { ops.push([' ', x - 1, y - 1]); x--; y--; }
    if (dd > 0) { if (x === px) ops.push(['+', -1, y - 1]); else ops.push(['-', x - 1, -1]); }
    x = px; y = py;
  }
  return ops.reverse();
}

function palavras(a, b) {
  var wa = a.split(/(\s+)/), wb = b.split(/(\s+)/), ops = diff(wa, wb), html = '', del = '', ins = '';
  function fecha() { if (del) html += '<del>' + esc(del) + '</del>'; if (ins) html += '<ins>' + esc(ins) + '</ins>'; del = ins = ''; }
  ops.forEach(function (o) { if (o[0] === ' ') { fecha(); html += esc(wa[o[1]]); } else if (o[0] === '-') del += wa[o[1]]; else ins += wb[o[2]]; });
  fecha();
  // trechos para a errata: o que saiu e o que entrou, com um pouco de contexto
  var ondeLe = [], leiaSe = [], cur = null;
  ops.forEach(function (o, i) {
    if (o[0] === ' ') {
      // um espaço entre duas partes da mesma correção não separa a correção em duas
      var prox = ops[i + 1];
      if (cur && /^\s+$/.test(wa[o[1]]) && prox && prox[0] !== ' ') return;
      if (cur) { cur.fim = i; ondeLe.push(cur); cur = null; } return;
    }
    if (!cur) cur = { ini: i };
  });
  if (cur) { cur.fim = ops.length; ondeLe.push(cur); }
  var trechos = ondeLe.slice(0, 3).map(function (c) {
    var a0 = Math.max(0, c.ini - 6), a1 = Math.min(ops.length, c.fim + 6), le = '', ls = '';
    for (var i = a0; i < a1; i++) { var o = ops[i]; if (o[0] !== '+') le += wa[o[1]]; if (o[0] !== '-') ls += wb[o[2]]; }
    return { le: le.trim(), leia: ls.trim() };
  });
  return { html: html, trechos: trechos };
}

async function comparar(blobAnterior, blobAtual, rotulos) {
  rotulos = rotulos || {};
  var A = await blocosDoEpub(blobAnterior), B = await blocosDoEpub(blobAtual);
  var norm = function (s) { return s.t.toLowerCase(); };
  var ops = diff(A, B, function (p, q) { return norm(p) === norm(q); });
  // agrupa remoção seguida de inclusão como alteração quando os parágrafos são parecidos
  var mud = [], i = 0;
  function parecido(p, q) { var x = p.t.split(' '), y = q.t.split(' '), s = {}, c = 0; x.forEach(function (w) { s[w] = 1; }); y.forEach(function (w) { if (s[w]) c++; }); return c / Math.max(x.length, y.length) >= 0.5; }
  while (i < ops.length) {
    var o = ops[i];
    if (o[0] === ' ') { i++; continue; }
    var dels = [], ins = [];
    while (i < ops.length && ops[i][0] !== ' ') { (ops[i][0] === '-' ? dels : ins).push(ops[i]); i++; }
    while (dels.length && ins.length && parecido(A[dels[0][1]], B[ins[0][2]])) { var a = A[dels.shift()[1]], b = B[ins.shift()[2]]; mud.push({ tipo: 'alterado', secao: b.secao, a: a, b: b, w: palavras(a.t, b.t) }); }
    dels.forEach(function (d) { mud.push({ tipo: 'retirado', secao: A[d[1]].secao, a: A[d[1]] }); });
    ins.forEach(function (d) { mud.push({ tipo: 'incluido', secao: B[d[2]].secao, b: B[d[2]] }); });
  }
  var n = { alterado: 0, incluido: 0, retirado: 0 }; mud.forEach(function (m) { n[m.tipo]++; });
  var resumo = mud.length ? [n.alterado ? n.alterado + ' parágrafo' + (n.alterado > 1 ? 's' : '') + ' corrigido' + (n.alterado > 1 ? 's' : '') : '', n.incluido ? n.incluido + ' incluído' + (n.incluido > 1 ? 's' : '') : '', n.retirado ? n.retirado + ' retirado' + (n.retirado > 1 ? 's' : '') : ''].filter(Boolean).join(', ') : 'Sem mudanças no texto';
  var errata = [];
  mud.filter(function (m) { return m.tipo === 'alterado'; }).forEach(function (m) { m.w.trechos.forEach(function (t) { if (t.le !== t.leia) errata.push({ onde: m.secao, le: t.le, leia: t.leia }); }); });
  var css = 'body{font:15px/1.55 Georgia,serif;max-width:900px;margin:2rem auto;padding:0 1rem;color:#1b1b1b}h1{font-size:1.35rem}h2{font-size:1.05rem;border-bottom:2px solid #8a5a00;margin-top:1.6rem}h3{font-size:.95rem;margin:1.2rem 0 .3rem;color:#5b3a1a}del{background:#fbe0dc;color:#7a1d10}ins{background:#dff3df;text-decoration:none;color:#164d16}.m{border-left:3px solid #ccc;padding:.3rem .7rem;margin:.5rem 0}.retirado{border-color:#c0392b}.incluido{border-color:#2e8b57}.alterado{border-color:#b0702f}table{width:100%;border-collapse:collapse;font-size:.9rem}th,td{border:1px solid #ccc;padding:.35rem .5rem;vertical-align:top;text-align:left}th{background:#f6efe3}small{color:#666}';
  var porSec = {}; mud.forEach(function (m) { (porSec[m.secao] = porSec[m.secao] || []).push(m); });
  var html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Comparação de versões</title><style>' + css + '</style></head><body>' +
    '<h1>Comparação de versões</h1><p>' + esc(rotulos.titulo || '') + '<br><small>Versão anterior: ' + esc(rotulos.anterior || 'arquivo escolhido') + ' · Versão atual: ' + esc(rotulos.atual || 'edição gerada no motor') + '</small></p>' +
    '<p><b>Resumo:</b> ' + esc(resumo) + '.</p>' +
    (errata.length ? '<h2>Rascunho da errata</h2><table><tr><th style="width:22%">Onde</th><th>Onde se lê</th><th>Leia-se</th></tr>' + errata.map(function (e) { return '<tr><td>' + esc(e.onde) + '</td><td>' + esc(e.le) + '</td><td>' + esc(e.leia) + '</td></tr>'; }).join('') + '</table><p><small>Confira a localização (página) no PDF de cada versão antes de publicar a errata.</small></p>' : '') +
    '<h2>Mudanças por seção</h2>' + (mud.length ? Object.keys(porSec).map(function (s) {
      return '<h3>' + esc(s) + '</h3>' + porSec[s].map(function (m) {
        return '<div class="m ' + m.tipo + '"><small>' + { alterado: 'Alterado', incluido: 'Incluído', retirado: 'Retirado' }[m.tipo] + '</small><br>' + (m.tipo === 'alterado' ? m.w.html : m.tipo === 'incluido' ? '<ins>' + esc(m.b.t) + '</ins>' : '<del>' + esc(m.a.t) + '</del>') + '</div>';
      }).join('');
    }).join('') : '<p>Nenhuma mudança no texto.</p>') + '</body></html>';
  return { html: html, resumo: resumo, contagem: n, errata: errata, mudancas: mud.length };
}
window.COMPARAR_ICET = { comparar: comparar, blocosDoEpub: blocosDoEpub, diff: diff };
})();
