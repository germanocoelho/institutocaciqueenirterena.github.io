/* "Ouvir" no modo texto (leitura.html): leitura em voz alta com a voz do aparelho, frase a frase, com destaque
   da frase lida e rolagem acompanhando. Trechos marcados com outra língua (lang) usam a voz dessa língua
   quando o aparelho tem uma; para as línguas indígenas, que não têm voz sintética, a leitura segue com a voz
   do texto principal. Começa no parágrafo que está na tela; durante a leitura, tocar num parágrafo faz a
   leitura recomeçar dali. */
(function () {
'use strict';
var S = window.speechSynthesis, barra = document.querySelector('.barra'), texto = document.getElementById('texto');
if (!barra || !texto) return;
var EN = /^en/i.test(document.documentElement.lang);
var TX = EN ? { ouvir: 'Listen', pausar: 'Pause', continuar: 'Resume', parar: 'Stop', vel: 'Reading speed', sem: 'This browser cannot read aloud.' }
            : { ouvir: 'Ouvir', pausar: 'Pausar', continuar: 'Continuar', parar: 'Parar', vel: 'Velocidade da leitura', sem: 'Este navegador não lê em voz alta.' };
var grupo = document.createElement('span'); grupo.setAttribute('role', 'group'); grupo.setAttribute('aria-label', TX.ouvir);
grupo.innerHTML = '<button type="button" id="ov-play">' + TX.ouvir + '</button> <button type="button" id="ov-parar" hidden>' + TX.parar + '</button> ' +
  '<select id="ov-vel" aria-label="' + TX.vel + '" style="font:inherit;color:inherit;background:transparent;border:1px solid rgba(127,127,127,.45);border-radius:6px;padding:.3em"><option value="0.8">0,8×</option><option value="1" selected>1×</option><option value="1.2">1,2×</option><option value="1.5">1,5×</option></select>';
barra.appendChild(grupo);
var bPlay = document.getElementById('ov-play'), bParar = document.getElementById('ov-parar'), sVel = document.getElementById('ov-vel');
if (!S || !window.SpeechSynthesisUtterance) { bPlay.disabled = true; bPlay.title = TX.sem; sVel.hidden = true; return; }
try { var v0 = localStorage.getItem('icet_ouvir_vel'); if (v0) sVel.value = v0; } catch (e) {}
sVel.addEventListener('change', function () { try { localStorage.setItem('icet_ouvir_vel', sVel.value); } catch (e) {} });

var st = document.createElement('style');
st.textContent = '::highlight(ouvindo){background:#f3d9a4;color:#1c140c}html[data-tema="escuro"] ::highlight(ouvindo){background:#6b4a1c;color:#fff}.ov-bloco{outline:2px solid rgba(162,103,43,.55);outline-offset:4px;border-radius:2px}';
document.head.appendChild(st);
var temHL = !!(window.CSS && CSS.highlights && window.Highlight);

var SEL = 'h1,h2,h3,h4,h5,h6,p,li,dt,dd,td,th,figcaption,caption,blockquote';
function blocos() {
  return Array.prototype.filter.call(texto.querySelectorAll(SEL), function (b) {
    return !b.querySelector(SEL) && !b.closest('nav,aside,.notas,[role="doc-footnote"],[role="doc-endnotes"],.pg') && /\S/.test(b.textContent);
  });
}
function vozPara(lang) {
  var vs = S.getVoices(), l = (lang || '').toLowerCase(), base = l.split('-')[0];
  return vs.filter(function (v) { return v.lang.toLowerCase() === l; })[0] || vs.filter(function (v) { return v.lang.toLowerCase().split('-')[0] === base; })[0] || null;
}
var LP = document.documentElement.lang || 'pt-BR';
/* texto do bloco em trechos contínuos de mesma língua, com o mapa de posições para montar o destaque */
function trechos(b) {
  var w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return n.parentNode.closest('a.noteref,.chamada,.chamadas,sup,.pg') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } }), n, runs = [];
  while ((n = w.nextNode())) {
    var el = n.parentNode.closest('[lang]'), lang = el && b.contains(el) ? el.getAttribute('lang') : LP;
    var ult = runs[runs.length - 1];
    if (!ult || ult.lang !== lang) runs.push(ult = { lang: lang, nos: [], txt: '' });
    ult.nos.push({ n: n, ini: ult.txt.length }); ult.txt += n.nodeValue;
    if (n.parentNode.closest('.indicativo,.s-num,.rotulo-cap')) ult.txt += ' '; // número da seção separado do título na fala
  }
  return runs;
}
function frases(run) {
  var t = run.txt, out = [];
  if (window.Intl && Intl.Segmenter) {
    var seg = new Intl.Segmenter(run.lang.split('-')[0] === 'en' ? 'en' : 'pt', { granularity: 'sentence' });
    for (var s of seg.segment(t)) if (/\S/.test(s.segment)) out.push({ ini: s.index, fim: s.index + s.segment.length });
  } else {
    var rx = /[^.!?…]+[.!?…]*\s*/g, m; while ((m = rx.exec(t))) if (/\S/.test(m[0])) out.push({ ini: m.index, fim: m.index + m[0].length });
  }
  return out;
}
function faixa(run, ini, fim) {
  var r = document.createRange(), a = null, z = null;
  run.nos.forEach(function (x) { var L = x.n.nodeValue.length; if (!a && ini < x.ini + L) a = [x.n, Math.max(0, ini - x.ini)]; if (fim > x.ini && fim <= x.ini + L) z = [x.n, fim - x.ini]; });
  if (!a) return null; if (!z) { var u = run.nos[run.nos.length - 1]; z = [u.n, u.n.nodeValue.length]; }
  r.setStart(a[0], a[1]); r.setEnd(z[0], z[1]); return r;
}

var fila = [], pos = 0, ativo = false, pausado = false, blocoAtual = null;
function montarFila(desde) {
  fila = []; var bs = blocos(), i0 = Math.max(0, bs.indexOf(desde));
  bs.slice(i0).forEach(function (b) { trechos(b).forEach(function (run) { frases(run).forEach(function (f) { fila.push({ b: b, run: run, ini: f.ini, fim: f.fim }); }); }); });
}
function visivel() {
  var bs = blocos(), topo = (barra.getBoundingClientRect().bottom || 0) + 10;
  for (var i = 0; i < bs.length; i++) { var r = bs[i].getBoundingClientRect(); if (r.bottom > topo) return bs[i]; }
  return bs[0];
}
function marcar(item) {
  if (blocoAtual !== item.b) { if (blocoAtual) blocoAtual.classList.remove('ov-bloco'); blocoAtual = item.b; if (!temHL) blocoAtual.classList.add('ov-bloco'); }
  var rg = faixa(item.run, item.ini, item.fim);
  if (temHL && rg) CSS.highlights.set('ouvindo', new Highlight(rg));
  var alvo = rg ? rg.getBoundingClientRect() : item.b.getBoundingClientRect(), topo = barra.getBoundingClientRect().bottom;
  if (alvo.top < topo + 20 || alvo.bottom > innerHeight - 40) window.scrollBy({ top: alvo.top - topo - innerHeight * 0.3, behavior: 'smooth' });
}
function limpar() { if (temHL) CSS.highlights.delete('ouvindo'); if (blocoAtual) blocoAtual.classList.remove('ov-bloco'); blocoAtual = null; }
function falar() {
  if (!ativo || pausado) return;
  if (pos >= fila.length) { parar(); return; }
  var item = fila[pos], u = new SpeechSynthesisUtterance(item.run.txt.slice(item.ini, item.fim));
  var v = vozPara(item.run.lang) || vozPara(LP);
  u.lang = v ? v.lang : LP; if (v) u.voice = v;
  u.rate = +sVel.value || 1;
  u.onend = function () { if (ativo && !pausado) { pos++; falar(); } };
  u.onerror = function (e) { if (e.error !== 'interrupted' && e.error !== 'canceled') { pos++; falar(); } };
  marcar(item); S.speak(u);
}
function iniciar(desde) {
  if (!ativo && window.ICET_CONTAR) window.ICET_CONTAR(location.pathname + '#ouvir', 'ouvir', true);
  S.cancel(); montarFila(desde || visivel()); pos = 0; ativo = true; pausado = false;
  bPlay.textContent = TX.pausar; bParar.hidden = false; falar();
}
function parar() { ativo = false; pausado = false; S.cancel(); limpar(); bPlay.textContent = TX.ouvir; bParar.hidden = true; }
bPlay.addEventListener('click', function () {
  if (!ativo) return iniciar();
  if (!pausado) { pausado = true; S.cancel(); bPlay.textContent = TX.continuar; }
  else { pausado = false; bPlay.textContent = TX.pausar; falar(); }
});
bParar.addEventListener('click', parar);
texto.addEventListener('click', function (e) {
  if (!ativo || e.target.closest('a')) return;
  var b = e.target.closest(SEL); if (b && blocos().indexOf(b) >= 0) iniciar(b);
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ativo) parar(); });
window.addEventListener('pagehide', function () { S.cancel(); });
if (S.getVoices().length === 0 && 'onvoiceschanged' in S) S.onvoiceschanged = function () {};
window.OUVIR_ICET = { iniciar: iniciar, parar: parar, fila: function () { return fila; }, pos: function () { return pos; } };
})();
