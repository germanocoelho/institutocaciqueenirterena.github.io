/* Recursos comuns dos leitores online da Editora Cacique Enir Terena:
   "Citar" (ABNT NBR 6023:2018, APA 7 e Chicago autor-data, com todos os autores, mais RIS e BibTeX),
   montado a partir das marcações de indexação do cabeçalho da página, e leitura sem internet
   (service worker da pasta editora/ com o livro guardado no aparelho). */
(function () {
'use strict';
var L = window.LEITOR_ICET || {};
var EN = /^en/i.test(document.documentElement.lang || '');
var TX = EN ? {
  citar: 'Cite', titulo: 'How to cite this book', copiar: 'Copy', copiado: 'Copied', ris: 'RIS file', bib: 'BibTeX file',
  abnt: 'ABNT (Brazilian standard NBR 6023)', apa: 'APA, 7th edition', chi: 'Chicago, author-date',
  off: 'Offline', offT: 'Read without internet', offTxt: 'Saves the whole book on this device so you can read it without a connection.',
  guardar: 'Save the book on this device', guardando: 'Saving page {n} of {t}', pronto: 'Book saved. It opens even without internet.', erro: 'Could not save everything. Try again with a stable connection.',
  apagar: 'Remove from this device', apagado: 'Removed.', semSuporte: 'This browser does not allow offline reading.', disp: 'Available at', aces: 'Accessed'
} : {
  citar: 'Citar', titulo: 'Como citar este livro', copiar: 'Copiar', copiado: 'Copiado', ris: 'Arquivo RIS', bib: 'Arquivo BibTeX',
  abnt: 'ABNT NBR 6023:2018', apa: 'APA, 7ª edição', chi: 'Chicago, autor-data',
  off: 'Sem internet', offT: 'Ler sem internet', offTxt: 'Guarda o livro inteiro neste aparelho para você ler sem conexão.',
  guardar: 'Guardar o livro neste aparelho', guardando: 'Guardando a página {n} de {t}', pronto: 'Livro guardado. Ele abre mesmo sem internet.', erro: 'Não foi possível guardar tudo. Tente de novo com uma conexão estável.',
  apagar: 'Retirar deste aparelho', apagado: 'Retirado.', semSuporte: 'Este navegador não permite a leitura sem internet.', disp: 'Disponível em', aces: 'Acesso em'
};
function $(s) { return document.querySelector(s); }
function contar(ev) { if (window.ICET_CONTAR) window.ICET_CONTAR(location.pathname + '#' + ev, ev, true); } // estatística sem dados pessoais (contagem.js)
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

/* ───── dados da obra (JSON-LD do cabeçalho) ───── */
function obra() {
  var j = null; Array.prototype.some.call(document.querySelectorAll('script[type="application/ld+json"]'), function (s) { try { var x = JSON.parse(s.textContent); if (x['@type'] === 'Book') { j = x; return true; } } catch (e) {} return false; });
  if (!j) return null;
  return { titulo: j.name || '', sub: j.alternativeHeadline || '', autores: (j.author || []).map(function (a) { return a.name; }), editora: (j.publisher || {}).name || '', ano: String(j.datePublished || '').slice(0, 4),
    url: j.url || location.href.split('#')[0], isbn: j.isbn || '', doi: /doi\.org\/(.+)$/.exec(j.sameAs || '') ? /doi\.org\/(.+)$/.exec(j.sameAs)[1] : '', lugar: ((j.locationCreated || {}).name || 'Campo Grande').split(',')[0], edicao: String(j.bookEdition || '').replace(/\D.*$/, '') };
}
var PART = /^(da|de|do|das|dos|e|di|du|del|van|von)$/i, SUF = /^(J[UÚ]NIOR|JR\.?|FILHO|FILHA|NETO|NETA|SOBRINHO)$/i;
function partes(n) { var w = n.trim().split(/\s+/); if (w.length < 2) return { s: w[0] || '', p: '' }; var s = w.pop(); if (SUF.test(s) && w.length > 1) s = w.pop() + ' ' + s; return { s: s, p: w.join(' ') }; }
function ini(p) { return p.split(/\s+/).filter(function (x) { return x && !PART.test(x); }).map(function (x) { return x.split('-').map(function (y) { return y.charAt(0).toUpperCase() + '.'; }).join('-'); }).join(' '); }
var MES_PT = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'], MES_EN = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
function citacoes(o) {
  var hoje = new Date(), ac = EN ? hoje.getDate() + ' ' + MES_EN[hoje.getMonth()] + ' ' + hoje.getFullYear() : hoje.getDate() + ' ' + MES_PT[hoje.getMonth()] + ' ' + hoje.getFullYear();
  var subM = !o.sub ? '' : EN ? o.sub : o.sub.charAt(0).toLowerCase() + o.sub.slice(1);
  var abnt = o.autores.map(function (a) { var q = partes(a); return q.s.toUpperCase() + (q.p ? ', ' + q.p : ''); }).join('; ') + '. <b>' + esc(o.titulo) + '</b>' + (o.sub ? ': ' + esc(subM) : '') + '.' + (o.edicao && o.edicao !== '1' ? ' ' + o.edicao + '. ed.' : '') + ' ' + esc(o.lugar) + ': ' + esc(o.editora) + ', ' + o.ano + '. E-book.' + (o.isbn ? ' ISBN ' + esc(o.isbn) + '.' : '') + (o.doi ? ' DOI: https://doi.org/' + esc(o.doi) + '.' : '') + ' ' + TX.disp + ': ' + esc(o.url) + '. ' + TX.aces + ': ' + ac + '.';
  var l = o.autores.map(function (a) { var q = partes(a); return q.s + (q.p ? ', ' + ini(q.p) : ''); });
  var apa = esc(l.length < 2 ? l[0] || '' : l.slice(0, -1).join(', ') + ', & ' + l[l.length - 1]) + ' (' + o.ano + '). <i>' + esc(o.titulo) + (o.sub ? ': ' + esc(o.sub) : '') + '</i>. ' + esc(o.editora) + '. ' + (o.doi ? 'https://doi.org/' + esc(o.doi) : esc(o.url));
  var c = o.autores.map(function (a, i) { var q = partes(a); return i ? a : q.s + (q.p ? ', ' + q.p : ''); });
  var chi = esc(c.length < 2 ? c[0] || '' : c.slice(0, -1).join(', ') + ', and ' + c[c.length - 1]) + '. ' + o.ano + '. <i>' + esc(o.titulo) + (o.sub ? ': ' + esc(o.sub) : '') + '</i>. ' + esc(o.lugar) + ': ' + esc(o.editora) + '. ' + (o.doi ? 'https://doi.org/' + esc(o.doi) : esc(o.url)) + '.';
  return [[TX.abnt, abnt], [TX.apa, apa], [TX.chi, chi]];
}
function ris(o) { return ['TY  - BOOK'].concat(o.autores.map(function (a) { var q = partes(a); return 'AU  - ' + q.s + ', ' + q.p; }), ['TI  - ' + o.titulo + (o.sub ? ': ' + o.sub : ''), 'PY  - ' + o.ano, 'CY  - ' + o.lugar, 'PB  - ' + o.editora, 'LA  - ' + (EN ? 'en' : 'pt-BR'), 'UR  - ' + o.url], o.isbn ? ['SN  - ' + o.isbn] : [], o.doi ? ['DO  - ' + o.doi] : [], ['ER  - ', '']).join('\r\n'); }
function bib(o) { var k = (partes(o.autores[0] || 'obra').s.normalize('NFD').replace(/[^A-Za-z]/g, '') || 'obra') + o.ano; return '@book{' + k + ',\n  author = {' + o.autores.map(function (a) { var q = partes(a); return '{' + q.s + '}, ' + q.p; }).join(' and ') + '},\n  title = {{' + o.titulo + '}},\n' + (o.sub ? '  subtitle = {' + o.sub + '},\n' : '') + '  year = {' + o.ano + '},\n  address = {' + o.lugar + '},\n  publisher = {' + o.editora + '},\n' + (o.isbn ? '  isbn = {' + o.isbn + '},\n' : '') + (o.doi ? '  doi = {' + o.doi + '},\n' : '') + '  url = {' + o.url + '}\n}\n'; }
function baixar(t, nome, tipo) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: tipo })); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }

/* ───── botões na barra e painel ───── */
var barra = $('.lt-barra'), painel = $('#lt-painel'); if (!barra || !painel) return;
function botao(id, rot, svg) { var b = document.createElement('button'); b.className = 'lt-bt'; b.id = id; b.type = 'button'; b.setAttribute('aria-label', rot); b.innerHTML = svg + '<span class="rotulo">' + esc(rot) + '</span>'; var ref = $('#lt-mini'); barra.insertBefore(b, ref || null); return b; }
function abrir(modo, titulo, html) {
  if (painel.classList.contains('on') && painel.dataset.modo === modo) { painel.classList.remove('on'); return null; }
  painel.dataset.modo = modo; $('#lt-painel-t').textContent = titulo; var bx = $('#lt-busca-box'); if (bx) bx.style.display = 'none';
  var r = $('#lt-res'); r.innerHTML = html; painel.classList.add('on'); return r;
}
var ESTILO = '.lt-cit{padding:8px 10px;font-size:.86rem;line-height:1.5}.lt-cit h5{margin:.9em 0 .3em;font-size:.78rem;text-transform:uppercase;letter-spacing:.04em;opacity:.75}.lt-cit .ref{user-select:text;overflow-wrap:anywhere;padding:8px;border:1px solid rgba(127,127,127,.3);border-radius:6px}.lt-cit button.b{display:inline-block;width:auto;margin:.4em .4em 0 0;padding:.35em .7em;border:1px solid rgba(127,127,127,.45);border-radius:6px;background:transparent;color:inherit;font:inherit;font-size:.8rem;cursor:pointer}.lt-cit progress{width:100%}';
var st = document.createElement('style'); st.textContent = ESTILO; document.head.appendChild(st);

botao('lt-citar', TX.citar, '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 7h4v4c0 3-2 5-4 6M15 7h4v4c0 3-2 5-4 6"/></svg>').addEventListener('click', function () {
  var o = obra(); if (!o) return; contar('citar');
  var cs = citacoes(o);
  var r = abrir('cit', TX.titulo, '<div class="lt-cit">' + cs.map(function (c, i) { return '<h5>' + esc(c[0]) + '</h5><div class="ref" id="lt-cit' + i + '">' + c[1] + '</div><button class="b" data-cp="' + i + '">' + TX.copiar + '</button>'; }).join('') +
    '<h5>' + (EN ? 'Reference managers' : 'Gerenciadores de referências') + '</h5><button class="b" data-dl="ris">' + TX.ris + '</button><button class="b" data-dl="bib">' + TX.bib + '</button></div>');
  if (!r) return;
  r.querySelectorAll('[data-cp]').forEach(function (b) { b.addEventListener('click', function () { var t = document.getElementById('lt-cit' + b.getAttribute('data-cp')).textContent; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { b.textContent = TX.copiado; setTimeout(function () { b.textContent = TX.copiar; }, 1500); }).catch(function () {}); }); });
  var slug = location.pathname.split('/').filter(Boolean).filter(function (x) { return x !== 'en' && x !== 'index.html'; }).pop() || 'livro';
  r.querySelector('[data-dl="ris"]').addEventListener('click', function () { baixar(ris(o), slug + '.ris', 'application/x-research-info-systems'); contar('baixar-ris'); });
  r.querySelector('[data-dl="bib"]').addEventListener('click', function () { baixar(bib(o), slug + '.bib', 'application/x-bibtex'); contar('baixar-bibtex'); });
});

/* ───── modo texto (leitura.html, gerado do EPUB) ───── */
var TEXTO_URL = new URL('leitura.html', location.href).href;
fetch(TEXTO_URL, { method: 'HEAD' }).then(function (r) {
  if (!r.ok) return;
  botao('lt-texto', EN ? 'Text' : 'Texto', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 10h16M4 14h12M4 18h9"/></svg>').addEventListener('click', function () { contar('modo-texto'); location.href = TEXTO_URL + '#pg-' + (L.atual || 1); });
  // link visível fora do leitor, para quem usa leitor de tela ou celular
  var capa = document.getElementById('livro3d');
  if (capa && !document.getElementById('lt-texto-link')) {
    var a = document.createElement('a'); a.id = 'lt-texto-link'; a.href = TEXTO_URL;
    a.textContent = EN ? 'Read as plain text (accessible, adjustable size)' : 'Ler em texto corrido (acessível, letra ajustável)';
    a.style.cssText = 'display:block;width:max-content;max-width:90%;margin:1.2em auto 0;font:15px/1.4 system-ui,sans-serif;color:inherit;text-decoration:underline;text-underline-offset:.2em';
    capa.parentNode.insertBefore(a, capa.nextSibling);
  }
}).catch(function () {});
// vindo do modo texto: abre o leitor de páginas na página que estava na tela
try {
  var volta = localStorage.getItem('icet_ir_pagina');
  if (volta && /leitura\.html/.test(document.referrer)) {
    localStorage.removeItem('icet_ir_pagina');
    setTimeout(function () { var c = document.getElementById('livro3d'); if (c) c.click(); setTimeout(function () { if (L.ir) L.ir(+volta); }, 900); }, 600);
  }
} catch (e) {}

/* ───── leitura sem internet ───── */
var SW = 'serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
var raiz = new URL(/\/en\/[^/]*$/.test(location.pathname) ? '../../' : '../', location.href).href; // pasta editora/
var CACHE = 'icet-livro-' + location.pathname.replace(/[^a-z0-9]+/gi, '-').replace(/-index-html-?$|-$/, '');
if (SW && 'serviceWorker' in navigator) { try { navigator.serviceWorker.register(raiz + 'sw.js', { scope: raiz }).catch(function () {}); } catch (e) {} }
function listaArquivos() {
  var l = [location.href.split('#')[0], new URL('livro.json', location.href).href, new URL('texto.json', location.href).href];
  for (var n = 1; n <= (L.paginas || 0); n++) { l.push(new URL(L.src(n), location.href).href, new URL(L.src(n, true), location.href).href); }
  document.querySelectorAll('link[rel=stylesheet][href],script[src],img[src]').forEach(function (e) { var u = e.href || e.src; if (u && u.indexOf(location.origin) === 0) l.push(u); });
  return l.filter(function (u, i, a) { return a.indexOf(u) === i; });
}
async function guardar(info, prog) {
  var c = await caches.open(CACHE), l = listaArquivos(), falhas = 0;
  try { // modo texto e as suas imagens
    var rt = await fetch(TEXTO_URL, { cache: 'no-cache' });
    if (rt.ok) { var h = await rt.text(); l.push(TEXTO_URL); (h.match(/src="(leitura-img\/[^"]+)"/g) || []).forEach(function (m) { l.push(new URL(m.slice(5, -1), TEXTO_URL).href); }); var css = /<link rel="stylesheet" href="([^"]+)"/.exec(h); if (css) l.push(new URL(css[1], TEXTO_URL).href); }
  } catch (e) {}
  for (var i = 0; i < l.length; i++) {
    if (i % 5 === 0) { info.textContent = TX.guardando.replace('{n}', Math.min(L.paginas, Math.ceil(i / 2))).replace('{t}', L.paginas); prog.value = i / l.length; }
    try { if (!(await c.match(l[i]))) { var r = await fetch(l[i], { cache: 'no-cache' }); if (r.ok) await c.put(l[i], r); else falhas++; } } catch (e) { falhas++; }
  }
  prog.value = 1; try { localStorage.setItem(CACHE, falhas ? '' : (L.ver || '1')); } catch (e) {}
  info.textContent = falhas ? TX.erro : TX.pronto; if (!falhas) contar('sem-internet');
}
botao('lt-off', TX.off, '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 10l5 5 5-5M5 20h14"/></svg>').addEventListener('click', function () {
  if (!('caches' in window)) { abrir('off', TX.offT, '<div class="lt-cit"><p>' + TX.semSuporte + '</p></div>'); return; }
  var salvo = false; try { salvo = localStorage.getItem(CACHE) === (L.ver || '1'); } catch (e) {}
  var r = abrir('off', TX.offT, '<div class="lt-cit"><p>' + TX.offTxt + '</p><p id="lt-off-info">' + (salvo ? TX.pronto : '') + '</p><progress id="lt-off-prog" max="1" value="' + (salvo ? 1 : 0) + '"></progress><br><button class="b" data-o="g">' + TX.guardar + '</button><button class="b" data-o="x">' + TX.apagar + '</button></div>');
  if (!r) return;
  r.querySelector('[data-o="g"]').addEventListener('click', function () { this.disabled = true; var b = this; guardar($('#lt-off-info'), $('#lt-off-prog')).then(function () { b.disabled = false; }); });
  r.querySelector('[data-o="x"]').addEventListener('click', function () { caches.delete(CACHE).then(function () { try { localStorage.removeItem(CACHE); } catch (e) {} $('#lt-off-info').textContent = TX.apagado; $('#lt-off-prog').value = 0; }); });
});
})();
