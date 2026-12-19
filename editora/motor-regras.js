/* ==========================================================================
   REGRAS DE REVISÃO do motor editorial da Editora Cacique Enir Terena (ICET)
   Módulo separado do motor_ebook.js: normalização das referências (NBR 6023),
   marcação de línguas (ISO 639-3), conferência de consistência do texto e
   auditoria de acessibilidade complementar (WCAG 2.1, EPUB Accessibility 1.1).
   O motor carrega este arquivo antes de si e entrega as funções auxiliares
   de que as regras precisam (criar elemento e ler texto).
   ========================================================================== */
window.MOTOR_REGRAS_ICET = function (h) {
'use strict';
var el = h.el, txt = h.txt;

/* NBR 6023:2018 (com as atualizações de 2025): correções de forma que não alteram o conteúdo da referência.
   Sinais < > nos endereços eletrônicos; responsabilidade em minúscula (org.), (coord.), (ed.); [S. l.] e [s. n.]
   com espaço; "p." e não "pp."; edição "2. ed."; data de acesso com mês abreviado; In, et al., [S. l.] e [s. n.]
   em itálico. Devolve o texto atualizado da referência. */
var MESES_ABNT = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
var MESES_EXT = { janeiro: 0, fevereiro: 1, marco: 2, 'março': 2, abril: 3, maio: 4, junho: 5, julho: 6, agosto: 7, setembro: 8, outubro: 9, novembro: 10, dezembro: 11 };
function normalizarRef6023(p, nbr) {
  function conta(k) { nbr.n[k] = (nbr.n[k] || 0) + 1; }
  var regras = [
    [/(Dispon[ií]vel em:\s*)<\s*([^<>\s]+)\s*>/gi, '$1$2', 'Sinais < > retirados dos endereços eletrônicos (NBR 6023:2018)'],
    [/\((Orgs?|Coords?|Eds?|Comps?|Trads?)\.\)/g, function (m, x) { return '(' + x.toLowerCase() + '.)'; }, 'Indicação de responsabilidade em minúscula: (org.), (coord.), (ed.) (NBR 6023:2018, 8.1.1.4)'],
    [/\[\s*S\.?\s*l\.?\s*\]/gi, '[S. l.]', 'Local não identificado grafado [S. l.] (NBR 6023:2018, 8.4.1.6)'],
    [/\[\s*s\.?\s*n\.?\s*\]/gi, '[s. n.]', 'Editora não identificada grafada [s. n.] (NBR 6023:2018, 8.5.1.3)'],
    [/\[\s*S\.?\s*l\.?\s*:\s*s\.?\s*n\.?\s*\]/gi, '[S. l.: s. n.]', 'Local e editora não identificados grafados [S. l.: s. n.] (NBR 6023:2018)'],
    [/\bpp\.\s*(?=\d)/g, 'p. ', 'Páginas indicadas com “p.” e não “pp.” (NBR 6023:2018, 8.9)'],
    [/\b(\d{1,2})\s*(?:ª|a\.?|º)\s*(?:ed\.|edi[çc][ãa]o)/gi, '$1. ed.', 'Edição grafada “2. ed.” (NBR 6023:2018, 8.3)'],
    [/(Acesso em:\s*)(\d{1,2})\s*(?:de\s+)?(janeiro|fevereiro|mar[çc]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s*(?:de\s+)?(\d{4})/gi, function (m, a, d, mes, ano) { return a + (+d) + ' ' + MESES_ABNT[MESES_EXT[mes.toLowerCase()]] + ' ' + ano; }, 'Data de acesso com o mês abreviado (NBR 6023:2018, anexo A)'],
    [/(Acesso em:\s*)(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/g, function (m, a, d, mm, ano) { return +mm >= 1 && +mm <= 12 ? a + (+d) + ' ' + MESES_ABNT[+mm - 1] + ' ' + ano : m; }, 'Data de acesso com o mês abreviado (NBR 6023:2018, anexo A)'],
    [/(Acesso em:\s*\d{1,2}\s+)(jan|fev|mar|abr|jun|jul|ago|set|out|nov|dez)(?=\s+\d{4})/gi, function (m, a, mes) { return a + mes.toLowerCase() + '.'; }, 'Data de acesso com o mês abreviado (NBR 6023:2018, anexo A)']
  ];
  var w = p.ownerDocument.createTreeWalker(p, NodeFilter.SHOW_TEXT, null), tn, nos = [];
  while ((tn = w.nextNode())) nos.push(tn);
  nos.forEach(function (tn) {
    var v = tn.nodeValue;
    regras.forEach(function (r) { var antes = v; v = v.replace(r[0], r[1]); if (v !== antes) conta(r[2]); });
    if (v !== tn.nodeValue) tn.nodeValue = v;
  });
  // itálico em In:, et al., [S. l.] e [s. n.] (NBR 6023:2018)
  var RX_IT = /(\bIn\b(?=:)|\bet al\.|\[S\. l\.(?=[\]:])|\bs\. n\.(?=\]))/g;
  var doc = p.ownerDocument;
  nos = []; w = doc.createTreeWalker(p, NodeFilter.SHOW_TEXT, null);
  while ((tn = w.nextNode())) if (!tn.parentNode.closest('em,i')) nos.push(tn);
  nos.forEach(function (tn) {
    if (!RX_IT.test(tn.nodeValue)) return; RX_IT.lastIndex = 0;
    var frag = doc.createDocumentFragment(), v = tn.nodeValue, ult = 0, m;
    while ((m = RX_IT.exec(v))) {
      if (m.index > ult) frag.appendChild(doc.createTextNode(v.slice(ult, m.index)));
      var txtIt = m[0].charAt(0) === '[' ? m[0].slice(1) : m[0];
      if (m[0].charAt(0) === '[') frag.appendChild(doc.createTextNode('['));
      var e = doc.createElement('em'); e.textContent = txtIt; frag.appendChild(e);
      ult = m.index + m[0].length; conta('“In”, “et al.”, [S. l.] e [s. n.] em itálico (NBR 6023:2018)');
    }
    frag.appendChild(doc.createTextNode(v.slice(ult)));
    tn.parentNode.replaceChild(frag, tn);
  });
  var t = txt(p);
  if (/\bet al\./.test(t.slice(0, Math.max(60, t.indexOf('.') + 1)))) nbr.etal++;
  if (/(Supremo Tribunal|Superior Tribunal|Tribunal (Regional|de Justi[çc]a|Superior))/i.test(t) && /(Relator|Rel\.|Recurso|Ac[óo]rd[ãa]o|Habeas|Mandado|A[çc][ãa]o Direta|RE\s|RMS|REsp|ADI|ADPF)/.test(t) && !/julgado em/i.test(t)) nbr.jur.push(t);
  return t;
}
/* Línguas indígenas e outras línguas no texto (WCAG 2.1, 3.1.2; EPUB 3): cada trecho recebe lang e xml:lang com o
   código ISO 639-3, para o leitor de tela trocar a pronúncia, a hifenização do português não cortar a palavra e a
   tradução automática não traduzir o trecho. Três fontes: marcação no manuscrito [[ter: texto]], a lista de termos
   da obra ("termo; código") e tabelas bilíngues cujo cabeçalho traz o nome das línguas. */
var LINGUAS_NOMES = { ter: 'Terena', kgk: 'Kaiowá', kbc: 'Kadiwéu', opy: 'Ofayé', gn: 'Guarani', 'pt-BR': 'português', pt: 'português', en: 'inglês', es: 'espanhol', fr: 'francês', la: 'latim' };
var LINGUA_POR_NOME = { terena: 'ter', kaiowa: 'kgk', 'kaiowá': 'kgk', kaiwa: 'kgk', 'kaiwá': 'kgk', kadiweu: 'kbc', 'kadiwéu': 'kbc', ofaye: 'opy', 'ofayé': 'opy', ofaie: 'opy', 'ofaié': 'opy', guarani: 'gn', portugues: 'pt-BR', 'português': 'pt-BR', ingles: 'en', 'inglês': 'en', english: 'en', espanhol: 'es', castelhano: 'es', 'español': 'es', frances: 'fr', 'francês': 'fr', latim: 'la' };
function marcarLinguas(livro, o) {
  var A = livro.A, doc = livro.doc, cont = {}, bil = 0, invalidos = {};
  var RX_COD = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
  function conta(l) { cont[l] = (cont[l] || 0) + 1; }
  function span(l, filhos) { var sp = el(doc, 'span', { lang: l, 'xml:lang': l }); filhos.forEach(function (f) { sp.appendChild(f); }); conta(l); return sp; }
  var BLOCOS = 'p,li,td,th,h1,h2,h3,h4,h5,h6,blockquote,figcaption,caption,dd,dt';
  livro.secoes.forEach(function (s) {
    // 1. marcação explícita no manuscrito: [[ter: texto]]
    s.cont.querySelectorAll(BLOCOS).forEach(function (b) {
      if (b.innerHTML.indexOf('[[') < 0 || b.querySelector('p,li,td,th,blockquote')) return;
      var h = b.innerHTML.replace(/\[\[\s*([A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*)\s*:\s*([\s\S]*?)\]\]/g, function (m, l, t) {
        l = l.toLowerCase(); if (!RX_COD.test(l)) { invalidos[l] = 1; return t; }
        conta(l); return '<span lang="' + l + '" xml:lang="' + l + '">' + t + '</span>';
      });
      if (h !== b.innerHTML) b.innerHTML = h;
    });
    // 3. tabelas bilíngues: cabeçalho com nomes de línguas, cada coluna marcada
    s.cont.querySelectorAll('table').forEach(function (tb) {
      var linhas = Array.prototype.slice.call(tb.querySelectorAll('tr')); if (linhas.length < 2) return;
      var cods = Array.prototype.map.call(linhas[0].children, function (c) { return LINGUA_POR_NOME[txt(c).trim().toLowerCase().replace(/[.:]$/, '')] || null; });
      if (cods.filter(Boolean).length < 2 || !cods.some(function (c) { return c && !/^pt/.test(c); })) return;
      linhas.slice(1).forEach(function (tr) { Array.prototype.forEach.call(tr.children, function (c, i) { if (cods[i] && !/^pt/.test(cods[i])) { c.setAttribute('lang', cods[i]); c.setAttribute('xml:lang', cods[i]); conta(cods[i]); } }); });
      tb.classList.add('bilingue'); bil++;
    });
  });
  // 2. termos da obra: "termo; código", um por linha
  var termos = String(o.termosLinguas || '').split(/\n+/).map(function (l) { var p = l.split(/\s*;\s*/); return { t: (p[0] || '').trim(), l: (p[1] || '').trim().toLowerCase() }; })
    .filter(function (x) { if (x.t && x.l && !RX_COD.test(x.l)) invalidos[x.l] = 1; return x.t.length >= 2 && RX_COD.test(x.l); })
    .sort(function (a, b) { return b.t.length - a.t.length; });
  if (termos.length) {
    var escRx = function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
    var rx = new RegExp('(^|[^\\p{L}\\p{N}])(' + termos.map(function (x) { return escRx(x.t); }).join('|') + ')(?=$|[^\\p{L}\\p{N}])', 'giu');
    var mapa = {}; termos.forEach(function (x) { mapa[x.t.toLowerCase()] = x.l; });
    livro.secoes.forEach(function (s) {
      if (/^(referencias|ficha|creditos)$/.test(s.tipo)) return;
      var w = doc.createTreeWalker(s.cont, NodeFilter.SHOW_TEXT, null), n, nos = [];
      while ((n = w.nextNode())) if (n.parentNode && !n.parentNode.closest('[lang],a,code,.ref,.referencias')) nos.push(n);
      nos.forEach(function (n) {
        var v = n.nodeValue; rx.lastIndex = 0; if (!rx.test(v)) return; rx.lastIndex = 0;
        var frag = doc.createDocumentFragment(), ult = 0, m;
        while ((m = rx.exec(v))) {
          var ini = m.index + m[1].length;
          if (ini > ult) frag.appendChild(doc.createTextNode(v.slice(ult, ini)));
          frag.appendChild(span(mapa[m[2].toLowerCase()], [doc.createTextNode(m[2])]));
          ult = ini + m[2].length;
        }
        frag.appendChild(doc.createTextNode(v.slice(ult)));
        n.parentNode.replaceChild(frag, n);
      });
    });
  }
  var sobras = [];
  livro.secoes.forEach(function (s) { var m = s.cont.textContent.match(/\[\[[^\]]{0,40}/g); if (m) sobras = sobras.concat(m.map(function (x) { return (s.titulo || '') + ': ' + x; })); });
  if (sobras.length) A.add('grave', 'Acessibilidade', sobras.length + ' marcação(ões) de língua não reconhecida(s), que ficariam visíveis no livro: ' + sobras.slice(0, 3).join('; ') + '.', { norma: 'ISO 639-3', sug: 'Use o formato [[ter: trecho]], com o código de língua, dois-pontos e o trecho, fechando com ]].' });
  var total = Object.keys(cont).reduce(function (a, k) { return a + cont[k]; }, 0);
  if (total) A.corr('Trechos em outras línguas marcados para leitores de tela, hifenização e tradução (WCAG 2.1, 3.1.2): ' + Object.keys(cont).map(function (k) { return (LINGUAS_NOMES[k] || k) + ' ' + cont[k]; }).join(', '), total);
  if (bil) A.corr('Tabelas bilíngues com cada coluna marcada na sua língua', bil);
  if (Object.keys(invalidos).length) A.add('aviso', 'Acessibilidade', 'Código de língua inválido: ' + Object.keys(invalidos).join(', ') + '.', { norma: 'ISO 639-3; BCP 47', sug: 'Use o código de três letras da ISO 639-3, por exemplo ter (Terena), kgk (Kaiowá), kbc (Kadiwéu), opy (Ofayé).' });
  livro.linguas = Object.keys(cont).filter(function (k) { return !/^pt/.test(k); });
}

/* Consistência do texto: grafias diferentes do mesmo nome próprio (acento, hífen ou espaço: Terena e Terêna,
   Guarani-Kaiowá e Guarani Kaiowá), palavras repetidas em sequência e datas impossíveis. Só aponta; não corrige,
   porque a forma certa depende do autor e, para nomes de povos e pessoas, da própria comunidade. */
function conferirConsistencia(livro) {
  var A = livro.A, formas = {}, repetidas = [], datas = [], minusc = {};
  function chave(f) { return f.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s\-‐]+/g, '').toLowerCase(); }
  var MESES = { janeiro: 31, fevereiro: 29, 'março': 31, marco: 31, abril: 30, maio: 31, junho: 30, julho: 31, agosto: 31, setembro: 30, outubro: 31, novembro: 30, dezembro: 31 };
  livro.secoes.forEach(function (s) {
    if (/^(referencias|indice|sumario|lista|ficha|creditos|colofao|rosto|capa|siglas)/.test(s.tipo)) return;
    s.cont.querySelectorAll('p,li,td,th,dd,blockquote,figcaption,caption').forEach(function (b) {
      if (b.querySelector('p,li') || b.closest('.ref,.referencias')) return;
      var t = txt(b);
      var notaOuLista = b.closest('.nota-lista,aside,.notas,dl,nav,.lista-siglas') || /^\s*\d+\.\s+[A-ZÀ-Ý]{2,}/.test(t);
      // para os nomes, ignora títulos de obras (itálico), citações e trechos em outra língua, que mantêm a grafia original
      var tw = b.ownerDocument.createTreeWalker(b, NodeFilter.SHOW_TEXT, null), tn, tNomes = '';
      while ((tn = tw.nextNode())) tNomes += tn.parentNode.closest('em,i,cite,q,blockquote,[lang]:not([lang^="pt"])') ? ' · ' : tn.nodeValue;
      // nomes próprios no meio da frase (uma palavra ou duas seguidas), com hífen ou espaço
      var rx = /(?:^|[^.!?:;“"(\s]\s+)((?:[A-ZÀ-Ý][a-zà-ÿ]{2,}(?:[\-‐][A-ZÀ-Ý][a-zà-ÿ]{2,})?)(?:\s[A-ZÀ-Ý][a-zà-ÿ]{2,})?)/g, m;
      while (!notaOuLista && (m = rx.exec(tNomes))) {
        var f = m[1], partes = f.split(' ');
        [f].concat(partes.length > 1 ? partes : []).forEach(function (x) {
          if (x.length < 4) return;
          var k = chave(x); (formas[k] = formas[k] || {})[x] = (formas[k][x] || 0) + 1;
        });
      }
      (t.match(/(^|[^\p{L}])[a-zà-ÿ]{3,}(?=[^\p{L}]|$)/gu) || []).forEach(function (w) { w = w.replace(/^[^\p{L}]/u, ''); minusc[w] = (minusc[w] || 0) + 1; });
      var r = /(^|[^\p{L}])(\p{L}{3,})\s+\2(?=[^\p{L}]|$)/giu, mr;
      while ((mr = r.exec(t)) && repetidas.length < 20) repetidas.push((s.titulo || '') + ': “… ' + t.slice(Math.max(0, mr.index - 20), mr.index + mr[0].length + 20).trim() + ' …”');
      var rd = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g, md;
      while ((md = rd.exec(t))) { var d = +md[1], mm = +md[2]; if (!mm || mm > 12 || !d || d > [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mm - 1]) datas.push(md[0]); }
      var re = /\b(\d{1,2})\s+de\s+(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/gi, me;
      while ((me = re.exec(t))) if (+me[1] < 1 || +me[1] > MESES[me[2].toLowerCase()]) datas.push(me[0]);
    });
  });
  // palavra comum que só aparece com maiúscula no início de título ("Para", "Sabias") não é nome próprio
  var variantes = Object.keys(formas).filter(function (k) { return Object.keys(formas[k]).length > 1 && !Object.keys(formas[k]).some(function (f) { return (minusc[f.toLowerCase()] || 0) >= 3; }); }).map(function (k) {
    var fs = Object.keys(formas[k]).sort(function (a, b) { return formas[k][b] - formas[k][a]; });
    return fs.map(function (f) { return '“' + f + '” (' + formas[k][f] + ')'; }).join(' × ');
  });
  if (variantes.length) A.add('aviso', 'Revisão', 'Nome próprio escrito de formas diferentes (acento, hífen ou espaço): ' + variantes.slice(0, 8).join('; ') + (variantes.length > 8 ? '; e mais ' + (variantes.length - 8) : '') + '.', { sug: 'Escolha uma grafia e use-a em toda a obra. Para nomes de povos, línguas e pessoas, siga a forma adotada pela comunidade ou pelo autor.' });
  if (repetidas.length) A.add('aviso', 'Revisão', repetidas.length + ' palavra(s) repetida(s) em sequência: ' + repetidas.slice(0, 4).join('; ') + '.', { sug: 'Retire a repetição, salvo quando for intencional.' });
  if (datas.length) A.add('aviso', 'Revisão', 'Data impossível no texto: ' + datas.slice(0, 5).join(', ') + '.', { sug: 'Confira o dia e o mês.' });
  livro.consistencia = { variantes: variantes.length, repetidas: repetidas.length, datas: datas.length, lista: variantes };
}

/* Auditoria de acessibilidade complementar (WCAG 2.1 AA, EPUB Accessibility 1.1, LBI art. 68): hierarquia de
   títulos, qualidade dos textos alternativos, listas simuladas com marcadores (convertidas em listas reais),
   textos de link sem sentido fora do contexto e tabelas usadas só para diagramação. */
function auditarAcessibilidade(livro) {
  var A = livro.A, doc = livro.doc, saltos = [], vazios = 0, altArq = 0, altLongo = 0, altRep = {}, listas = 0, itensLista = 0, linkGen = [], tabLayout = 0;
  var MARC = /^\s*([•◦▪▫●○■□►▸‣⁃✓✔\-–\*])\s+/;
  livro.secoes.forEach(function (s) {
    var ant = 0;
    s.cont.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach(function (h) {
      var n = +h.tagName.charAt(1);
      if (!txt(h).trim() && !h.querySelector('img')) { vazios++; h.remove(); return; }
      if (ant && n > ant + 1) saltos.push((s.titulo || '') + ': ' + txt(h).slice(0, 60));
      ant = n;
    });
    s.cont.querySelectorAll('img').forEach(function (im) {
      var a = (im.getAttribute('alt') || '').trim(); if (!a) return;
      if (/\.(jpe?g|png|gif|webp|bmp|tiff?|svg|emf|wmf)$/i.test(a) || /^(img|image|imagem|foto|figura|picture|pic|dsc|whatsapp)[\s_\-]*[\d_\-]*$/i.test(a)) altArq++;
      if (a.length > 250) altLongo++;
      altRep[a] = (altRep[a] || 0) + 1;
    });
    // listas simuladas: dois ou mais parágrafos seguidos que começam com o mesmo marcador viram uma lista real
    var ps = Array.prototype.slice.call(s.cont.querySelectorAll('p'));
    for (var i = 0; i < ps.length; i++) {
      var m = MARC.exec(txt(ps[i])); if (!m || ps[i].closest('li,table,blockquote,aside')) continue;
      var grupo = [ps[i]], j = i + 1;
      while (j < ps.length && ps[j] === grupo[grupo.length - 1].nextElementSibling) { var m2 = MARC.exec(txt(ps[j])); if (!m2 || m2[1] !== m[1]) break; grupo.push(ps[j]); j++; }
      if (grupo.length >= 2) {
        var ul = el(doc, 'ul'); grupo[0].parentNode.insertBefore(ul, grupo[0]);
        grupo.forEach(function (p) {
          var li = el(doc, 'li'); while (p.firstChild) li.appendChild(p.firstChild);
          var w = doc.createTreeWalker(li, NodeFilter.SHOW_TEXT, null), t;
          while ((t = w.nextNode())) { if (!t.nodeValue.trim()) continue; t.nodeValue = t.nodeValue.replace(MARC, ''); break; }
          ul.appendChild(li); p.remove();
        });
        listas++; itensLista += grupo.length; i = j - 1;
      }
    }
    s.cont.querySelectorAll('a[href]').forEach(function (a) {
      if (/^(clique aqui|aqui|neste link|este link|link|saiba mais|leia mais|acesse|veja aqui|click here|here|more)\.?$/i.test(txt(a).trim())) linkGen.push((s.titulo || '') + ': “' + txt(a).trim() + '”');
    });
    s.cont.querySelectorAll('table').forEach(function (tb) {
      var linhas = tb.querySelectorAll('tr');
      var umaCol = Array.prototype.every.call(linhas, function (tr) { return tr.children.length <= 1; });
      if (linhas.length && umaCol && !tb.querySelector('caption')) tabLayout++;
    });
  });
  if (vazios) A.corr('Títulos vazios removidos da estrutura de navegação (WCAG 1.3.1)', vazios);
  if (listas) A.corr('Parágrafos com marcadores convertidos em listas reais, lidas como lista pelos leitores de tela (WCAG 1.3.1)', listas);
  if (saltos.length) A.add('aviso', 'Acessibilidade', saltos.length + ' título(s) pulam nível na hierarquia (por exemplo, de seção primária direto para terciária): ' + saltos.slice(0, 4).join('; ') + (saltos.length > 4 ? '…' : '') + '.', { norma: 'WCAG 2.1 (1.3.1 e 2.4.6); NBR 6024', sug: 'No Word, use os estilos de título em sequência (Título 1, Título 2, Título 3), sem saltar níveis.' });
  if (altArq) A.add('grave', 'Acessibilidade', altArq + ' imagem(ns) com texto alternativo que é só o nome do arquivo ou um rótulo genérico.', { norma: 'Lei 13.146/2015 (LBI), art. 68; WCAG 2.1 (1.1.1)', sug: 'Substitua por uma frase que diga o que a imagem mostra e por que ela está ali.' });
  if (altLongo) A.add('aviso', 'Acessibilidade', altLongo + ' imagem(ns) com texto alternativo acima de 250 caracteres.', { norma: 'WCAG 2.1 (1.1.1); DIAGRAM Center, Image Description Guidelines', sug: 'Deixe no texto alternativo uma frase curta e leve a descrição detalhada para o corpo do texto ou para a legenda.' });
  var rep = Object.keys(altRep).filter(function (k) { return altRep[k] >= 3; });
  if (rep.length) A.add('aviso', 'Acessibilidade', 'Texto alternativo repetido em várias imagens diferentes: ' + rep.slice(0, 3).map(function (k) { return '“' + k.slice(0, 50) + '” (' + altRep[k] + ' vezes)'; }).join('; ') + '.', { norma: 'WCAG 2.1 (1.1.1)', sug: 'Cada imagem deve ter a sua própria descrição.' });
  if (linkGen.length) A.add('aviso', 'Acessibilidade', linkGen.length + ' link(s) com texto que não faz sentido fora do contexto: ' + linkGen.slice(0, 4).join('; ') + '.', { norma: 'WCAG 2.1 (2.4.4)', sug: 'Use como texto do link o nome do destino (por exemplo, “Convenção 169 da OIT”), não “clique aqui”.' });
  if (tabLayout) A.add('aviso', 'Acessibilidade', tabLayout + ' tabela(s) de uma só coluna, sem título, provavelmente usadas só para diagramação.', { norma: 'WCAG 2.1 (1.3.1)', sug: 'Transforme em parágrafos ou em caixa de destaque; tabela só para dados.' });
  livro.a11y = { saltos: saltos.length, listas: listas, itensLista: itensLista, altArq: altArq, altLongo: altLongo, linkGen: linkGen.length, tabLayout: tabLayout };
}

return { normalizarRef6023: normalizarRef6023, marcarLinguas: marcarLinguas, conferirConsistencia: conferirConsistencia, auditarAcessibilidade: auditarAcessibilidade, LINGUAS_NOMES: LINGUAS_NOMES };
};
