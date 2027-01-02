/* ==========================================================================
   MOTOR EDITORIAL DIGITAL — Editora Cacique Enir Terena (ICET)
   Recebe o manuscrito (.docx, .odt, .md, .txt, .html) e produz, de forma
   automática, um livro digital EPUB 3 no padrão da Editora, com:
   - elementos pré-textuais, textuais e pós-textuais (ABNT NBR 6029);
   - sumário (NBR 6027), numeração progressiva (NBR 6024), citações e notas
     (NBR 10520), referências (NBR 6023) e índice remissivo (NBR 6034);
   - ficha catalográfica (CIP), ISBN, conselho editorial e logomarcas;
   - acessibilidade (Lei 13.146/2015, art. 68; EPUB Accessibility 1.1);
   - auditoria severa com relatório e correções automáticas registradas.
   Tudo roda no navegador do ADM; nada do manuscrito sai da máquina, exceto
   os trechos enviados ao serviço quando a revisão automaticamente está ligada.
   ========================================================================== */
(function () {
'use strict';
if (window.EBOOK_ICET) return;

var BASE = (function () {
  var s = document.currentScript && document.currentScript.src;
  return s ? s.replace(/[^\/?#]*([?#].*)?$/, '') : 'editora/';
})();
var VERSAO = '1.1', BUILD = '20261207';
/* caixa-preta: grava a última etapa da produção; se o navegador derrubar a página (falta de memória),
   o motor mostra, ao reabrir, onde a produção parou */
function marco(txt) { try { var m = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB em uso (limite ' + Math.round(performance.memory.jsHeapSizeLimit / 1048576) + ' MB)' : ''; localStorage.setItem('icet_motor_marco', JSON.stringify({ t: new Date().toLocaleString('pt-BR'), txt: txt, mem: m, build: BUILD })); } catch (e) {} }
function marcoFim() { try { localStorage.removeItem('icet_motor_marco'); } catch (e) {} }
function marcoLer() { try { return JSON.parse(localStorage.getItem('icet_motor_marco') || 'null'); } catch (e) { return null; } }
var LS_OBRA = 'icet_ebook_obra', LS_CFG = 'icet_editora_cfg';
var XHTML_NS = 'http://www.w3.org/1999/xhtml';

/* ───────────────────────── utilidades ───────────────────────── */
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function semAcento(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function N(s) { return semAcento(s).toUpperCase().replace(/[\s ]+/g, ' ').replace(/[\s.:;,]+$/, '').trim(); }
function slug(s) { return semAcento(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'livro'; }
function txt(el) { return ((el && el.textContent) || '').replace(/[\s ]+/g, ' ').trim(); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function pad(n, k) { n = String(n); while (n.length < (k || 2)) n = '0' + n; return n; }
function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
}
function mesclar(a, b) {
  if (!b || typeof b !== 'object') return a;
  Object.keys(b).forEach(function (k) {
    if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) mesclar(a[k], b[k]);
    else a[k] = b[k];
  });
  return a;
}
function carregarScript(src) {
  return new Promise(function (ok, erro) {
    var s = document.createElement('script'); s.src = src; s.onload = ok;
    s.onerror = function () { erro(new Error('Falha ao carregar ' + src)); };
    document.head.appendChild(s);
  });
}
var _libs = null;
function libs() {
  if (!_libs) _libs = Promise.all([
    window.JSZip ? 0 : carregarScript(BASE + 'lib/jszip.min.js'),
    window.mammoth ? 0 : carregarScript(BASE + 'lib/mammoth.browser.min.js')
  ]).catch(function (e) { _libs = null; throw e; });
  return _libs;
}
function bufParaB64(buf) {
  var u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), s = '', CH = 0x8000;
  for (var i = 0; i < u.length; i += CH) s += String.fromCharCode.apply(null, u.subarray(i, i + CH));
  return btoa(s);
}
function b64ParaBytes(b) { var s = atob(b), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
function dataUrlParaBytes(d) {
  var m = /^data:([^;,]+)?((?:;[^;,]+)*?)(;base64)?,([\s\S]*)$/.exec(d || '');
  if (!m) return null;
  var mime = (m[1] || 'application/octet-stream').toLowerCase();
  var bytes = m[3] ? b64ParaBytes(m[4].replace(/\s+/g, '')) : new TextEncoder().encode(decodeURIComponent(m[4]));
  return { mime: mime, bytes: bytes };
}
function bytesParaDataUrl(bytes, mime) { return 'data:' + mime + ';base64,' + bufParaB64(bytes); }
function hashBytes(u) { var h = 2166136261 >>> 0; for (var i = 0; i < u.length; i += Math.max(1, (u.length / 4096) | 0)) { h ^= u[i]; h = Math.imul(h, 16777619) >>> 0; } return h.toString(16) + '-' + u.length; }
var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function romano(n) { var v = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1], r = ['M', 'CM', 'D', 'CD', 'C', 'XC', 'L', 'XL', 'X', 'IX', 'V', 'IV', 'I'], s = ''; for (var i = 0; i < v.length; i++) while (n >= v[i]) { s += r[i]; n -= v[i]; } return s; }
function deRomano(s) { var m = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }, t = 0; s = String(s).toUpperCase(); for (var i = 0; i < s.length; i++) { var a = m[s[i]], b = m[s[i + 1]] || 0; if (!a) return NaN; t += a < b ? -a : a; } return t; }
function numeroDe(s) { return /^\d+$/.test(s) ? +s : deRomano(s); }
var LETRA = '[A-Za-zÀ-ÖØ-öø-ÿĀ-žẀ-ỿ]';

/* ───────────────────────── configuração da editora ───────────────────────── */
var CFG_PADRAO = {
  versao: 1,
  editora: {
    nome: 'Editora Cacique Enir Terena', mantenedora: 'Instituto Cacique Enir Terena (ICET)',
    cidade: 'Campo Grande', uf: 'MS', endereco: '', email: '', site: 'https://institutocaciqueenirterena.com.br',
    politica: 'Selo editorial de autoria indígena. Autores não indígenas só participam de uma publicação se ao menos um dos autores for indígena. O Instituto arca com os custos de registro de direitos autorais e de ISBN.'
  },
  regras: { exigeAutorIndigena: true },
  conselho: [],
  equipe: { editor: '', revisao: '', projetoGrafico: 'Editora Cacique Enir Terena', capa: '', diagramacao: 'Editora Cacique Enir Terena', bibliotecario: '', crb: '' },
  logos: [
    { id: 'icet', sigla: 'ICET', nome: 'Instituto Cacique Enir Terena', papel: 'Realização', arquivo: 'logos/icet.jpg', fundo: '#ffffff', autorizado: true },
    { id: 'cmddi', sigla: 'CMDDI', nome: 'Conselho Municipal dos Direitos e Defesa dos Povos Indígenas de Campo Grande', papel: 'Apoio institucional', arquivo: 'logos/cmddi.jpg', fundo: '#000000', autorizado: false },
    { id: 'focams', sigla: 'FOCAMS', nome: 'Fórum dos Caciques de Mato Grosso do Sul', papel: 'Apoio institucional', arquivo: 'logos/focams.jpg', fundo: '#ffffff', autorizado: false },
    { id: 'ifms', sigla: 'IFMS', nome: 'Instituto Federal de Educação, Ciência e Tecnologia de Mato Grosso do Sul', papel: 'Parceria', arquivo: '', fundo: '#ffffff', autorizado: false },
    { id: 'mpms', sigla: 'MPMS', nome: 'Ministério Público do Estado de Mato Grosso do Sul', papel: 'Parceria', arquivo: '', fundo: '#ffffff', autorizado: false }
  ]
};
var cfg = clone(CFG_PADRAO);
var _logoCache = {};

function cfgCarregar() {
  return fetch(BASE + 'config.json?t=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
    .then(function (rem) {
      cfg = mesclar(clone(CFG_PADRAO), rem || {});
      if (rem && Array.isArray(rem.logos)) cfg.logos = rem.logos;
      if (rem && Array.isArray(rem.conselho)) cfg.conselho = rem.conselho;
      try {
        var loc = JSON.parse(localStorage.getItem(LS_CFG) || 'null');
        if (loc && loc._t && (!rem || !rem._t || loc._t > rem._t)) { cfg = mesclar(cfg, loc); if (Array.isArray(loc.logos)) cfg.logos = loc.logos; if (Array.isArray(loc.conselho)) cfg.conselho = loc.conselho; }
      } catch (e) {}
      return cfg;
    });
}
function cfgGuardarLocal() {
  cfg._t = Date.now();
  var c = clone(cfg); (c.logos || []).forEach(function (l) { delete l._dataUrl; });
  try { localStorage.setItem(LS_CFG, JSON.stringify(c)); } catch (e) {}
}
function ghOk() { return !!(window.GH && window.GH.token && window.GH.repo); }
function ghPut(caminho, b64, msg) {
  var api = 'https://api.github.com/repos/' + window.GH.repo + '/contents/' + caminho;
  var h = { 'Authorization': 'token ' + window.GH.token, 'Content-Type': 'application/json', 'Accept': 'application/vnd.github+json' };
  return fetch(api + '?ref=main', { headers: h, cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (at) { return fetch(api, { method: 'PUT', headers: h, body: JSON.stringify({ message: msg, content: b64, sha: at.sha || undefined }) }); })
    .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.message || ('HTTP ' + r.status)); return j; }); });
}
function cfgSalvarNuvem() {
  cfgGuardarLocal();
  var c = clone(cfg); (c.logos || []).forEach(function (l) { delete l._dataUrl; });
  if (!ghOk()) return Promise.reject(new Error('ADM sem acesso de gravação (entre com a senha do ADM).'));
  return ghPut('editora/config.json', btoa(unescape(encodeURIComponent(JSON.stringify(c, null, 2)))), 'Editora: configuração editorial atualizada');
}
function logoDados(l) {
  if (!l) return Promise.resolve(null);
  if (l._dataUrl) { var d = dataUrlParaBytes(l._dataUrl); return Promise.resolve(d ? { bytes: d.bytes, mime: d.mime, url: l._dataUrl } : null); }
  if (!l.arquivo) return Promise.resolve(null);
  var k = l.arquivo;
  if (_logoCache[k]) return Promise.resolve(_logoCache[k]);
  return fetch(BASE + l.arquivo + '?t=' + (cfg._t || 1)).then(function (r) { if (!r.ok) throw 0; return r.blob(); })
    .then(function (b) { return b.arrayBuffer().then(function (ab) { var u = new Uint8Array(ab), mime = b.type || (/\.png$/i.test(k) ? 'image/png' : 'image/jpeg'); var o = { bytes: u, mime: mime, url: bytesParaDataUrl(u, mime) }; _logoCache[k] = o; return o; }); })
    .catch(function () { return null; });
}

/* ───────────────────────── dados da obra ───────────────────────── */
var OBRA_PADRAO = {
  titulo: '', subtitulo: '', autores: '', organizadores: '', editores: '', edicao: '1', ano: String(new Date().getFullYear()),
  local: '', isbn: '', isbnImpresso: '', isbnHtml: '', exemplares: [], cdd: '', cdu: '', cutter: '', assuntos: '', palavrasChave: '', serie: '', serieVolume: '', serieIssn: '', serieCoord: '',
  sinopse: '', notaPrograma: '', notasRevisao: '', logosObra: [], traducoes: {}, marcaEditora: { rosto: 'auto', falsaRosto: '', creditos: '', colofao: 'auto', capa: 'auto', capaAutores: '', capaPosicao: 'auto', html: 'auto' }, licenca: 'todos', direitosTexto: '', capaGerada: false, correcoes: { tabelas: {}, refsNovas: [], refsEdit: {}, citIgnorar: {}, textos: [] }, termosIndice: '', termosLinguas: '', ctDeclaracao: false, ctTexto: '', dedicatoria: '', epigrafe: '',
  numeracao: 'auto', estiloCitacao: 'norma', emitirComPendencias: false, preparacaoSemIsbn: false, ocultarResponsavelFicha: false, semTravessao: true, revisaoAuto: true, indice: true, listas: 'auto', capaPropria: ''
};
var obra = clone(OBRA_PADRAO);
var _origemSug = {};
/* ISBN já atribuídos pela Agência Brasileira do ISBN (CBL) às obras da Editora. Ao abrir ou gerar
   uma obra com o mesmo título, o motor preenche o número e deixa de emitir a versão "ISBN em registro". */
var ISBN_REGISTRADOS = [
  { titulo: 'Brasil Indígena Integrado', isbn: '978-65-970714-0-1', registro: '2026-12-02', agencia: 'Câmara Brasileira do Livro (CBL)', codigo: 'DECISBN-26120310852',
    /* DOI da 1ª edição, registrado no Zenodo (CERN) em 02/01/2027. */
    doi: '10.5281/zenodo.25885700',
    declaracao: 'https://institutocaciqueenirterena.com.br/docs/consultorias/focams-programa-integrado/declaracao-isbn-brasil-indigena-integrado.pdf',
    editores: ['Maria Auxiliadora Bezerra', 'Lisio Lili', 'Aguinaldo Arruda Areco'],
    /* ficha catalográfica oficial da CBL: o texto é reproduzido sem alteração em todas as versões em português da 1ª edição */
    cip: { numero: '26-423567.0', cdd: '323.4', data: '2026-12-06', bibliotecaria: 'Eliete Marques da Silva', crb: 'CRB-8/9380', arquivo: 'docs/consultorias/focams-programa-integrado/ficha-catalografica-cbl-brasil-indigena-integrado.pdf', original: 'docs/consultorias/focams-programa-integrado/ficha-catalografica-cbl-brasil-indigena-integrado-original.pdf',
      titulo: 'Brasil indígena Integrado [livro eletrônico] : políticas públicas para os povos indígenas, 2027 a 2030: saúde, educação, propriedade intelectual e proteção dos conhecimentos tradicionais, inovação e empreendedorismo, produção sustentável e governança dos recursos naturais / Germano Coelho Ramos Rocha-Silva...[et al.]. -- 1. ed. -- Campo Grande, MS : Editora Cacique Enir Terena, 2026.',
      formato: 'ePub',
      notas: ['Outros autores: Cristina Ramos da Silva Ribeiro, Oswaldo Ribeiro da Silva, Delso Silva Neves, Alexandre Meira de Vasconcelos, Guilherme Maier de Barros.', 'Bibliografia.', 'ISBN 978-65-970714-0-1'],
      assuntos: ['Conhecimentos tradicionais', 'Educação indígena', 'Meio ambiente', 'Mineração - Aspectos ambientais', 'Mineração - Aspectos sociais', 'Propriedade intelectual', 'Recursos naturais', 'Territorialidade'],
      secundarias: 'I. Rocha-Silva, Germano Coelho Ramos. II. Ribeiro, Cristina Ramos da Silva. III. Silva, Oswaldo Ribeiro da. IV. Neves, Delso Silva. V. Vasconcelos, Alexandre Meira de. VI. Barros, Guilherme Maier de.',
      indice: '1. Brasil : Povos indígenas : Direitos civis e políticos 323.4' } },
  { titulo: 'Autodeterminação Cultural', isbn: '978-65-970714-1-8', registro: '', agencia: 'Câmara Brasileira do Livro (CBL)', codigo: '',
    /* DOI da 1ª edição em português, reservado no Zenodo (CERN) em 01/01/2027; passa a resolver quando o depósito for publicado. */
    doi: '10.5281/zenodo.25870593',
    /* correções de fato já feitas na edição publicada no site: reaplicadas aos projetos arquivados, sem alterar o manuscrito.
       OMPI: 3ª sessão do Comitê de Peritos, Genebra, novembro de 1996 (o manuscrito traz 1997). */
    correcoes: [{ de: 'acompanhou em 1997, como observador credenciado pela ABPI, sessões do Comitê de Patentes da OMPI', para: 'participou como observador, pela ABPI, da 3ª sessão do Comitê de Peritos sobre o Tratado de Direito de Patentes da OMPI, em Genebra, em novembro de 1996 (PLT/CE/III/6)' },
      /* revisão de 01/01/2027 (fontes, leis, dados e grafia), igual à edição publicada no site e ao EPUB depositado no Zenodo */
      { de: "Seus ancestrais, pertencentes ao tronco linguístico Arawak e ao grupo étnico denominado Guaná, ou Txane, estabeleceram-se ali em aldeias articuladas antes de empreenderem a migração que os traria ao Pantanal e ao sul do atual", para: "Seus ancestrais, pertencentes ao tronco linguístico Arawak e ao grupo étnico denominado Guaná, ou Txané, estabeleceram-se ali em aldeias articuladas antes de empreenderem a migração que os traria ao Pantanal e ao sul do atual" },
      { de: "Quando o Serviço de Proteção ao Índio-", para: "Quando o Serviço de Proteção aos Índios-" },
      { de: "Chane, Guaná e a Família Arawak", para: "Chané, Guaná e a Família Arawak" },
      { de: "Os Chane e os Guaná, povos aparentados que permaneceram no Chaco boliviano, paraguaio e argentino, compartilham a mesma matriz linguística e cultural.", para: "Os Chané e os Guaná, povos aparentados que permaneceram no Chaco boliviano, paraguaio e argentino, compartilham a mesma matriz linguística e cultural." },
      { de: "A relação entre os Guaná e os Mbaya-Guaikuru era peculiar, pois os Guaikuru, guerreiros cavaleiros, protegiam as aldeias Guaná em troca de alimentos e produtos agrícolas.", para: "A relação entre os Guaná e os Mbayá-Guaikuru era peculiar, pois os Guaikuru, guerreiros cavaleiros, protegiam as aldeias Guaná em troca de alimentos e produtos agrícolas." },
      { de: "Os descendentes dos Mbaya-Guaikuru são hoje conhecidos como Kadiweu, povo com Terra Indígena reconhecida em Mato Grosso do Sul.", para: "Os descendentes dos Mbayá-Guaikuru são hoje conhecidos como Kadiwéu, povo com Terra Indígena reconhecida em Mato Grosso do Sul." },
      { de: "Os Terena, os Kadiweu, os Kinikinau e os Laiana escolheram o lado do Brasil, por uma combinação de cálculo estratégico, lealdades históricas e pressão das autoridades militares.", para: "Os Terena, os Kadiwéu, os Kinikinau e os Laiana escolheram o lado do Brasil, por uma combinação de cálculo estratégico, lealdades históricas e pressão das autoridades militares." },
      { de: "O Serviço de Proteção ao Índio (SPI), criado em 1910 e extinto em 1967 após graves denúncias de corrupção e violência, foi o principal agente do processo de confinamento Terena.", para: "O Serviço de Proteção aos Índios (SPI), criado em 1910 e extinto em 1967 após graves denúncias de corrupção e violência, foi o principal agente do processo de confinamento Terena." },
      { de: "Os Guaná/Txane no Chaco:", para: "Os Guaná/Txané no Chaco:" },
      { de: "Os Guaná, também chamados Txane ou Chané, constituem um dos ramos meridionais da grande dispersão Arawak.", para: "Os Guaná, também chamados Txané ou Chané, constituem um dos ramos meridionais da grande dispersão Arawak." },
      { de: "No Chaco, os Guaná/Txane organizavam-se em aldeias relativamente permanentes às margens dos rios, com roças coletivas de milho, mandioca, feijão e algodão.", para: "No Chaco, os Guaná/Txané organizavam-se em aldeias relativamente permanentes às margens dos rios, com roças coletivas de milho, mandioca, feijão e algodão." },
      { de: "Entre os séculos XVII e XVIII, um conjunto de pressões tornou a permanência no Chaco cada vez mais difícil para os Guaná/Txane.", para: "Entre os séculos XVII e XVIII, um conjunto de pressões tornou a permanência no Chaco cada vez mais difícil para os Guaná/Txané." },
      { de: "López usou-a nos jornais de trincheira, como o Cabichu’i (1867-1868), para mobilização", para: "López usou-a nos jornais de trincheira, como o Cabichuí (1867-1868), para mobilização" },
      { de: "Txane/Tenoe (nós/nossa língua);", para: "Txané/Tenoe (nós/nossa língua);" },
      { de: "o Chaco paraguaio, onde viviam remanescentes Guaná/Chane, e o Pantanal mato-grossense, onde os Terena e os Kadiweu já estavam estabelecidos há gerações.", para: "o Chaco paraguaio, onde viviam remanescentes Guaná/Chané, e o Pantanal mato-grossense, onde os Terena e os Kadiwéu já estavam estabelecidos há gerações." },
      { de: "O guarani era a língua do comando, das ordens militares e dos jornais de guerra, como o Cabichu’i (1867-1868), que sustentavam a moral das tropas;", para: "O guarani era a língua do comando, das ordens militares e dos jornais de guerra, como o Cabichuí (1867-1868), que sustentavam a moral das tropas;" },
      { de: "NBR 6023:2018 e NBR 10520:2002.", para: "NBR 6023:2025 e NBR 10520:2023." },
      { de: "suas séries publicadas pelo Museo Etnográfico Andrés Barbero são a fonte primária insubstituível sobre a estrutura social dos Guaná/Txane, a aliança Guaná-Guaikuru e o impacto da expansão Guarani sobre os povos Arawak do Chaco.", para: "suas séries publicadas pelo Museo Etnográfico Andrés Barbero são a fonte primária insubstituível sobre a estrutura social dos Guaná/Txané, a aliança Guaná-Guaikuru e o impacto da expansão Guarani sobre os povos Arawak do Chaco." },
      { de: "sua obra cobre em detalhe a organização social, a cerâmica, as práticas agrícolas e a aliança histórica com os Kadiweu (descendentes dos Mbaya/Guaikuru).", para: "sua obra cobre em detalhe a organização social, a cerâmica, as práticas agrícolas e a aliança histórica com os Kadiwéu (descendentes dos Mbayá/Guaikuru)." },
      { de: "Em Campo Grande, esse processo organizativo ganhou expressão formal com a fundação da Associação Indígena Kaguatéca, criada por Marta Guarani, sobrinha do mártir Guarani-Nhandeva Marçal de Souza, assassinado em 1983.", para: "Em Campo Grande, esse processo organizativo ganhou expressão formal com a fundação da Associação Indígena Kaguatéca, criada por Marta Guarani, sobrinha do mártir Guarani-Ñandeva Marçal de Souza, assassinado em 1983." },
      { de: "Guarani-Nhandeva, natural do", para: "Guarani-Ñandeva, natural do" },
      { de: "Assassinato de Marçal de Souza Tupa-Y (Guarani-Nhandeva)", para: "Assassinato de Marçal de Souza Tupa-Y (Guarani-Ñandeva)" },
      { de: "9.279/1996, que o local de produção seja notoriamente conhecido pela produção do bem.", para: "9.279/1996, que o local de produção se tenha tornado conhecido pela produção do bem." },
      { de: "Em 2018, Carvalho produziu a primeira investigação sistemática dos efeitos linguísticos do contato entre povos Arawak e Guaicuru no Chaco, confirmando a complexidade histórica das interações entre os grupos meridionais e explicando, ao mesmo tempo, por que o vocabulário Terena hoje disponível carrega camadas substanciais de empréstimo chaquenho que precisam ser identificadas e descontadas antes de qualquer comparação lexical direta com o Yanesha’.", para: "Em 2018, Carvalho produziu a primeira investigação sistemática dos efeitos linguísticos do contato entre povos Arawak e Guaikuru no Chaco, confirmando a complexidade histórica das interações entre os grupos meridionais e explicando, ao mesmo tempo, por que o vocabulário Terena hoje disponível carrega camadas substanciais de empréstimo chaquenho que precisam ser identificadas e descontadas antes de qualquer comparação lexical direta com o Yanesha’." },
      { de: "e guaicurus do lado Terena (Carvalho, 2018), e fica como tarefa para pesquisa futura.", para: "e guaikurus do lado Terena (Carvalho, 2018), e fica como tarefa para pesquisa futura." },
      { de: "Os achados identificaram pelo menos três grandes dispersões que moldaram a diversidade sul-americana, sinais de continuidade genética local em várias regiões, e mais de um milhão de variantes genéticas novas, com padrões de seleção ligados a imunidade, metabolismo e adaptação a ambientes diversos (Castro E Silva et al., 2026).", para: "Os achados identificaram pelo menos três grandes dispersões que moldaram a diversidade sul-americana, sinais de continuidade genética local em várias regiões, e mais de um milhão de variantes genéticas novas, com padrões de seleção ligados a imunidade, metabolismo e adaptação a ambientes diversos (Castro e Silva et al., 2026)." },
      { de: "construção de um corpus comparativo de vocabulário básico com controle explícito contra empréstimo, separando itens herdados de itens adquiridos por contato com o quechua, do lado Yanesha’, e com o guaicuru, do lado Terena;", para: "construção de um corpus comparativo de vocabulário básico com controle explícito contra empréstimo, separando itens herdados de itens adquiridos por contato com o quechua, do lado Yanesha’, e com o guaikuru, do lado Terena;" },
      { de: "O processo durou mais de dez anos e demonstra que o sistema jurídico brasileiro é capaz de reconhecer a especificidade dos saberes e territórios indígenas dentro do marco da", para: "O pedido, depositado em 2016, foi concedido quatro anos depois e demonstra que o sistema jurídico brasileiro é capaz de reconhecer a especificidade dos saberes e territórios indígenas dentro do marco da" },
      { de: "Na Bolívia, comunidades Chane do Chaco, parentes históricos dos Terena, participam de cooperativas de artesanato étnico que acessam mercados de comércio justo na Europa, demonstrando que a herança Arawak documentada no Capítulo 6 desta obra tem dimensão continental e valor econômico comprovável além das fronteiras nacionais.", para: "Na Bolívia, comunidades Chané do Chaco, parentes históricos dos Terena, participam de cooperativas de artesanato étnico que acessam mercados de comércio justo na Europa, demonstrando que a herança Arawak documentada no Capítulo 6 desta obra tem dimensão continental e valor econômico comprovável além das fronteiras nacionais." },
      { de: "Em dezembro de 2020, o INPI instituiu o Manual de Indicações Geográficas, em vigor desde fevereiro de 2021, instrumento normativo de caráter administrativo que consolida os critérios e procedimentos para o reconhecimento das IGs no Brasil, e que será analisado em detalhe nas seções seguintes.", para: "Em dezembro de 2020, o INPI instituiu o Manual de Indicações Geográficas, em vigor desde fevereiro de 2021, que consolida os critérios e procedimentos para o reconhecimento das IGs no Brasil; a edição vigente foi atualizada em 3 de fevereiro de 2026." },
      { de: "A marca coletiva está prevista nos artigos 147 a 150 da LPI e é definida como aquela usada para identificar produtos ou serviços provindos de membros de uma determinada entidade.", para: "A marca coletiva está prevista nos artigos 123, III, e 147 a 154 da LPI e é definida como aquela usada para identificar produtos ou serviços provindos de membros de uma determinada entidade." },
      { de: "A marca de certificação, prevista nos artigos 148 a 150 da LPI, é aquela que atesta a conformidade de um produto ou serviço com determinadas normas ou especificações técnicas.", para: "A marca de certificação, prevista nos artigos 123, II, e 148 da LPI, é aquela que atesta a conformidade de um produto ou serviço com determinadas normas ou especificações técnicas." },
      { de: "22.1 do Acordo TRIPS, reproduzido pelo art. 178 da LPI.", para: "22.1 do Acordo TRIPS; a LPI a divide em duas espécies (arts. 176 a 178)." },
      { de: "4/2022, com suas alterações, e pelo Manual de Indicações Geográficas (INPI, 2021), que substituíram a antiga Resolução INPI n. 75/2000 e a Instrução Normativa n. 25/2013.", para: "4/2022, alterada pela Portaria Normativa INPI/PR n. 50/2026, em vigor desde 3 de fevereiro de 2026, e pelo Manual de Indicações Geográficas, atualizado na mesma data. A Portaria n. 4/2022 revogou a Instrução Normativa n. 95/2018 e a Portaria n. 415/2020, que havia instituído a primeira edição do Manual (INPI, 2021)." },
      { de: "requerimento ao INPI, assinado por entidade representativa dos produtores;", para: "pedido eletrônico que se refira a um nome geográfico, apresentado por associação, sindicato ou outra entidade que possa atuar como substituta processual;" },
      { de: "instrumento de comprovação da representatividade do requerente em relação à coletividade de produtores;", para: "caderno de especificações técnicas, com o nome geográfico, a descrição do produto, a delimitação da área, as qualidades ou características que se devam ao meio geográfico e o processo de obtenção, o mecanismo de controle, as condições e proibições de uso do nome e as sanções;" },
      { de: "regulamento de uso, com a delimitação da área geográfica, a descrição do produto, as condições de produção e a indicação dos fatores naturais e humanos que conferem qualidades ao produto;", para: "comprovação da legitimidade do requerente, com estatuto registrado, atas e lista de presença que identifique os produtores;" },
      { de: "caderno de especificações técnicas do produto, com os métodos e processos de elaboração autorizados;", para: "documentos que comprovem a influência do meio geográfico, incluídos os fatores naturais e humanos, nas qualidades ou características do produto;" },
      { de: "comprovação de notoriedade da denominação geográfica em associação ao produto; (f) comprovação de que o produto possui qualidades atribuíveis ao meio geográfico.", para: "instrumento oficial que delimite a área geográfica, com a fundamentação da delimitação; e (f) representação gráfica ou figurativa, se houver (Portaria INPI/PR n. 4/2022, arts. 14 e 16). Comprovar que o nome se tornou conhecido é exigência própria da Indicação de Procedência." },
      { de: "O pedido deve trazer instrumento oficial que delimite a área geográfica, apoiado em estudo técnico (Portaria INPI/PR n.", para: "O pedido deve trazer instrumento oficial que delimite a área geográfica, com a fundamentação da delimitação (Portaria INPI/PR n." },
      { de: "Seu art. 3, inciso II, estabelece que é objetivo da PNPCT a promoção dos saberes, práticas e tecnologias gerados e transmitidos pelas comunidades tradicionais, obrigação que se materializa, no caso Terena, no suporte estatal ao processo de registro da marca", para: "Seu anexo, art. 3.º, inciso XV, fixa como objetivo da PNPCT reconhecer, proteger e promover os direitos desses povos e comunidades sobre seus conhecimentos, práticas e usos tradicionais, obrigação que se materializa, no caso Terena, no suporte estatal ao processo de registro da marca" },
      { de: "9.985/2000, que institui o Sistema Nacional de Unidades de Conservação, estabelece, em seus arts. 22 e 42, a participação de comunidades tradicionais na gestão de áreas protegidas e o reconhecimento de seus saberes ambientais.", para: "9.985/2000, que institui o Sistema Nacional de Unidades de Conservação, tem entre seus objetivos respeitar e valorizar o conhecimento e a cultura das populações tradicionais (art. 4.º, XIII) e assegura a participação das populações locais na criação, na implantação e na gestão das unidades (art. 5.º, III)." },
      { de: "O SNUC garante que o acesso a esses elementos não pode ser simplesmente bloqueado por legislação ambiental, devendo ser regulado em parceria com a comunidade.", para: "Lidas em conjunto, essas normas apoiam o entendimento de que o acesso a esses elementos deve ser regulado em diálogo com a comunidade, e não simplesmente bloqueado." },
      { de: "Art. 3, II: promoção dos saberes, práticas e tecnologias gerados e transmitidos pelas comunidades tradicionais", para: "Anexo, art. 3.º, XV: direitos dos povos e comunidades tradicionais sobre seus conhecimentos, práticas e usos tradicionais" },
      { de: "22 e 42: participação de comunidades tradicionais na gestão de áreas protegidas; reconhecimento de saberes", para: "4.º, XIII, e 5.º, III: valorização do conhecimento das populações tradicionais; participação das populações locais na gestão das unidades" },
      { de: "Resultado de 25 anos de negociações iniciadas em 1999 a partir de uma proposta da Colômbia, o Tratado é o primeiro instrumento multilateral a prever, para as partes que o ratificarem, a obrigação de divulgação da origem dos recursos genéticos e dos conhecimentos tradicionais associados em pedidos de patente.", para: "Resultado de um percurso de 25 anos, aberto em 1999 por uma proposta da Colômbia e negociado na OMPI a partir de 2001, o Tratado é o primeiro instrumento multilateral a prever, para as partes que o ratificarem, a obrigação de divulgação da origem dos recursos genéticos e dos conhecimentos tradicionais associados em pedidos de patente." },
      { de: "Os elementos figurativos da marca foram classificados segundo a Classificação de Viena em três categorias: Categoria 11, Divisão 3, Seção 7 (tigelas e travessas, referência direta à cerâmica), Categoria 11, Divisão 27, Seção 3 e 5 (compoteiras, saladeiras, fruteiras), e letras com grafismo especial (Categoria 29).", para: "Os elementos figurativos da marca foram classificados segundo a Classificação de Viena em dois grupos: vasilhas de mesa, como tigelas, travessas e fruteiras (Categoria 11), referência direta à cerâmica, e letras com grafismo especial (Categoria 27)." },
      { de: "O Trade Marks Act 2002 da Nova Zelândia instituiu um Comitê Consultivo Māori de Marcas, que orienta o órgão de registro sobre se pedidos de marcas com elementos culturais maori ofendem ou são inconsistentes com a cultura Māori, e cujo parecer pode levar à recusa do pedido.", para: "O Trade Marks Act 2002 da Nova Zelândia instituiu um Comitê Consultivo Māori de Marcas, que orienta o órgão de registro sobre se pedidos de marcas com elementos culturais māori ofendem ou são inconsistentes com a cultura Māori, e cujo parecer pode levar à recusa do pedido." },
      { de: "A marca OREKA e a DO Terena, ao serem os primeiros instrumentos sólidos de PI indígena no Brasil, posicionam o povo Terena na vanguarda de um movimento global de soberania cultural.", para: "A marca OREKA e a DO Terena, ao lado das Indicações Geográficas já concedidas aos povos Sateré-Mawé e Macuxi, posicionam o povo Terena na vanguarda de um movimento global de soberania cultural." },
      { de: "O Conselho Mundial do Artesanato (WCC) e a Organização Mundial do Comércio (OMC) têm reconhecido crescentemente que as Indicações Geográficas são o instrumento de PI mais adequado para os produtores artesanais de países em desenvolvimento (incluindo os produtores indígenas), porque conferem proteção sem exigir inovação, porque valorizam a tradição em vez de requerer a novidade, e porque são compatíveis com o modo coletivo de produzir dos artesãos.", para: "O Acordo TRIPS, da Organização Mundial do Comércio (OMC), obriga os países-membros a proteger as Indicações Geográficas (arts. 22 a 24). Para os autores, elas são o instrumento de PI mais adequado aos produtores artesanais, inclusive os indígenas, porque conferem proteção sem exigir inovação, porque valorizam a tradição em vez de requerer a novidade, e porque são compatíveis com o modo coletivo de produzir dos artesãos." },
      { de: "Os povos indígenas que mantiveram maior controle sobre seu território, sua língua, sua organização política e sua produção econômica apresentam, sistematicamente, indicadores de saúde superiores aos dos povos com menor autodeterminação. Essa correlação dialoga com a Política sobre etnia e saúde que os Estados membros da Organização Pan-Americana da Saúde (OPAS)", para: "Estudos com povos indígenas do Canadá associam maior controle da comunidade sobre o território, a língua e os serviços a melhores indicadores de saúde mental (Chandler; Lalonde, 1998; Hallett; Chandler; Lalonde, 2007). Essa associação dialoga com a Política sobre etnia e saúde que os Estados membros da Organização Pan-Americana da Saúde (OPAS)" },
      { de: "SPI (Serviço de Proteção ao Índio), tutela paternalista, postos de assistência com médicos viajantes.", para: "SPI (Serviço de Proteção aos Índios), tutela paternalista, postos de assistência com médicos viajantes." },
      { de: "9.836/1999), que cria o Subsistema de Atenção à Saúde Indígena (SASI-SUS), com 34 DSEIs criados.", para: "9.836/1999), que cria o Subsistema de Atenção à Saúde Indígena (SasiSUS), com 34 DSEIs criados." },
      { de: "FUNASA administra o SASI-SUS;", para: "FUNASA administra o SasiSUS;" },
      { de: "apenas falantes da língua podem produzir os bens protegidos pela DO", para: "a formação em língua Terena pode receber parte dos recursos gerados, sem excluir a ceramista que não a fala" },
      { de: "O estatuto de uso da marca coletiva ou DO inclui cláusula de autenticidade linguística e cultural: o produto só é certificado se produzido por falante da língua e praticante da tradição", para: "O estatuto de uso da marca coletiva ou DO pode incluir cláusula de valorização da língua: nomes das peças e das técnicas em Terena e apoio ao ensino da língua, sem exigir fluência para a certificação" },
      { de: "percentual mínimo dos royalties (10 a 15%) destinado a infraestrutura de saúde e saneamento, inscrito no estatuto de uso", para: "percentual mínimo de 15% dos royalties destinado a infraestrutura de saúde e saneamento, inscrito no estatuto de uso" },
      { de: "Cada momento em que o Estado reconheceu alguma forma de autonomia indígena (a Constituição de 1988, a Lei Arouca de 1999, a SESAI em 2010, a AgSUS em 2023) correspondeu a uma melhora mensurável nos indicadores de saúde. E cada momento em que o Estado negou essa autonomia (o SPI, a FUNASA em seus piores momentos, as reintegrações de posse que destroem aldeias) correspondeu a uma piora. A PI coletiva, com a OREKA como primeiro exemplo brasileiro, é a extensão lógica dessa trajetória para o campo dos saberes, isto é, o reconhecimento de que os povos indígenas têm o direito de proteger, governar e beneficiar-se de sua própria herança intelectual e cultural.", para: "Depois da Lei Arouca, a mortalidade infantil indígena caiu de 74,6 por mil em 2000 para 38,5 em 2006 (Brasil, 2007). A melhora, porém, não é automática nem contínua: em 2022, a mortalidade das crianças indígenas de até quatro anos ainda era 2,44 vezes a das demais (NCPI, 2024). O reconhecimento legal abre caminho, e só se cumpre com território, recursos e decisão da comunidade. A PI coletiva, em que a OREKA inaugura a marca coletiva indígena no Brasil, é a extensão lógica dessa trajetória para o campo dos saberes, isto é, o reconhecimento de que os povos indígenas têm o direito de proteger, governar e beneficiar-se de sua própria herança intelectual e cultural." },
      { de: "10.1590/0102-311X00015017.", para: "10.1590/10.1590/0102-311x00015017." },
      { de: "Terena e Guarani, Kadiweu e", para: "Terena e Guarani, Kadiwéu e" },
      { de: "210, par. 2 que as comunidades indígenas têm assegurada a utilização de suas línguas maternas e processos próprios de aprendizagem, criou um dever cujo descumprimento sistemático, ao longo de quase quatro décadas, constitui o que Patrick Wolfe (2006)", para: "210, § 2.º, que as comunidades indígenas têm assegurada a utilização de suas línguas maternas e processos próprios de aprendizagem, criou um dever cujo descumprimento sistemático, ao longo de quase quatro décadas, constitui o que Patrick Wolfe (2006)" },
      { de: "Ao criar incentivo econômico concreto para manter a língua (o acesso à rede de franchising de PI exige que o produtor seja falante ativo do Terena), ela transforma a língua materna de ônus cultural em ativo econômico.", para: "Ao criar incentivo econômico concreto para manter a língua (a rede de franchising de PI destina recursos ao ensino e valoriza o uso do Terena, sem excluir quem não o fala), ela transforma a língua materna de ônus cultural em ativo econômico." },
      { de: "Terena, Guarani e Kadiweu convivem sem mediação que respeite cada língua e cosmologia", para: "Terena, Guarani e Kadiwéu convivem sem mediação que respeite cada língua e cosmologia" },
      { de: "Na Aldeia Urbana Marçal de Souza, em Campo Grande, convivem famílias de etnias distintas (Terena, Guarani, Kadiweu, Kinikinau e outras), com línguas, cosmologias e práticas culturais diferentes, mas com a experiência comum da migração, da urbanização e da luta pelo reconhecimento de direitos.", para: "Na Aldeia Urbana Marçal de Souza, em Campo Grande, convivem famílias de etnias distintas (Terena, Guarani, Kadiwéu, Kinikinau e outras), com línguas, cosmologias e práticas culturais diferentes, mas com a experiência comum da migração, da urbanização e da luta pelo reconhecimento de direitos." },
      { de: "Os modelos internacionais de educação indígena que produziram resultados mensuráveis têm três características em comum: gestão comunitária do currículo, ensino na língua materna desde a primeira infância e articulação explícita entre o saber tradicional e os instrumentos de proteção da PI coletiva.", para: "Os modelos internacionais de educação indígena reunidos no Quadro 19.2 têm em comum a participação da comunidade na gestão da escola e o ensino da língua materna. A articulação explícita entre a escola e a proteção da PI coletiva é a contribuição que este livro propõe." },
      { de: "Māori Language Act (1987); Māori Education Strategy 2025;", para: "Te Ture mō Te Reo Māori (2016), que substituiu o Māori Language Act (1987); Ka Hikitia – Ka Hāpaitia, estratégia de educação Māori (2020);" },
      { de: "Currículo inclui módulos sobre PI Māori, marcas coletivas e IGs; alunos aprendem a proteger e explorar economicamente o mātauranga", para: "O Trade Marks Act 2002 prevê um comitê consultivo Māori para as marcas ligadas à cultura Māori; conexão com o currículo escolar sem fonte verificada nesta edição" },
      { de: "Diné College oferece curso de PI indígena; o Navajo Tourism Department usa marcas coletivas certificadas", para: "Conexão com PI sem fonte verificada nesta edição" },
      { de: "Designs aborígenes ensinados como PI coletiva desde a infância; parceria com IP Austrália para proteção", para: "Conexão com PI sem fonte verificada nesta edição" },
      { de: "Universidades Indígenas pesquisam e protegem saberes por PI coletiva; conhecimentos tradicionais como base curricular", para: "Conhecimentos tradicionais como base curricular; a Constituição (2009) prevê proteger os saberes indígenas pelo registro de propriedade intelectual" },
      { de: "210, par. 2 da CF/88, nos arts.", para: "210, § 2.º, da CF/88, nos arts." },
      { de: "cada etnia (Terena, Guarani, Kadiweu)", para: "cada etnia (Terena, Guarani, Kadiwéu)" },
      { de: "O estatuto de uso da OREKA exige que o produtor certificado seja falante ativo do Terena: a escola garante o falante; a PI garante o incentivo econômico para sê-lo", para: "O estatuto de uso da OREKA pode valorizar o uso do Terena, sem exigi-lo para a certificação: a escola forma o falante; a PI cria o incentivo econômico para sê-lo" },
      { de: "210, $ 2.º:", para: "210, § 2.º:" },
      { de: "210, $ 2.º da CF/88.", para: "210, § 2.º, da CF/88." },
      { de: "Os povos indígenas do Mato Grosso do Sul (Terena, Guarani-Kaiowa, Kadiweu,", para: "Os povos indígenas do Mato Grosso do Sul (Terena, Guarani-Kaiowá, Kadiwéu," },
      { de: "As variedades de mandioca, milho, amendoim, abobora e pimenta cultivadas pelos Terena de Miranda e pelos Guarani-Kaiowa de Dourados são resultado de um processo científico coletivo que tem titularidade jurídica clara, e que o sistema de PI ainda não aprendeu a proteger.", para: "As variedades de mandioca, milho, amendoim, abobora e pimenta cultivadas pelos Terena de Miranda e pelos Guarani-Kaiowá de Dourados são resultado de um processo científico coletivo que tem titularidade jurídica clara, e que o sistema de PI ainda não aprendeu a proteger." },
      { de: "os Guarani-Kaiowa (maior população, 44.575 pessoas), os Terena (segunda maior, 42.492), os Guarani Ñandeva (no sul do estado), os Kadiweu (na reserva Kadiweu, em Porto Murtinho), os Kinikinau (na Aldeia São João, dentro da mesma reserva, e em famílias da Terra Indígena Cachoeirinha, em Miranda), os Ofaié (em Brasilândia), os Guató (na Aldeia Uberaba, Ilha Ínsua, em Corumbá)", para: "os Guarani-Kaiowá (maior população, 44.575 pessoas), os Terena (segunda maior, 42.492), os Guarani Ñandeva (no sul do estado), os Kadiwéu (na reserva Kadiwéu, em Porto Murtinho), os Kinikinau (na Aldeia São João, dentro da mesma reserva, e em famílias da Terra Indígena Cachoeirinha, em Miranda), os Ofaié (em Brasilândia), os Guató (na Aldeia Uberaba, Ilha Ínsua, em Corumbá)" },
      { de: "Entre os Guarani-Kaiowa, o sistema alimentar é estruturado pelo ciclo cosmológico das plantações;", para: "Entre os Guarani-Kaiowá, o sistema alimentar é estruturado pelo ciclo cosmológico das plantações;" },
      { de: "Entre os Kadiweu, a culinária pantaneira de peixe defumado é um saber ecológico minucioso, pois a escolha da madeira para defumação, a época de captura e a técnica de preparo refletem gerações de conhecimento da biodiversidade do Pantanal.", para: "Entre os Kadiwéu, a culinária pantaneira de peixe defumado é um saber ecológico minucioso, pois a escolha da madeira para defumação, a época de captura e a técnica de preparo refletem gerações de conhecimento da biodiversidade do Pantanal." },
      { de: "Terena, Guarani-Kaiowá, Kadiweu, Kinikinau", para: "Terena, Guarani-Kaiowá, Kadiwéu, Kinikinau" },
      { de: "Terena, Guató, Kadiweu", para: "Terena, Guató, Kadiwéu" },
      { de: "Terena, Guarani, Kadiweu, Kinikinau, Ofaié", para: "Terena, Guarani, Kadiwéu, Kinikinau, Ofaié" },
      { de: "Guarani, Terena (uso ritual), Kadiweu", para: "Guarani, Terena (uso ritual), Kadiwéu" },
      { de: "o amendoim Terena (Arachis hypogaea var. indígena)", para: "o amendoim Terena (Arachis hypogaea)" },
      { de: "Kadiweu:", para: "Kadiwéu:" },
      { de: "a culinária Kadiweu do Pantanal sul-mato-grossense é marcada pela pesca artesanal e pelo defumado.", para: "a culinária Kadiwéu do Pantanal sul-mato-grossense é marcada pela pesca artesanal e pelo defumado." },
      { de: "é técnica que os Kadiweu desenvolveram em longa convivência com o rio.", para: "é técnica que os Kadiwéu desenvolveram em longa convivência com o rio." },
      { de: "O mel das abelhas nativas do Pantanal Kadiweu é outro produto com alto potencial de Indicação Geográfica.", para: "O mel das abelhas nativas do Pantanal Kadiwéu é outro produto com alto potencial de Indicação Geográfica." },
      { de: "Encontros de Sabias e Sábios como Modelo de Revitalização Cultural", para: "Encontros de Sábias e Sábios como Modelo de Revitalização Cultural" },
      { de: "Os Três Encontros de Sabias e Sábios:", para: "Os Três Encontros de Sábias e Sábios:" },
      { de: "Com o objetivo de apoiar o trabalho das mulheres artesãs, o CHIRAPAQ organizou o Primeiro Encontro de Sabias e Sábios em agosto de 2015, em Iscozacín (Pasco), com foco em símbolos, iconografias, vestimenta Yanesha, designs e significados.", para: "Com o objetivo de apoiar o trabalho das mulheres artesãs, o CHIRAPAQ organizou o Primeiro Encontro de Sábias e Sábios em agosto de 2015, em Iscozacín (Pasco), com foco em símbolos, iconografias, vestimenta Yanesha, designs e significados." },
      { de: "A metodologia dos Encontros de Sabias e Sábios é diretamente transferível para o processo de documentação da cerâmica Terena.", para: "A metodologia dos Encontros de Sábias e Sábios é diretamente transferível para o processo de documentação da cerâmica Terena." },
      { de: "Para o artesanato produzido por indígenas de outras etnias que utilizam a iconografia Terena (situação frequente nas aldeias urbanas de Campo Grande, onde convivem Guarani, Kadiweu, Kinikinau e outras etnias com os Terena), a proteção jurídica adequada é a Marca de Certificação, prevista no art.", para: "Para o artesanato produzido por indígenas de outras etnias que utilizam a iconografia Terena (situação frequente nas aldeias urbanas de Campo Grande, onde convivem Guarani, Kadiwéu, Kinikinau e outras etnias com os Terena), a proteção jurídica adequada é a Marca de Certificação, prevista no art." },
      { de: "Fascículo que documenta o processo histórico e as transformações socioculturais do povo Yanesha, resultado dos Encontros de Sabias e Sábios de 2015, 2017 e 2018.", para: "Fascículo que documenta o processo histórico e as transformações socioculturais do povo Yanesha, resultado dos Encontros de Sábias e Sábios de 2015, 2017 e 2018." },
      { de: "ou o xamã Kadiweu precisa restaurar.", para: "ou o xamã Kadiwéu precisa restaurar." },
      { de: "O modelo distrital foi concebido para respeitar essa pluralidade, e o DSEI do Mato Grosso do Sul, responsável pelos Terena, Guarani-Kaiowá, Kadiweu,", para: "O modelo distrital foi concebido para respeitar essa pluralidade, e o DSEI do Mato Grosso do Sul, responsável pelos Terena, Guarani-Kaiowá, Kadiwéu," },
      { de: "No caso do DSEI do Mato Grosso do Sul, isso significa protocolos distintos para os Terena (koixomuneti, fitoterapia do Cerrado, argiloterapia), os Guarani-Kaiowá (paí, plantas da Mata Atlântica e do Cerrado, chicha medicinal), os Kadiweu (práticas rituais e argiloterapia do Pantanal), os Kinikinau (herança médica", para: "No caso do DSEI do Mato Grosso do Sul, isso significa protocolos distintos para os Terena (koixomuneti, fitoterapia do Cerrado, argiloterapia), os Guarani-Kaiowá (paí, plantas da Mata Atlântica e do Cerrado, chicha medicinal), os Kadiwéu (práticas rituais e argiloterapia do Pantanal), os Kinikinau (herança médica" },
      { de: "Esse inventário é o instrumento jurídico que transforma o saber do koixomuneti Terena, do paí Guarani-Kaiowá e do xamã Kadiweu em ativo protegido contra apropriação indevida.", para: "Esse inventário é o instrumento jurídico que transforma o saber do koixomuneti Terena, do paí Guarani-Kaiowá e do xamã Kadiwéu em ativo protegido contra apropriação indevida." },
      { de: "indígena proposto nesta obra opera como tecnologia aberta, já que o que funciona para a cerâmica Terena pode funcionar para a medicina tradicional Guarani, para o saber botânico Kadiweu ou para o ofício das parteiras Kinikinau.", para: "indígena proposto nesta obra opera como tecnologia aberta, já que o que funciona para a cerâmica Terena pode funcionar para a medicina tradicional Guarani, para o saber botânico Kadiwéu ou para o ofício das parteiras Kinikinau." },
      { de: "27811/2002, protege os conhecimentos coletivos das comunidades indígenas e os integra ao sistema de saúde por meio dos agentes comunitários de saúde intercultural. O México criou, a partir de 2001, uma rede de hospitais interculturais em que biomedicina e medicina tradicional coexistem com protocolos formais de encaminhamento mútuo.", para: "27811/2002, protege os conhecimentos coletivos dos povos indígenas vinculados aos recursos biológicos. O México mantém, desde 1990, experiências de atendimento conjunto entre a biomedicina e a medicina indígena, iniciadas no hospital de Cuetzalan, em Puebla, e depois ampliadas com os hospitais integrais com medicina tradicional." },
      { de: "as técnicas tradicionais obrigatórias (acordelamento manual, barro avermelhado local, grafismo branco com cinzas de palha, queima a céu aberto);", para: "o repertório das técnicas tradicionais (acordelamento manual, polimento, grafismo em argila branca, queima), descrito sem excluir a ceramista da cidade (seção 14.3.5);" },
      { de: "12.044/2024, define bioeconomia como o conjunto de atividades econômicas que utilizam recursos biológicos renováveis, e os conhecimentos associados a esses recursos, de forma sustentável.", para: "12.044/2024, define bioeconomia como o modelo de desenvolvimento produtivo e econômico baseado em valores de justiça, ética e inclusão e norteado pelos conhecimentos científicos e tradicionais (art. 2.º)." },
      { de: "(DO), abrange o conjunto de práticas cerâmicas executadas por artesãs Terena identificadas etnicamente, utilizando barro avermelhado extraído de barrancas específicas do território tradicional Terena, segundo as técnicas de acordelamento manual, polimento com pedra, aplicação de grafismo branco com cinzas de palha e queima artesanal a céu aberto, transmitidas de mãe para filha ao longo de gerações, nos termos dos arts.", para: "(DO), abrange o conjunto de práticas cerâmicas executadas por artesãs Terena identificadas etnicamente, nas aldeias e na cidade, segundo o repertório de técnicas do povo, como o acordelamento manual, o polimento com pedra, o grafismo em argila branca e a queima artesanal, transmitidas de mãe para filha ao longo de gerações, nos termos dos arts." },
      { de: "169 é constitucional, mas fixou que a consulta deve ser realizada e levada em conta sem conferir às comunidades poder de veto sobre a decisão do governo.", para: "169 é constitucional, mas fixou que a consulta deve ser realizada e levada em conta sem conferir às comunidades poder de veto sobre a decisão do governo (ADI 5.905)." },
      { de: "Modalidade de Indicação Geográfica que atesta que o produto é originário de determinado local notoriamente conhecido pela produção ou extração daquele bem.", para: "Modalidade de Indicação Geográfica que atesta que o produto é originário de determinado local que se tornou conhecido pela produção ou extração daquele bem." }],
    refsEdit: {
      "ALTENFELDERSILVAFERNANDOMUDANCACULTURALDOSTERENAREVISTADOMUSEUPAULISTA": "ALTENFELDER SILVA, Fernando. Mudança cultural dos Terêna. **Revista do Museu Paulista**, São Paulo, nova série, v. 3, p. 271-379, 1949.",
      "BRASILMINISTERIODASAUDEPORTARIAN254DE31DEJANEIRODE2002APROVAAPOLITICAN": "BRASIL. Ministério da Saúde. Portaria n. 254, de 31 de janeiro de 2002. [Aprova a Política Nacional de Atenção à Saúde dos Povos Indígenas]. **Diário Oficial da União**: seção 1, Brasília, DF, n. 26, p. 46, 6 fev. 2002. Consolidada na Portaria de Consolidação GM/MS n. 2, de 28 de setembro de 2017, Anexo XIV.",
      "BRASILSUPREMOTRIBUNALFEDERALTRIBUNALPLENOACAODECLARATORIADECONSTITUCIO": "BRASIL. Supremo Tribunal Federal (Tribunal Pleno). **Ação Declaratória de Constitucionalidade 87/DF e Ações Diretas de Inconstitucionalidade 7.582, 7.583 e 7.586**. Relator: Min. Gilmar Mendes. Julgado em 19 dez. 2025. Acórdão publicado em 18 mar. 2026.",
      "CAMPOSMARDENBARBOSADEBORGESGABRIELMENDESQUEIROZBERNARDOLANZASANTOSRICA": "CAMPOS, Marden Barbosa de; BORGES, Gabriel Mendes; QUEIROZ, Bernardo Lanza; SANTOS, Ricardo Ventura. Diferenciais de mortalidade entre indígenas e não indígenas no Brasil com base no Censo Demográfico de 2010. **Cadernos de Saúde Pública**, Rio de Janeiro, v. 33, n. 5, e00015017, 2017. DOI: 10.1590/10.1590/0102-311x00015017.",
      "CENTERSFORDISEASECONTROLANDPREVENTIONCDCSUICIDETRENDSANDCHARACTERISTIC": "CENTERS FOR DISEASE CONTROL AND PREVENTION (CDC). Suicide trends and characteristics among persons in the Guaraní Kaiowá and Ñandeva communities: Mato Grosso do Sul, Brazil, 2000-2005. **Morbidity and Mortality Weekly Report**, Atlanta, v. 56, n. 1, p. 7-9, 12 jan. 2007.",
      "CHOQUEHUANCADAVIDHACIALARECONSTRUCCIONDELVIVIRBIENAMERICALATINAENMOVIM": "CHOQUEHUANCA, David. Hacia la reconstrucción del vivir bien. **América Latina en Movimiento**, Quito, n. 452, p. 8-13, 2010.",
      "ELOYAMADOLUIZHENRIQUEPOKEEXAUTIOTERRITORIOINDIGENACOMODIREITOFUNDAMENT": "ELOY AMADO, Luiz Henrique. **Poké’exa ûti**: o território indígena como direito fundamental para o etnodesenvolvimento local. 2014. Dissertação (Mestrado em Desenvolvimento Local), Universidade Católica Dom Bosco, Campo Grande, 2014.",
      "INPIMANUALDEINDICACOESGEOGRAFICASRIODEJANEIROINPI2021INSTITUIDOPELAPOR": "INPI. **Manual de indicações geográficas**. Rio de Janeiro: INPI, 2021. Instituído pela Portaria INPI/PR n. 415, de 24 de dezembro de 2020, em vigor desde 1º de fevereiro de 2021; portaria revogada pela Portaria INPI/PR n. 4/2022. Edição vigente, atualizada em 3 fev. 2026, disponível em: https://manualdeig.inpi.gov.br.",
      "INPIPORTARIAINPIPRN4DE12DEJANEIRODE2022ESTABELECEASCONDICOESPARAOREGIS": "INPI. Portaria INPI/PR n. 4, de 12 de janeiro de 2022. Estabelece as condições para o registro das Indicações Geográficas, dispõe sobre a recepção e o processamento de pedidos e petições e sobre o Manual de Indicações Geográficas. Rio de Janeiro: INPI, 2022. Alterada pela Portaria Normativa INPI/PR n. 50, de 23 de janeiro de 2026.",
      "INPIPORTARIAINPIPRN8DE17DEJANEIRODE2022DISPOESOBREARECEPCAOEOPROCESSAM": "INPI. Portaria INPI/PR n. 8, de 17 de janeiro de 2022. Dispõe sobre a recepção e o processamento de pedidos e petições de marca e sobre o Manual de Marcas. Rio de Janeiro: INPI, 2022. Alterada pelas Portarias INPI/PR n. 28/2023, 15/2025, 25/2025, 27/2025 e 36/2025.",
      "MIRANDACLAUDIONORDOCARMOJORDAOMIGUELSABERESTRADICIONAISALTERNATIVASPAR": "MIRANDA, Claudionor do Carmo; JORDÃO, Miguel. Saberes tradicionais: alternativas para a sustentabilidade das práticas agrícolas na perspectiva dos índios Terena de Mato Grosso do Sul. **Tellus**, Campo Grande, ano 5, n. 8/9, p. 165-173, abr./out. 2005." },
    refsNovas: [
      "AUSTRÁLIA. Ministerial Council for Education, Early Childhood Development and Youth Affairs (MCEECDYA). **Aboriginal and Torres Strait Islander Education Action Plan 2010-2014**. [*S. l.*]: MCEECDYA, [2010].",
      "AUSTRÁLIA. **National Agreement on Closing the Gap**. Canberra, July 2020.",
      "BOLÍVIA. [Constituição (2009)]. **Constitución Política del Estado**. La Paz, 7 fev. 2009.",
      "BOLÍVIA. **Ley n. 070, de 20 de diciembre de 2010**. Ley de la Educación “Avelino Siñani - Elizardo Pérez”. La Paz: Gaceta Oficial del Estado Plurinacional de Bolivia, 2010.",
      "BRASIL. Supremo Tribunal Federal (Tribunal Pleno). **Ação Direta de Inconstitucionalidade 5.905/RR**. Relator: Min. Luiz Fux, julgado em 9 dez. 2026.",
      "CANADÁ. **First Nations Jurisdiction over Education in British Columbia Act**. S.C. 2006, c. 10, 12 Dec. 2006. Ottawa, 2006.",
      "CANADÁ. House of Commons. **Bill C-33**: First Nations Control of First Nations Education Act. 2nd Session, 41st Parliament, first reading, 10 Apr. 2014. Ottawa: House of Commons, 2014.",
      "ESTADOS UNIDOS. **Every Student Succeeds Act**. Public Law 114-95, de 10 de dezembro de 2015. Washington, DC, 2015.",
      "ESTADOS UNIDOS. **Indian Self-Determination and Education Assistance Act**. Public Law 93-638, de 4 de janeiro de 1975. Washington, DC, 1975.",
      "ESTADOS UNIDOS. **Tribally Controlled Schools Act of 1988**. Public Law 100-297, de 28 de abril de 1988. Washington, DC, 1988.",
      "FINLÂNDIA. **Laki saamelaiskäräjistä** [Lei sobre o Parlamento Sámi]. 974/1995, de 17 de julho de 1995. Helsinki, 1995.",
      "FINLÂNDIA. **Perusopetuslaki** [Lei da Educação Básica]. 628/1998, de 21 de agosto de 1998. Helsinki, 1998.",
      "FINLÂNDIA. **Saamen kielilaki** [Lei das Línguas Sámi]. 1086/2003, de 15 de dezembro de 2003. Helsinki, 2003.",
      "INPI. **Portaria Normativa INPI/PR n. 50, de 23 de janeiro de 2026**. Dispõe sobre as condições para o registro das Indicações Geográficas e altera dispositivos da Portaria INPI/PR n. 4, de 12 de janeiro de 2022. Rio de Janeiro: INPI, 2026.",
      "NOVA ZELÂNDIA. **Māori Language Act 1987**. Public Act 1987 n. 176, de 20 de julho de 1987. Wellington, 1987. Revogada pela Te Ture mō Te Reo Māori 2016.",
      "NOVA ZELÂNDIA. Ministry of Education. **Ka Hikitia – Ka Hāpaitia**: The Māori Education Strategy. Wellington: Ministry of Education, 2020.",
      "NOVA ZELÂNDIA. **Te Ture mō Te Reo Māori 2016** (Māori Language Act 2016). Public Act 2016 n. 17, de 29 de abril de 2016. Wellington, 2016.",
      "NOVA ZELÂNDIA. **Trade Marks Act 2002**. Public Act 2002 n. 49, de 4 de dezembro de 2002. Wellington, 2002."],
    /* ISBN definitivo da 1ª edição em português (ePub), com a ficha catalográfica oficial da CBL nº 26-428379.0, recebida em 20/12/2026. O número substitui o 978-65-84351-01-1, registrado em 09/06/2026 com seis nomes de autores (sem Alexandre Meira de Vasconcelos), que não vale para esta edição. */
    isbnAnterior: { isbn: '978-65-84351-01-1', registro: '2026-06-09', codigo: 'DECISBN-26061009182', declaracao: 'https://institutocaciqueenirterena.com.br/docs/editora/declaracao-isbn-autodeterminacao-cultural.pdf', autoriasCbl: ['Germano Coelho Ramos Rocha-Silva', 'Cristina Ramos da Silva Ribeiro', 'Maria Auxiliadora Bezerra', 'Lisio Lili', 'Oswaldo Ribeiro da Silva', 'Delso Silva Neves'] },
    /* ficha catalográfica oficial da CBL: o texto é reproduzido sem alteração em todas as versões em português da 1ª edição. Entrada pelo título; classificação pela CDU 347.772 (sem CDD). */
    cip: { numero: '26-428379.0', classe: 'CDU', cdu: '347.772', cdd: '', bibliotecaria: 'Eliane de Freitas Leite', crb: 'CRB 8/8415', arquivo: 'docs/editora/ficha-catalografica-cbl-autodeterminacao-cultural.pdf',
      titulo: 'Autodeterminação cultural [livro eletrônico] : bioeconomia e indicação geográfica indígena e seus impactos na língua, saúde e educação : fundamentos históricos e jurídicos da cerâmica Terena e da ancestralidade Arawak. -- 1. ed. -- Campo Grande, MS : Editora Cacique Enir Terena, 2026.',
      formato: 'ePub',
      notas: ['Bibliografia.', 'ISBN 978-65-970714-1-8'],
      assuntos: ['Ancestralidade', 'Biodiversidade', 'Bioeconomia', 'Cultura indígena', 'Direito', 'Indicações geográficas (Marcas coletivas)', 'Povos indígenas', 'Recursos naturais', 'Sustentabilidade'],
      secundarias: '',
      indice: '1. Direitos de propriedade intelectual : Indicações geográficas : Direito comercial 347.772' } }
];
function normTitulo(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase(); }
function isbnRegistrado(titulo) { var n = normTitulo(titulo); return ISBN_REGISTRADOS.find(function (r) { return n && normTitulo(r.titulo) === n; }) || null; }
/* nomes registrados como editores da obra: saem de “organizadores” e ficam em “editores” (linhas “Nome; Povo”) */
function separarEditores(r, org, edt) {
  var lim = function (l) { return l.replace(/Aguinaldo de Arruda Areco/g, 'Aguinaldo Arruda Areco'); }, nome = function (l) { return normTitulo(l.split(/[;(]/)[0]); };
  var nomes = (r.editores || []).map(normTitulo), fica = [], ed = edt.map(lim);
  org.map(lim).forEach(function (l) { if (nomes.indexOf(nome(l)) < 0) fica.push(l); else if (!ed.some(function (x) { return nome(x) === nome(l); })) ed.push(l); });
  return { organizadores: fica, editores: ed };
}
function cipOficial(o) {
  var r = o && !o._traducao && isbnRegistrado(o.titulo);
  return r && r.cip && !r.aguardaNovoIsbn && isbnLimpo(o.isbn) === isbnLimpo(r.isbn) && (String(o.edicao || '1').replace(/\D/g, '') || '1') === '1' ? r.cip : null;
}
/* DOI da edição em português (campo "DOI já atribuído" de Metadados e registros); cada tradução tem o seu */
function doiObra(o) {
  if (!o || o._traducao) return '';
  var d = String((o.registro || {}).doiCompleto || '').trim().replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, '');
  return /^10\.\d{4,9}\/\S+$/.test(d) ? d : '';
}
function aplicarIsbnRegistrado() {
  var r = isbnRegistrado(obra.titulo); if (!r || r.aguardaNovoIsbn) return null;
  // o ISBN registrado vale só para a edição em que foi registrado (1ª); edições seguintes exigem número próprio
  if ((String(obra.edicao || '1').replace(/\D/g, '') || '1') !== '1') return null;
  if (!isbnValido(obra.isbn)) { obra.isbn = r.isbn; obra.preparacaoSemIsbn = false; }
  var ls = function (s) { return String(s || '').split('\n').filter(function (l) { return l.trim(); }); }, sp = separarEditores(r, ls(obra.organizadores), ls(obra.editores));
  obra.organizadores = sp.organizadores.join('\n'); obra.editores = sp.editores.join('\n');
  var c = cipOficial(obra); if (c) { obra.cdd = c.cdd || ''; if (c.cdu) obra.cdu = c.cdu; obra.assuntos = c.assuntos.join('\n'); }
  // DOI e correções de fato da edição registrada: só na 1ª edição com este ISBN; o DOI digitado pelo editor prevalece
  if (isbnLimpo(obra.isbn) === isbnLimpo(r.isbn)) {
    if (r.doi) { obra.registro = obra.registro || {}; if (!String(obra.registro.doiCompleto || '').trim()) obra.registro.doiCompleto = r.doi; }
    (r.correcoes || []).forEach(function (c) { var l = corrAtual().textos; if (!l.some(function (x) { return x.de === c.de; })) l.push({ de: c.de, para: c.para, origem: 'editora' }); });
    Object.keys(r.refsEdit || {}).forEach(function (k) { var e = corrAtual().refsEdit; if (!e[k]) e[k] = r.refsEdit[k]; });
    (r.refsNovas || []).forEach(function (t) { var l = corrAtual().refsNovas; if (l.indexOf(t) < 0) l.push(t); });
  }
  return r;
}
function obraCarregar() { try { var o = JSON.parse(localStorage.getItem(LS_OBRA) || 'null'); if (o) obra = mesclar(clone(OBRA_PADRAO), o); } catch (e) {} obra.correcoes = mesclar({ tabelas: {}, refsNovas: [], refsEdit: {}, citIgnorar: {}, textos: [] }, obra.correcoes || {}); aplicarIsbnRegistrado(); }
function obraGuardar() { var o = clone(obra); if (o.capaPropria && o.capaPropria.length > 1500000) o.capaPropria = ''; Object.keys(o.traducoes || {}).forEach(function (b) { var t = o.traducoes[b]; if (t && t.capa && t.capa.length > 1500000) t.capa = ''; }); try { localStorage.setItem(LS_OBRA, JSON.stringify(o)); } catch (e) {} }

function pessoas(s) {
  return String(s || '').split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
    var p = l.split(/\s*;\s*/), povo = (p[1] || '').trim();
    return { nome: p[0].trim(), povo: povo, indigena: !!povo };
  });
}
var SUFIXOS = /^(J[UÚ]NIOR|JR\.?|FILHO|FILHA|NETO|NETA|SOBRINHO|SOBRINHA|SEGUNDO)$/i;
function partesNome(nome) {
  var w = String(nome || '').trim().split(/\s+/);
  if (w.length < 2) return { sobrenome: w[0] || '', prenomes: '' };
  var sob = w.pop();
  if (SUFIXOS.test(sob) && w.length >= 2) sob = w.pop() + ' ' + sob;
  return { sobrenome: sob, prenomes: w.join(' ') };
}
function nomeFicha(nome) { var p = partesNome(nome); return p.prenomes ? p.sobrenome + ', ' + p.prenomes : p.sobrenome; }
function isbnLimpo(s) { return String(s || '').replace(/[^0-9Xx]/g, '').toUpperCase(); }
function isbnValido(s) {
  var d = isbnLimpo(s), t = 0, i;
  if (d.length === 13) { if (!/^97[89]\d{10}$/.test(d)) return false; for (i = 0; i < 12; i++) t += (+d[i]) * (i % 2 ? 3 : 1); return ((10 - t % 10) % 10) === +d[12]; }
  if (d.length === 10) { for (i = 0; i < 9; i++) t += (+d[i]) * (10 - i); return (t + (d[9] === 'X' ? 10 : +d[9])) % 11 === 0; }
  return false;
}
function isbnFormatado(s) {
  // a hifenização depende das faixas de editora atribuídas pela agência; mantém a forma informada
  var t = String(s || '').trim().replace(/[.\s]+$/, '');
  return /-/.test(t) ? t : isbnLimpo(t);
}

/* ───────────────────────── auditoria ───────────────────────── */
function Auditoria() { this.itens = []; this.correcoes = {}; }
Auditoria.prototype.add = function (sev, cat, msg, o) { o = o || {}; this.itens.push({ sev: sev, cat: cat, msg: msg, onde: o.onde || '', norma: o.norma || '', sug: o.sug || '', acao: o.acao || null }); };
Auditoria.prototype.corr = function (tipo, n) { if (n === undefined) n = 1; if (!n) return; this.correcoes[tipo] = (this.correcoes[tipo] || 0) + n; };
Auditoria.prototype.conta = function (sev) { return this.itens.filter(function (i) { return i.sev === sev; }).length; };
var PESO = { bloqueante: 25, grave: 8, aviso: 2, info: 0 };

/* ───────────────────────── 1. INGESTÃO ───────────────────────── */
var STYLE_MAP = [
  "p[style-name='Title'] => h1.titulo-doc:fresh", "p[style-name='Título'] => h1.titulo-doc:fresh",
  "p[style-name='Subtitle'] => p.subtitulo-doc:fresh", "p[style-name='Subtítulo'] => p.subtitulo-doc:fresh",
  "p[style-name='Título 1'] => h1:fresh", "p[style-name='Título 2'] => h2:fresh", "p[style-name='Título 3'] => h3:fresh",
  "p[style-name='Título 4'] => h4:fresh", "p[style-name='Título 5'] => h5:fresh", "p[style-name='Título 6'] => h6:fresh",
  "p[style-name='Quote'] => blockquote > p:fresh", "p[style-name='Intense Quote'] => blockquote > p:fresh",
  "p[style-name='Citação'] => blockquote > p:fresh", "p[style-name='Citação Intensa'] => blockquote > p:fresh",
  "p[style-name='Citação longa'] => blockquote > p:fresh", "p[style-name='Block Text'] => blockquote > p:fresh",
  "p[style-name='Caption'] => p.legenda:fresh", "p[style-name='Legenda'] => p.legenda:fresh",
  "p[style-name='Epigraph'] => p.epigrafe-p:fresh", "p[style-name='Epígrafe'] => p.epigrafe-p:fresh",
  "r[style-name='Strong'] => strong", "r[style-name='Emphasis'] => em", "r[style-name='Forte'] => strong", "r[style-name='Ênfase'] => em"
];

function lerDocx(buf) {
  return window.mammoth.convertToHtml({ arrayBuffer: buf }, { styleMap: STYLE_MAP }).then(function (r) {
    return window.JSZip.loadAsync(buf).then(function (z) { var f = z.file('docProps/core.xml'); return f ? f.async('string') : ''; })
      .catch(function () { return ''; })
      .then(function (core) {
        var meta = {};
        if (core) {
          var x = new DOMParser().parseFromString(core, 'application/xml'), DC = 'http://purl.org/dc/elements/1.1/';
          var t = x.getElementsByTagNameNS(DC, 'title')[0], c = x.getElementsByTagNameNS(DC, 'creator')[0];
          if (t && txt(t)) meta.titulo = txt(t);
          if (c && txt(c)) meta.autor = txt(c);
        }
        var avisos = (r.messages || []).filter(function (m) { return m.type === 'warning' || m.type === 'error'; }).map(function (m) { return m.message; });
        return { html: r.value, meta: meta, avisos: avisos };
      });
  });
}

function lerOdt(buf) {
  var NS = {
    text: 'urn:oasis:names:tc:opendocument:xmlns:text:1.0', style: 'urn:oasis:names:tc:opendocument:xmlns:style:1.0',
    fo: 'urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0', draw: 'urn:oasis:names:tc:opendocument:xmlns:drawing:1.0',
    xlink: 'http://www.w3.org/1999/xlink', table: 'urn:oasis:names:tc:opendocument:xmlns:table:1.0',
    office: 'urn:oasis:names:tc:opendocument:xmlns:office:1.0', svg: 'urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0'
  };
  return window.JSZip.loadAsync(buf).then(function (z) {
    if (!z.file('content.xml')) throw new Error('Arquivo ODT inválido (sem content.xml).');
    return Promise.all([z.file('content.xml').async('string'), z.file('styles.xml') ? z.file('styles.xml').async('string') : '', z.file('meta.xml') ? z.file('meta.xml').async('string') : ''])
      .then(function (a) {
        var x = new DOMParser().parseFromString(a[0], 'application/xml');
        var est = {};
        [x, a[1] ? new DOMParser().parseFromString(a[1], 'application/xml') : null].forEach(function (d) {
          if (!d) return;
          Array.prototype.forEach.call(d.getElementsByTagNameNS(NS.style, 'style'), function (s) {
            var tp = s.getElementsByTagNameNS(NS.style, 'text-properties')[0];
            est[s.getAttributeNS(NS.style, 'name')] = {
              pai: s.getAttributeNS(NS.style, 'parent-style-name'), exib: s.getAttributeNS(NS.style, 'display-name'),
              it: !!(tp && tp.getAttributeNS(NS.fo, 'font-style') === 'italic'), bd: !!(tp && tp.getAttributeNS(NS.fo, 'font-weight') === 'bold')
            };
          });
        });
        function nomeEstilo(n) { var v = est[n], guard = 0; var nomes = [n]; while (v && v.pai && guard++ < 5) { nomes.push(v.pai); v = est[v.pai]; } return nomes.map(function (k) { return N(((est[k] && est[k].exib) || k).replace(/_20_/g, ' ')); }).join('|'); }
        var notas = [], imgs = [];
        function inl(node) {
          var out = '';
          Array.prototype.forEach.call(node.childNodes, function (c) {
            if (c.nodeType === 3) { out += esc(c.nodeValue); return; }
            if (c.nodeType !== 1) return;
            var ln = c.localName;
            if (ln === 's') out += ' '.repeat(+(c.getAttributeNS(NS.text, 'c') || 1));
            else if (ln === 'tab') out += ' ';
            else if (ln === 'line-break') out += '<br/>';
            else if (ln === 'span') { var s = est[c.getAttributeNS(NS.text, 'style-name')] || {}; var h = inl(c); if (s.bd) h = '<strong>' + h + '</strong>'; if (s.it) h = '<em>' + h + '</em>'; out += h; }
            else if (ln === 'a') out += '<a href="' + esc(c.getAttributeNS(NS.xlink, 'href')) + '">' + inl(c) + '</a>';
            else if (ln === 'note') { var corpo = c.getElementsByTagNameNS(NS.text, 'note-body')[0]; notas.push(corpo ? blocos(corpo) : ''); var k = notas.length; out += '<sup><a href="#footnote-' + k + '" id="footnote-ref-' + k + '">[' + k + ']</a></sup>'; }
            else if (ln === 'frame') {
              var im = c.getElementsByTagNameNS(NS.draw, 'image')[0];
              if (im) { var href = im.getAttributeNS(NS.xlink, 'href'); var t = c.getElementsByTagNameNS(NS.svg, 'title')[0], d = c.getElementsByTagNameNS(NS.svg, 'desc')[0]; if (href) imgs.push(href); out += '<img data-odt="' + esc(href) + '" alt="' + esc(txt(d) || txt(t)) + '"/>'; }
              else out += inl(c);
            }
            else if (/^(bookmark|bookmark-start|bookmark-end|soft-page-break|annotation|annotation-end|reference-mark|sequence-decls)$/.test(ln)) { /* ignora */ }
            else out += inl(c);
          });
          return out;
        }
        function blocos(node) {
          var out = '';
          Array.prototype.forEach.call(node.childNodes, function (c) {
            if (c.nodeType !== 1) return;
            var ln = c.localName;
            if (ln === 'h') { var lv = Math.min(6, +(c.getAttributeNS(NS.text, 'outline-level') || 1)); out += '<h' + lv + '>' + inl(c) + '</h' + lv + '>'; }
            else if (ln === 'p') {
              var sn = nomeEstilo(c.getAttributeNS(NS.text, 'style-name') || ''), h = inl(c);
              if (/(^|\|)(TITLE|TITULO)(\||$)/.test(sn)) out += '<h1 class="titulo-doc">' + h + '</h1>';
              else if (/(^|\|)(SUBTITLE|SUBTITULO)(\||$)/.test(sn)) out += '<p class="subtitulo-doc">' + h + '</p>';
              else if (/QUOTATION|CITAC/.test(sn)) out += '<blockquote><p>' + h + '</p></blockquote>';
              else if (/CAPTION|LEGENDA/.test(sn)) out += '<p class="legenda">' + h + '</p>';
              else out += '<p>' + h + '</p>';
            }
            else if (ln === 'list') out += '<ul>' + Array.prototype.filter.call(c.childNodes, function (li) { return li.nodeType === 1 && /list-(item|header)/.test(li.localName); }).map(function (li) { return '<li>' + blocos(li) + '</li>'; }).join('') + '</ul>';
            else if (ln === 'table') out += '<table>' + Array.prototype.map.call(c.getElementsByTagNameNS(NS.table, 'table-row'), function (tr) { return '<tr>' + Array.prototype.filter.call(tr.childNodes, function (td) { return td.nodeType === 1 && td.localName === 'table-cell'; }).map(function (td) { return '<td>' + blocos(td) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
            else if (/^(section|list-item|list-header|table-header-rows)$/.test(ln)) out += blocos(c);
          });
          return out;
        }
        var corpoTexto = x.getElementsByTagNameNS(NS.office, 'text')[0];
        var html = corpoTexto ? blocos(corpoTexto) : '';
        if (notas.length) html += '<ol>' + notas.map(function (n, i) { return '<li id="footnote-' + (i + 1) + '">' + n + '</li>'; }).join('') + '</ol>';
        var meta = {};
        if (a[2]) { var m = new DOMParser().parseFromString(a[2], 'application/xml'); var t = m.getElementsByTagNameNS('http://purl.org/dc/elements/1.1/', 'title')[0]; var cr = m.getElementsByTagNameNS('http://purl.org/dc/elements/1.1/', 'creator')[0] || m.getElementsByTagNameNS('urn:oasis:names:tc:opendocument:xmlns:meta:1.0', 'initial-creator')[0]; if (t && txt(t)) meta.titulo = txt(t); if (cr && txt(cr)) meta.autor = txt(cr); }
        var unicas = imgs.filter(function (v, i) { return imgs.indexOf(v) === i; });
        return Promise.all(unicas.map(function (href) {
          var f = z.file(href.replace(/^\.\//, ''));
          if (!f) return null;
          return f.async('base64').then(function (b) { var ext = (href.split('.').pop() || '').toLowerCase(); var mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', bmp: 'image/bmp', wmf: 'image/x-wmf', emf: 'image/x-emf', tif: 'image/tiff', tiff: 'image/tiff' }[ext] || 'application/octet-stream'; html = html.split('data-odt="' + esc(href) + '"').join('src="data:' + mime + ';base64,' + b + '"'); });
        })).then(function () { return { html: html, meta: meta, avisos: [] }; });
      });
  });
}

function mdInline(s, ctx) {
  s = esc(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, function (m, alt, src) { return '<img src="' + src + '" alt="' + alt + '"/>'; });
  s = s.replace(/\[\^([^\]]+)\]/g, function (m, id) { var k = ctx.ordem.indexOf(id); if (k < 0) { ctx.ordem.push(id); k = ctx.ordem.length - 1; } k++; return '<sup><a href="#footnote-' + k + '" id="footnote-ref-' + k + '">[' + k + ']</a></sup>'; });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  s = s.replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, function (m, a, b) { return '<strong>' + (a || b) + '</strong>'; });
  s = s.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>').replace(/(^|[^_\w])_([^_\s][^_]*?)_(?!\w)/g, '$1<em>$2</em>');
  return s;
}
function lerMd(texto) {
  var ctx = { ordem: [], defs: {} };
  var linhas = texto.replace(/\r\n?/g, '\n').split('\n'), out = [], i = 0, meta = {};
  if (/^---\s*$/.test(linhas[0] || '')) {
    var j = 1; while (j < linhas.length && !/^---\s*$/.test(linhas[j])) { var mm = /^(\w+)\s*:\s*(.+)$/.exec(linhas[j]); if (mm) meta[mm[1].toLowerCase()] = mm[2].replace(/^["']|["']$/g, ''); j++; }
    i = j + 1;
  }
  var resto = [];
  for (; i < linhas.length; i++) { var d = /^\[\^([^\]]+)\]:\s*(.*)$/.exec(linhas[i]); if (d) { var corpo = d[2]; while (i + 1 < linhas.length && /^\s{2,}\S/.test(linhas[i + 1])) corpo += ' ' + linhas[++i].trim(); ctx.defs[d[1]] = corpo; } else resto.push(linhas[i]); }
  linhas = resto; i = 0;
  while (i < linhas.length) {
    var l = linhas[i];
    if (!l.trim()) { i++; continue; }
    var h = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(l);
    if (h) { out.push('<h' + h[1].length + '>' + mdInline(h[2], ctx) + '</h' + h[1].length + '>'); i++; continue; }
    if (/^\s*([*\-_])(\s*\1){2,}\s*$/.test(l)) { out.push('<hr/>'); i++; continue; }
    if (/^>\s?/.test(l)) { var q = []; while (i < linhas.length && /^>\s?/.test(linhas[i])) { q.push(linhas[i].replace(/^>\s?/, '')); i++; } out.push('<blockquote>' + q.join('\n').split(/\n\s*\n/).map(function (p) { return '<p>' + mdInline(p.replace(/\n/g, ' '), ctx) + '</p>'; }).join('') + '</blockquote>'); continue; }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
      var ord = /^\s*\d/.test(l), it = [];
      while (i < linhas.length && /^\s*([-*+]|\d+[.)])\s+/.test(linhas[i])) { var item = linhas[i].replace(/^\s*([-*+]|\d+[.)])\s+/, ''); i++; while (i < linhas.length && /^\s{2,}\S/.test(linhas[i])) item += ' ' + linhas[i++].trim(); it.push('<li>' + mdInline(item, ctx) + '</li>'); }
      out.push((ord ? '<ol>' : '<ul>') + it.join('') + (ord ? '</ol>' : '</ul>')); continue;
    }
    if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{3,}/.test(linhas[i + 1] || '')) {
      var cel = function (r) { return r.trim().replace(/^\||\|$/g, '').split('|').map(function (c) { return c.trim(); }); };
      var cab = cel(l); i += 2; var rows = [];
      while (i < linhas.length && /^\s*\|.*\|\s*$/.test(linhas[i])) rows.push(cel(linhas[i++]));
      out.push('<table><thead><tr>' + cab.map(function (c) { return '<th>' + mdInline(c, ctx) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + mdInline(c, ctx) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>');
      continue;
    }
    var par = [l]; i++;
    while (i < linhas.length && linhas[i].trim() && !/^(#{1,6}\s|>|\s*([-*+]|\d+[.)])\s+|\s*\|)/.test(linhas[i])) par.push(linhas[i++]);
    out.push('<p>' + mdInline(par.join(' ').trim(), ctx) + '</p>');
  }
  if (ctx.ordem.length) out.push('<ol>' + ctx.ordem.map(function (id, k) { return '<li id="footnote-' + (k + 1) + '"><p>' + mdInline(ctx.defs[id] || '', { ordem: [], defs: {} }) + '</p></li>'; }).join('') + '</ol>');
  return { html: out.join('\n'), meta: { titulo: meta.titulo || meta.title || '', autor: meta.autor || meta.author || '', subtitulo: meta.subtitulo || meta.subtitle || '' }, avisos: [] };
}
function lerTxt(texto) {
  texto = texto.replace(/\r\n?/g, '\n');
  var blocos = /\n\s*\n/.test(texto) ? texto.split(/\n\s*\n+/) : texto.split('\n');
  return { html: blocos.map(function (b) { b = b.replace(/\s*\n\s*/g, ' ').trim(); return b ? '<p>' + esc(b) + '</p>' : ''; }).join('\n'), meta: {}, avisos: [] };
}
function lerHtml(texto) {
  var d = new DOMParser().parseFromString(texto, 'text/html');
  var t = d.querySelector('title');
  return { html: d.body ? d.body.innerHTML : texto, meta: { titulo: t ? txt(t) : '' }, avisos: [] };
}
function decodificarTexto(buf) {
  var u = new Uint8Array(buf);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u); } catch (e) { return new TextDecoder('windows-1252').decode(u); }
}
function lerArquivo(file) {
  return file.arrayBuffer().then(function (buf) { return lerBytes(buf, file.name); });
}
/* ───────────────────────── 1b. OUTROS FORMATOS DE MANUSCRITO ─────────────────────────
   O tipo é reconhecido pelo conteúdo (assinatura do arquivo), não só pela extensão: .docx, .docm,
   .dotx, .odt, .ott, .fodt, .doc (Word 97-2003), .rtf, .pdf (com texto ou digitalizado), .epub, .pages,
   .tex, .md, .txt, .html e imagens de páginas (.jpg, .png, .webp, .gif, .bmp, .tif). PDF digitalizado e
   imagens são transcritos pelo serviço (visão), quando há chave configurada. */
function assinatura(u) {
  var h = function (i) { return u[i]; }, ini = String.fromCharCode.apply(null, u.subarray(0, Math.min(u.length, 64)));
  if (h(0) === 0x50 && h(1) === 0x4B) return 'zip';
  if (/^%PDF-/.test(ini)) return 'pdf';
  if (/^\{\\rtf/.test(ini)) return 'rtf';
  if (h(0) === 0xD0 && h(1) === 0xCF && h(2) === 0x11 && h(3) === 0xE0) return 'cfb';
  if (h(0) === 0xFF && h(1) === 0xD8) return 'jpeg';
  if (h(0) === 0x89 && ini.slice(1, 4) === 'PNG') return 'png';
  if (/^GIF8/.test(ini)) return 'gif';
  if (/^RIFF....WEBP/.test(ini)) return 'webp';
  if (/^BM/.test(ini) && u.length > 54) return 'bmp';
  if (/^(II\*\0|MM\0\*)/.test(ini)) return 'tiff';
  return '';
}
async function lerZip(buf, nome) {
  var z = await window.JSZip.loadAsync(buf);
  if (z.file('word/document.xml')) return lerDocx(buf);
  var mt = z.file('mimetype') ? (await z.file('mimetype').async('string')).trim() : '';
  if (/epub/.test(mt) || z.file('META-INF/container.xml') && !z.file('content.xml')) return lerEpub(z);
  if (z.file('xl/workbook.xml')) return lerXlsx(z);
  if (z.file('ppt/presentation.xml')) return lerPptx(z);
  if (z.file('content.xml') && /presentation/.test(mt)) return lerOdp(z);
  if (z.file('content.xml') && /spreadsheet/.test(mt)) return lerOds(z);
  if (z.file('content.xml')) return lerOdt(buf);
  // Apple Pages: o pacote traz uma prévia em PDF do documento inteiro
  var prev = z.file('QuickLook/Preview.pdf') || z.file('preview.pdf') || z.file(/Preview\.pdf$/i)[0];
  if (prev && prev.async) { var r = await lerPdf(await prev.async('arraybuffer')); r.avisos.push('Arquivo do Pages lido pela prévia em PDF embutida: estilos de título e notas podem não ser reconhecidos. Para resultado exato, exporte do Pages em Word (.docx).'); return r; }
  if (/\.pages$/i.test(nome)) throw new Error('Este arquivo do Pages não traz prévia em PDF. No Pages, use Arquivo > Exportar para > Word (.docx) e envie o .docx.');
  var docs = z.file(EXT_MANUSCRITO).filter(function (f) { return !f.dir && !/(^|\/)(__MACOSX|\.)/.test(f.name); });
  if (docs.length === 1) return lerBytes(await docs[0].async('arraybuffer'), docs[0].name);
  if (docs.length > 1) { var itens = []; for (var f of docs) itens.push({ nome: f.name, buf: await f.async('arraybuffer') }); return lerVarios(itens); }
  throw new Error('Arquivo compactado sem manuscrito reconhecível.');
}
async function lerEpub(z) {
  var cont = await z.file('META-INF/container.xml').async('string');
  var opfPath = (/full-path="([^"]+)"/.exec(cont) || [])[1]; if (!opfPath) throw new Error('EPUB sem arquivo OPF.');
  var base = opfPath.replace(/[^\/]*$/, ''), opf = new DOMParser().parseFromString(await z.file(opfPath).async('string'), 'application/xml');
  var man = {}; Array.prototype.forEach.call(opf.getElementsByTagName('item'), function (it) { man[it.getAttribute('id')] = it; });
  function resolver(dir, href) { var p = (dir + href).split('/'), out = []; p.forEach(function (x) { if (x === '..') out.pop(); else if (x !== '.' && x !== '') out.push(x); }); return out.join('/'); }
  var partes = [];
  for (var ir of Array.prototype.slice.call(opf.getElementsByTagName('itemref'))) {
    var it = man[ir.getAttribute('idref')]; if (!it || /nav/.test(it.getAttribute('properties') || '')) continue;
    var href = resolver(base, decodeURIComponent(it.getAttribute('href'))), f = z.file(href); if (!f) continue;
    var d = new DOMParser().parseFromString(await f.async('string'), /xhtml|xml/.test(it.getAttribute('media-type') || '') ? 'application/xhtml+xml' : 'text/html');
    if (d.getElementsByTagName('parsererror').length) d = new DOMParser().parseFromString(await f.async('string'), 'text/html');
    var corpo = d.body || d.getElementsByTagName('body')[0]; if (!corpo) continue;
    var dir = href.replace(/[^\/]*$/, '');
    for (var im of Array.prototype.slice.call(corpo.querySelectorAll('img,image'))) {
      var src = im.getAttribute('src') || im.getAttribute('xlink:href') || im.getAttribute('href'); if (!src || /^data:/.test(src)) continue;
      var fi = z.file(resolver(dir, decodeURIComponent(src))); if (!fi) continue;
      var ext = (src.split('.').pop() || '').toLowerCase(), mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp' }[ext] || 'image/jpeg';
      var n = d.createElement('img'); n.setAttribute('src', 'data:' + mime + ';base64,' + await fi.async('base64')); n.setAttribute('alt', im.getAttribute('alt') || ''); im.parentNode.replaceChild(n, im);
    }
    partes.push(corpo.innerHTML);
  }
  var DC = 'http://purl.org/dc/elements/1.1/', t = opf.getElementsByTagNameNS(DC, 'title')[0], c = opf.getElementsByTagNameNS(DC, 'creator')[0];
  return { html: partes.join('\n'), meta: { titulo: t ? txt(t) : '', autor: c ? txt(c) : '' }, avisos: ['EPUB convertido a partir do texto de cada capítulo; confira títulos e notas.'] };
}
async function lerFodt(texto) {
  var z = new window.JSZip(); z.file('content.xml', texto); z.file('styles.xml', texto); z.file('meta.xml', texto);
  var r = await lerOdt(await z.generateAsync({ type: 'arraybuffer' }));
  if (/<office:binary-data/.test(texto)) r.avisos.push('Imagens embutidas no ODT plano (.fodt) não foram importadas; envie-as em .odt ou .docx.');
  return r;
}

/* títulos inferidos em textos sem estilos (PDF, .doc sem estilos, texto puro) */
var RX_SECAO_CONHECIDA = /^(introdu[cç][aã]o|conclus[aã]o|considera[cç][oõ]es finais|refer[eê]ncias( bibliogr[aá]ficas)?|bibliografia|agradecimentos|apresenta[cç][aã]o|pref[aá]cio|posf[aá]cio|resumo|abstract|ap[eê]ndices?|anexos?|gloss[aá]rio|lista de [a-zçãéêíóú ]+|sobre (os|as|o|a) autor(es|as|a)?)\s*$/i;
function classeTitulo(t) {
  t = String(t || '').replace(/\s+/g, ' ').trim(); if (t.length < 3 || t.length > 150) return null;
  if (/(\.{3,}|…{2,}|\s{3,})\s*\d{1,4}$|,\s*p\.\s*\d+\s*$/.test(t)) return null;   // linha de sumário
  if (/^(cap[ií]tulo|parte)\s+([\dIVXLC]+|[a-zçãéêíóú]+)\b/i.test(t) && t.length < 140) return { nv: 1, forte: 1, cap: 1 };
  if (RX_SECAO_CONHECIDA.test(t)) return { nv: 1, forte: 1 };
  if (/^notas( d[oa]s? .{1,60})?$/i.test(t)) return { num: 1 };   // notas ao fim do capítulo: seção do capítulo
  if (/[.;,:!?]$/.test(t)) return null;
  var m = /^(\d{1,2})((?:\.\d{1,2}){0,3})\.?\s+[A-ZÀ-Ý]/.exec(t);
  if (m && t.length < 120) return { num: 1 + (m[2] ? m[2].split('.').length - 1 : 0) };
  if (t === t.toUpperCase() && /[A-ZÀ-Ý]{3}/.test(t) && t.length < 90 && t.split(/\s+/).length <= 12 && !/\d{3,}/.test(t)) return { caps: 1 };
  return null;
}
function nivelTitulo(t) { var c = classeTitulo(t); return c ? (c.nv || c.num || 1) : 0; }
/* aplica as classes a uma sequência de blocos {t (texto), c (classe ou null), nvFonte (nível pelo corpo de letra)}:
   nada vira título antes do primeiro título forte (folha de rosto, ficha); seções numeradas descem um nível
   quando o livro tem capítulos */
function estruturarTitulos(blocos) {
  var temCap = blocos.some(function (b) { return b.c && b.c.cap; }), ini = blocos.findIndex(function (b) { return (b.c && b.c.forte) || b.nvFonte === 1; });
  if (ini < 0) ini = blocos.findIndex(function (b) { return b.c || b.nvFonte; });
  blocos.forEach(function (b, i) {
    b.nv = 0; if (i < ini) return;
    if (b.c && b.c.nv) b.nv = b.c.nv;
    else if (b.nvFonte) b.nv = b.nvFonte;
    else if (b.c && b.c.num) b.nv = Math.min(3, b.c.num + (temCap ? 1 : 0));
    else if (b.c && b.c.caps) b.nv = temCap ? 2 : 1;
  });
  return blocos;
}
function htmlDeBlocos(blocos) { return blocos.map(function (b) { return b.fig ? '<p><img src="' + b.fig + '" alt="' + esc(b.alt || '') + '"></p>' : b.titDoc ? '<p class="titulo-doc">' + b.h + '</p>' : b.nv ? '<h' + b.nv + '>' + b.h + '</h' + b.nv + '>' : b.cit ? '<blockquote><p>' + b.h + '</p></blockquote>' : '<p>' + b.h + '</p>'; }).join('\n'); }
function notasMammoth(notas) { return notas.length ? '<ol>' + notas.map(function (n, i) { return '<li id="footnote-' + (i + 1) + '"><p>' + n + '</p></li>'; }).join('') + '</ol>' : ''; }
function refNota(k) { return '<sup><a href="#footnote-' + k + '" id="footnote-ref-' + k + '">[' + k + ']</a></sup>'; }

/* ── RTF ── */
function lerRtf(s) {
  var i = 0, n = s.length, st = { b: 0, i: 0, sup: 0, uc: 1, dest: '', skip: 0 }, pilha = [];
  var paras = [], para = [], estilos = {}, pEstilo = -1, pNivel = -1, intbl = 0, notas = [], notaAtual = null, linhaTab = [], celula = [], tabela = [], meta = {}, imagens = 0;
  var dec = new TextDecoder('windows-1252'), estiloNome = '', estiloNum = -1, campoInfo = '', pictHex = '', pictTipo = '';
  var IGNORAR = /^(fonttbl|colortbl|filetbl|revtbl|rsidtbl|listtable|listoverridetable|generator|xmlnstbl|themedata|colorschememapping|datastore|latentstyles|pgdsctbl|header|headerl|headerr|headerf|footer|footerl|footerr|footerf|ftnsep|ftnsepc|ftncn|aftnsep|aftnsepc|aftncn|pntext|listtext|fldinst|bkmkstart|bkmkend|nonshppict|objdata|xe|tc|mmathPr|userprops|docvar|protusertbl|wgrffmtfilter|operator|template|company|keywords|comment|doccomm|hlinkbase|nonesttables|annotation|atnid|atnauthor|atrfstart|atrfend|atndate|atnref|shpinst|sp|sn|sv|panose|falt|fname|datafield)$/;
  function emitir(t) {
    if (st.skip || !t) return;
    if (st.dest === 'stylesheet') { estiloNome += t; return; }
    if (st.dest === 'info') { campoInfo += t; return; }
    if (st.dest === 'pict') { pictHex += t.replace(/[^0-9a-fA-F]/g, ''); return; }
    (notaAtual ? notaAtual.para : para).push({ t: t, b: st.b, i: st.i, sup: st.sup });
  }
  function runsHtml(runs) {
    var h = '', a = { b: 0, i: 0, sup: 0 };
    function fecha() { if (a.sup) h += '</sup>'; if (a.i) h += '</em>'; if (a.b) h += '</strong>'; a = { b: 0, i: 0, sup: 0 }; }
    runs.forEach(function (r) {
      if (r.html) { fecha(); h += r.html; return; }
      if (r.b !== a.b || r.i !== a.i || r.sup !== a.sup) { fecha(); if (r.b) h += '<strong>'; if (r.i) h += '<em>'; if (r.sup) h += '<sup>'; a = { b: r.b, i: r.i, sup: r.sup }; }
      h += esc(r.t);
    });
    fecha(); return h.replace(/\s+/g, ' ').trim();
  }
  function fimPara() {
    if (notaAtual) { var hn = runsHtml(notaAtual.para); if (hn) notaAtual.partes.push(hn); notaAtual.para = []; return; }
    var h = runsHtml(para); para = [];
    if (intbl) { celula.push(h); return; }
    fecharTabela();
    if (!h) return;
    var nome = (estilos[pEstilo] || '').toLowerCase(), m = /(heading|t[ií]tulo|überschrift|titre)\s*(\d)/.exec(nome), nv = m ? +m[2] : (pNivel >= 0 && pNivel < 6 ? pNivel + 1 : 0);
    if (!nv && /^(title|t[ií]tulo)$/.test(nome)) { paras.push('<p class="titulo-doc">' + h + '</p>'); return; }
    if (nv) paras.push('<h' + Math.min(nv, 6) + '>' + h + '</h' + Math.min(nv, 6) + '>');
    else if (/quote|cita[cç][aã]o|citation/.test(nome)) paras.push('<blockquote><p>' + h + '</p></blockquote>');
    else paras.push('<p>' + h + '</p>');
  }
  function fecharTabela() { if (tabela.length) { paras.push('<table>' + tabela.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>'); tabela = []; } }
  function palavra(w, p) {
    if (st.dest === 'pict') { if (/^(pngblip|jpegblip)$/.test(w)) pictTipo = w === 'pngblip' ? 'image/png' : 'image/jpeg'; return; }
    switch (w) {
      case 'par': case 'sect': fimPara(); break;
      case 'line': emitir('\n'); break;
      case 'tab': emitir(' '); break;
      case 'page': fimPara(); break;
      case 'pard': pEstilo = -1; pNivel = -1; intbl = 0; break;
      case 'intbl': intbl = 1; break;
      case 'cell': fimParaCelula(); break;
      case 'row': if (celula.length || linhaTab.length) { if (celula.length) linhaTab.push(celula.join('<br>')); } if (linhaTab.length) tabela.push(linhaTab); linhaTab = []; celula = []; break;
      case 's': if (st.dest === 'stylesheet') estiloNum = p; else pEstilo = p; break;
      case 'outlinelevel': pNivel = p; break;
      case 'b': st.b = p === 0 ? 0 : 1; break;
      case 'i': st.i = p === 0 ? 0 : 1; break;
      case 'super': case 'up': st.sup = p === 0 ? 0 : 1; break;
      case 'nosupersub': case 'sub': st.sup = 0; break;
      case 'plain': st.b = 0; st.i = 0; st.sup = 0; break;
      case 'uc': st.uc = p; break;
      case 'u': emitir(String.fromCharCode(p < 0 ? p + 65536 : p)); i = pularFallback(i, st.uc); break;
      case 'emdash': emitir('—'); break; case 'endash': emitir('–'); break;
      case 'lquote': emitir('‘'); break; case 'rquote': emitir('’'); break; case 'ldblquote': emitir('“'); break; case 'rdblquote': emitir('”'); break;
      case 'bullet': emitir('•'); break; case '~': emitir(' '); break; case '_': emitir('-'); break;
      case 'chftn': break;
    }
  }
  function fimParaCelula() { var h = runsHtml(para); para = []; celula.push(h); linhaTab.push(celula.filter(Boolean).join('<br>')); celula = []; }
  function pularFallback(k, quant) { for (var q = 0; q < quant && k < n; q++) { if (s[k] === '\\' && s[k + 1] === "'") k += 4; else if (s[k] === '\\' || s[k] === '{' || s[k] === '}') break; else k++; } return k; }
  while (i < n) {
    var c = s[i];
    if (c === '{') { pilha.push(Object.assign({}, st, { notaAntes: notaAtual })); i++; if (s[i] === '\\' && s[i + 1] === '*') { st.skip = 1; i += 2; } continue; }
    if (c === '}') {
      var saindo = st;
      if (saindo.dest === 'stylesheet' && estiloNum >= 0 && pilha.length && pilha[pilha.length - 1].dest === 'stylesheet') { estilos[estiloNum] = estiloNome.replace(/;.*$/, '').trim(); estiloNome = ''; estiloNum = -1; }
      if (saindo.dest === 'pict' && pictHex && pictTipo && !(pilha.length && pilha[pilha.length - 1].dest === 'pict')) { var bytes = new Uint8Array(pictHex.length / 2); for (var k = 0; k < bytes.length; k++) bytes[k] = parseInt(pictHex.substr(k * 2, 2), 16); para.push({ html: '<img src="data:' + pictTipo + ';base64,' + bufParaB64(bytes) + '" alt="">' }); imagens++; pictHex = ''; pictTipo = ''; }
      if (saindo.dest && saindo.dest.indexOf('info:') === 0 && !(pilha.length && pilha[pilha.length - 1].dest === saindo.dest)) { meta[saindo.dest.slice(5)] = campoInfo.trim(); campoInfo = ''; }
      if (saindo.dest === 'footnote' && !(pilha.length && pilha[pilha.length - 1].dest === 'footnote')) { var hn = runsHtml(notaAtual.para); if (hn) notaAtual.partes.push(hn); notas[notaAtual.k - 1] = notaAtual.partes.join('</p><p>'); notaAtual = null; }
      st = pilha.pop() || st; i++; continue;
    }
    if (c === '\\') {
      var d = s[i + 1];
      if (d === "'") { emitir(dec.decode(new Uint8Array([parseInt(s.substr(i + 2, 2), 16)]))); i += 4; continue; }
      if (d === '\\' || d === '{' || d === '}') { emitir(d); i += 2; continue; }
      if (d === '~' || d === '_' || d === '-') { if (d !== '-') palavra(d, null); i += 2; continue; }
      if (d === '\n' || d === '\r') { fimPara(); i += 2; continue; }
      var m = /^([a-zA-Z]+)(-?\d+)? ?/.exec(s.slice(i + 1, i + 40));
      if (!m) { i += 2; continue; }
      var w = m[1], p = m[2] != null ? parseInt(m[2], 10) : null; i += 1 + m[0].length;
      if (w === 'stylesheet') { st.dest = 'stylesheet'; continue; }
      if (w === 'info') { st.dest = 'info'; continue; }
      if (st.dest === 'info' && /^(title|author|subject)$/.test(w)) { st.dest = 'info:' + w; campoInfo = ''; continue; }
      if (w === 'pict') { st.dest = 'pict'; continue; }
      if (w === 'footnote') { st.dest = 'footnote'; var k2 = notas.length + 1; notas.push(''); para.push({ html: refNota(k2) }); notaAtual = { k: k2, para: [], partes: [] }; continue; }
      if (IGNORAR.test(w)) { st.skip = 1; continue; }
      if (w === 'fldrslt') { st.skip = 0; continue; }
      palavra(w, p); continue;
    }
    if (c === '\r' || c === '\n') { i++; continue; }
    var j = i; while (j < n && s[j] !== '\\' && s[j] !== '{' && s[j] !== '}' && s[j] !== '\r' && s[j] !== '\n') j++;
    emitir(s.slice(i, j)); i = j;
  }
  fimPara(); fecharTabela();
  var avisos = []; if (imagens) avisos.push(imagens + ' imagem(ns) importada(s) do RTF.');
  return { html: paras.join('\n') + notasMammoth(notas), meta: { titulo: meta.title || '', autor: meta.author || '' }, avisos: avisos };
}

/* ── Word 97-2003 (.doc): contêiner OLE (CFB) e tabela de peças do texto ── */
function lerCfb(u8) {
  var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), FIM = 0xFFFFFFFA;
  var ssz = 1 << dv.getUint16(30, true), mssz = 1 << dv.getUint16(32, true);
  var dirIni = dv.getUint32(48, true), corte = dv.getUint32(56, true), mfIni = dv.getUint32(60, true), nMf = dv.getUint32(64, true), difIni = dv.getUint32(68, true), nDif = dv.getUint32(72, true);
  function off(sec) { return (sec + 1) * ssz; }
  var fatSecs = [], k, sec;
  for (k = 0; k < 109; k++) { sec = dv.getUint32(76 + 4 * k, true); if (sec < FIM) fatSecs.push(sec); }
  for (var d = difIni, j = 0; j < nDif && d < FIM; j++) { var o = off(d); for (k = 0; k < ssz / 4 - 1; k++) { sec = dv.getUint32(o + 4 * k, true); if (sec < FIM) fatSecs.push(sec); } d = dv.getUint32(o + ssz - 4, true); }
  var fat = []; fatSecs.forEach(function (s) { var o = off(s); for (var q = 0; q < ssz / 4; q++) fat.push(dv.getUint32(o + 4 * q, true)); });
  function cadeia(ini, tab) { var out = [], s = ini, g = 0; while (s < FIM && g++ < 4e6) { out.push(s); s = tab[s]; } return out; }
  function lerCadeia(ini, tam) { var secs = cadeia(ini, fat), b = new Uint8Array(secs.length * ssz); secs.forEach(function (s, x) { b.set(u8.subarray(off(s), off(s) + ssz), x * ssz); }); return tam != null ? b.subarray(0, tam) : b; }
  var dir = lerCadeia(dirIni), ent = [];
  for (var p = 0; p + 128 <= dir.length; p += 128) {
    var dd = new DataView(dir.buffer, dir.byteOffset + p, 128), nl = dd.getUint16(64, true), nome = '';
    for (var c = 0; c < nl / 2 - 1; c++) nome += String.fromCharCode(dd.getUint16(c * 2, true));
    ent.push({ nome: nome, tipo: dir[p + 66], ini: dd.getUint32(116, true), tam: dd.getUint32(120, true) });
  }
  var mini = ent[0] ? lerCadeia(ent[0].ini, ent[0].tam) : new Uint8Array(0), minifat = [];
  if (nMf) { var mf = lerCadeia(mfIni), mdv = new DataView(mf.buffer, mf.byteOffset, mf.byteLength); for (k = 0; k < mf.length / 4; k++) minifat.push(mdv.getUint32(k * 4, true)); }
  return {
    stream: function (nome) {
      var e = ent.find(function (x) { return x.nome === nome && x.tipo === 2; }); if (!e) return null;
      if (e.tam < corte) { var secs = cadeia(e.ini, minifat), b = new Uint8Array(secs.length * mssz); secs.forEach(function (s, x) { b.set(mini.subarray(s * mssz, (s + 1) * mssz), x * mssz); }); return b.subarray(0, e.tam); }
      return lerCadeia(e.ini, e.tam);
    }
  };
}
function lerDoc(buf) {
  var cfb = lerCfb(new Uint8Array(buf)), wd = cfb.stream('WordDocument');
  if (!wd) throw new Error('Arquivo .doc sem o conteúdo do Word (talvez seja de outro programa). Salve-o como .docx e envie de novo.');
  var dv = new DataView(wd.buffer, wd.byteOffset, wd.byteLength), u16 = function (b, o) { return b[o] | b[o + 1] << 8; }, u32 = function (b, o) { return (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0; };
  if (dv.getUint16(0, true) !== 0xA5EC) throw new Error('Formato do Word anterior ao Word 97. Abra no Word ou no LibreOffice e salve como .docx.');
  var flags = dv.getUint16(0x0A, true);
  if (flags & 0x0100) throw new Error('O arquivo .doc está protegido por senha. Retire a senha no Word e envie de novo.');
  var tab = cfb.stream(flags & 0x0200 ? '1Table' : '0Table'); if (!tab) throw new Error('Arquivo .doc incompleto (sem tabela de texto).');
  var F = function (o) { return dv.getUint32(o, true); };
  var ccpText = dv.getInt32(0x4C, true), ccpFtn = dv.getInt32(0x50, true);
  // tabela de peças: posição de cada trecho do texto no arquivo
  var clx = tab.subarray(F(0x01A2), F(0x01A2) + F(0x01A6)), p = 0;
  while (clx[p] === 0x01) p += 3 + u16(clx, p + 1);
  if (clx[p] !== 0x02) throw new Error('Não foi possível ler o texto deste .doc. Salve-o como .docx e envie de novo.');
  var lcb = u32(clx, p + 1), plc = clx.subarray(p + 5, p + 5 + lcb), np = (lcb - 4) / 12, cps = [], pfc = [], pcomp = [], partes = [];
  var dec1252 = new TextDecoder('windows-1252'), dec16 = new TextDecoder('utf-16le');
  for (var k = 0; k <= np; k++) cps.push(u32(plc, 4 * k));
  for (k = 0; k < np; k++) {
    var fc = u32(plc, 4 * (np + 1) + 8 * k + 2), len = cps[k + 1] - cps[k], comp = !!(fc & 0x40000000);
    pcomp.push(comp); pfc.push(comp ? (fc & 0x3FFFFFFF) / 2 : fc);
    partes.push(comp ? dec1252.decode(wd.subarray(pfc[k], pfc[k] + len)) : dec16.decode(wd.subarray(fc, fc + 2 * len)));
  }
  var texto = partes.join('');
  function fcDe(cp) { var a = 0, b = np - 1; while (a < b) { var m = (a + b + 1) >> 1; if (cps[m] <= cp) a = m; else b = m - 1; } return pcomp[a] ? pfc[a] + (cp - cps[a]) : pfc[a] + 2 * (cp - cps[a]); }
  // propriedades: sprm e seus operandos
  function sprms(g) {
    var out = {}, i = 0;
    while (i + 2 <= g.length) {
      var s = u16(g, i), spra = s >> 13, tam = [1, 1, 2, 4, 2, 2, -1, 3][spra], op = i + 2;
      if (tam < 0) { if (s === 0xD608 || s === 0xD606) { tam = u16(g, i + 2) + 1; op = i + 2; } else { tam = g[i + 2]; op = i + 3; } }
      out[s] = tam === 4 ? u32(g, op) : tam === 2 ? u16(g, op) : g[op]; i = op + tam;
    }
    return out;
  }
  function lerBte(fcPlc, lcbPlc, tipo) {
    var runs = []; if (!lcbPlc) return runs;
    var pl = tab.subarray(fcPlc, fcPlc + lcbPlc), n = (lcbPlc - 4) / 8;
    for (var j = 0; j < n; j++) {
      var pn = u32(pl, 4 * (n + 1) + 4 * j) & 0x3FFFFF, pg = wd.subarray(pn * 512, pn * 512 + 512); if (pg.length < 512) continue;
      var crun = pg[511];
      for (var r = 0; r < crun; r++) {
        var ini = u32(pg, 4 * r), fim = u32(pg, 4 * (r + 1)), info = { ini: ini, fim: fim, s: {} };
        if (tipo === 'pap') {
          var bo = pg[4 * (crun + 1) + 13 * r] * 2;
          if (bo) { var cb = pg[bo], g, base; if (cb) { base = bo + 1; g = pg.subarray(base, base + 2 * cb - 1); } else { cb = pg[bo + 1]; base = bo + 2; g = pg.subarray(base, base + 2 * cb); } info.istd = u16(g, 0); info.s = sprms(g.subarray(2)); }
        } else {
          var off = pg[4 * (crun + 1) + r] * 2;
          if (off) info.s = sprms(pg.subarray(off + 1, off + 1 + pg[off]));
        }
        runs.push(info);
      }
    }
    return runs.sort(function (a, b) { return a.ini - b.ini; });
  }
  function achar(runs, fc) { var a = 0, b = runs.length - 1, r = null; while (a <= b) { var m = (a + b) >> 1; if (runs[m].ini <= fc) { r = runs[m]; a = m + 1; } else b = m - 1; } return r && fc < r.fim ? r : null; }
  var pap = lerBte(F(0x0102), F(0x0106), 'pap'), chp = lerBte(F(0x00FA), F(0x00FE), 'chp');
  // folha de estilos: identificador interno (sti) e nome de cada estilo
  var estilos = [];
  try {
    var st = tab.subarray(F(0x00A2), F(0x00A2) + F(0x00A6)), cbStshi = u16(st, 0), cstd = u16(st, 2), cbBase = u16(st, 4), q = 2 + cbStshi;
    for (var e = 0; e < cstd && q + 2 <= st.length; e++) {
      var cbStd = u16(st, q); if (!cbStd) { estilos.push(null); q += 2; continue; }
      var sd = st.subarray(q + 2, q + 2 + cbStd), sti = u16(sd, 0) & 0x0FFF, cch = u16(sd, cbBase), nome = '';
      for (var c = 0; c < cch && cbBase + 2 + 2 * c + 1 < sd.length; c++) nome += String.fromCharCode(u16(sd, cbBase + 2 + 2 * c));
      estilos.push({ sti: sti, nome: nome }); q += 2 + cbStd;
    }
  } catch (er) {}
  function ligado(v) { return v === 1 || v === 0x81; }
  // percorre o texto montando parágrafos, tabelas e notas com itálico, negrito e sobrescrito
  function percorrer(ini, fim, aoParagrafo) {
    var runs = [], campo = [];
    for (var cp = ini; cp < fim; cp++) {
      var ch = texto[cp];
      if (ch === '\x13') { campo.push(0); continue; }
      if (ch === '\x14') { if (campo.length) campo[campo.length - 1] = 1; continue; }
      if (ch === '\x15') { campo.pop(); continue; }
      if (campo.some(function (x) { return x === 0; })) continue;
      if (ch === '\r' || ch === '\x07' || ch === '\x0c') { aoParagrafo(runs, achar(pap, fcDe(cp)), ch); runs = []; continue; }
      if (ch === '\x02') { runs.push({ nota: 1 }); continue; }
      if (/[\x00\x01\x03\x04\x05\x08]/.test(ch)) continue;
      var t = ch === '\x0b' ? '\n' : ch === '\x1e' ? '-' : ch === '\x1f' ? '' : ch === '\t' ? ' ' : ch; if (!t) continue;
      var cr = achar(chp, fcDe(cp)), s = cr ? cr.s : {};
      var fmt = { b: ligado(s[0x0835]) ? 1 : 0, i: ligado(s[0x0836]) ? 1 : 0, sup: s[0x2A48] === 1 ? 1 : 0 };
      var ult = runs[runs.length - 1];
      if (ult && !ult.nota && ult.b === fmt.b && ult.i === fmt.i && ult.sup === fmt.sup) ult.t += t; else { fmt.t = t; runs.push(fmt); }
    }
    if (runs.length) aoParagrafo(runs, null, '\r');
  }
  var kNota = 0;
  function html(runs) {
    return runs.map(function (r) {
      if (r.nota) { kNota++; return refNota(kNota); }
      var h = esc(r.t).replace(/\n/g, '<br>'); if (!h.trim()) return h;
      if (r.sup) h = '<sup>' + h + '</sup>'; if (r.i) h = '<em>' + h + '</em>'; if (r.b) h = '<strong>' + h + '</strong>'; return h;
    }).join('').replace(/\s+/g, ' ').replace(/<\/(em|strong)>\s*<\1>/g, ' ').trim();
  }
  var paras = [], linha = [], celula = [], tabela = [], comEstilo = 0;
  function fechaTabela() { if (tabela.length) { paras.push('<table>' + tabela.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>'); tabela = []; } }
  percorrer(0, ccpText, function (runs, pr, fimCh) {
    var s = pr ? pr.s : {}, emTab = s[0x2416] || s[0x6649] > 0, fimLinha = s[0x2417] || s[0x664A];
    var h = html(runs);
    if (emTab) {
      if (fimLinha && fimCh === '\x07') { if (celula.length) { linha.push(celula.join('<br>')); celula = []; } if (linha.length) tabela.push(linha); linha = []; return; }
      if (h) celula.push(h);
      if (fimCh === '\x07') { linha.push(celula.join('<br>')); celula = []; }
      return;
    }
    fechaTabela();
    if (!h) return;
    var est = pr && estilos[pr.istd], nv = 0;
    if (est && est.sti >= 1 && est.sti <= 9) nv = est.sti;
    else if (est && /(heading|t[ií]tulo|überschrift|titre)\s*(\d)/i.test(est.nome)) nv = +/(\d)/.exec(est.nome)[1];
    else if (s[0x2640] != null && s[0x2640] < 9) nv = s[0x2640] + 1;
    if (est && est.sti !== 0) comEstilo++;
    if (est && (est.sti === 62 || /^(title|t[ií]tulo)$/i.test(est.nome))) { paras.push('<p class="titulo-doc">' + h + '</p>'); return; }
    if (nv) { nv = Math.min(nv, 6); paras.push('<h' + nv + '>' + h + '</h' + nv + '>'); return; }
    if (est && /quote|cita[cç][aã]o|citation|zitat/i.test(est.nome)) { paras.push('<blockquote><p>' + h + '</p></blockquote>'); return; }
    paras.push('<p>' + h + '</p>');
  });
  fechaTabela();
  // notas de rodapé: o subdocumento de notas começa cada nota com a marca \x02
  var notas = [], kAntes = kNota; kNota = 0;
  percorrer(ccpText, ccpText + ccpFtn, function (runs) {
    var novo = runs.length && runs[0].nota; if (novo) runs = runs.slice(1);
    var h = html(runs); kNota = 0;
    if (novo || !notas.length) notas.push(h); else if (h) notas[notas.length - 1] += '</p><p>' + h;
  });
  var semEstilos = !paras.some(function (x) { return /^<h\d/.test(x); });
  if (semEstilos) { var bl = paras.map(function (x) { var m = /^<p>(.*)<\/p>$/.exec(x); return m ? { h: m[1], c: classeTitulo(m[1].replace(/<[^>]+>/g, '')), bruto: x } : { bruto: x }; }); estruturarTitulos(bl); paras = bl.map(function (b) { return b.nv ? '<h' + b.nv + '>' + b.h + '</h' + b.nv + '>' : b.bruto; }); }
  var avisos = semEstilos ? ['O .doc não usa estilos de título: os títulos foram inferidos pelo formato das linhas. Confira a estrutura ou aplique os estilos Título 1, 2 e 3 no Word.'] : [];
  if (!/<img/.test(paras.join('')) && cfb.stream('Data')) avisos.push('Imagens do .doc não são importadas; para incluí-las, salve como .docx.');
  return { html: paras.join('\n') + notasMammoth(notas.slice(0, kAntes)), meta: {}, avisos: avisos };
}

/* ── PDF: texto com títulos por corpo de letra, notas de rodapé e junção de linhas e páginas ── */
var _pdfjs = null;
function pdfjs() { if (!_pdfjs) _pdfjs = import(BASE + 'lib/pdf.min.mjs').then(function (m) { m.GlobalWorkerOptions.workerSrc = BASE + 'lib/pdf.worker.min.mjs'; return m; }).catch(function (e) { _pdfjs = null; throw e; }); return _pdfjs; }
async function lerPdf(buf) {
  var pj = await pdfjs();
  var pdf = await pj.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise;
  buf = null;
  // o documento é fechado ao fim da leitura: aberto, ele mantém na memória o PDF inteiro e o que já foi decodificado
  try { return await lerPdfDoc(pj, pdf); } finally { try { await pdf.destroy(); } catch (e) {} }
}
async function lerPdfDoc(pj, pdf) {
  var meta = {}; try { var md = await pdf.getMetadata(); meta.titulo = (md.info && md.info.Title) || ''; meta.autor = (md.info && md.info.Author) || ''; } catch (e) {}
  var pags = [], totalChars = 0, nFiguras = 0;
  for (var pn = 1; pn <= pdf.numPages; pn++) {
    if (pn % 20 === 1 && ui.msg) ui.msg('Lendo o PDF: página ' + pn + ' de ' + pdf.numPages + '…');
    marco('lendo o PDF, página ' + pn + ' de ' + pdf.numPages + ' (' + nFiguras + ' figura(s) extraída(s) até aqui)');
    var pg = await pdf.getPage(pn), vp = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent();
    // nomes reais das fontes (negrito e itálico) ficam disponíveis depois da lista de operações
    var fontes = {}, figuras = [];
    try {
      var ops = await pg.getOperatorList();
      Object.keys(tc.styles).forEach(function (fn) { try { var f = pg.commonObjs.get(fn); fontes[fn] = String((f && (f.name || f.loadedName)) || ''); } catch (e) {} });
      figuras = await imagensDaPagina(pj, pg, ops, vp, tc.items.reduce(function (n, it) { return n + (it.str || '').trim().length; }, 0));
    } catch (e) {}
    var itens = tc.items.filter(function (it) { return it.str && it.str.trim(); }).map(function (it) {
      var t = it.transform, nf = fontes[it.fontName] || '';
      return { s: it.str, x: t[4], y: t[5], tam: Math.hypot(t[2], t[3]) || it.height || 10, w: it.width, it: /italic|oblique|-it\b|kursiv/i.test(nf) || Math.abs(t[2]) > 0.15 * Math.abs(t[3]), ng: /bold|black|heavy|semibold|-bd\b/i.test(nf) };
    });
    itens.sort(function (a, b) { return Math.abs(b.y - a.y) > 2 ? b.y - a.y : a.x - b.x; });
    var linhas = [];
    itens.forEach(function (it) {
      var L = linhas.find(function (l) { return Math.abs(l.yb - it.y) < Math.max(2, l.tam * 0.45) || (it.tam < l.tam * 0.85 && it.y > l.yb && it.y - l.yb < l.tam * 0.6); });
      if (!L) { L = { yb: it.y, tam: it.tam, x0: it.x, x1: it.x + it.w, itens: [] }; linhas.push(L); }
      L.itens.push(it); if (it.tam > L.tam && Math.abs(it.y - L.yb) < 2) { L.tam = it.tam; L.yb = it.y; } L.x0 = Math.min(L.x0, it.x); L.x1 = Math.max(L.x1, it.x + it.w);
    });
    linhas.forEach(function (L) {
      L.itens.sort(function (a, b) { return a.x - b.x; });
      var t = '', h = '', fimAnt = null, emIt = false, nChars = 0, nNeg = 0;
      L.itens.forEach(function (it) {
        var sup = it.tam < L.tam * 0.8 && it.y > L.yb + L.tam * 0.15 && /^\d{1,3}$/.test(it.s.trim());
        var sep = fimAnt != null && it.x - fimAnt > L.tam * 0.18 && !/\s$/.test(t) && !/^\s/.test(it.s) ? ' ' : '';
        var s = sup ? '\u0001' + it.s.trim() + '\u0002' : it.s;
        t += sep + s; fimAnt = it.x + it.w;
        if (!sup) { nChars += it.s.length; if (it.ng) nNeg += it.s.length; }
        var piece = esc(s); if (!sup && it.it !== emIt) { piece = (it.it ? '\u0003' : '\u0004') + piece; emIt = it.it; }
        h += (sep ? ' ' : '') + piece;
      });
      if (emIt) h += '\u0004';
      L.t = t.replace(/\s+/g, ' ').trim(); L.h = h.replace(/\s+/g, ' ').trim(); L.negrito = nChars && nNeg / nChars > 0.8;
      L.pag = pn; L.alturaPag = vp.height; L.larguraPag = vp.width; totalChars += L.t.length;
    });
    // figuras entram como linhas especiais, na altura em que aparecem na página
    figuras.forEach(function (f) { linhas.push({ fig: f.url, yb: f.topo, tam: 0, x0: f.x, x1: f.x + f.w, t: '[figura]', h: '', pag: pn, alturaPag: vp.height, larguraPag: vp.width, alt: f.alt }); nFiguras++; });
    pags.push(linhas.filter(function (L) { return L.t; }).sort(function (a, b) { return b.yb - a.yb; }));
    // libera a página lida (lista de operações, imagens decodificadas): sem isso, livros longos esgotam a memória do navegador
    ops = null; tc = null; try { pg.cleanup(); } catch (e) {}
    if (pn % 15 === 0) { try { await pdf.cleanup(); } catch (e) {} await new Promise(function (ok) { setTimeout(ok, 0); }); }
  }
  // pouco texto selecionável: tenta a transcrição; se o serviço não estiver disponível (sem chave, sem crédito, fora do ar)
  // e o PDF tiver texto, segue com o texto extraído em vez de interromper a produção
  var avisoTexto = '';
  if (totalChars < 80 * pdf.numPages) {
    if (!totalChars) return lerPdfDigitalizado(pdf, meta);
    if (chaveServico() && !AUTO.fora) { try { return await transcreverPdf(pdf, meta); } catch (e) { avisoTexto = 'Transcrição indisponível (' + e.message + '): o livro foi montado com o texto selecionável do PDF. Confira se há páginas só com imagem.'; } }
    else avisoTexto = 'PDF com pouco texto selecionável em algumas páginas: o livro foi montado com o texto que o PDF contém. Confira se há páginas só com imagem.';
  }
  // cabeçalhos e rodapés repetidos e números de página
  var norm = function (t) { return t.replace(/\d+/g, '#').toLowerCase(); }, freq = {};
  pags.forEach(function (ls) { var vis = {}; ls.forEach(function (L) { if (L.yb > L.alturaPag * 0.9 || L.yb < L.alturaPag * 0.1) { var k = norm(L.t); if (!vis[k]) { vis[k] = 1; freq[k] = (freq[k] || 0) + 1; } } }); });
  var rep = Object.keys(freq).filter(function (k) { return freq[k] >= Math.max(3, pdf.numPages * 0.25); });
  pags = pags.map(function (ls) { return ls.filter(function (L) { if (L.fig) return true; var borda = L.yb > L.alturaPag * 0.9 || L.yb < L.alturaPag * 0.1; return !(borda && (rep.indexOf(norm(L.t)) >= 0 || /^\s*[-–]?\s*\d{1,4}\s*[-–]?\s*$/.test(L.t))); }); });
  // corpo do texto (tamanho mais frequente) e tamanhos maiores, que viram níveis de título pela ordem
  var hist = {}; pags.forEach(function (ls) { ls.forEach(function (L) { if (L.fig) return; var k = Math.round(L.tam * 2) / 2; hist[k] = (hist[k] || 0) + L.t.length; }); });
  var corpoTam = +Object.keys(hist).sort(function (a, b) { return hist[b] - hist[a]; })[0] || 10;
  var grandes = Object.keys(hist).map(Number).filter(function (k) { return k >= corpoTam * 1.12 && hist[k] > 20; }).sort(function (a, b) { return b - a; });
  function nvFonte(tam) { var k = Math.round(tam * 2) / 2; if (k < corpoTam * 1.12) return 0; var i = grandes.indexOf(k); if (i < 0) i = grandes.filter(function (g) { return g > k; }).length; return Math.min(3, i + 1); }
  var margem = Math.min.apply(null, pags.reduce(function (a, ls) { return a.concat(ls.filter(function (L) { return Math.abs(L.tam - corpoTam) < 0.6; }).map(function (L) { return L.x0; })); }, [1e9]));
  var blocos = [], notasPag = {}, atual = null, zona = true;
  function fecha() { if (atual) { blocos.push(atual); atual = null; } }
  pags.forEach(function (ls, ip) {
    var corpoLs = [], rod = [], emNota = false;
    var ultimaCorpo = ls.reduce(function (mn, L) { return L.tam >= corpoTam - 0.6 ? Math.min(mn, L.yb) : mn; }, 1e9);
    ls.forEach(function (L) {
      if (L.fig) { corpoLs.push(L); return; }
      if (L.tam < corpoTam * 0.92 && L.yb < ultimaCorpo && L.yb < L.alturaPag * 0.45) { var m = /^(\u0001)?(\d{1,3})(\u0002)?\s*(.*)$/.exec(L.t); if (m && (m[1] || /^\d{1,3}\s/.test(L.t))) { rod.push({ n: m[2], t: m[4] }); emNota = true; return; } if (emNota) { rod[rod.length - 1].t += ' ' + L.t; return; } }
      corpoLs.push(L);
    });
    notasPag[ip] = rod;
    corpoLs.forEach(function (L, i) {
      if (L.fig) { fecha(); blocos.push({ fig: L.fig, alt: L.alt, pag: ip, t: '', h: '' }); return; }
      var ant = i ? corpoLs[i - 1] : null, prox = corpoLs[i + 1], tit = 0;
      if (ant && ant.fig) ant = null;
      var nf = L.t.length < 160 ? nvFonte(L.tam) : 0;
      // linha isolada, curta, que não chega à margem direita: candidata a título no corpo do texto
      var isolada = (!ant || ant.yb - L.yb > L.tam * 1.7) && (!prox || L.yb - prox.yb > L.tam * 1.5) && L.x1 < L.larguraPag * 0.8;
      var c = (nf || isolada || L.negrito) ? classeTitulo(L.t) : null;
      if (nf || (c && (isolada || L.negrito))) tit = 1;
      if (zona && c && c.forte) zona = false;
      if (tit) {
        // título de várias linhas: mesma fonte e linhas próximas
        if (!zona && atual && atual.tit && Math.abs(atual.tam - L.tam) < 0.6 && ant && ant.yb - L.yb < L.tam * 2.2 && !(c && c.cap)) { atual.t += ' ' + L.t; atual.h += ' ' + L.h; return; }
        fecha(); atual = { tit: 1, t: L.t, h: L.h, tam: L.tam, nvFonte: nf, pag: ip }; return;
      }
      var novoPar = !atual || atual.tit || (ant && ant.yb - L.yb > corpoTam * 1.75) || (L.x0 > margem + corpoTam * 0.8 && L.x0 < margem + corpoTam * 4) || (ant && ant.x1 < ant.larguraPag * 0.72 && /[.!?:”"»)]$/.test(ant.t));
      if (!ant && atual && !atual.tit) novoPar = /[.!?:”"»]$/.test(atual.t) && /^[A-ZÀ-Ý“"«(—–-]/.test(L.t);
      if (zona && ant && L.x1 < L.larguraPag * 0.8 && ant.x1 < ant.larguraPag * 0.8) novoPar = true;
      if (novoPar) { fecha(); atual = { t: L.t, h: L.h, pag: ip, cit: L.x0 > margem + corpoTam * 2 && L.tam < corpoTam * 0.97 }; }
      else if (/[A-Za-zÀ-ÿ]-$/.test(atual.t) && /^[a-zà-ÿ]/.test(L.t)) { atual.t = atual.t.slice(0, -1) + L.t; atual.h = atual.h.replace(/-(\u0004?)$/, '$1') + L.h; }
      else { atual.t += ' ' + L.t; atual.h += ' ' + L.h; }
    });
  });
  fecha();
  blocos.forEach(function (b) { if (b.tit) b.c = classeTitulo(b.t) || (b.nvFonte ? {} : null); });
  estruturarTitulos(blocos);
  var iForte = blocos.findIndex(function (b) { return b.nv; }), noRosto = blocos.slice(0, iForte < 0 ? 0 : iForte).filter(function (b) { return b.tam; });
  if (noRosto.length) {
    // o título é o bloco de maior corpo seguido de um bloco de outro corpo (subtítulo); nomes de autores no mesmo corpo vêm em sequência
    var mx = Math.max.apply(null, noRosto.map(function (b) { return b.tam; })), cand = noRosto.filter(function (b) { return Math.abs(b.tam - mx) < 0.6; });
    var tituloB = cand.find(function (b) { var j = blocos.indexOf(b), nx = blocos[j + 1]; return !nx || !nx.tam || Math.abs(nx.tam - mx) >= 0.6; }) || cand[0];
    tituloB.titDoc = 1; if (!meta.titulo) meta.titulo = tituloB.t;
  }
  // chamadas de nota: número sobrescrito ligado à nota da mesma página (ou da seguinte)
  var notas = [], kNota = 0;
  blocos.forEach(function (b) {
    b.h = b.h.replace(/\u0001(\d{1,3})\u0002/g, function (m, num) {
      for (var d = 0; d <= 1; d++) { var lista = notasPag[b.pag + d] || [], x = lista.find(function (r) { return r.n === num && !r.usada; }); if (x) { x.usada = true; notas.push(esc(x.t.replace(/[\u0001-\u0004]/g, ''))); kNota++; return refNota(kNota); } }
      return '<sup>' + num + '</sup>';
    }).replace(/\u0003([^\u0004]*)\u0004/g, function (m, x) { return x.trim() ? '<em>' + x + '</em>' : x; }).replace(/[\u0001-\u0004]/g, '');
  });
  var soltas = Object.keys(notasPag).reduce(function (a, k) { return a + notasPag[k].filter(function (r) { return !r.usada; }).length; }, 0);
  var avisos = ['PDF convertido pelo texto e pela posição das linhas: confira títulos, citações longas e notas. Tabelas do PDF chegam como texto; para resultado exato, envie o .docx ou .odt original.'];
  if (nFiguras) avisos.push(nFiguras + ' figura(s) extraída(s) do PDF na posição em que aparecem; confira legendas e textos alternativos.');
  if (soltas) avisos.push(soltas + ' nota(s) de rodapé do PDF sem chamada reconhecida no texto.');
  if (avisoTexto) avisos.push(avisoTexto);
  return { html: htmlDeBlocos(blocos) + notasMammoth(notas), meta: meta, avisos: avisos };
}
/* imagens de uma página do PDF: segue a matriz de transformação das operações de desenho para saber onde cada
   imagem está; ignora vinhetas e ícones pequenos e a imagem de fundo de páginas digitalizadas com texto por cima */
async function imagensDaPagina(pj, pg, ops, vp, textoPag) {
  var O = pj.OPS, pilha = [], ctm = [1, 0, 0, 1, 0, 0], out = [];
  function mult(m, n) { return [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]; }
  for (var i = 0; i < ops.fnArray.length; i++) {
    var fn = ops.fnArray[i], a = ops.argsArray[i];
    if (fn === O.save) pilha.push(ctm.slice());
    else if (fn === O.restore) ctm = pilha.pop() || [1, 0, 0, 1, 0, 0];
    else if (fn === O.transform) ctm = mult(ctm, a);
    else if (fn === O.paintImageXObject || fn === O.paintInlineImageXObject) {
      var w = Math.hypot(ctm[0], ctm[1]), h = Math.hypot(ctm[2], ctm[3]), x = Math.min(ctm[4], ctm[4] + ctm[0] + ctm[2]), y = Math.min(ctm[5], ctm[5] + ctm[1] + ctm[3]);
      // página inteira coberta por imagem: prancha de fotografia (entra) ou digitalização com texto por cima (não entra)
      if (w < vp.width * 0.18 || h < 50 || (w > vp.width * 0.92 && h > vp.height * 0.85 && textoPag > 40)) continue;
      var img = null;
      try { img = fn === O.paintInlineImageXObject ? a[0] : await new Promise(function (ok) { var nm = a[0], obj = String(nm).indexOf('g_') === 0 ? pg.commonObjs : pg.objs; try { obj.get(nm, ok); } catch (e) { ok(null); } setTimeout(function () { ok(null); }, 45000); }); } catch (e) {}
      if (!img || !img.width || img.width < 120) continue;
      var tmp = null, cv = document.createElement('canvas'), esc = Math.min(1, 2000 / Math.max(img.width, img.height)); cv.width = Math.round(img.width * esc); cv.height = Math.round(img.height * esc);
      var g = cv.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height);   // transparência sobre o branco da página (o JPEG não tem canal alfa)
      if (img.bitmap) g.drawImage(img.bitmap, 0, 0, cv.width, cv.height);
      else if (img.data) {
        var tmp = document.createElement('canvas'); tmp.width = img.width; tmp.height = img.height; var tg = tmp.getContext('2d'), id = tg.createImageData(img.width, img.height), n = img.width * img.height, src = img.data, dst = id.data;
        if (src.length >= n * 4) dst.set(src.subarray(0, n * 4));
        else if (src.length >= n * 3) for (var q = 0, r = 0; q < n; q++, r += 3) { dst[q * 4] = src[r]; dst[q * 4 + 1] = src[r + 1]; dst[q * 4 + 2] = src[r + 2]; dst[q * 4 + 3] = 255; }
        else continue;
        tg.putImageData(id, 0, 0); g.drawImage(tmp, 0, 0, cv.width, cv.height);
      } else continue;
      var bl = await new Promise(function (ok) { cv.toBlob(ok, 'image/jpeg', 0.88); });
      if (bl) out.push({ url: URL.createObjectURL(bl), topo: y + h, x: x, w: w, alt: '' });
      cv.width = cv.height = 0; if (tmp) { tmp.width = tmp.height = 0; tmp = null; } img = null;
    }
  }
  return out;
}
/* PDF digitalizado (sem texto selecionável): transcrição pelo serviço quando o serviço está disponível; sem chave,
   sem crédito ou com o serviço fora do ar, reconhecimento de texto (OCR) no próprio navegador, página por página,
   com o Tesseract hospedado no site. O texto de cada página fica guardado neste navegador: se a página cair,
   a leitura retoma de onde parou. */
async function lerPdfDigitalizado(pdf, meta) {
  if (chaveServico() && !AUTO.fora) {
    try { return await transcreverPdf(pdf, meta); }
    catch (e) { if (!e.fatal && !AUTO.fora) throw e; ui.msg('serviço indisponível (' + e.message + '): usando o reconhecimento de texto do próprio navegador.'); }
  }
  return ocrPdf(pdf, meta);
}
var _tess = null;
function tesseractLib() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!_tess) _tess = new Promise(function (ok, erro) { var sc = document.createElement('script'); sc.src = BASE + 'lib/ocr/tesseract.min.js'; sc.onload = function () { ok(window.Tesseract); }; sc.onerror = function () { _tess = null; erro(new Error('não foi possível carregar o leitor de texto (OCR)')); }; document.head.appendChild(sc); });
  return _tess;
}
function ocrCacheDb() { return new Promise(function (ok) { try { var r = indexedDB.open('icet_ebook_ocr', 1); r.onupgradeneeded = function () { r.result.createObjectStore('pg'); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ok(null); }; } catch (e) { ok(null); } }); }
function ocrCache(db, k, v) { return new Promise(function (ok) { if (!db) return ok(null); try { var t = db.transaction('pg', v == null ? 'readonly' : 'readwrite'), st = t.objectStore('pg'); if (v == null) { var r = st.get(k); r.onsuccess = function () { ok(r.result == null ? null : r.result); }; r.onerror = function () { ok(null); }; } else { st.put(v, k); t.oncomplete = function () { ok(v); }; t.onerror = function () { ok(v); }; } } catch (e) { ok(null); } }); }
async function ocrPdf(pdf, meta) {
  var T = await tesseractLib(), N = pdf.numPages, chave = 'v1|' + (pdf.fingerprints ? pdf.fingerprints[0] : '') + '|' + N, db = await ocrCacheDb();
  var nW = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1)), ws = [];
  var textos = new Array(N), feitas = 0, t0 = Date.now(), prox = 1;
  for (var i = 0; i < nW; i++) ws.push(await T.createWorker('por', 1, { workerPath: BASE + 'lib/ocr/worker.min.js', corePath: BASE + 'lib/ocr/', langPath: BASE + 'lib/ocr/', gzip: true }));
  function aviso() {
    var seg = (Date.now() - t0) / 1000, falta = feitas ? Math.round(seg / feitas * (N - feitas) / 60) : 0;
    ui.msg('Lendo o PDF digitalizado (reconhecimento de texto no navegador, sem o serviço): página ' + feitas + ' de ' + N + (feitas > 3 ? ', faltam cerca de ' + falta + ' min' : '') + '. Mantenha a página aberta.');
    marco('reconhecendo o texto do PDF digitalizado, página ' + feitas + ' de ' + N);
  }
  async function trabalhar(w) {
    while (prox <= N) {
      var pn = prox++, k = chave + '|' + pn, t = await ocrCache(db, k);
      if (t == null) {
        var pg = await pdf.getPage(pn), vp0 = pg.getViewport({ scale: 1 }), esc2 = Math.min(2.4, 2000 / Math.max(vp0.width, vp0.height) * 1.4), vp = pg.getViewport({ scale: esc2 });
        var cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
        var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
        await pg.render({ canvasContext: g, viewport: vp }).promise;
        var r = await w.recognize(cv); t = (r && r.data && r.data.text) || '';
        cv.width = cv.height = 0; try { pg.cleanup(); } catch (e) {}
        await ocrCache(db, k, t);
      }
      textos[pn - 1] = t; feitas++; aviso();
      if (feitas % 15 === 0) { try { await pdf.cleanup(); } catch (e) {} }
    }
  }
  aviso();
  try { await Promise.all(ws.map(trabalhar)); } finally { for (var j = 0; j < ws.length; j++) { try { await ws[j].terminate(); } catch (e) {} } }
  return montarTextoOcr(textos, meta);
}
/* páginas de texto do OCR → HTML: tira números de página e cabeçalhos repetidos, junta linhas e palavras
   hifenizadas, une parágrafos que continuam na página seguinte e infere os títulos pela forma das linhas */
function montarTextoOcr(textos, meta) {
  var norm = function (t) { return t.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().toLowerCase(); }, freq = {};
  var pags = textos.map(function (t) { return String(t || '').replace(/\r/g, '').split('\n'); });
  pags.forEach(function (ls) { var v = {}; ls.filter(function (l) { return l.trim(); }).slice(0, 1).concat(ls.filter(function (l) { return l.trim(); }).slice(-1)).forEach(function (l) { var k = norm(l); if (k && !v[k]) { v[k] = 1; freq[k] = (freq[k] || 0) + 1; } }); });
  var repetidas = Object.keys(freq).filter(function (k) { return freq[k] >= Math.max(4, textos.length * 0.2) && k.length < 90; });
  // capa, folha de rosto, ficha e sumário do original: o motor gera os seus; descartados até o fim do sumário
  var ini = 0, iSum = pags.findIndex(function (ls, i) { return i < 40 && ls.some(function (l) { return /^\s*sum[aá]rio\s*$/i.test(l); }); });
  if (iSum >= 0) { ini = iSum + 1; while (ini < pags.length && ini < iSum + 15) { var txt = pags[ini].join(' '), longos = pags[ini].join('\n').split(/\n\s*\n/).filter(function (b) { return b.replace(/\s+/g, ' ').length > 220; }).length; if (longos >= 1 && !/cap[ií]tulo\s+\d+\s*\.?\s+\S.*\s\d{1,3}\s*$/im.test(txt)) break; ini++; } }
  var blocos = [], pulaIndice = false, emRefs = false, capAtual = 0, ROM = { I: 1, V: 5, X: 10, L: 50, C: 100 };
  function romano(r) { var n = 0; r = r.toUpperCase(); for (var i = 0; i < r.length; i++) { var a = ROM[r[i]], b = ROM[r[i + 1]] || 0; n += a < b ? -a : a; } return n; }
  function corrigeTitulo(t) {
    // “Capítulo |” e “Capítulo l” do OCR são “Capítulo I”; numeração de seção sem o ponto (12 → 1.2) dentro do capítulo 1
    t = t.replace(/^(cap[ií]tulo)\s+[|!l](?=\b|\s|$|[.:])/i, '$1 I');
    t = t.replace(/^(cap[ií]tulo\s+[\dIVXLC]+)\s*[!|]+\s*/i, '$1 ');
    var mc = /^cap[ií]tulo\s+(\d{1,2}|[IVXLC]+)\b/i.exec(t); if (mc) capAtual = /\d/.test(mc[1]) ? +mc[1] : romano(mc[1]);
    var ms = /^(\d{2,3})\s+([A-ZÀ-Ý].*)$/.exec(t);
    if (ms && capAtual && ms[1].indexOf(String(capAtual)) === 0 && ms[1].length > String(capAtual).length && t === t.toUpperCase()) t = String(capAtual) + '.' + ms[1].slice(String(capAtual).length) + ' ' + ms[2];
    return t;
  }
  pags.forEach(function (ls, ip) {
    if (ip < ini) return;
    var cheias = ls.map(function (l) { return l.replace(/\s+$/, ''); });
    while (cheias.length && !cheias[0].trim()) cheias.shift(); while (cheias.length && !cheias[cheias.length - 1].trim()) cheias.pop();
    [0, cheias.length - 1].forEach(function (ix, j) { var l = cheias[j ? cheias.length - 1 : 0]; if (l != null && (/^\s*[-–]?\s*\d{1,4}\s*[-–]?\s*$/.test(l) || repetidas.indexOf(norm(l)) >= 0)) { if (j) cheias.pop(); else cheias.shift(); } });
    var txtPag = cheias.join('\n').replace(/^(\s*cap[ií]tulo\s+[\dIVXLC|!l]{1,5})\s*\n/gim, '$1\n\n').replace(/^\s*\[?(\d{1,2})\.([0-9l])\b/gm, function (m, a, b) { return a + '.' + (b === 'l' ? '1' : b); });
    var bs = [];
    txtPag.split(/\n\s*\n+/).forEach(function (b) {
      var linhas = b.split('\n').map(function (l) { return l.trim(); }).filter(Boolean), t = '';
      function caps(l) { return l === l.toUpperCase() && /[A-ZÀ-Ý]{3}/.test(l) && l.length < 100; }
      // linhas iniciais em maiúsculas seguidas de texto comum: título separado do parágrafo
      var k0 = 0; while (k0 < linhas.length - 1 && caps(linhas[k0])) k0++;
      if (k0 && k0 < linhas.length && !caps(linhas[k0])) { bs.push(linhas.slice(0, k0).join(' ')); linhas = linhas.slice(k0); }
      linhas.forEach(function (l) {
        if (/[A-Za-zÀ-ÿ]-$/.test(t) && /^[a-zà-ÿ]/.test(l)) t = t.slice(0, -1) + l;
        else if (t && /[.)]$/.test(t) && /^[A-ZÀ-Ý][A-ZÀ-Ý'’\- ]{2,},\s/.test(l)) { bs.push(t); t = l; }   // nova entrada de referência (SOBRENOME, Nome.)
        else t += (t ? ' ' : '') + l;
      });
      if (t) bs.push(t);
    });
    bs = bs.map(function (t) { return t.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    bs.forEach(function (t, k) {
      var ant = blocos[blocos.length - 1];
      if (ant && !ant.c && !ant.nvF && !/[.!?:”"»)]$/.test(ant.t) && /^[a-zà-ÿ(“"]/.test(t)) { if (/[A-Za-zÀ-ÿ]-$/.test(ant.t) && /^[a-zà-ÿ]/.test(t)) ant.t = ant.t.slice(0, -1) + t; else ant.t += ' ' + t; return; }
      t = corrigeTitulo(t);
      // título de seção quebrado em duas linhas pelo OCR: a segunda linha, em maiúsculas, completa a primeira
      var ct = classeTitulo(t);
      // “CAPÍTULO II, DA GOVERNANÇA…”: divisão interna de um documento citado (minuta, estatuto), não capítulo do livro
      if (/^cap[ií]tulo\s+[\dIVXLC|!l]+\s*,/i.test(t)) ct = { num: 2 };
      var fim = t === t.toUpperCase() && /^(REFER[EÊ]NCIAS|BIBLIOGRAFIA|GLOSS[AÁ]RIO|AP[EÊ]NDICE|ANEXO|NOTA SOBRE OS AUTORES|SOBRE OS AUTORES|LINHA DO TEMPO|[IÍ]NDICE REMISSIVO|CONSIDERA[CÇ][OÕ]ES FINAIS)\b/.test(t) && t.length < 100;
      if (fim) ct = { nv: 1, forte: 1 };
      // dentro das referências, entradas em maiúsculas (órgãos, instituições) não são títulos
      if (emRefs && ct && !fim && !ct.cap) ct = null;
      if (ct && ct.forte) emRefs = /^(REFER[EÊ]NCIAS|BIBLIOGRAFIA)/i.test(t);
      // índice remissivo do original: o motor gera o seu a partir do texto
      if (ct && ct.forte && /^[IÍ]NDICE REMISSIVO/i.test(t)) { pulaIndice = true; return; }
      if (pulaIndice) { if (ct && ct.forte) pulaIndice = false; else return; }
      if (ant && ant.c && (ant.c.caps || ant.c.num) && !ant.c.cap && !(ct && (ct.cap || ct.forte || ct.num)) && ant.t.length < 110 && !/[.:;!?]$/.test(ant.t) && t === t.toUpperCase() && /[A-ZÀ-Ý]{3}/.test(t) && t.length < 80 && !/^\d/.test(t)) { ant.t += ' ' + t; ant.c = classeTitulo(ant.t) || ant.c; return; }
      blocos.push({ t: t, c: ct });
    });
  });
  estruturarTitulos(blocos);
  var html = blocos.map(function (b) { var h = esc(b.t); return b.nv ? '<h' + b.nv + '>' + h + '</h' + b.nv + '>' : '<p>' + h + '</p>'; }).join('\n');
  var avisos = ['PDF digitalizado lido pelo reconhecimento de texto (OCR) do próprio navegador, sem o serviço: confira o texto com o original, sobretudo nomes próprios, números, palavras em línguas indígenas, notas de rodapé e tabelas. Para o resultado exato, envie o arquivo original em Word.'];
  if (iSum >= 0) avisos.push('Capa, folha de rosto, ficha e sumário do PDF original foram descartados (páginas 1 a ' + ini + '); o motor gera os seus.');
  return { html: html, meta: meta || {}, avisos: avisos };
}
async function transcreverPdf(pdf, meta) {
  if (!chaveServico()) throw new Error('Este PDF é digitalizado (sem texto selecionável). Configure a chave de acesso na aba Tradução para transcrevê-lo, ou envie o arquivo original em Word.');
  // de 3 em 3 páginas: só o lote atual fica na memória, e uma falha do serviço aparece já no primeiro lote
  var acc = { html: [], notas: [], k: 0 };
  for (var pn = 1; pn <= pdf.numPages; pn += 3) {
    var imgs = [];
    for (var q = pn; q < pn + 3 && q <= pdf.numPages; q++) {
      var pg = await pdf.getPage(q), vp = pg.getViewport({ scale: 1.7 }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
      await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
      imgs.push({ mime: 'image/jpeg', b64: cv.toDataURL('image/jpeg', 0.82).split(',')[1] });
      cv.width = cv.height = 0; try { pg.cleanup(); } catch (e) {}
    }
    if (ui.msg) ui.msg('Transcrevendo as páginas ' + pn + ' a ' + Math.min(pn + 2, pdf.numPages) + ' de ' + pdf.numPages + '…');
    marco('transcrevendo o PDF digitalizado, páginas ' + pn + ' a ' + Math.min(pn + 2, pdf.numPages) + ' de ' + pdf.numPages);
    await transcreverPaginas(imgs, acc);
    if (pn % 15 === 1) { try { await pdf.cleanup(); } catch (e) {} }
  }
  var r = transcreverFim(acc); r.meta = Object.assign(meta || {}, r.meta); return r;
}
async function lerImagem(buf, mime) {
  var u = new Uint8Array(buf);
  if (!chaveServico() || AUTO.fora) return ocrImagens([{ bytes: u, mime: mime }]);
  if (!/^image\/(jpeg|png|gif|webp)$/.test(mime)) { var nz = await normalizarImagem(u, mime); if (!nz) throw new Error('Formato de imagem não suportado; envie em JPG ou PNG.'); u = nz.bytes; mime = nz.mime; }
  return transcreverPaginas([{ mime: mime, b64: bufParaB64(u) }]);
}
async function transcreverPaginas(imgs, acc) {
  var schema = { type: 'object', additionalProperties: false, required: ['html', 'notas'], properties: { html: { type: 'string' }, notas: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['n', 'texto'], properties: { n: { type: 'string' }, texto: { type: 'string' } } } } } };
  var sis = 'Você transcreve páginas de manuscritos e livros para uma editora acadêmica, com fidelidade absoluta: copie o texto exatamente como está, sem corrigir, resumir, traduzir nem completar. ' +
    'Devolva HTML simples: <h1> para títulos de capítulo, <h2> e <h3> para seções, <p> para parágrafos (una as linhas quebradas e as palavras hifenizadas no fim da linha), <blockquote><p> para citações recuadas, <em> e <strong> para itálico e negrito, <ul>/<ol>/<li> para listas e <table> para tabelas. ' +
    'Omita cabeçalhos e rodapés repetidos e números de página. Chamadas de nota no texto: escreva [[nota:N]] no lugar exato do número sobrescrito; o texto das notas de rodapé vai em "notas", com o mesmo N. Trechos ilegíveis: [ilegível].';
  var proprio = !acc; acc = acc || { html: [], notas: [], k: 0 };
  var html = acc.html, notas = acc.notas;
  for (var i = 0; i < imgs.length; i += 3) {
    if (proprio && ui.msg) ui.msg('Transcrevendo páginas ' + (i + 1) + ' a ' + Math.min(i + 3, imgs.length) + ' de ' + imgs.length + '…');
    var cont = imgs.slice(i, i + 3).map(function (im) { return { type: 'image', source: { type: 'base64', media_type: im.mime, data: im.b64 } }; });
    cont.push({ type: 'text', text: 'Transcreva estas páginas, na ordem.' });
    var r = await svcTrad({ sistema: sis, conteudo: cont, schema: schema, effort: 'medium', maxTokens: 32000 });
    var mapa = {}; (r.notas || []).forEach(function (x) { notas.push(x.texto); acc.k++; mapa[x.n] = acc.k; });
    html.push(String(r.html || '').replace(/\[\[nota:([^\]]+)\]\]/g, function (m, n) { return mapa[n] ? refNota(mapa[n]) : ''; }));
  }
  return proprio ? transcreverFim(acc) : acc;
}
function transcreverFim(acc) {
  var html = acc.html, notas = acc.notas;
  return { html: html.join('\n') + notasMammoth(notas.map(esc)), meta: {}, avisos: ['Texto transcrito de imagens pelo serviço: confira com o original, sobretudo nomes próprios, números e palavras em línguas indígenas.'] };
}

/* ── LaTeX ── */
function lerTex(s) {
  s = s.replace(/(^|[^\\])%.*$/gm, '$1');
  var meta = {}, mt = /\\title\{([^}]*)\}/.exec(s), ma = /\\author\{([^}]*)\}/.exec(s);
  if (mt) meta.titulo = mt[1].replace(/\\\\/g, ' ').trim(); if (ma) meta.autor = ma[1].replace(/\\(and|\\)/g, ',').trim();
  var b = /\\begin\{document\}([\s\S]*?)\\end\{document\}/.exec(s); if (b) s = b[1];
  var temCap = /\\chapter\*?\{/.test(s), niveis = temCap ? { part: 1, chapter: 1, section: 2, subsection: 3, subsubsection: 4 } : { part: 1, section: 1, subsection: 2, subsubsection: 3 };
  var notas = [];
  function arg(t, i) { if (t[i] !== '{') return null; var d = 0, j = i; for (; j < t.length; j++) { if (t[j] === '\\') { j++; continue; } if (t[j] === '{') d++; else if (t[j] === '}' && --d === 0) break; } return { v: t.slice(i + 1, j), fim: j + 1 }; }
  var ACENTO = { "'": { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', A: 'Á', E: 'É', I: 'Í', O: 'Ó', U: 'Ú' }, '`': { a: 'à', A: 'À' }, '^': { a: 'â', e: 'ê', o: 'ô', A: 'Â', E: 'Ê', O: 'Ô' }, '~': { a: 'ã', o: 'õ', n: 'ñ', A: 'Ã', O: 'Õ' }, '"': { u: 'ü', U: 'Ü' }, c: { c: 'ç', C: 'Ç' } };
  function conv(t) {
    var out = '', i = 0;
    while (i < t.length) {
      var c = t[i];
      if (c === '\\') {
        var m = /^\\([a-zA-Z]+\*?|.)/.exec(t.slice(i)), w = m[1]; i += m[0].length;
        if (ACENTO[w] || (w === 'c' && t[i] === '{')) { var a = arg(t, i), ch = a ? a.v : t[i]; i = a ? a.fim : i + 1; out += (ACENTO[w] && ACENTO[w][ch]) || ch; continue; }
        if (/^(emph|textit|textsl)$/.test(w)) { var x = arg(t, i); if (x) { out += '<em>' + conv(x.v) + '</em>'; i = x.fim; } continue; }
        if (w === 'textbf') { var y = arg(t, i); if (y) { out += '<strong>' + conv(y.v) + '</strong>'; i = y.fim; } continue; }
        if (w === 'footnote') { var f = arg(t, i); if (f) { notas.push(conv(f.v)); out += refNota(notas.length); i = f.fim; } continue; }
        var nv = niveis[w.replace('*', '')]; if (nv) { if (t[i] === '[') i = t.indexOf(']', i) + 1; var h = arg(t, i); if (h) { out += '\n\n<h' + nv + '>' + conv(h.v) + '</h' + nv + '>\n\n'; i = h.fim; } continue; }
        if (/^(cite|citep|citet)$/.test(w)) { if (t[i] === '[') i = t.indexOf(']', i) + 1; var ct = arg(t, i); if (ct) { out += '[' + ct.v + ']'; i = ct.fim; } continue; }
        if (/^(label|ref|eqref|pageref|vspace|hspace|includegraphics|bibliographystyle|bibliography|newcommand|renewcommand|usepackage|setlength|addcontentsline)\*?$/.test(w)) { while (t[i] === '[' || t[i] === '{') { var q = t[i] === '[' ? { fim: t.indexOf(']', i) + 1 } : arg(t, i); i = q.fim; } continue; }
        if (w === 'begin' && /^\{(tabular\*?|tabularx|longtable|longtabu|tabu)\}/.test(t.slice(i))) {
          var amb = /^\{([^}]+)\}/.exec(t.slice(i))[1], fimT = t.indexOf('\\end{' + amb + '}', i), corpoT = t.slice(i + amb.length + 2, fimT < 0 ? t.length : fimT);
          i = fimT < 0 ? t.length : fimT + amb.length + 6;
          var mEsp = /^\s*(\[[^\]]*\])?\s*/.exec(corpoT), gEsp = corpoT[mEsp[0].length] === '{' ? arg(corpoT, mEsp[0].length) : null; if (gEsp) corpoT = corpoT.slice(gEsp.fim);
          if (/^tabular(\*|x)$/.test(amb)) corpoT = corpoT.replace(/^\s*\{[^{}]*(\{[^{}]*\}[^{}]*)*\}/, '');
          corpoT = corpoT.replace(/\\begin\{minipage\}(\[[^\]]*\])*\{[^{}]*\}|\\end\{minipage\}|\\noalign\{\}|\\(raggedright|raggedleft|centering)\b/g, '');
          var leg = '';
          corpoT = corpoT.replace(/\\caption\*?\{((?:[^{}]|\{[^{}]*\})*)\}\s*(\\\\)?/, function (m, c) { leg = c; return ''; });
          corpoT = corpoT.replace(/\\(toprule|midrule|bottomrule|hline|endhead|endfirsthead|endfoot|endlastfoot|cline\{[^}]*\}|tabularnewline)/g, '\\\\');
          var linhasT = corpoT.split(/\\\\(?:\[[^\]]*\])?/).map(function (r) { return r.trim(); }).filter(Boolean), vistas = {};
          var trs = linhasT.filter(function (r) { var k = r.replace(/\s+/g, ' '); if (vistas[k]) return false; vistas[k] = 1; return true; }).map(function (r) { return '<tr>' + r.split(/(?<!\\)&/).map(function (c) { return '<td>' + conv(c.replace(/\\(multicolumn|multirow)\{[^}]*\}\{[^}]*\}/g, '')).trim() + '</td>'; }).join('') + '</tr>'; });
          out += '\n\n' + (leg ? '<p>' + conv(leg) + '</p>\n\n' : '') + '<table>' + trs.join('') + '</table>\n\n'; continue;
        }
        if (w === 'caption') { var cap = arg(t, i); if (cap) { out += '\n\n<p>' + conv(cap.v) + '</p>\n\n'; i = cap.fim; } continue; }
        if (w === 'begin' || w === 'end') { var e = arg(t, i); i = e.fim; var tag = { quote: 'blockquote', quotation: 'blockquote', itemize: 'ul', enumerate: 'ol' }[e.v]; if (tag) out += w === 'begin' ? '\n\n<' + tag + '>' + (tag === 'blockquote' ? '<p>' : '') : (tag === 'blockquote' ? '</p>' : '') + '</' + tag + '>\n\n'; continue; }
        if (w === 'item') { out += '<li>'; continue; }
        if (w === '\\' || w === 'newline') { out += '<br>'; continue; }
        if (/^[%&$#_{}]$/.test(w)) { out += esc(w); continue; }
        if (w === ' ' || w === ',') { out += ' '; continue; }
        if (/^(ldots|dots)$/.test(w)) { out += '…'; continue; }
        continue;
      }
      if (c === '{' || c === '}') { i++; continue; }
      if (c === '~') { out += ' '; i++; continue; }
      if (t.substr(i, 3) === '---') { out += '—'; i += 3; continue; }
      if (t.substr(i, 2) === '--') { out += '–'; i += 2; continue; }
      if (t.substr(i, 2) === '``') { out += '“'; i += 2; continue; }
      if (t.substr(i, 2) === "''") { out += '”'; i += 2; continue; }
      out += c === '<' ? '&lt;' : c === '&' ? '' : c; i++;
    }
    return out;
  }
  var corpo = conv(s).replace(/<li>/g, '</li><li>').replace(/<(ul|ol)>\s*<\/li>/g, '<$1>').replace(/<\/(ul|ol)>/g, '</li></$1>');
  var html = corpo.split(/\n\s*\n+/).map(function (b) { b = b.trim(); if (!b) return ''; return /^<(h\d|ul|ol|blockquote|table|p>|\/)/.test(b) ? b : '<p>' + b.replace(/\s*\n\s*/g, ' ') + '</p>'; }).join('\n');
  return { html: html + notasMammoth(notas), meta: meta, avisos: ['LaTeX convertido: fórmulas, figuras e bibliografia BibTeX não são importadas; confira títulos e tabelas.'] };
}

/* leitura pelo conteúdo, com a extensão como apoio */
async function lerBytes(buf, nome) {
  var u = new Uint8Array(buf), ext = (String(nome).split('.').pop() || '').toLowerCase(), tipo = assinatura(u);
  if (tipo === 'zip') { await libs(); return lerZip(buf, nome); }
  if (tipo === 'pdf') return lerPdf(buf);
  if (tipo === 'cfb') return lerDoc(buf);
  if (/^(jpeg|png|gif|webp|bmp|tiff)$/.test(tipo)) return lerImagem(buf, 'image/' + tipo);
  if (/^(heic|heif|avif)$/.test(ext)) return lerImagem(buf, 'image/' + ext);
  var EXPORTAR = { wpd: 'WordPerfect', wps: 'Microsoft Works', pub: 'Publisher', key: 'Keynote', numbers: 'Numbers', djvu: 'DjVu', xps: 'XPS', oxps: 'XPS', indd: 'InDesign', idml: 'InDesign', gdoc: 'Google Docs', gslides: 'Google Apresentações', gsheet: 'Google Planilhas' };
  if (EXPORTAR[ext]) throw new Error('Arquivo do ' + EXPORTAR[ext] + ': o motor não lê esse formato diretamente. ' + (/^g/.test(ext) ? 'Esse arquivo é só um atalho; abra o documento no Google e use Arquivo > Fazer download > Microsoft Word (.docx) ou PDF.' : 'No programa de origem, salve ou exporte como Word (.docx), PDF ou RTF e envie o arquivo exportado.'));
  var t = decodificarTexto(buf);
  if (ext === 'csv' || ext === 'tsv') return lerCsv(t, ext === 'tsv' ? '\t' : null);
  if (/^(eml|mht|mhtml)$/.test(ext) || /^(MIME-Version|From|Received|Return-Path|Message-ID):/im.test(t.slice(0, 600)) && /Content-Type:/i.test(t.slice(0, 4000))) return lerMime(t);
  if (/^(adoc|asciidoc|org|rst)$/.test(ext)) return lerMarcacao(t, ext);
  if (tipo === 'rtf') return lerRtf(t);
  if (ext === 'fodt' || /<office:document[\s>]/.test(t.slice(0, 4000))) { await libs(); return lerFodt(t); }
  if (ext === 'md' || ext === 'markdown') return lerMd(t);
  if (ext === 'tex' || ext === 'latex' || /\\documentclass|\\begin\{document\}/.test(t.slice(0, 20000))) return lerTex(t);
  if (/^(html|htm|xhtml|xml)$/.test(ext) || /^\s*(<!doctype html|<html|<\?xml[^>]*>\s*<html)/i.test(t.slice(0, 500))) return lerHtml(t);
  if (/[\x00-\x08\x0e-\x1a]/.test(t.slice(0, 2000))) throw new Error('Formato não reconhecido (.' + ext + '). Envie em Word, LibreOffice, PDF, RTF, EPUB, Pages, LaTeX, Markdown, texto, HTML, apresentação, planilha, e-mail ou fotos das páginas; outros programas costumam ter a opção Salvar como Word (.docx) ou PDF.');
  return lerTxtComTitulos(t);
}

/* ───────────────────────── 1c. MAIS FORMATOS E MANUSCRITO EM VÁRIOS ARQUIVOS ─────────────────────────
   Apresentações (.pptx, .odp: cada slide vira seção), planilhas (.xlsx, .ods, .csv, .tsv: cada folha vira tabela),
   e-mail e página salva (.eml, .mht, .mhtml), marcações de texto (AsciiDoc, Org, reStructuredText), fotos de
   páginas sem chave de serviço (reconhecimento de texto no navegador) e vários arquivos de uma vez (ou um .zip
   com vários documentos), juntados em ordem de nome, com as notas renumeradas em sequência. */
var EXT_MANUSCRITO = /\.(docx|docm|dotx|doc|odt|ott|fodt|rtf|pdf|epub|pages|tex|latex|md|markdown|txt|text|html?|xhtml|xml|pptx|odp|xlsx|ods|csv|tsv|eml|mht|mhtml|adoc|asciidoc|org|rst|jpe?g|png|gif|webp|bmp|tiff?|heic|heif|avif)$/i;
function ordemNatural(a, b) { return a.localeCompare(b, 'pt', { numeric: true, sensitivity: 'base' }); }
function xmlDe(t) { return new DOMParser().parseFromString(t, 'application/xml'); }
function porTag(no, nome) { return Array.prototype.slice.call(no.getElementsByTagName('*')).filter(function (e) { return e.localName === nome; }); }
function tabelaHtml(linhas, titulo) {
  linhas = linhas.filter(function (l) { return l.some(function (c) { return String(c).trim(); }); }); if (!linhas.length) return '';
  var n = Math.max.apply(null, linhas.map(function (l) { return l.length; }));
  return (titulo ? '<h2>' + esc(titulo) + '</h2>' : '') + '<table><thead><tr>' + linhas[0].concat(new Array(n - linhas[0].length).fill('')).map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    linhas.slice(1).map(function (l) { return '<tr>' + l.concat(new Array(n - l.length).fill('')).map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
}
function lerCsv(t, sep) {
  sep = sep || (/\t/.test(t.split('\n')[0]) ? '\t' : (t.split('\n')[0].split(';').length > t.split('\n')[0].split(',').length ? ';' : ','));
  var linhas = [], l = [], c = '', q = false;
  for (var i = 0; i < t.length; i++) {
    var ch = t[i];
    if (q) { if (ch === '"' && t[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { l.push(c); c = ''; } else if (ch === '\n') { l.push(c.replace(/\r$/, '')); linhas.push(l); l = []; c = ''; } else c += ch;
  }
  if (c || l.length) { l.push(c.replace(/\r$/, '')); linhas.push(l); }
  return { html: tabelaHtml(linhas), meta: {}, avisos: ['Planilha importada como tabela: escreva o título acima e a fonte abaixo da tabela no manuscrito.'] };
}
async function lerXlsx(z) {
  var ss = [], f = z.file('xl/sharedStrings.xml');
  if (f) ss = porTag(xmlDe(await f.async('string')), 'si').map(function (si) { return porTag(si, 't').map(function (t) { return t.textContent; }).join(''); });
  var wb = xmlDe(await z.file('xl/workbook.xml').async('string')), rels = xmlDe(await z.file('xl/_rels/workbook.xml.rels').async('string')), alvo = {};
  porTag(rels, 'Relationship').forEach(function (r) { alvo[r.getAttribute('Id')] = r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/'); });
  var html = '';
  for (var sh of porTag(wb, 'sheet')) {
    var id = sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'), arq = z.file(alvo[id]); if (!arq) continue;
    var linhas = porTag(xmlDe(await arq.async('string')), 'row').map(function (row) {
      var l = []; porTag(row, 'c').forEach(function (c) {
        var ref = c.getAttribute('r') || '', col = 0; (ref.match(/^[A-Z]+/) || [''])[0].split('').forEach(function (ch) { col = col * 26 + ch.charCodeAt(0) - 64; });
        var v = porTag(c, 'v')[0], tipo = c.getAttribute('t'), val = tipo === 's' && v ? ss[+v.textContent] : tipo === 'inlineStr' ? porTag(c, 't').map(function (t) { return t.textContent; }).join('') : v ? v.textContent : '';
        while (col && l.length < col - 1) l.push(''); l.push(val);
      }); return l;
    });
    html += tabelaHtml(linhas, sh.getAttribute('name'));
  }
  return { html: html, meta: {}, avisos: ['Planilha importada: cada folha virou uma tabela, com o nome da folha como título. Fórmulas entram pelo valor calculado.'] };
}
async function lerOds(z) {
  var d = xmlDe(await z.file('content.xml').async('string')), html = '';
  porTag(d, 'table').forEach(function (tb) {
    var linhas = porTag(tb, 'table-row').map(function (r) {
      var l = []; porTag(r, 'table-cell').forEach(function (c) { var rep = Math.min(50, +(c.getAttribute('table:number-columns-repeated') || 1)), v = porTag(c, 'p').map(function (p) { return p.textContent; }).join(' '); for (var i = 0; i < rep; i++) l.push(v); });
      while (l.length && !String(l[l.length - 1]).trim()) l.pop(); return l;
    });
    html += tabelaHtml(linhas, tb.getAttribute('table:name'));
  });
  return { html: html, meta: {}, avisos: ['Planilha importada: cada folha virou uma tabela.'] };
}
async function lerPptx(z) {
  var nomes = Object.keys(z.files).filter(function (n) { return /^ppt\/slides\/slide\d+\.xml$/.test(n); }).sort(ordemNatural), out = [];
  for (var n of nomes) {
    var d = xmlDe(await z.file(n).async('string')), titulo = '', paras = [];
    porTag(d, 'sp').forEach(function (sp) {
      var ph = porTag(sp, 'ph')[0], eTit = ph && /title|ctrTitle/i.test(ph.getAttribute('type') || '');
      porTag(sp, 'p').forEach(function (p) { var t = porTag(p, 't').map(function (x) { return x.textContent; }).join('').trim(); if (!t) return; if (eTit && !titulo) titulo = t; else paras.push(t); });
    });
    out.push('<h2>' + esc(titulo || ('Slide ' + n.match(/\d+/)[0])) + '</h2>' + paras.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join(''));
  }
  return { html: out.join('\n'), meta: {}, avisos: ['Apresentação importada: cada slide virou uma seção, com o título do slide. Imagens e notas do apresentador não são importadas.'] };
}
async function lerOdp(z) {
  var d = xmlDe(await z.file('content.xml').async('string')), out = [];
  porTag(d, 'page').forEach(function (pg, i) {
    var ps = porTag(pg, 'p').map(function (p) { return p.textContent.trim(); }).filter(Boolean);
    out.push('<h2>' + esc(ps[0] || pg.getAttribute('draw:name') || ('Slide ' + (i + 1))) + '</h2>' + ps.slice(1).map(function (t) { return '<p>' + esc(t) + '</p>'; }).join(''));
  });
  return { html: out.join('\n'), meta: {}, avisos: ['Apresentação importada: cada slide virou uma seção.'] };
}
/* e-mail (.eml) e página salva (.mht): parte HTML (ou texto) decodificada, com as imagens embutidas */
function lerMime(t) {
  function cabecalhos(bloco) { var h = {}; bloco.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/).forEach(function (l) { var m = /^([\w-]+):\s*(.*)$/.exec(l); if (m) h[m[1].toLowerCase()] = m[2]; }); return h; }
  function decodificar(corpo, h) {
    var cte = (h['content-transfer-encoding'] || '').toLowerCase(), cs = (/charset="?([\w-]+)/i.exec(h['content-type'] || '') || [])[1] || 'utf-8', bytes;
    if (cte === 'base64') { var b = atob(corpo.replace(/\s+/g, '')); bytes = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) bytes[i] = b.charCodeAt(i); }
    else if (cte === 'quoted-printable') { var q = corpo.replace(/=\r?\n/g, ''), arr = []; for (var j = 0; j < q.length; j++) { if (q[j] === '=' && /^[0-9A-F]{2}$/i.test(q.substr(j + 1, 2))) { arr.push(parseInt(q.substr(j + 1, 2), 16)); j += 2; } else arr.push(q.charCodeAt(j) & 255); } bytes = new Uint8Array(arr); }
    else return { bytes: new TextEncoder().encode(corpo), texto: function () { return corpo; } }; // 7bit/8bit: o arquivo inteiro já foi decodificado
    return { bytes: bytes, texto: function () { try { return new TextDecoder(cs).decode(bytes); } catch (e) { return new TextDecoder('utf-8').decode(bytes); } } };
  }
  var partes = [];
  (function dividir(bloco) {
    var i = bloco.search(/\r?\n\r?\n/), h = cabecalhos(bloco.slice(0, i)), corpo = bloco.slice(i).replace(/^\r?\n\r?\n/, ''), ct = h['content-type'] || 'text/plain';
    var fr = /boundary="?([^";]+)"?/i.exec(ct);
    if (/^multipart\//i.test(ct) && fr) corpo.split('--' + fr[1]).slice(1).forEach(function (p) { if (!/^--/.test(p)) dividir(p.replace(/^\r?\n/, '')); });
    else partes.push({ h: h, ct: ct.split(';')[0].trim().toLowerCase(), corpo: corpo });
  })(t);
  var hp = partes.filter(function (p) { return p.ct === 'text/html'; })[0], tp = partes.filter(function (p) { return p.ct === 'text/plain'; })[0];
  var topo = cabecalhos(t.slice(0, t.search(/\r?\n\r?\n/))), assunto = topo.subject || '';
  if (hp) {
    var html = decodificar(hp.corpo, hp.h).texto();
    partes.filter(function (p) { return /^image\//.test(p.ct); }).forEach(function (p) {
      var url = URL.createObjectURL(new Blob([decodificar(p.corpo, p.h).bytes], { type: p.ct })), loc = p.h['content-location'], cid = (p.h['content-id'] || '').replace(/[<>]/g, '');
      if (loc) html = html.split(loc).join(url); if (cid) html = html.split('cid:' + cid).join(url);
    });
    var r = lerHtml(html); if (!r.meta.titulo) r.meta.titulo = assunto; return r;
  }
  if (tp) { var r2 = lerTxtComTitulos(decodificar(tp.corpo, tp.h).texto()); r2.meta = { titulo: assunto }; return r2; }
  throw new Error('Mensagem sem texto legível.');
}
/* AsciiDoc, Org e reStructuredText: títulos e ênfases convertidos para Markdown, lido pelo leitor de Markdown */
function lerMarcacao(t, ext) {
  var ls = t.replace(/\r/g, '').split('\n'), out = [];
  // negrito antes do itálico, para o asterisco do itálico convertido não virar negrito
  if (/^(adoc|asciidoc)$/.test(ext)) ls.forEach(function (l) { var m = /^(={1,6})\s+(.*)$/.exec(l); out.push(m ? '#'.repeat(m[1].length) + ' ' + m[2] : l.replace(/^\*\s/, '- ').replace(/(^|\W)\*([^*\s][^*]*)\*(?=\W|$)/g, '$1**$2**').replace(/(^|\W)_([^_]+)_(?=\W|$)/g, '$1*$2*')); });
  else if (ext === 'org') {
    var temTitulo = ls.some(function (l) { return /^#\+TITLE:/i.test(l); });
    ls.forEach(function (l) { if (/^#\+/.test(l)) { var tt = /^#\+TITLE:\s*(.*)$/i.exec(l); if (tt) out.push('# ' + tt[1]); return; } var m = /^(\*{1,6})\s+(.*)$/.exec(l); out.push(m ? '#'.repeat(Math.min(6, m[1].length + (temTitulo ? 1 : 0))) + ' ' + m[2] : l.replace(/^\s*-\s/, '- ').replace(/(^|\W)\*([^*]+)\*(?=\W|$)/g, '$1**$2**').replace(/(^|\W)\/([^/]+)\/(?=\W|$)/g, '$1*$2*')); });
  }
  else { // rst: título sublinhado (e às vezes sobrelinhado); o nível segue a ordem em que cada caractere aparece
    // o estilo do título é o caractere do sublinhado mais a presença de sobrelinha; o nível segue a ordem em que cada estilo aparece
    var niveis = [], ADORNO = /^([=\-~^"'`#*+:.])\1{2,}\s*$/;
    for (var i = 0; i < ls.length; i++) {
      var sobre = ADORNO.test(ls[i]) && ls[i + 1] && ls[i + 1].trim() && ls[i + 2] && ls[i + 2].trim() === ls[i].trim();
      var linha = sobre ? ls[i + 1] : ls[i], sub = sobre ? ls[i + 2] : (ls[i + 1] || ''), m = ADORNO.exec(sub);
      if (linha.trim() && !ADORNO.test(linha) && m && sub.trim().length >= linha.trim().length) {
        var chave = (sobre ? 'o' : '') + m[1]; if (niveis.indexOf(chave) < 0) niveis.push(chave);
        out.push('#'.repeat(Math.min(6, niveis.indexOf(chave) + 1)) + ' ' + linha.trim()); i += sobre ? 2 : 1; continue;
      }
      out.push(ls[i].replace(/``([^`]+)``/g, '$1'));
    }
  }
  var r = lerMd(out.join('\n')); r.avisos = (r.avisos || []).concat(['Texto em ' + ({ adoc: 'AsciiDoc', asciidoc: 'AsciiDoc', org: 'Org', rst: 'reStructuredText' }[ext]) + ' convertido: confira títulos, listas e notas.']); return r;
}
/* fotos de páginas sem chave de serviço: reconhecimento de texto no navegador (Tesseract, português) */
async function ocrImagens(imgs) {
  var T = await tesseractLib(), w = await T.createWorker('por', 1, { workerPath: BASE + 'lib/ocr/worker.min.js', corePath: BASE + 'lib/ocr/', langPath: BASE + 'lib/ocr/', gzip: true }), textos = [];
  try {
    for (var i = 0; i < imgs.length; i++) {
      ui.msg('Lendo as fotos das páginas (reconhecimento de texto no navegador): ' + (i + 1) + ' de ' + imgs.length + '. Mantenha a página aberta.');
      var url = URL.createObjectURL(new Blob([imgs[i].bytes], { type: imgs[i].mime }));
      try { var r = await w.recognize(url); textos.push((r && r.data && r.data.text) || ''); } finally { URL.revokeObjectURL(url); }
    }
  } finally { try { await w.terminate(); } catch (e) {} }
  var res = montarTextoOcr(textos, {});
  res.avisos = (res.avisos || []).filter(function (a) { return !/^PDF digitalizado/.test(a); }).concat(['Texto reconhecido nas fotos pelo próprio navegador: confira com o original, sobretudo nomes próprios, acentos e números. Letra à mão não é reconhecida com fidelidade; para manuscritos à mão, configure a chave do serviço ou digite o texto.']);
  return res;
}
/* vários documentos (seleção múltipla ou .zip): lidos em ordem de nome e juntados, com as notas renumeradas */
function renumerarNotas(html, off) {
  var d = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html'), max = { footnote: off.footnote, endnote: off.endnote };
  d.body.querySelectorAll('[id]').forEach(function (e) { var m = /^(footnote|endnote)(-ref)?-(\d+)$/.exec(e.id); if (m) { var n = +m[3] + off[m[1]]; max[m[1]] = Math.max(max[m[1]], n); e.id = m[1] + (m[2] || '') + '-' + n; } });
  d.body.querySelectorAll('a[href^="#footnote-"],a[href^="#endnote-"]').forEach(function (a) { var m = /^#(footnote|endnote)(-ref)?-(\d+)$/.exec(a.getAttribute('href')); if (!m) return; var n = +m[3] + off[m[1]]; a.setAttribute('href', '#' + m[1] + (m[2] || '') + '-' + n); if (!m[2] && /^\[?\d+\]?$/.test(a.textContent.trim())) a.textContent = a.textContent.replace(/\d+/, n); });
  return { html: d.body.innerHTML, max: max };
}
async function lerVarios(itens) {
  itens = itens.filter(function (x) { return !/(^|\/)(__MACOSX|\.)/.test(x.nome); }).sort(function (a, b) { return ordemNatural(a.nome, b.nome); });
  var soImagens = itens.every(function (x) { return /\.(jpe?g|png|gif|webp|bmp|tiff?|heic|heif|avif)$/i.test(x.nome); });
  if (soImagens) {
    if (chaveServico() && !AUTO.fora) { var ims = []; for (var x of itens) { var u0 = new Uint8Array(x.buf), mm = 'image/' + (assinatura(u0) || 'jpeg'); if (!/^image\/(jpeg|png|gif|webp)$/.test(mm)) { var nz0 = await normalizarImagem(u0, mm); if (nz0) { u0 = nz0.bytes; mm = nz0.mime; } } ims.push({ mime: mm, b64: bufParaB64(u0) }); } return transcreverPaginas(ims); }
    return ocrImagens(itens.map(function (x) { var u = new Uint8Array(x.buf); return { bytes: u, mime: 'image/' + (assinatura(u) || 'jpeg') }; }));
  }
  var partes = [], avisos = [], meta = {}, off = { footnote: 0, endnote: 0 };
  for (var i = 0; i < itens.length; i++) {
    ui.msg('Lendo ' + itens[i].nome + ' (' + (i + 1) + ' de ' + itens.length + ')…');
    var r = await lerBytes(itens[i].buf, itens[i].nome), rn = renumerarNotas(r.html, off); off = rn.max;
    partes.push(rn.html);
    (r.avisos || []).forEach(function (a) { avisos.push(itens[i].nome + ': ' + a); });
    if (!meta.titulo && r.meta && r.meta.titulo) meta = r.meta;
  }
  avisos.unshift('Manuscrito montado a partir de ' + itens.length + ' arquivos, nesta ordem: ' + itens.map(function (x) { return x.nome.replace(/^.*\//, ''); }).join('; ') + '. Confira a ordem dos capítulos; para mudar, numere os nomes dos arquivos (01, 02, 03…).');
  return { html: partes.join('\n'), meta: meta, avisos: avisos };
}
/* vários arquivos escolhidos ou arrastados de uma vez: viram um .zip, que o motor guarda e lê como um manuscrito só */
async function juntarArquivos(files) {
  files = Array.prototype.slice.call(files).sort(function (a, b) { return ordemNatural(a.name, b.name); });
  if (files.length === 1) return files[0];
  await libs();
  var z = new window.JSZip(); for (var f of files) z.file(f.name, await f.arrayBuffer());
  var base = files[0].name.replace(/\.[^.]+$/, '');
  return new File([await z.generateAsync({ type: 'blob' })], base + ' e mais ' + (files.length - 1) + ' arquivo' + (files.length > 2 ? 's' : '') + '.zip', { type: 'application/zip' });
}

/* texto puro: títulos inferidos pelo formato das linhas (CAPÍTULO 1, 1.2 Seção, linhas em maiúsculas) */
function lerTxtComTitulos(texto) {
  var r = lerTxt(texto), d = new DOMParser().parseFromString('<body>' + r.html + '</body>', 'text/html');
  var bl = Array.prototype.map.call(d.body.children, function (p) { return { h: p.innerHTML, c: classeTitulo(p.textContent) }; });
  r.html = htmlDeBlocos(estruturarTitulos(bl));
  return r;
}

/* ───────────────────────── 2. LIMPEZA E ESTRUTURA ───────────────────────── */
var PERMITIDOS = { P: 1, H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, BLOCKQUOTE: 1, UL: 1, OL: 1, LI: 1, EM: 1, STRONG: 1, SUP: 1, SUB: 1, A: 1, IMG: 1, TABLE: 1, THEAD: 1, TBODY: 1, TFOOT: 1, TR: 1, TH: 1, TD: 1, CAPTION: 1, BR: 1, HR: 1, CODE: 1, PRE: 1, SPAN: 1, SMALL: 1, DL: 1, DT: 1, DD: 1, U: 1, S: 1 };
function desembrulhar(el) { var p = el.parentNode; if (!p) return; while (el.firstChild) p.insertBefore(el.firstChild, el); p.removeChild(el); }
function sanitizar(body) {
  var doc = body.ownerDocument;
  body.querySelectorAll('script,style,iframe,object,embed,noscript,template,form,input,button,select,textarea,link,meta,svg,math,video,audio,canvas,head,title').forEach(function (e) { e.remove(); });
  Array.prototype.slice.call(body.querySelectorAll('*')).reverse().forEach(function (el) {
    var tn = el.tagName;
    if (tn === 'B' || tn === 'I') { var n = doc.createElement(tn === 'B' ? 'strong' : 'em'); while (el.firstChild) n.appendChild(el.firstChild); el.parentNode.replaceChild(n, el); el = n; tn = n.tagName; }
    if (tn === 'DIV' || tn === 'SECTION' || tn === 'ARTICLE' || tn === 'MAIN' || tn === 'HEADER' || tn === 'FOOTER' || tn === 'ASIDE' || tn === 'NAV' || tn === 'FIGURE') { desembrulhar(el); return; }
    if (tn === 'FIGCAPTION') { var p = doc.createElement('p'); p.className = 'legenda'; while (el.firstChild) p.appendChild(el.firstChild); el.parentNode.replaceChild(p, el); return; }
    if (!PERMITIDOS[tn]) { desembrulhar(el); return; }
    Array.prototype.slice.call(el.attributes).forEach(function (a) {
      var n = a.name, ok = (n === 'href' && tn === 'A') || (n === 'id' && (tn === 'A' || tn === 'LI')) ||
        ((n === 'src' || n === 'alt') && tn === 'IMG') || ((n === 'colspan' || n === 'rowspan') && (tn === 'TD' || tn === 'TH')) ||
        (n === 'class' && /^(titulo-doc|subtitulo-doc|legenda|epigrafe-p)$/.test(a.value)) || n === 'lang';
      if (!ok) el.removeAttribute(n);
    });
    if (tn === 'A' && !el.getAttribute('href')) { desembrulhar(el); return; }
    if (tn === 'A' && /^#_?(Toc|Ref|GoBack|bookmark)/i.test(el.getAttribute('href') || '')) { desembrulhar(el); return; }
    if (tn === 'SPAN' && !el.attributes.length) desembrulhar(el);
  });
  // textos soltos no corpo viram parágrafos; parágrafos vazios saem
  Array.prototype.slice.call(body.childNodes).forEach(function (n) {
    if (n.nodeType === 3) { if (n.nodeValue.trim()) { var p = doc.createElement('p'); p.textContent = n.nodeValue.trim(); body.replaceChild(p, n); } else body.removeChild(n); }
    else if (n.nodeType === 8) body.removeChild(n);
  });
  body.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li').forEach(function (p) {
    while (p.lastChild && p.lastChild.nodeName === 'BR') p.removeChild(p.lastChild);
    if (!txt(p) && !p.querySelector('img')) p.remove();
  });
}
/* Notas digitadas à mão: o manuscrito traz, por capítulo, uma lista numerada de notas (“1. …”, “2. …”)
   e chamadas em algarismos colados ao texto (“exige.1”, “apagar.14,15”), às vezes repetidas e fora de
   ordem, como em sistema numérico de notas finais. A numeração dos autores é mantida: cada chamada vira
   número sobrescrito ligado à sua nota na lista (a mais próxima com aquele número, de preferência adiante). */
var RX_ITEM_NOTA = /^\s*(\d{1,3})\.\s+\S/;
function chamadasManuais(livro, doc, A) {
  var itens = [], nLista = 0, ok = 0, sem = [], secOk = /^(capitulo|abertura|apresentacao|prefacio|posfacio|apendice|anexo)$/;
  // 1. listas de notas: dois ou mais itens consecutivos numerados em sequência, ou um item após título “Notas”
  livro.secoes.forEach(function (s, is) {
    if (!secOk.test(s.tipo)) return;
    var ps = Array.prototype.slice.call(s.cont.querySelectorAll('p')).filter(function (x) { return !x.closest('table,blockquote,aside'); });
    for (var i = 0; i < ps.length; i++) {
      var m = RX_ITEM_NOTA.exec(txt(ps[i])); if (!m) continue;
      var g = [ps[i]], n0 = +m[1], j = i + 1;
      while (j < ps.length && ps[j] === ps[j - 1].nextElementSibling && (m = RX_ITEM_NOTA.exec(txt(ps[j]))) && +m[1] === n0 + g.length) { g.push(ps[j]); j++; }
      var ant = g[0].previousElementSibling;
      if (ant && /citações seguem a ABNT|referências completas/i.test(txt(ant)) && !/^\s*Notas\b/i.test(txt(ant))) ant = ant.previousElementSibling;
      var cab = ant && /^\s*(\d+(\.\d+)*\s*)?Notas\b/i.test(txt(ant));
      if ((g.length >= 2 || cab) && ++nLista) g.forEach(function (x, k) { var id = 'nm' + is + '-' + nLista + '-' + (n0 + k); x.setAttribute('id', id); x.setAttribute('class', ((x.getAttribute('class') || '') + ' nota-lista').trim()); itens.push({ s: s, is: is, num: n0 + k, id: id, el: x }); });
      i = j - 1;
    }
  });
  if (!itens.length) return;
  var ehItem = {}; itens.forEach(function (x) { ehItem[x.id] = 1; });
  // posição global de cada item, para escolher a nota mais próxima
  function ordem(a, b) { return a === b ? 0 : (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1); }
  function resolve(num, is, no) {
    var cand = itens.filter(function (x) { return x.num === num && Math.abs(x.is - is) <= 2; });
    var adiante = cand.filter(function (x) { return x.is > is || x.is === is && ordem(no, x.el) < 0; });
    var atras = cand.filter(function (x) { return adiante.indexOf(x) < 0; });
    return adiante.length ? adiante[0] : (atras.length ? atras[atras.length - 1] : null);
  }
  // 2. chamadas: algarismos colados a letra minúscula ou pontuação (não a outro número)
  livro.secoes.forEach(function (s, is) {
    if (!secOk.test(s.tipo)) return;
    var nos = [], w = doc.createTreeWalker(s.cont, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      var pai = n.parentNode;
      if (pai.closest('h1,h2,h3,h4,h5,h6,a,table,caption,figcaption,.nota-lista,aside')) continue;
      nos.push(n);
    }
    nos.forEach(function (no) {
      var rx = /([a-zà-ÿ.,;:)\]”’»])(\d{1,3}(?:,\d{1,3})*)(?![\d\p{L}])/gu, m, partes = [], ult = 0, v = no.nodeValue;
      while ((m = rx.exec(v))) {
        var antes = v.charAt(m.index - 1);
        // 1.700, 9.279 e 14,15 não são chamadas; exceção: chamada logo após um ano no fim da frase (“guerra de 1864.14”)
        if (/[.,;:]/.test(m[1]) && /\d/.test(antes) && !(m[1] === '.' && /(^|\s)(1[5-9]|20)\d\d$/.test(v.slice(Math.max(0, m.index - 5), m.index)) && /^(\s|$)/.test(v.slice(m.index + 1 + m[2].length)))) continue;
        if (/[.,]/.test(m[1]) && /^\p{L}$/u.test(antes) && (m.index < 2 || /\s/.test(v.charAt(m.index - 2)))) continue; // abreviatura: “n.1”, “p.3”
        var nums = m[2].split(',').map(Number), alvos = nums.map(function (k) { return resolve(k, is, no); });
        if (alvos.some(function (x) { return !x; })) {
          var fimFrase = /[.;:)”]/.test(m[1]) && /\p{L}/u.test(antes) && /^(\s|$)/.test(v.slice(m.index + 1 + m[2].length));
          if (!alvos.some(Boolean) && !fimFrase) continue;
          sem.push(s.titulo + ': ' + v.slice(Math.max(0, m.index - 40), m.index + 1 + m[2].length));
        }
        partes.push({ ini: m.index + 1, fim: m.index + 1 + m[2].length, nums: nums, alvos: alvos });
      }
      if (!partes.length) return;
      var frag = doc.createDocumentFragment();
      partes.forEach(function (pt) {
        frag.appendChild(doc.createTextNode(v.slice(ult, pt.ini)));
        var sp = el(doc, 'span', { 'class': 'chamadas' });
        pt.nums.forEach(function (k, ix) {
          if (ix) sp.appendChild(doc.createTextNode(','));
          var al = pt.alvos[ix];
          if (al) { sp.appendChild(el(doc, 'a', { 'class': 'chamada', href: '#' + al.id, 'data-nota': al.s.id, 'epub:type': 'noteref', role: 'doc-noteref' }, [String(k)])); ok++; }
          else sp.appendChild(doc.createTextNode(String(k)));
        });
        frag.appendChild(sp); ult = pt.fim;
      });
      frag.appendChild(doc.createTextNode(v.slice(ult)));
      no.parentNode.replaceChild(frag, no);
    });
  });
  A.corr('Chamadas de nota digitadas no texto convertidas em números sobrescritos ligados às notas dos autores', ok);
  if (sem.length) A.add('aviso', 'Notas', sem.length + ' chamada(s) de nota sem item correspondente na lista de notas: ' + sem.slice(0, 6).map(function (x) { return '“…' + x + '”'; }).join('; ') + (sem.length > 6 ? '…' : '') + '.', { norma: 'NBR 10520', sug: 'Confira a numeração das notas no manuscrito.' });
}

function extrairNotas(body) {
  var notas = {};
  body.querySelectorAll('li[id^="footnote-"],li[id^="endnote-"]').forEach(function (li) {
    li.querySelectorAll('a[href^="#footnote-ref-"],a[href^="#endnote-ref-"]').forEach(function (a) { a.remove(); });
    notas[li.id] = li.innerHTML.trim();
    var ol = li.parentNode; li.remove();
    if (ol && (ol.tagName === 'OL' || ol.tagName === 'UL') && !ol.children.length) ol.remove();
  });
  return notas;
}

var ESPECIAIS = [
  [/^(DEDICATORIA|DEDICACAO|DEDICATORIAS)$/, 'dedicatoria'], [/^AGRADECIMENTOS?$/, 'agradecimentos'], [/^EPIGRAFE$/, 'epigrafe'],
  [/^ERRATA$/, 'errata'], [/^PREFACIO$/, 'prefacio'], [/^APRESENTACAO$/, 'apresentacao'],
  [/^NOTA (DO|DA|DOS|DAS) (AUTOR|AUTORA|AUTORES|AUTORAS|EDITOR|EDITORA|EDITORES|ORGANIZADOR|ORGANIZADORA|ORGANIZADORES|ORGANIZADORAS)$/, 'prefacio'],
  [/^(SUMARIO|INDICE GERAL|CONTEUDO)$/, 'sumario-orig'], [/^LISTA DE /, 'lista-orig'],
  [/^POSFACIO$/, 'posfacio'], [/^(REFERENCIAS|REFERENCIAS BIBLIOGRAFICAS|BIBLIOGRAFIA|OBRAS CITADAS|BIBLIOGRAFIA CONSULTADA)$/, 'referencias'],
  [/^GLOSSARIO\b/, 'glossario'], [/^APENDICES?\b/, 'apendice'], [/^ANEXOS?\b/, 'anexo'],
  [/^INDICE( REMISSIVO| ONOMASTICO| DE ASSUNTOS)?$/, 'indice-orig'],
  [/^(NOTA |NOTAS )?SOBRE (O|A|OS|AS) (AUTOR|AUTORA|AUTORES|AUTORAS|ORGANIZADOR|ORGANIZADORA|ORGANIZADORES|ORGANIZADORAS|COLABORADORES|COLABORADORAS)$|^(OS )?AUTORES$|^QUEM ESCREVE$/, 'sobre']
];
var RX_NUM = /^\s*(\d+(?:\.\d+)*)\s*\.?\s*(?:[-–—:.]\s*)?(?=\S)/;
var RX_NUM_SEC = /^\s*(\d+(?:\.\d+)*)(-[A-Z])?\s*\.?\s+(?=\S)/;
var RX_CAP = /^\s*cap[ií]tulo\s+(\d+|[ivxlc]+)\b\s*(?:[-–—:.]\s*)?/i;
var RX_PARTE = /^\s*parte\s+(\d+|[ivxlc]+|primeira|segunda|terceira|quarta|quinta|sexta|s[eé]tima|oitava|nona|d[eé]cima|[úu]nica)\b\s*(?:[-–—:.]\s*)?/i;
function classificar(titulo) {
  var t = titulo.replace(RX_NUM, ''), n = N(t);
  for (var i = 0; i < ESPECIAIS.length; i++) if (ESPECIAIS[i][0].test(n)) return ESPECIAIS[i][1];
  if (RX_PARTE.test(titulo)) return 'parte';
  return 'capitulo';
}
var TITULO_CANONICO = { dedicatoria: 'Dedicatória', agradecimentos: 'Agradecimentos', epigrafe: 'Epígrafe', errata: 'Errata', prefacio: 'Prefácio', apresentacao: 'Apresentação', posfacio: 'Posfácio', referencias: 'Referências', glossario: 'Glossário', indice: 'Índice remissivo', sobre: 'Sobre a autoria' };

function detectarTitulos(body, A) {
  if (body.querySelector('h1,h2,h3,h4')) return;
  var n = 0;
  body.querySelectorAll(':scope > p').forEach(function (p) {
    var t = txt(p);
    if (!t || t.length > 110 || /[.;,:]$/.test(t) || p.querySelector('img')) return;
    var letras = t.replace(new RegExp('[^' + LETRA.slice(1, -1) + ']', 'g'), '');
    var caixaAlta = letras.length >= 3 && letras === letras.toUpperCase();
    var num = /^(\d+(?:\.\d+)*)\.?\s+\S/.exec(t);
    var especial = classificar(t) !== 'capitulo';
    if (!(caixaAlta || num || RX_CAP.test(t) || RX_PARTE.test(t) || especial)) return;
    var lv = num ? Math.min(4, num[1].split('.').length) : 1;
    var h = body.ownerDocument.createElement('h' + lv);
    while (p.firstChild) h.appendChild(p.firstChild);
    p.parentNode.replaceChild(h, p); n++;
  });
  if (n) A.add('info', 'Estrutura', n + ' título(s) identificados por heurística, pois o manuscrito não usa estilos de título. Confira o sumário gerado.', { norma: 'NBR 6024', sug: 'No Word, aplique os estilos "Título 1", "Título 2"… aos títulos para um resultado exato.' });
}
function ajustarNiveis(body, A) {
  var hs = body.querySelectorAll('h1,h2,h3,h4,h5,h6');
  if (!hs.length) return;
  var min = 6; hs.forEach(function (h) { min = Math.min(min, +h.tagName[1]); });
  if (min > 1) {
    hs.forEach(function (h) { var nv = body.ownerDocument.createElement('h' + (+h.tagName[1] - min + 1)); while (h.firstChild) nv.appendChild(h.firstChild); h.parentNode.replaceChild(nv, h); });
    A.corr('Hierarquia de títulos promovida (o manuscrito não tinha título de nível 1)');
  }
}

function segmentar(body, A) {
  var secs = [], cur = null, pre = [];
  Array.prototype.slice.call(body.children).forEach(function (n) {
    if (n.tagName === 'H1' || (!secs.some(function (x) { return x.hOrig && x.hOrig.tagName === 'H1'; }) && /^H[2-4]$/.test(n.tagName) && !/^(capitulo|parte)$/.test(classificar(txt(n))))) { cur = { tituloOrig: txt(n), hOrig: n, nos: [] }; secs.push(cur); return; }
    (cur ? cur.nos : pre).push(n);
  });
  var temConteudo = pre.some(function (n) { return txt(n) || (n.querySelector && n.querySelector('img')) || n.tagName === 'IMG'; });
  if (temConteudo) secs.unshift({ tituloOrig: '', nos: pre, tipo: 'abertura' });
  secs.forEach(function (s) { if (!s.tipo) s.tipo = classificar(s.tituloOrig); });
  return secs;
}


/* Elementos que o manuscrito traz antes do primeiro título: capa, folha de rosto,
   ficha catalográfica, direitos e epígrafe. Viram metadados; o motor recompõe tudo no padrão da Editora. */
function extrairPreliminares(sec, livro, A, doc) {
  var nos = sec.nos, meta = livro.meta, i = 0, usados = [];
  var plano = [];
  nos.forEach(function (n) { if (n.tagName === 'BLOCKQUOTE') Array.prototype.slice.call(n.children).forEach(function (c) { plano.push(c); }); else plano.push(n); });
  nos.length = 0; plano.forEach(function (n) { nos.push(n); });
  function t(n) { return n ? txt(n) : ''; }
  function caixaAlta(x) { var l = x.replace(/[^A-Za-zÀ-ÿ]/g, ''); return l.length >= 4 && l === l.toUpperCase(); }
  // capa
  while (i < nos.length && nos[i].tagName === 'P' && !t(nos[i]) && nos[i].querySelectorAll('img').length === 1) {
    if (!meta.capa) { meta.capa = nos[i].querySelector('img').getAttribute('src'); A.add('info', 'Estrutura', 'A imagem no início do manuscrito foi usada como capa do e-book.', { sug: 'Para usar a capa gerada no padrão da Editora, clique em “Usar capa gerada” na aba Dados da obra.' }); }
    usados.push(nos[i]); i++;
  }
  // folha de rosto do manuscrito
  var linhas = [];
  while (i < nos.length && nos[i].tagName === 'P') {
    var x = t(nos[i]), nx = N(x);
    if (!x) { usados.push(nos[i]); i++; continue; }
    if (x.length > 220 || /^(FICHA CATALOGRAFICA|DADOS INTERNACIONAIS)/.test(nx) || /^©/.test(x) || /^[“"«]/.test(x)) break;
    linhas.push({ el: nos[i], t: x }); i++;
  }
  if (linhas.length) {
    var run = 0; while (run < linhas.length && caixaAlta(linhas[run].t)) run++;
    if (run >= 1) {
      var tituloL = linhas[run - 1].t, autoresL = linhas.slice(0, run - 1).map(function (l) { return l.t; }).filter(function (x) { return !/\d/.test(x) && x.split(/\s+/).length >= 2 && x.split(/\s+/).length <= 8; });
      if (!meta.titulo) meta.titulo = tituloCaso(tituloL);
      if (autoresL.length && !meta.autores) meta.autores = autoresL.map(tituloCaso);
      var subs = [];
      linhas.slice(run).forEach(function (l) {
        if (/^\d{4}$/.test(l.t)) { meta.ano = l.t; return; }
        if (/^[A-ZÀ-Ý][^,]{2,40},\s*[A-ZÀ-Ý][^,]{1,30}$/.test(l.t) && l.t.length < 60) { meta.local = l.t; return; }
        if (/^(Obra|Livro|Pesquisa|Trabalho|Texto|Edi[cç][aã]o)\b/i.test(l.t)) { meta.nota = l.t; return; }
        subs.push(l.t.replace(/[.\s]+$/, ''));
      });
      if (subs.length && !meta.subtitulo) meta.subtitulo = subs.join('. ');
      linhas.forEach(function (l) { usados.push(l.el); });
      A.add('info', 'Estrutura', 'Folha de rosto do manuscrito lida e recomposta no padrão da Editora (título, autoria' + (subs.length ? ', subtítulo' : '') + (meta.local ? ', local' : '') + (meta.ano ? ', ano' : '') + ').', { norma: 'NBR 6029' });
    } else i -= linhas.length;
  }
  // ficha catalográfica do manuscrito
  if (i < nos.length && /^(FICHA CATALOGRAFICA|DADOS INTERNACIONAIS)/.test(N(t(nos[i])))) {
    var bloco = [];
    usados.push(nos[i]); i++;
    while (i < nos.length && nos[i].tagName === 'P' && !/^©/.test(t(nos[i])) && !/^[“"«]/.test(t(nos[i]))) { bloco.push(t(nos[i])); usados.push(nos[i]); i++; }
    var f = bloco.join('\n'), m, ficha = {};
    if ((m = /ISBN[:\s]*((?:97[89][\s\-]?)?[\d][\d\-\s]{8,16}[\dXx])/i.exec(f))) ficha.isbn = m[1].replace(/\s+/g, '');
    if ((m = /CDD[:\s]*([0-9][0-9.\/\-]*[0-9])/i.exec(f))) ficha.cdd = m[1];
    if ((m = /CDU[:\s]*([^\n]+?)(?=\s+CDD\b|\n|$)/i.exec(f))) ficha.cdu = m[1].trim();
    if ((m = /(?:^|\s)1\.\s+([\s\S]+?)(?=\s+I\.\s|\n|$)/.exec(f))) ficha.assuntos = ('1. ' + m[1]).split(/\s*\d+\.\s+/).map(function (x) { return x.replace(/\.$/, '').trim(); }).filter(Boolean);
    var linha1 = bloco[0] || '';
    if ((m = /^([A-Z]\d{2,3}[a-z]?)\s/.exec(linha1))) ficha.cutter = m[1];
    meta.ficha = ficha;
    A.add('info', 'Ficha', 'Dados da ficha catalográfica do manuscrito aproveitados (' + Object.keys(ficha).join(', ') + '). A ficha foi recomposta no padrão da Editora.', { norma: 'AACR2 / Lei 10.753/2003' });
  }
  // direitos autorais
  if (i < nos.length && /^©/.test(t(nos[i]))) { meta.direitos = t(nos[i]); usados.push(nos[i]); i++; }
  // epígrafe
  var epis = [];
  while (i < nos.length && nos[i].tagName === 'P' && /^[“"«]/.test(t(nos[i]))) { epis.push(nos[i]); usados.push(nos[i]); i++; if (i < nos.length && nos[i].tagName === 'P' && t(nos[i]).length < 120 && !/^[“"«]/.test(t(nos[i]))) { epis.push(nos[i]); usados.push(nos[i]); i++; } }
  usados.forEach(function (n) { var k = nos.indexOf(n); if (k >= 0) nos.splice(k, 1); });
  var resto = nos.some(function (n) { return t(n) || (n.querySelector && n.querySelector('img')); });
  if (resto) A.add('aviso', 'Estrutura', 'Há texto antes do primeiro título do manuscrito que não é folha de rosto, ficha nem epígrafe; ele foi mantido como seção de abertura, sem título.', { onde: 'Início do manuscrito', norma: 'NBR 6029', sug: 'Se for dedicatória ou apresentação, inicie o trecho com o título correspondente.' });
  var novas = [];
  if (epis.length) {
    var se = { tituloOrig: 'Epígrafe', nos: [], tipo: 'epigrafe' };
    epis.forEach(function (p) {
      var tx = p.textContent, fim = Math.max(tx.lastIndexOf('”'), tx.lastIndexOf('"'), tx.lastIndexOf('»'));
      var cauda = fim > 0 ? tx.slice(fim + 1).trim() : '';
      if (cauda && cauda.length < 160) { se.nos.push(el(doc, 'p', null, [tx.slice(0, fim + 1).trim()])); se.nos.push(el(doc, 'p', null, ['— ' + cauda.replace(/^[—–\-·]\s*/, '')])); }
      else se.nos.push(p);
    });
    novas.push(se);
  }
  return { resto: resto, novas: novas };
}

/* separador entre rótulo e título (legendas, sumário, listas, apêndices): no estilo sem travessões, ponto */
function sepRot() { return obra && obra.semTravessao === false ? ' – ' : '. '; }

/* ───────────────────────── CORREÇÕES DO EDITOR ─────────────────────────
   Decisões tomadas no painel de correções ficam em obra.correcoes e são
   reaplicadas a cada geração: o manuscrito original nunca é alterado. */
function corrAtual() {
  var c = obra.correcoes = obra.correcoes || {};
  ['tabelas', 'refsEdit', 'citIgnorar', 'fontesTabelas'].forEach(function (k) { if (!c[k] || typeof c[k] !== 'object' || Array.isArray(c[k])) c[k] = {}; });
  ['refsNovas', 'textos', 'blocos'].forEach(function (k) { if (!Array.isArray(c[k])) c[k] = []; });
  return c;
}
function correcoesVazias() { return { tabelas: {}, refsNovas: [], refsEdit: {}, citIgnorar: {}, textos: [], blocos: [], fontesTabelas: {} }; }
function fpRef(t) { return N(t).replace(/[^A-Z0-9]/g, '').slice(0, 70); }
function fpTabela(tb) { var r = tb.querySelector('tr'); return N(r ? r.textContent : '').replace(/[^A-Z0-9]/g, '').slice(0, 70) + ':' + tb.querySelectorAll('tr').length; }
function mdLite(doc, alvo, texto) {
  var partes = String(texto).split(/(\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_)/);
  partes.forEach(function (x) {
    if (!x) return;
    var m = /^\*\*([^*]+)\*\*$/.exec(x); if (m) { alvo.appendChild(el(doc, 'strong', null, [m[1]])); return; }
    m = /^(?:\*([^*]+)\*|_([^_]+)_)$/.exec(x); if (m) { alvo.appendChild(el(doc, 'em', null, [m[1] || m[2]])); return; }
    alvo.appendChild(doc.createTextNode(x));
  });
  return alvo;
}
/* Reestruturação de trechos pelo editor: troca uma sequência de blocos (do bloco que começa por “de”
   até o que começa por “ate”) por HTML novo, inserido no lugar ou antes do bloco que começa por “ancora”.
   Serve para refazer tabelas que o manuscrito trouxe desmontadas em parágrafos, por exemplo. */
function aplicarBlocos(body, lista, A) {
  var feitas = 0, nrm = function (t) { return String(t || '').replace(/\s+/g, ' ').trim(); };
  (lista || []).forEach(function (c) {
    if (!c || !c.de) return;
    var filhos = Array.prototype.slice.call(body.children), ini = -1, fim = -1, anc = null, i;
    for (i = 0; i < filhos.length; i++) {
      var t = nrm(txt(filhos[i]));
      if (ini < 0) { if (t.indexOf(nrm(c.de)) === 0) { ini = i; if (!c.ate) { fim = i; break; } } }
      else if (t.indexOf(nrm(c.ate)) === 0) { fim = i; break; }
    }
    if (c.ancora) for (i = 0; i < filhos.length; i++) if (nrm(txt(filhos[i])).indexOf(nrm(c.ancora)) === 0) { anc = filhos[i]; break; }
    if (ini < 0 || fim < 0 || (c.ancora && !anc)) { A.add('aviso', 'Revisão', 'Reestruturação do editor não localizada no texto: “' + nrm(c.de).slice(0, 80) + '”.', { sug: 'O trecho pode ter mudado no manuscrito; refaça a reestruturação.' }); return; }
    if (c.anexarLinhas) {
      // linhas de tabela que o manuscrito deixou fora da tabela: voltam para a tabela imediatamente anterior
      var tb = null; for (i = ini - 1; i >= 0 && !tb; i--) tb = filhos[i].tagName === 'TABLE' ? filhos[i] : filhos[i].querySelector && filhos[i].querySelector('table');
      if (!tb) { A.add('aviso', 'Revisão', 'Reestruturação do editor sem tabela anterior: “' + nrm(c.de).slice(0, 80) + '”.', {}); return; }
      var tt = body.ownerDocument.createElement('table'); tt.innerHTML = '<tbody>' + (c.html || '') + '</tbody>';
      var destino = tb.tBodies && tb.tBodies.length ? tb.tBodies[tb.tBodies.length - 1] : tb;
      Array.prototype.slice.call(tt.querySelectorAll('tr')).forEach(function (tr) { destino.appendChild(tr); });
      for (i = ini; i <= fim; i++) filhos[i].remove();
      feitas++; return;
    }
    var tmp = body.ownerDocument.createElement('div'); tmp.innerHTML = c.html || '';
    var ref = anc || filhos[ini];
    while (tmp.firstChild) body.insertBefore(tmp.firstChild, ref);
    for (i = ini; i <= fim; i++) filhos[i].remove();
    feitas++;
  });
  A.corr('Trechos reestruturados pelo editor (tabelas e blocos refeitos)', feitas);
}
function aplicarTextos(raiz, lista, A, achadas) {
  if (!lista || !lista.length) return;
  var parcial = !!achadas; achadas = achadas || {};
  var nos = [], w = raiz.ownerDocument.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null), n;
  while ((n = w.nextNode())) nos.push(n);
  var feitas = 0;
  lista.forEach(function (c, ic) {
    if (!c || !c.de || (c.de === c.para && !c.ate)) return;
    var achou = 0;
    var lim = function (ch) { return /[\p{L}\p{N}]/u.test(ch); };
    var escR = function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
    var rx = c.ate ? new RegExp(escR(c.de) + '[\\s\\S]*?' + escR(c.ate), 'gu') : new RegExp((lim(c.de.charAt(0)) ? '(?<![\\p{L}\\p{N}])' : '') + escR(c.de) + (lim(c.de.charAt(c.de.length - 1)) ? '(?![\\p{L}\\p{N}])' : ''), 'gu');
    nos.forEach(function (n) {
      var k = 0; var v = n.nodeValue.replace(rx, function () { k++; return c.para; });
      if (!k) return;
      achou += k; n.nodeValue = v.replace(/\s{2,}/g, ' ');
      // célula esvaziada recebe o sinal convencional do IBGE para dado não disponível (...)
      var b = n.parentNode && n.parentNode.closest ? n.parentNode.closest('p,li,td,th') : null;
      if (b && !txt(b) && !b.querySelector('img')) {
        if (/^T[DH]$/.test(b.tagName)) { var tr = b.parentNode; b.textContent = '...'; if (tr && !Array.prototype.some.call(tr.children, function (x) { return txt(x) && txt(x) !== '...'; })) tr.remove(); }
        else b.remove();
      }
    });
    achadas[ic] = (achadas[ic] || 0) + achou;
    if (c.origem === 'editora' && !achou && nos.some(function (n) { return n.nodeValue.indexOf(c.para) >= 0; })) achadas['ja' + ic] = 1; // o manuscrito já traz o texto certo
    if (achou) feitas += achou;
    else if (!parcial && !achadas['ja' + ic]) A.add('aviso', 'Revisão', 'Correção do editor não localizada no texto: “' + c.de.slice(0, 80) + '”.', { sug: 'O trecho pode ter mudado no manuscrito; remova ou refaça a correção no painel.', acao: { tipo: 'remover-texto', de: c.de } });
  });
  if (!parcial) A.corr('Correções de texto do editor aplicadas', feitas);
}
function avisarTextos(lista, achadas, A) {
  var feitas = 0;
  (lista || []).forEach(function (c, ic) {
    if (!c || !c.de || (c.de === c.para && !c.ate)) return;
    if (achadas[ic]) feitas += achadas[ic];
    else if (!achadas['ja' + ic]) A.add('aviso', 'Revisão', 'Correção do editor não localizada no texto: “' + c.de.slice(0, 80) + '”.', { sug: 'O trecho pode ter mudado no manuscrito; remova ou refaça a correção no painel.', acao: { tipo: 'remover-texto', de: c.de } });
  });
  A.corr('Correções de texto do editor aplicadas', feitas);
}
function propostaTituloTabela(tb) {
  var r = tb.querySelector('tr'); if (!r) return '';
  var cab = Array.prototype.map.call(r.children, function (c) { return txt(c).replace(/[.:;]+$/, ''); }).filter(function (x) { return x && x.length < 80; });
  if (cab.length < 2) return '';
  cab = cab.slice(0, 5);
  var t = cab.length > 1 ? cab.slice(0, -1).join(', ') + ' e ' + cab[cab.length - 1] : cab[0];
  return t.length > 170 ? t.slice(0, 167).replace(/\s+\S*$/, '') + '…' : t;
}
/* sinopse extraída da apresentação/introdução (quando não há serviço) */
function sinopseExtrativa(livro) {
  var s = livro.secoes.find(function (x) { return x.tipo === 'apresentacao'; }) || livro.secoes.find(function (x) { return x.tipo === 'capitulo' && /INTRODUCAO/.test(N(x.titulo)); }) || livro.secoes.find(function (x) { return x.tipo === 'prefacio'; });
  if (!s) return '';
  var t = Array.prototype.map.call(s.cont.querySelectorAll(':scope > p'), txt).filter(function (x) { return x.length > 120; }).join(' ');
  var frases = t.match(/[^.!?…]+[.!?…]+(\s|$)/g) || [], out = '';
  for (var i = 0; i < frases.length; i++) { if ((out + frases[i]).length > 900) break; out += frases[i]; }
  return out.trim();
}
/* termos do índice: glossário, siglas e nomes próprios recorrentes */
function termosAutomaticos(livro) {
  var cont = {}, texto = livro.secoes.filter(function (s) { return /^(capitulo|abertura|apresentacao|prefacio|posfacio)$/.test(s.tipo); }).map(function (s) { return s.cont.textContent; }).join(' \n ');
  function freq(t) { var rx = new RegExp('(^|[^\\p{L}])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=$|[^\\p{L}])', 'gu'); return (texto.match(rx) || []).length; }
  var cand = [];
  livro.secoes.filter(function (s) { return s.tipo === 'glossario'; }).forEach(function (s) { s.cont.querySelectorAll('p > strong:first-child').forEach(function (b) { var t = txt(b).replace(/[:.]$/, ''); if (t.length > 2 && t.length < 50) cand.push(t); }); });
  (livro.siglas || []).forEach(function (x) { cand.push(x.sigla); });
  var rx = /\b([A-ZÀ-Ý][a-zà-ÿ]+(?:\s+(?:de|da|do|dos|das|e)?\s*[A-ZÀ-Ý][a-zà-ÿ]+){1,4})\b/g, m;
  while ((m = rx.exec(texto))) { var k = m[1].replace(/\s+/g, ' '); cont[k] = (cont[k] || 0) + 1; }
  Object.keys(cont).filter(function (k) { return cont[k] >= 5 && !/^(Em|No|Na|Os|As|O|A|De|Do|Da|Para|Com|Por|Esta|Este|Nos|Nas|Ao|Aos|Se|Um|Uma)\s/.test(k); }).sort(function (a, b) { return cont[b] - cont[a]; }).slice(0, 40).forEach(function (k) { cand.push(k); });
  var vistos = {}, out = [];
  cand.forEach(function (t) { var n = N(t); if (vistos[n] || freq(t) < 2) return; vistos[n] = 1; out.push(t); });
  return out.slice(0, 80);
}

/* ───────────────────────── 3. TIPOGRAFIA ───────────────────────── */
var RX_ABRE = /[\s(\[{—–\/‘“ -]/;
function blocoDe(n, raiz) { var e = n.parentNode; while (e && e !== raiz && !/^(P|LI|H[1-6]|TD|TH|BLOCKQUOTE|CAPTION|DT|DD|FIGCAPTION)$/.test(e.tagName)) e = e.parentNode; return e; }
function tipografia(raiz, A) {
  var c = { aspas: 0, apostrofo: 0, retic: 0, trav: 0, inter: 0, esp: 0, ord: 0, pont: 0, tab: 0 };
  var w = raiz.ownerDocument.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null), n, blocoAnt = null, prev = '';
  var nos = []; while ((n = w.nextNode())) nos.push(n);
  nos.forEach(function (n) {
    if (n.parentNode.closest && n.parentNode.closest('code,pre')) return;
    var b = blocoDe(n, raiz);
    if (b !== blocoAnt) { prev = ''; blocoAnt = b; }
    var s = n.nodeValue, o = s;
    s = s.replace(/([a-zà-ÿA-ZÀ-Ý])\t([a-zà-ÿ])/g, function (m, a, b2) { c.tab++; return a + b2; }).replace(/\t/g, function () { c.tab++; return ' '; });
    s = s.replace(/[ \t ]{2,}/g, function (m) { c.esp++; return m.indexOf(' ') >= 0 ? ' ' : ' '; });
    if (prev === '' && /^\s+/.test(s)) s = s.replace(/^\s+/, '');
    s = s.replace(/(\S)\s+([,;:!?](?=\s|$)|\.(?=\s|$)(?!\.))/g, function (m, a, p) { if (/[.…]/.test(a)) return m; c.pont++; return a + p; });
    s = s.replace(/\.{3}(?!\.)/g, function () { c.retic++; return '…'; });
    if (prev === '') s = s.replace(/^-{1,2}\s+/, function () { c.trav++; return '— '; });
    s = s.replace(/(\S)\s+-{1,2}\s+(?=\S)/g, function (m, a, i, str) { var dep = str.charAt(i + m.length); if (/\d/.test(a) && /\d/.test(dep)) return m; c.trav++; return a + ' — '; });
    s = s.replace(/([A-Za-zÀ-ÿ])--([A-Za-zÀ-ÿ])/g, function (m, a, b2) { c.trav++; return a + '—' + b2; });
    s = s.replace(/\b(pp?\.)\s?(\d+)\s?-\s?(\d+)\b/g, function (m, p, a, b2) { c.inter++; return p + ' ' + a + (obra.semTravessao !== false ? '-' : '–') + b2; });
    s = s.replace(/\b((?:1[5-9]|20)\d{2})-((?:1[5-9]|20)\d{2})\b(?!-)/g, function (m, a, b2) { c.inter++; return a + (obra.semTravessao !== false ? '-' : '–') + b2; });
    if (obra.semTravessao !== false) s = s.replace(/(\d)\s?–\s?(\d)/g, '$1-$2');
    s = s.replace(/\b(pp?\.) (\d)/g, '$1 $2');
    s = s.replace(/\b([nN])°(?=\s?\d)/g, function (m, a) { c.ord++; return a + 'º'; });
    var r = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i], ant = i ? s[i - 1] : prev, dep = s[i + 1] || '';
      if (ch === '"') { c.aspas++; r += (!ant || RX_ABRE.test(ant)) ? '“' : '”'; }
      else if (ch === "'") {
        if (ant && /[A-Za-zÀ-ÿ0-9]/.test(ant) && /[A-Za-zÀ-ÿ]/.test(dep)) { c.apostrofo++; r += '’'; }
        else { c.aspas++; r += (!ant || RX_ABRE.test(ant)) ? '‘' : '’'; }
      } else r += ch;
    }
    s = r;
    if (s !== o) n.nodeValue = s;
    if (s) prev = s[s.length - 1];
  });
  A.corr('Aspas retas convertidas em aspas tipográficas', c.aspas);
  A.corr('Apóstrofos tipográficos', c.apostrofo);
  A.corr('Reticências normalizadas (…)', c.retic);
  A.corr('Hífens convertidos em travessão (—) em incisos e diálogos, a revisar no estilo sem travessões', c.trav);
  A.corr(obra.semTravessao !== false ? 'Intervalos numéricos padronizados com hífen (NBR 6023)' : 'Intervalos numéricos com meia-risca (–)', c.inter);
  A.corr('Espaços duplos removidos', c.esp);
  A.corr('Tabulações e quebras espúrias removidas do texto', c.tab);
  A.corr('Espaço indevido antes de pontuação removido', c.pont);
  A.corr('Símbolo de grau trocado por ordinal (nº)', c.ord);
}

/* ───────────────────────── 4. CITAÇÕES E REFERÊNCIAS ───────────────────────── */
var RX_ANO = /\b(1[5-9]\d{2}|20\d{2})([a-z])?\b/g;
function chaveAutor(s) {
  s = String(s || '').replace(/\bet al\.?/i, '').split(/;|\s+e\s+|\s+&\s+/)[0];
  return N(s).replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}
function extrairCitacoes(texto) {
  var cit = [], m;
  var rp = /\(([^()]{2,400}?\b(?:1[5-9]\d{2}|20\d{2})[a-z]?[^()]*)\)/g;
  while ((m = rp.exec(texto))) {
    var pend = [];
    m[1].split(/;/).forEach(function (pedaco) {
      var p = /^\s*([^,\d][^,\d:]{0,120}?),\s*((?:1[5-9]\d{2}|20\d{2})[a-z]?)\b(?!\s*[-–]\s*\d)/.exec(pedaco);
      if (p) {
        var autor = (pend.length ? pend[0] : p[1]).trim().replace(/^(ver|vide|cf\.?|apud|conforme|segundo|in)\s+/i, ''); pend = [];
        if (!/^(p|pp|v|n|art|cf|apud)\.?$/i.test(autor) && /^[A-ZÀ-Ý]/.test(autor) && !/[:;]/.test(autor) && autor.split(/\s+/).length <= 8) cit.push({ autor: autor, chave: chaveAutor(autor), ano: p[2], tipo: 'parentetica', caixa: /[a-zà-ÿ]/.test(autor.replace(/et al\.?/i, '')) ? 'mista' : 'alta' });
      } else if (pedaco.trim() && !/\d/.test(pedaco)) pend.push(pedaco);
    });
  }
  var rn = new RegExp("(?:^|[^A-Za-zÀ-ÿ])([A-ZÀ-Ý][A-Za-zÀ-ÿ'’\\-]+(?:\\s+(?:et al\\.|e\\s+[A-ZÀ-Ý][A-Za-zÀ-ÿ'’\\-]+))?)\\s+\\(((?:1[5-9]\\d{2}|20\\d{2})[a-z]?)(?:,\\s*p\\.?\\s*[\\d\\-–]+)?\\)", 'g');
  while ((m = rn.exec(texto))) {
    var antes = texto.slice(Math.max(0, m.index - 40), m.index + (m[0].length - m[0].replace(/^[^A-ZÀ-Ý]*/, '').length)).trim().split(/\s+/);
    var ant = antes[antes.length - 1] || '', ant2 = antes[antes.length - 2] || '';
    if (/^[A-ZÀ-Ý]/.test(ant) || (/^(de|da|do|das|dos|e|sobre)$/.test(ant) && /^[A-ZÀ-Ý]/.test(ant2)) || /[’”']$/.test(m[1]) || /[a-zà-ÿ][A-Z]/.test(m[1])) continue;
    if (/^(the|of|and|del|la|el|los|las|des|du|le|les)$/i.test(ant)) continue;
    if (/^[A-ZÀ-Ý0-9\/\-]+$/.test(m[1]) && /^(pela|pelo|na|no|nas|nos|em)$/i.test(ant)) continue;
    cit.push({ autor: m[1], chave: chaveAutor(m[1]), ano: m[2], tipo: 'narrativa' });
  }
  return cit;
}
function padronizarCitacoes(livro, alvo, pessoas) {
  var n = 0; pessoas = pessoas || {};
  function conv(autor) {
    // sigla de instituição fica em maiúsculas (NBR 10520:2023, 4.1.2); sobrenome de pessoa que consta das
    // referências como "SOBRENOME, Prenome" é convertido mesmo quando curto (SILVA, LIMA)
    if (/^[A-ZÀ-Ý0-9\/\-]{2,10}$/.test(autor.trim()) && !(alvo !== 'alta' && pessoas[N(autor.trim())])) return autor;
    if (alvo === 'alta') return autor.replace(/[^;]+/g, function (a) { return a.replace(/^(\s*)(.*?)(\s+et al\.?)?\s*$/i, function (m, e, nome, etal) { return e + nome.toUpperCase() + (etal || ''); }); });
    return autor.replace(/[A-ZÀ-Ý][A-ZÀ-Ý'’\-]+/g, function (w) { return /^(DE|DA|DO|DOS|DAS|E)$/.test(w) ? w.toLowerCase() : w.charAt(0) + w.slice(1).toLowerCase(); });
  }
  livro.secoes.forEach(function (s) {
    if (/^(referencias|epigrafe|dedicatoria|sobre)$/.test(s.tipo)) return;
    var w = s.cont.ownerDocument.createTreeWalker(s.cont, NodeFilter.SHOW_TEXT, null), x, nos = [];
    while ((x = w.nextNode())) if (!x.parentNode.closest('.referencias,figcaption,caption,.fonte')) nos.push(x);
    nos.forEach(function (tn) {
      var v = tn.nodeValue.replace(/\(([^()]*\b(?:1[5-9]\d{2}|20\d{2})[a-z]?[^()]*)\)/g, function (m, dentro) {
        var novo = dentro.split(';').map(function (pd) {
          return pd.replace(/^(\s*)([A-ZÀ-Ýa-zà-ÿ][^,\d:]{1,120}?)(,\s*(?:1[5-9]\d{2}|20\d{2}))/, function (mm, e, autor, resto) {
            var a = autor.replace(/^(ver|vide|cf\.?|apud|conforme)\s+/i, function (q) { return q; });
            if (!/^[A-ZÀ-Ý]/.test(a.replace(/^(ver|vide|cf\.?|apud|conforme)\s+/i, '')) || a.split(/\s+/).length > 8) return mm;
            var c = conv(a); if (c !== a) n++; return e + c + resto;
          });
        }).join(';');
        return '(' + novo + ')';
      });
      if (v !== tn.nodeValue) tn.nodeValue = v;
    });
  });
  return n;
}
function distancia(a, b) {
  var m = a.length, n = b.length, d = []; for (var i = 0; i <= m; i++) { d[i] = [i]; } for (var j = 0; j <= n; j++) d[0][j] = j;
  for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
function sigla(s) { return N(s).split(' ').filter(function (w) { return w && !/^(DE|DA|DO|DAS|DOS|E|PARA|EM|A|O|AS|OS)$/.test(w); }).map(function (w) { return w[0]; }).join(''); }
function refParaMd(p) {
  var s = '';
  p.childNodes.forEach(function (n) { if (n.nodeType === 3) s += n.nodeValue; else if (/^(STRONG|B)$/.test(n.tagName)) s += '**' + n.textContent + '**'; else if (/^(EM|I)$/.test(n.tagName)) s += '*' + n.textContent + '*'; else s += n.textContent; });
  return s.replace(/\s+/g, ' ').trim();
}
var RX_LEGISL = /^(Lei|Decreto|Resolu[cç][aã]o|Portaria|Constitui[cç][aã]o|\[?Constitui|Instru[cç][aã]o Normativa|Medida Provis[oó]ria|Emenda Constitucional|Projeto de Lei|Ac[oó]rd[aã]o|Recurso|Parecer|Conven[cç][aã]o|Declara[cç][aã]o|Protocolo|Tratado|Pacto|Acordo)\b/i;
function fimAutoria(t) {
  if (/^_{3,}\.?\s*/.test(t)) return t.match(/^_{3,}\.?\s*/)[0].length;
  // autoria pessoal: SOBRENOME, Prenomes; SOBRENOME, P. (org.).
  if (/^[A-ZÀ-Ý][A-ZÀ-Ý'’\- ]+,\s/.test(t)) {
    var rx = /\S+/g, m, dentroPrenome = true, toks = [];
    while ((m = rx.exec(t))) toks.push({ s: m[0], fim: m.index + m[0].length });
    for (var k = 0; k < toks.length && k < 60; k++) {
      var w = toks[k].s;
      if (/^[A-ZÀ-Ý][A-ZÀ-Ý'’\-]+,$/.test(w) || /^(DE|DA|DO|DOS|DAS|E)$/.test(w)) continue;          // sobrenome
      if (/^\((orgs?|eds?|coords?|dirs?|comps?)\.\)\.?$/i.test(w)) { if (/\.$/.test(w) && !/\)\.$/.test(w) ? false : /\)\.$/.test(w)) return toks[k].fim + 1; continue; }
      if (/^al\.$/.test(w) && k && /^et$/.test(toks[k - 1].s)) return toks[k].fim + 1;
      if (/;$/.test(w)) continue;                                                                    // próximo autor
      if (/^[A-ZÀ-Ý]\.$/.test(w) || /^[A-ZÀ-Ý]\.[A-ZÀ-Ý]\.$/.test(w)) {                              // inicial
        var prox = toks[k + 1] ? toks[k + 1].s : '';
        if (/^([A-ZÀ-Ý]\.|[A-ZÀ-Ý][a-zà-ÿ'’\-]*[;.]|\((orgs?|eds?|coords?)\.\)\.?|et|[A-ZÀ-Ý]\.;)$/i.test(prox) || /^(de|da|do|dos|das)$/.test(prox)) continue;
        return toks[k].fim + 1;
      }
      if (/\.$/.test(w) && /[a-zà-ÿ)]\.$/.test(w)) return toks[k].fim + 1;                            // fim do prenome
      if (/^[A-ZÀ-Ý][a-zà-ÿ'’\-]+$/.test(w) || /^(de|da|do|dos|das|e|van|von|del|la|y)$/.test(w)) continue;
      break;
    }
  }
  // autoria institucional ou entrada pelo título
  var rx2 = /\.\s+(?=[A-ZÀ-Ý“"‘'\[(¿¡0-9])/g, m2;
  while ((m2 = rx2.exec(t))) {
    var antes = t.slice(0, m2.index), ult = antes.split(/[\s(]+/).pop();
    if (ult.replace(/[^A-Za-zÀ-ÿ)]/g, '').length < 2 && !/\)$/.test(ult)) continue;
    return m2.index + m2[0].length;
  }
  return -1;
}
/* devolve [início, fim] do trecho que deve receber destaque, ou null */
/* autoria de entidade com órgão subordinado (BRASIL. Tribunal Superior Eleitoral.): o órgão também é autoria */
function fimAutoriaEnt(t) {
  var pa = fimAutoria(t), mOrg; if (pa < 0) return pa;
  while ((mOrg = /^(?:Minist[ée]rio|Tribunal|Conselho|Supremo|Senado|C[aâ]mara|Presid[eê]ncia|Secretaria|Congresso|Departamento|Comiss[aã]o|Small Business Administration|Office of)\b[^.]{0,90}\.\s+/.exec(t.slice(pa)))) pa += mOrg[0].length;
  return pa;
}
function alvoDestaque(t) {
  var pa = fimAutoriaEnt(t); if (pa < 0) return null;
  var r = t.slice(pa);
  if (RX_LEGISL.test(r)) { var mDO = /Di[aá]rio Oficial( d[aoe]s?)?( [A-ZÀ-Ý][\wÀ-ÿ]*| da| do| de)*/.exec(r); return mDO ? [pa + mDO.index, pa + mDO.index + mDO[0].trim().length] : null; }
  var mIn = /\bIn:\s+/.exec(r);
  if (mIn) {
    var resto = r.slice(mIn.index + mIn[0].length), mEd = /^[^.]*?\((?:orgs?|eds?|coords?|dirs?|comps?)\.\)\.\s+/i.exec(resto), ini;
    if (mEd) ini = mEd[0].length; else { var fa = fimAutoria(resto); if (fa < 0) return null; ini = fa; }
    var tit = resto.slice(ini), fim = tit.search(/:\s|\.\s|,\s/); if (fim < 0) fim = tit.length;
    var a0 = pa + mIn.index + mIn[0].length + ini; return [a0, a0 + fim];
  }
  var mPer = /,\s*(v\.|n\.|ano|vol\.)\s*\d/i.exec(r);
  if (mPer) {
    var antesP = r.slice(0, mPer.index), ini2 = antesP.lastIndexOf('. ') + 2; if (ini2 < 2) ini2 = 0;
    var seg = r.slice(ini2, mPer.index), f2 = seg.indexOf(','); if (f2 >= 0) seg = seg.slice(0, f2);
    if (seg.trim().length < 3) return null;
    return [pa + ini2, pa + ini2 + seg.replace(/\s+$/, '').length];
  }
  var fim3 = r.search(/:\s|\.\s|\.$|\?\s/); if (fim3 < 0) fim3 = r.length;
  if (r.charAt(fim3) === '?') fim3++;
  if (fim3 < 3) return null;
  return [pa, pa + fim3];
}
function destacarTitulo(p) {
  if (p.childNodes.length !== 1 || p.firstChild.nodeType !== 3) return false;
  var t = p.firstChild.nodeValue, al = alvoDestaque(t);
  if (!al || al[1] - al[0] < 3 || al[1] - al[0] > 260) return false;
  var doc = p.ownerDocument; p.textContent = '';
  p.appendChild(doc.createTextNode(t.slice(0, al[0])));
  p.appendChild(el(doc, 'strong', null, [t.slice(al[0], al[1])]));
  p.appendChild(doc.createTextNode(t.slice(al[1])));
  return true;
}
function chaveRef(texto, anterior) {
  var t = texto.trim();
  if (/^_{3,}/.test(t)) return anterior || '';
  var m = /^([^,.]{1,160}?)[,.]/.exec(t);
  return m ? chaveAutor(m[1]) : chaveAutor(t.split(' ')[0]);
}
function anosRef(texto) {
  var antes = texto.split(/Dispon[ií]vel em|Acesso em/i)[0], anos = [], m;
  RX_ANO.lastIndex = 0;
  while ((m = RX_ANO.exec(antes))) anos.push(m[1] + (m[2] || ''));
  // data provável entre colchetes (NBR 6023:2018, 8.6.1.3): [197-], [197-?], [18--], [18--?], [ca. 1960], [entre 1906 e 1912]
  if (!anos.length) { var mp = /\[(?:ca\.\s*)?((?:1[5-9]|20)\d?-{1,2})\??\]/.exec(antes); if (mp) anos.push(mp[1]); }
  return anos;
}
function casaCitacao(c, refs) {
  return refs.some(function (r) {
    var k = r.chave, ok = (r.palavras && c.chave.indexOf(' ') < 0 && r.palavras.indexOf(c.chave) >= 0) || (r.palavras && /^[A-Z0-9\/\- ]+$/.test(c.autor) && c.chave.split(' ').every(function (tk) { return r.palavras.indexOf(tk) >= 0; })) || k === c.chave || k.split(' ')[0] === c.chave.split(' ')[0] || sigla(k) === c.chave.replace(/ /g, '') || k.indexOf(c.chave) === 0 || k.split(' ').indexOf(c.chave) >= 0;
    if (!ok) return false;
    return r.anos.some(function (a) { return a === c.ano || a.replace(/[a-z]$/, '') === c.ano; });
  });
}
/* Regras de revisão (NBR 6023, línguas, consistência e acessibilidade): módulo motor-regras.js */
var _regras = null;
function regras() {
  if (!_regras) { if (!window.MOTOR_REGRAS_ICET) throw new Error('Módulo motor-regras.js não carregado; recarregue a página.'); _regras = window.MOTOR_REGRAS_ICET({ el: el, txt: txt }); }
  return _regras;
}
function normalizarRef6023(p, nbr) { return regras().normalizarRef6023(p, nbr); }
function processarRefs(nos, A, onde, doc, corr) {
  corr = corr || correcoesVazias();
  // nós = elementos contíguos da seção de referências
  var itens = [], grupoAtual = [], grupos = [grupoAtual], anteriorChave = '';
  nos.forEach(function (n) {
    if (/^H[2-6]$/.test(n.tagName)) { grupoAtual = []; grupos.push(grupoAtual); grupoAtual.cab = n; return; }
    var lista = (n.tagName === 'UL' || n.tagName === 'OL') ? Array.prototype.slice.call(n.children) : [n];
    lista.forEach(function (el) {
      if (!txt(el)) return;
      var p = el;
      if (el.tagName !== 'P') { p = doc.createElement('p'); while (el.firstChild) p.appendChild(el.firstChild); }
      p.className = 'ref';
      var nova = corr.refsEdit[fpRef(txt(p))];
      if (nova) { p.textContent = ''; mdLite(doc, p, nova); A.corr('Referências corrigidas pelo editor'); }
      grupoAtual.push(p);
    });
  });
  var foraOrdem = 0, caixaFix = 0, semAno = 0, semAcesso = 0, semDestaque = 0, sd = 0, destaques = {}, autoDest = 0, nbr = { n: {}, etal: 0, jur: [] };
  grupos.forEach(function (g) {
    g.forEach(function (p) {
      var t = txt(p);
      // sobrenome em caixa alta (NBR 6023)
      var primeiro = p.firstChild;
      if (primeiro && primeiro.nodeType === 3) {
        var m = /^(\s*)([A-Za-zÀ-ÿ][A-Za-zà-ÿ'’\-]+(?:\s+(?:[A-Za-zÀ-ÿ][a-zà-ÿ'’\-]+|J[uú]nior|Filho|Neto|Sobrinho))?)(,\s)/.exec(primeiro.nodeValue);
        if (m && !/\d/.test(m[2]) && m[2] !== m[2].toUpperCase() && !/^(de|da|do|in|apud)$/i.test(m[2])) { primeiro.nodeValue = m[1] + m[2].toUpperCase() + m[3] + primeiro.nodeValue.slice(m[0].length); caixaFix++; t = txt(p); }
      }
      t = normalizarRef6023(p, nbr);
      var chave = chaveRef(t, anteriorChave); anteriorChave = chave;
      var anos = anosRef(t);
      var acaoRef = { tipo: 'ref-editar', fp: fpRef(t), texto: refParaMd(p) };
      if (!anos.length) { semAno++; if (/\[s\.\s?d\.\]/i.test(t)) sd++; A.add('grave', 'Referências', 'Referência sem ano de publicação: “' + t.slice(0, 90) + (t.length > 90 ? '…' : '') + '”.', { onde: onde, norma: 'NBR 6023', sug: 'Indique o ano; se desconhecido, use data provável entre colchetes, por exemplo [1990?] ou [199-].', acao: acaoRef }); }
      if (/(https?:\/\/|www\.)/i.test(t) && !(/Dispon[ií]vel em\s*:/i.test(t) && /Acesso em\s*:/i.test(t))) { semAcesso++; A.add('grave', 'Referências', 'Documento on-line sem “Disponível em:” e “Acesso em:”: “' + t.slice(0, 90) + '…”.', { onde: onde, norma: 'NBR 6023', sug: 'Acrescente: Disponível em: <endereço>. Acesso em: dia mês abreviado ano.', acao: acaoRef }); }
      if (!p.querySelector('strong,b,em,i') && destacarTitulo(p)) autoDest++;
      var d = p.querySelector('strong,b') ? 'negrito' : p.querySelector('em,i') ? 'italico' : '';
      if (d) destaques[d] = (destaques[d] || 0) + 1; else if (!/^_{3,}/.test(t) && t.length > 40 && !RX_LEGISL.test(t.slice(Math.max(0, fimAutoriaEnt(t))))) semDestaque++;
      itens.push({ el: p, chave: chave, anos: anos, texto: t, palavras: N(t.split(/Dispon[ií]vel em/i)[0]).replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/) });
      p._ordem = N(/^_{3,}/.test(t) ? (chave + ' ' + t.replace(/^_+\.?/, '')) : t);
    });
    var ord = g.slice().sort(function (a, b) { return a._ordem.localeCompare(b._ordem, 'pt'); });
    for (var i = 0; i < g.length; i++) if (g[i] !== ord[i]) foraOrdem++;
    g.ordenado = ord;
  });
  if (caixaFix) A.corr('Sobrenomes de entrada das referências passados para MAIÚSCULAS (NBR 6023)', caixaFix);
  if (foraOrdem) A.corr('Referências reordenadas alfabeticamente (NBR 6023, sistema alfabético)', foraOrdem);
  if (semDestaque) A.add('aviso', 'Referências', semDestaque + ' referência(s) sem destaque tipográfico no título (negrito ou itálico).', { onde: onde, norma: 'NBR 6023', sug: 'Destaque o título principal de cada obra, sempre com o mesmo recurso.' });
  if (autoDest) A.corr('Destaque em negrito aplicado ao título de referências (NBR 6023); confira os casos atípicos', autoDest);
  if (destaques.negrito && destaques.italico && destaques.negrito + destaques.italico > 4) {
    var maior = destaques.negrito >= destaques.italico ? 'strong' : 'em', menor = maior === 'strong' ? 'em,i' : 'strong,b', trocas = 0;
    itens.forEach(function (it) { it.el.querySelectorAll(menor).forEach(function (x) { var y = el(it.el.ownerDocument, maior); while (x.firstChild) y.appendChild(x.firstChild); x.parentNode.replaceChild(y, x); trocas++; }); });
    A.corr('Destaque das referências padronizado em ' + (maior === 'strong' ? 'negrito' : 'itálico'), trocas); destaques = {};
  }
  if (destaques.negrito && destaques.italico) A.add('aviso', 'Referências', 'Destaque misturado nas referências: ' + destaques.negrito + ' em negrito e ' + destaques.italico + ' em itálico.', { onde: onde, norma: 'NBR 6023', sug: 'Use um único recurso de destaque em todas as referências.' });
  if (sd) A.add('aviso', 'Referências', 'Uso de “[s.d.]” em ' + sd + ' referência(s). A norma pede data, ainda que aproximada.', { onde: onde, norma: 'NBR 6023' });
  Object.keys(nbr.n).forEach(function (k) { A.corr(k, nbr.n[k]); });
  if (nbr.etal) A.add('info', 'Referências', nbr.etal + ' referência(s) com “et al.”. A NBR 6023:2018 (8.1.1.2) recomenda indicar todos os autores, e a política da Editora é sempre listar todos.', { onde: onde, norma: 'NBR 6023:2018, 8.1.1.2', sug: 'Substitua “et al.” pelos nomes de todos os autores da obra.' });
  if (nbr.jur.length) A.add('aviso', 'Referências', nbr.jur.length + ' referência(s) de jurisprudência sem a data de julgamento (“julgado em”): ' + nbr.jur.slice(0, 3).map(function (x) { return '“' + x.slice(0, 70) + '…”'; }).join('; '), { onde: onde, norma: 'NBR 6023:2025, 7.11.3', sug: 'Acrescente “julgado em” com a data do julgamento, quando disponível (ex.: Relator: Ministro Gilmar Mendes, julgado em 23 abr. 2015.).' });
  return { itens: itens, grupos: grupos };
}

/* ───────────────────────── 5. MONTAGEM DO LIVRO ───────────────────────── */
var TIPOS = {
  abertura: { et: 'chapter', role: 'doc-chapter', parte: 'body', sum: true },
  errata: { et: 'errata', role: 'doc-errata', parte: 'front' },
  dedicatoria: { et: 'dedication', role: 'doc-dedication', parte: 'front', semTitulo: true },
  agradecimentos: { et: 'acknowledgments', role: 'doc-acknowledgments', parte: 'front' },
  epigrafe: { et: 'epigraph', role: '', parte: 'front', semTitulo: true },
  apresentacao: { et: 'foreword', role: 'doc-foreword', parte: 'front', sum: true },
  prefacio: { et: 'preface', role: 'doc-preface', parte: 'front', sum: true },
  parte: { et: 'part', role: 'doc-part', parte: 'body', sum: true },
  capitulo: { et: 'chapter', role: 'doc-chapter', parte: 'body', sum: true },
  posfacio: { et: 'afterword', role: 'doc-afterword', parte: 'back', sum: true },
  referencias: { et: 'bibliography', role: 'doc-bibliography', parte: 'back', sum: true },
  glossario: { et: 'glossary', role: 'doc-glossary', parte: 'back', sum: true },
  apendice: { et: 'appendix', role: 'doc-appendix', parte: 'back', sum: true },
  anexo: { et: 'appendix', role: 'doc-appendix', parte: 'back', sum: true },
  sobre: { et: 'contributors', role: '', parte: 'back', sum: true }
};
var ORDEM_PRE = ['errata', 'dedicatoria', 'agradecimentos', 'epigrafe'];
var ORDEM_POS = ['posfacio', 'referencias', 'glossario', 'apendice', 'anexo'];

function novoDoc() { return document.implementation.createHTMLDocument('livro'); }
function el(doc, tag, attrs, filhos) {
  var e = doc.createElement(tag);
  if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] != null && attrs[k] !== false) e.setAttribute(k, attrs[k]); });
  (filhos || []).forEach(function (f) { if (f == null) return; e.appendChild(typeof f === 'string' ? doc.createTextNode(f) : f); });
  return e;
}

async function processar(entrada, opcoes, progresso) {
  var A = new Auditoria(), t0 = performance.now();
  var etapa = progresso || function () {};
  var doc = novoDoc(), body = doc.body;
  body.innerHTML = entrada.html;
  (entrada.avisos || []).slice(0, 12).forEach(function (m) {
    if (/Unrecognised (paragraph|run) style/i.test(m)) return;
    A.add('info', 'Ingestão', 'Conversor: ' + m, { norma: '' });
  });
  var naoReconhecidos = (entrada.avisos || []).filter(function (m) { return /Unrecognised (paragraph|run) style/i.test(m); });
  if (naoReconhecidos.length) A.add('info', 'Ingestão', naoReconhecidos.length + ' estilo(s) do Word sem correspondência editorial foram tratados como texto comum.', { sug: naoReconhecidos.slice(0, 4).map(function (m) { var x = /'([^']+)'/.exec(m); return x ? x[1] : m; }).join(', ') });

  /* notas, limpeza, metadados do próprio manuscrito */
  var notas = extrairNotas(body);
  var tocRem = 0;
  body.querySelectorAll('p').forEach(function (p) {
    var as = p.querySelectorAll('a[href]');
    if (as.length && Array.prototype.every.call(as, function (a) { return /^#_?Toc/i.test(a.getAttribute('href')); })) {
      var ant = p.previousElementSibling;
      if (!tocRem && ant && /^(SUMARIO|INDICE|CONTEUDO|TABLE OF CONTENTS|CONTENTS)$/.test(N(txt(ant)))) ant.remove();
      p.remove(); tocRem++;
    }
  });
  var RX_ITEM_SUM = /(,\s*p\.\s*\d+|\.{4,}\s*\d+|\t\s*\d+)\s*$/;
  body.querySelectorAll('p,h1,h2,h3,h4').forEach(function (p) {
    if (!p.parentNode || !/^(SUMARIO|INDICE|CONTEUDO)$/.test(N(txt(p)))) return;
    var itens = [], n = p.nextElementSibling, falhas = 0;
    while (n && n.tagName === 'P' && falhas < 2) { if (RX_ITEM_SUM.test(n.textContent)) { itens.push(n); falhas = 0; } else if (txt(n).length < 160 && itens.length) { itens.push(n); falhas++; } else break; n = n.nextElementSibling; }
    while (itens.length && !RX_ITEM_SUM.test(itens[itens.length - 1].textContent)) itens.pop();
    if (itens.length >= 3) { itens.forEach(function (x) { x.remove(); }); p.remove(); tocRem += itens.length; }
  });
  if (tocRem) A.corr('Sumário do manuscrito removido (' + tocRem + ' linhas, com números de página) e regerado conforme NBR 6027');
  sanitizar(body);
  var meta = clone(entrada.meta || {});
  var td = body.querySelector('.titulo-doc');
  if (td) { meta.titulo = txt(td) || meta.titulo; td.remove(); }
  body.querySelectorAll('.titulo-doc').forEach(function (h) { h.removeAttribute('class'); });
  var sd = body.querySelector('.subtitulo-doc');
  if (sd) { meta.subtitulo = txt(sd); sd.remove(); }
  detectarTitulos(body, A);
  ajustarNiveis(body, A);
  var h0 = body.firstElementChild, h0b = h0 && h0.nextElementSibling;
  if (!meta.titulo && h0 && h0.tagName === 'H1' && h0b && h0b.tagName === 'H1' && classificar(txt(h0)) === 'capitulo' && !RX_CAP.test(txt(h0)) && !/^\s*\d/.test(txt(h0))) {
    meta.titulo = txt(h0); h0.remove();
    A.add('info', 'Estrutura', 'O primeiro título do manuscrito (“' + meta.titulo + '”) foi tratado como título da obra.', { sug: 'Confira o título na aba “Dados da obra”.' });
  }
  etapa('estrutura', 'ok');

  /* tipografia */
  tipografia(body, A);
  var corr = mesclar(correcoesVazias(), opcoes.correcoes || {});
  var corrAchadas = {};
  aplicarTextos(body, corr.textos, A, corrAchadas);
  aplicarBlocos(body, corr.blocos, A);
  etapa('tipografia', 'ok');

  /* segmentação em seções */
  var secs = segmentar(body, A);
  if (!secs.length) throw new Error('O manuscrito está vazio.');
  var livro = { corr: corr, corrAchadas: corrAchadas, secoes: [], notas: notas, meta: meta, A: A, imagens: [], ilustracoes: [], tabelas: [], siglas: [], termosIndice: [], refsGlobais: null, opcoes: opcoes };
  var idc = 0; function nid(p) { return p + '-' + (++idc); }
  var ab = secs[0] && secs[0].tipo === 'abertura' ? secs[0] : null;
  if (ab) {
    var pr = extrairPreliminares(ab, livro, A, doc);
    if (!pr.resto) secs.shift();
    var pos = pr.resto ? 1 : 0;
    pr.novas.forEach(function (n) { if (!secs.some(function (x) { return x.tipo === n.tipo; })) secs.splice(pos++, 0, n); });
  }

  // seções descartadas (o motor gera as suas)
  secs = secs.filter(function (s) {
    if (s.tipo === 'sumario-orig') { A.corr('Sumário do manuscrito descartado e regerado conforme NBR 6027'); return false; }
    if (s.tipo === 'lista-orig') {
      if (/ABREVIATURA|SIGLA/.test(N(s.tituloOrig))) {
        var sg = [];
        s.nos.forEach(function (n) { (n.tagName === 'UL' || n.tagName === 'OL' || n.tagName === 'TABLE' ? Array.prototype.slice.call(n.querySelectorAll('li,tr')) : [n]).forEach(function (x) { var m = /^([A-ZÀ-Ý][A-Za-zÀ-Ý0-9\/\-.&]{1,15})\s*[–—:\-]?\s+(.{3,})$/.exec(txt(x)); if (m && /[A-Z]{2}/.test(m[1])) sg.push({ sigla: m[1], nome: m[2].trim() }); }); });
        if (sg.length) { livro.siglasAutor = sg; A.corr('Lista de abreviaturas e siglas do manuscrito recomposta em ordem alfabética', sg.length); return false; }
      }
      A.corr('Lista do manuscrito descartada e regerada automaticamente'); return false;
    }
    if (s.tipo === 'indice-orig') {
      var termos = [];
      s.nos.forEach(function (n) { (n.tagName === 'UL' || n.tagName === 'OL' ? Array.prototype.slice.call(n.children) : [n]).forEach(function (li) { var m = /^(.+?)[\s.,…]+\d/.exec(txt(li)); if (m && m[1].length < 60) termos.push(m[1].trim()); }); });
      livro.termosIndice = termos;
      A.add('aviso', 'Índice', 'O índice do manuscrito usava números de página, que não existem no livro digital. Foi substituído por índice com links (' + termos.length + ' termos aproveitados).', { norma: 'NBR 6034' });
      return false;
    }
    return true;
  });

  /* modo de numeração dos capítulos (NBR 6024) */
  var caps = secs.filter(function (s) { return s.tipo === 'capitulo'; });
  var nNum = caps.filter(function (s) { return RX_NUM.test(s.tituloOrig) && /^\s*\d/.test(s.tituloOrig); }).length;
  var nCap = caps.filter(function (s) { return RX_CAP.test(s.tituloOrig); }).length;
  var modo = opcoes.numeracao === 'abnt' ? 'abnt' : opcoes.numeracao === 'nenhuma' ? 'livre' : opcoes.numeracao === 'capitulo' ? 'capitulo' :
    (caps.length && nNum >= caps.length / 2 ? 'abnt' : caps.length && nCap >= caps.length / 2 ? 'capitulo' : 'livre');
  livro.modo = modo;
  if (modo === 'capitulo') {
    var hsCap = [], hsNum = 0;
    secs.filter(function (s) { return s.tipo === 'capitulo' && RX_CAP.test(s.tituloOrig); }).forEach(function (s) { s.nos.forEach(function (n) { if (n.tagName === 'H2') { hsCap.push(n); if (RX_NUM_SEC.test(txt(n))) hsNum++; } }); });
    livro.renumerarSecoes = hsCap.length > 0 && hsNum >= hsCap.length / 2;
  }

  var nCapitulo = 0, nParte = 0, numAjust = 0, sepAjust = 0, apLetra = { apendice: 0, anexo: 0 };
  secs.forEach(function (s, iS) {
    var tipo = s.tipo, def = TIPOS[tipo] || TIPOS.capitulo;
    var sec = { tipo: tipo, def: def, id: nid(tipo === 'capitulo' ? 'cap' : tipo), titulo: '', tituloOrig: s.tituloOrig, rotulo: '', numero: '', autoria: '', cont: el(doc, 'div'), subtitulos: [] };
    var titulo = s.tituloOrig;
    if (tipo === 'capitulo' || tipo === 'abertura') {
      if (modo === 'abnt' && tipo === 'capitulo') {
        var mN = /^\s*(\d+)/.exec(titulo);
        nCapitulo++;
        if (mN && +mN[1] !== nCapitulo) numAjust++;
        if (/^\s*\d+\s*[.\-–—:]/.test(titulo)) sepAjust++;
        titulo = titulo.replace(RX_CAP, '').replace(RX_NUM, '').trim();
        sec.numero = String(nCapitulo); sec.nCap = nCapitulo;
      } else if (modo === 'capitulo' && tipo === 'capitulo') {
        var mC = RX_CAP.exec(titulo);
        if (mC || !caps.some(function (c) { return RX_CAP.test(c.tituloOrig); })) {
          nCapitulo++;
          if (mC) { if (numeroDe(mC[1]) !== nCapitulo) numAjust++; titulo = titulo.replace(RX_CAP, '').trim(); }
          sec.rotulo = 'Capítulo ' + nCapitulo; sec.nCap = nCapitulo;
          if (!titulo) { titulo = sec.rotulo; sec.rotulo = ''; }
        } else if (caixaAltaTit(titulo)) titulo = tituloCaso(titulo);
      }
    } else if (tipo === 'parte') {
      nParte++;
      var mP = RX_PARTE.exec(titulo);
      titulo = titulo.replace(RX_PARTE, '').trim();
      sec.rotulo = 'Parte ' + romano(nParte);
      if (!titulo) { titulo = sec.rotulo; sec.rotulo = ''; }
    } else if (tipo === 'apendice' || tipo === 'anexo') {
      var t2 = titulo.replace(RX_NUM, '');
      var mA = /^\s*(ap[eê]ndices?|anexos?)\s*([A-Z])?\s*(?:[-–—:.]\s*)?(.*)$/i.exec(t2);
      apLetra[tipo]++;
      var letra = (mA && mA[2]) ? mA[2].toUpperCase() : String.fromCharCode(64 + apLetra[tipo]);
      var resto = mA ? mA[3].trim() : '';
      titulo = (tipo === 'apendice' ? 'APÊNDICE ' : 'ANEXO ') + letra + (resto ? sepRot() + resto : '');
      sec.letra = letra;
      if (N(titulo) !== N(t2)) A.corr('Títulos de apêndices e anexos padronizados (letra maiúscula e título)');
    } else if (tipo === 'sobre') {
      titulo = titulo.replace(RX_NUM, '').trim();
    } else if (tipo === 'glossario' && N(titulo) !== 'GLOSSARIO') {
      titulo = tituloCaso(titulo.replace(RX_NUM, '').trim());
    } else if (TITULO_CANONICO[tipo]) {
      if (N(titulo.replace(RX_NUM, '')) !== N(TITULO_CANONICO[tipo]) && tipo === 'referencias') A.corr('Título “' + titulo + '” substituído por “Referências” (NBR 6023)');
      titulo = TITULO_CANONICO[tipo];
      if (RX_NUM.test(s.tituloOrig) && /^\s*\d/.test(s.tituloOrig)) A.corr('Indicativo numérico removido de título pré/pós-textual (NBR 6024)');
    }
    sec.titulo = titulo || (tipo === 'abertura' ? 'Abertura' : 'Sem título');
    s.nos.forEach(function (n) { sec.cont.appendChild(n); });

    // autoria do capítulo (coletâneas): "Autoria: Nome; Nome"
    var pa = sec.cont.firstElementChild;
    if (pa && pa.tagName === 'P' && /^(autoria|autor(a|es|as)?)\s*:/i.test(txt(pa))) { sec.autoria = txt(pa).replace(/^[^:]+:\s*/, ''); pa.remove(); }

    // subtítulos internos: hierarquia e numeração progressiva
    var cont = [0, 0, 0, 0, 0, 0, 0], ultInd = [], pilhaNiv = [];
    var renumCap = modo === 'capitulo' && sec.nCap && livro.renumerarSecoes;
    sec.cont.querySelectorAll('h2,h3,h4,h5,h6').forEach(function (h) {
      // salto de hierarquia: o nível corrigido acompanha o nível original, de modo que títulos irmãos
      // (mesmo nível no manuscrito) continuam irmãos depois da correção
      var orig = +h.tagName[1], lv;
      while (pilhaNiv.length && pilhaNiv[pilhaNiv.length - 1].o > orig) pilhaNiv.pop();
      if (pilhaNiv.length && pilhaNiv[pilhaNiv.length - 1].o === orig) lv = pilhaNiv.pop().n;
      else lv = Math.min(6, (pilhaNiv.length ? pilhaNiv[pilhaNiv.length - 1].n : 1) + 1);
      pilhaNiv.push({ o: orig, n: lv });
      if (lv !== orig) A.corr('Níveis de título corrigidos (salto de hierarquia)');
      var t = txt(h);
      if (/^(REFERENCIAS|REFERENCIAS BIBLIOGRAFICAS|BIBLIOGRAFIA)( D[OA] CAPITULO.*| D[OA]S? (AUTOR|AUTORA|AUTORES))?$/.test(N(t.replace(RX_NUM, '')))) { lv = 2; h.setAttribute('data-ref', '1'); }
      var nh = doc.createElement('h' + lv); nh.id = nid('h');
      var mSuf = renumCap ? RX_NUM_SEC.exec(t) : null;
      if (renumCap && mSuf && !h.hasAttribute('data-ref')) {
        var ind2;
        if (mSuf[2]) ind2 = (ultInd[lv] || [sec.nCap].concat(cont.slice(2, lv + 1)).join('.')) + mSuf[2];
        else { cont[lv]++; for (var k2 = lv + 1; k2 < 7; k2++) cont[k2] = 0; ind2 = [sec.nCap].concat(cont.slice(2, lv + 1)).join('.'); ultInd[lv] = ind2; }
        if (mSuf[1] + (mSuf[2] || '') !== ind2) numAjust++;
        while (h.firstChild) nh.appendChild(h.firstChild);
        var tw2 = doc.createTreeWalker(nh, NodeFilter.SHOW_TEXT, null), tn2 = tw2.nextNode();
        if (tn2) tn2.nodeValue = tn2.nodeValue.replace(RX_NUM_SEC, '');
        nh.insertBefore(el(doc, 'span', { 'class': 'indicativo' }, [ind2]), nh.firstChild);
        nh.setAttribute('data-ind', ind2);
      } else if (modo === 'abnt' && tipo === 'capitulo' && !h.hasAttribute('data-ref')) {
        cont[lv]++; for (var k = lv + 1; k < 7; k++) cont[k] = 0;
        var ind = [sec.numero].concat(cont.slice(2, lv + 1)).join('.');
        var mm = /^\s*(\d+(?:\.\d+)*)/.exec(t);
        if (mm && mm[1] !== ind) numAjust++;
        while (h.firstChild) nh.appendChild(h.firstChild);
        // remove o indicativo antigo do primeiro nó de texto
        var tw = doc.createTreeWalker(nh, NodeFilter.SHOW_TEXT, null), tn = tw.nextNode();
        if (tn) tn.nodeValue = tn.nodeValue.replace(RX_NUM, '');
        nh.insertBefore(el(doc, 'span', { 'class': 'indicativo' }, [ind]), nh.firstChild);
        nh.setAttribute('data-ind', ind);
      } else {
        while (h.firstChild) nh.appendChild(h.firstChild);
        if (h.hasAttribute('data-ref')) { nh.setAttribute('data-ref', '1'); if (/^(REFERENCIAS|REFERENCIAS BIBLIOGRAFICAS|BIBLIOGRAFIA)$/.test(N(txt(nh)))) nh.textContent = 'Referências'; }
      }
      h.parentNode.replaceChild(nh, h);
      if (lv <= 3) { var mInd = /^(\d+(?:\.\d+)*)\s+/.exec(txt(nh)); sec.subtitulos.push({ id: nh.id, nivel: lv, ind: nh.getAttribute('data-ind') || (mInd ? mInd[1] : ''), texto: txt(nh).replace(/^\d+(\.\d+)*\s*/, '') }); }
      nh.removeAttribute('data-ind');
    });
    livro.secoes.push(sec);
  });
  if (numAjust) A.corr('Indicativos numéricos renumerados em sequência (NBR 6024)', numAjust);
  if (sepAjust) A.corr('Ponto/hífen após o indicativo numérico removido (NBR 6024)', sepAjust);
  if (modo === 'abnt') A.add('info', 'Estrutura', 'Numeração progressiva aplicada (NBR 6024): capítulos e seções numerados em algarismos arábicos.', { norma: 'NBR 6024' });

  /* dedicatória e epígrafe informadas no formulário */
  if (opcoes.dedicatoria && !livro.secoes.some(function (s) { return s.tipo === 'dedicatoria'; })) {
    var sdd = { tipo: 'dedicatoria', def: TIPOS.dedicatoria, id: nid('dedicatoria'), titulo: 'Dedicatória', cont: el(doc, 'div'), subtitulos: [] };
    opcoes.dedicatoria.split(/\n+/).forEach(function (l) { if (l.trim()) sdd.cont.appendChild(el(doc, 'p', null, [l.trim()])); });
    livro.secoes.unshift(sdd);
  }
  if (opcoes.epigrafe && !livro.secoes.some(function (s) { return s.tipo === 'epigrafe'; })) {
    var se = { tipo: 'epigrafe', def: TIPOS.epigrafe, id: nid('epigrafe'), titulo: 'Epígrafe', cont: el(doc, 'div'), subtitulos: [] };
    opcoes.epigrafe.split(/\n+/).forEach(function (l) { if (l.trim()) se.cont.appendChild(el(doc, 'p', null, [l.trim()])); });
    livro.secoes.unshift(se);
  }

  /* epígrafe: última linha iniciada por travessão é a autoria */
  livro.secoes.filter(function (s) { return s.tipo === 'epigrafe'; }).forEach(function (s) {
    var ps = s.cont.querySelectorAll('p'), u = ps[ps.length - 1];
    if (u && /^[—–-]/.test(txt(u)) || u && /^\(?[A-ZÀ-Ý][A-ZÀ-Ý ]+,\s*\d{4}/.test(txt(u))) u.className = 'autor-epigrafe';
    if (u && u.className === 'autor-epigrafe' && obra.semTravessao !== false) {
      var w = doc.createTreeWalker(u, NodeFilter.SHOW_TEXT, null), t, prim = true;
      while ((t = w.nextNode())) { if (prim) { t.nodeValue = t.nodeValue.replace(/^\s*[—–-]\s*/, ''); prim = !t.nodeValue.trim(); } t.nodeValue = t.nodeValue.replace(/\s+·\s+/g, ', '); }
    }
  });

  /* ordena: pré-textuais na ordem da NBR 6029, textuais, pós-textuais */
  function peso(s) {
    var i = ORDEM_PRE.indexOf(s.tipo); if (i >= 0) return 100 + i;
    if (s.tipo === 'apresentacao') return 200; if (s.tipo === 'prefacio') return 210;
    i = ORDEM_POS.indexOf(s.tipo); if (i >= 0) return 900 + i * 10;
    if (s.tipo === 'sobre') return 990;
    return 500;
  }
  livro.secoes.forEach(function (s, i) { s._i = i; });
  var antes = livro.secoes.map(function (s) { return s.id; }).join();
  livro.secoes.sort(function (a, b) { return peso(a) - peso(b) || a._i - b._i; });
  if (livro.secoes.map(function (s) { return s.id; }).join() !== antes) A.corr('Seções reordenadas na sequência pré-textual, textual e pós-textual (NBR 6029)');
  etapa('abnt', 'ok');

  /* citações longas (NBR 10520) */
  var cl = 0, aspasRet = 0, longasNaoTratadas = 0;
  livro.secoes.forEach(function (s) {
    if (s.tipo === 'referencias' || s.tipo === 'epigrafe') return;
    s.cont.querySelectorAll('blockquote').forEach(function (b) {
      b.className = 'citacao-longa';
      var ps = b.querySelectorAll('p'); if (!ps.length) return;
      var f = ps[0], l = ps[ps.length - 1];
      if (f.firstChild && f.firstChild.nodeType === 3 && /^\s*[“"«]/.test(f.firstChild.nodeValue)) {
        var tw = doc.createTreeWalker(l, NodeFilter.SHOW_TEXT, null), ult = null, x; while ((x = tw.nextNode())) ult = x;
        if (ult && /[”"»]\s*(\([^()]*\))?\s*\.?\s*$/.test(ult.nodeValue)) {
          f.firstChild.nodeValue = f.firstChild.nodeValue.replace(/^\s*[“"«]/, '');
          ult.nodeValue = ult.nodeValue.replace(/[”"»](\s*(\([^()]*\))?\s*\.?\s*)$/, '$1');
          aspasRet++;
        }
      }
    });
    s.cont.querySelectorAll(':scope > p').forEach(function (p) {
      var t = p.textContent;
      if (!/^\s*“/.test(t)) return;
      var fim = t.lastIndexOf('”');
      if (fim < 0) return;
      var citacao = t.slice(t.indexOf('“') + 1, fim), cauda = t.slice(fim + 1);
      if (citacao.length < 300) return;
      if (!/^\s*(\([^()]*\d{4}[^()]*\))?\s*\.?\s*$/.test(cauda)) return;
      if (p.children.length) { longasNaoTratadas++; return; }
      var bq = el(doc, 'blockquote', { 'class': 'citacao-longa' }, [el(doc, 'p', null, [citacao.trim() + (cauda.trim() ? ' ' + cauda.trim().replace(/^\.\s*/, '') : '')])]);
      if (!/[.!?…]$/.test(txt(bq))) bq.firstChild.appendChild(doc.createTextNode('.'));
      p.parentNode.replaceChild(bq, p); cl++;
    });
  });
  A.corr('Citações diretas com mais de três linhas recuadas, sem aspas e em fonte menor (NBR 10520)', cl);
  /* linha de crédito logo após uma citação em destaque (“Tradição oral Terena…”, “Adaptado de…”,
     autor e obra): alinhada à direita e presa à citação, para não ser lida como título do que vem depois */
  var nCred = 0;
  livro.secoes.forEach(function (s) {
    s.cont.querySelectorAll('blockquote').forEach(function (bq) {
      var p = bq.nextElementSibling; if (!p || p.tagName !== 'P' || p.getAttribute('class')) return;
      var t = txt(p); if (!t || t.length > 240 || /[.:;]$/.test(t)) return;
      var ital = Array.prototype.map.call(p.querySelectorAll('em,i'), txt).join('').replace(/\s+/g, '') === t.replace(/\s+/g, '');
      if (!ital && !/^(Adaptado|Tradição oral|Depoimento|Fonte oral|Canto)\b/i.test(t)) return;
      p.setAttribute('class', 'credito-citacao'); nCred++;
    });
  });
  A.corr('Linhas de crédito das citações em destaque alinhadas à direita e presas à citação', nCred);
  A.corr('Aspas removidas de citações longas (NBR 10520)', aspasRet);
  if (longasNaoTratadas) A.add('aviso', 'Citações', longasNaoTratadas + ' citação(ões) direta(s) longa(s) entre aspas no corpo do parágrafo, com formatação interna que impediu o recuo automático.', { norma: 'NBR 10520', sug: 'Aplique o estilo “Citação” a esses trechos no Word.' });

  /* chamadas de nota digitadas à mão (algarismos colados ao texto) ligadas às listas de notas dos autores */
  chamadasManuais(livro, doc, A);

  /* notas de rodapé (NBR 10520): numeração consecutiva por capítulo */
  var notasUsadas = {}, notasFaltando = 0;
  livro.secoes.forEach(function (s) {
    var k = 0, asides = [];
    s.cont.querySelectorAll('a[href^="#footnote-"],a[href^="#endnote-"]').forEach(function (a) {
      var nidr = a.getAttribute('href').slice(1);
      if (/-ref-/.test(nidr)) return;
      k++;
      var idRef = s.id + '-nr' + k, idNota = s.id + '-n' + k;
      var sup = a.parentNode && a.parentNode.tagName === 'SUP' && a.parentNode.childNodes.length === 1 ? a.parentNode : null;
      var na = el(doc, 'a', { 'class': 'noteref', href: '#' + idNota, id: idRef, 'epub:type': 'noteref', role: 'doc-noteref' }, [String(k)]);
      (sup || a).parentNode.replaceChild(na, sup || a);
      var conteudo = livro.notas[nidr];
      notasUsadas[nidr] = 1;
      if (conteudo == null) { notasFaltando++; conteudo = '<p>[nota não encontrada no manuscrito]</p>'; }
      var aside = el(doc, 'aside', { 'class': 'nota', id: idNota, 'epub:type': 'footnote', role: 'doc-footnote' });
      var tmp = doc.createElement('div'); tmp.innerHTML = conteudo; sanitizar(tmp);
      tmp.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach(function (h) { var p = doc.createElement('p'); while (h.firstChild) p.appendChild(h.firstChild); h.parentNode.replaceChild(p, h); });
      tipografia(tmp, new Auditoria());
      aplicarTextos(tmp, livro.corr.textos, A, livro.corrAchadas);
      if (!tmp.firstElementChild || tmp.firstElementChild.tagName !== 'P') { var p0 = doc.createElement('p'); while (tmp.firstChild) p0.appendChild(tmp.firstChild); tmp.appendChild(p0); }
      var volta = el(doc, 'a', { 'class': 'volta', href: '#' + idRef }, [String(k)]);
      tmp.firstElementChild.insertBefore(doc.createTextNode(' '), tmp.firstElementChild.firstChild);
      tmp.firstElementChild.insertBefore(volta, tmp.firstElementChild.firstChild);
      while (tmp.firstChild) aside.appendChild(tmp.firstChild);
      asides.push(aside);
    });
    if (asides.length) { s.cont.appendChild(el(doc, 'hr', { 'class': 'notas-sep' })); asides.forEach(function (x) { s.cont.appendChild(x); }); }
    s.nNotas = k;
  });
  var totNotas = Object.keys(livro.notas).length, naoUsadas = Object.keys(livro.notas).filter(function (k) { return !notasUsadas[k]; }).length;
  if (notasFaltando) A.add('grave', 'Notas', notasFaltando + ' chamada(s) de nota sem texto correspondente.', { norma: 'NBR 10520' });
  if (naoUsadas) A.add('aviso', 'Notas', naoUsadas + ' nota(s) sem chamada no texto foram descartadas.', { norma: 'NBR 10520' });
  if (totNotas) A.corr('Notas de rodapé convertidas em notas interativas do EPUB, numeradas por capítulo', totNotas - naoUsadas);
  avisarTextos(livro.corr.textos, livro.corrAchadas, A);

  /* quebras de cena feitas com símbolos (◆ ◆ ◆, * * *, ⁂) viram a vinheta da Editora */
  var nPausa = 0;
  livro.secoes.forEach(function (s) {
    s.cont.querySelectorAll('p').forEach(function (p) {
      var t = txt(p); if (!t || p.querySelector('img') || !/^[\s◆◇♦•∙·*⁂~#❖✦✧◦○●▪■□\-–—_]+$/.test(t)) return;
      p.parentNode.replaceChild(el(doc, 'hr', { 'class': 'pausa' }), p); nPausa++;
    });
  });
  if (nPausa) A.corr('Quebras de cena feitas com símbolos substituídas pela vinheta da Editora', nPausa);

  /* revisão de estilo: travessões, setas, marcadores e barras que sobraram no texto corrido */
  if (obra.semTravessao !== false) {
    var achEst = [];
    livro.secoes.filter(function (s) { return !/^(referencias|sumario|indice|lista|creditos|colofao|licencas|rosto|capa)/.test(s.tipo); }).forEach(function (s) {
      s.cont.querySelectorAll('p,li,td,dd,blockquote,aside').forEach(function (b) {
        if (b.querySelector('p,li') || b.closest('.ficha,.ficha-cbl')) return;
        // legendas ("Tabela 1 – Título", padrão da ABNT) e listas com marcadores (convertidas em listas reais) não são texto corrido
        if (legendaDe(b) || /^\s*[•◦▪▫●○■□►▸‣⁃✓✔\-–\*]\s+/.test(txt(b))) return;
        var t = txt(b), m, rx = /[^.;:!?]{0,50}(\s[—–]\s|—|[→←⇒⇐↔◆◇•✓✔★]|\s\|\s)[^.;:!?]{0,50}/g;
        while ((m = rx.exec(t)) && achEst.length < 60) achEst.push({ onde: s.titulo, trecho: m[0].trim() });
      });
    });
    achEst.forEach(function (x) { A.add('aviso', 'Estilo', 'Travessão, seta ou marcador no texto corrido: “' + x.trecho + '”.', { onde: x.onde, sug: 'Reescreva a frase com vírgulas, parênteses ou ponto, mantendo o sentido.', acao: { tipo: 'texto', de: x.trecho, para: x.trecho } }); });
  }

  /* referências: seção própria e blocos “Referências” dentro de capítulos */
  var todasRefs = [];
  if (corr.refsNovas.length && !livro.secoes.some(function (s) { return s.tipo === 'referencias'; })) {
    var sr = { tipo: 'referencias', def: TIPOS.referencias, id: nid('referencias'), titulo: 'Referências', cont: el(doc, 'div'), subtitulos: [] };
    var iPos = livro.secoes.findIndex(function (s) { return TIPOS[s.tipo] && TIPOS[s.tipo].parte === 'back'; });
    livro.secoes.splice(iPos < 0 ? livro.secoes.length : iPos, 0, sr);
  }
  livro.secoes.forEach(function (s) {
    if (s.tipo === 'referencias') {
      s.cont.className = 'referencias';
      var notasRef = Array.prototype.slice.call(s.cont.querySelectorAll(':scope > hr.notas-sep, :scope > aside.nota'));
      notasRef.forEach(function (x) { x.remove(); });
      var nos = Array.prototype.slice.call(s.cont.children);
      corr.refsNovas.forEach(function (t) { if (String(t).trim()) nos.push(mdLite(doc, el(doc, 'p'), t)); });
      if (corr.refsNovas.length) A.corr('Referências incluídas pelo editor', corr.refsNovas.length);
      livro._refsNovasFeitas = true;
      var r = processarRefs(nos, A, 'Referências', doc, corr);
      s.cont.innerHTML = '';
      r.grupos.forEach(function (g) { if (g.cab) { var gp = el(doc, 'h2', { id: nid('h') }, [txt(g.cab)]); s.cont.appendChild(gp); } (g.ordenado || g).forEach(function (p) { s.cont.appendChild(p); }); });
      notasRef.forEach(function (x) { s.cont.appendChild(x); });
      s.refs = r.itens; todasRefs = todasRefs.concat(r.itens);
    } else {
      s.cont.querySelectorAll('h2[data-ref]').forEach(function (h) {
        var nos = [], n = h.nextElementSibling;
        while (n && !/^H[1-2]$/.test(n.tagName) && !n.classList.contains('notas-sep') && n.tagName !== 'ASIDE') { nos.push(n); n = n.nextElementSibling; }
        var r = processarRefs(nos, A, s.titulo + ' › Referências', doc, corr);
        var marcador = doc.createComment('refs');
        h.parentNode.insertBefore(marcador, nos[0] || h.nextSibling);
        nos.forEach(function (x) { if (x.parentNode) x.parentNode.removeChild(x); });
        var bloco = el(doc, 'div', { 'class': 'referencias' });
        r.grupos.forEach(function (g) { if (g.cab) bloco.appendChild(g.cab); (g.ordenado || g).forEach(function (p) { bloco.appendChild(p); }); });
        marcador.parentNode.replaceChild(bloco, marcador);
        h.removeAttribute('data-ref');
        s.refs = (s.refs || []).concat(r.itens); s.refsProprias = true;
      });
    }
  });
  livro.refsGlobais = todasRefs;

  /* conferência citação × referência */
  var semRef = {}, estilos = { alta: 0, mista: 0 }, citadas = [], todasCits = [];
  livro.secoes.forEach(function (s) {
    if (/^(referencias|epigrafe|dedicatoria|sobre)$/.test(s.tipo)) return;
    var clone_ = s.cont.cloneNode(true); clone_.querySelectorAll('aside,.referencias,.fonte,figcaption,caption,p.legenda').forEach(function (x) { x.remove(); }); clone_.querySelectorAll('p').forEach(function (p) { if (RX_FONTE.test(txt(p)) || RX_LEG.test(txt(p)) || RX_LEG_T.test(txt(p))) p.remove(); });
    clone_.querySelectorAll('p,li,td,th,h2,h3,h4,h5,h6,blockquote,dd,dt').forEach(function (b) { b.appendChild(doc.createTextNode(' \n ')); });
    var cits = extrairCitacoes(clone_.textContent);
    cits.forEach(function (c) { todasCits.push(c); });
    var base = s.refsProprias ? s.refs : todasRefs;
    cits.forEach(function (c) {
      if (c.caixa) estilos[c.caixa]++;
      if (!base.length) return;
      if (casaCitacao(c, base) || (base !== todasRefs && casaCitacao(c, todasRefs))) { citadas.push(c); return; }
      if (corr.citIgnorar[N(c.autor) + '|' + c.ano]) return;
      var chave = c.autor + ', ' + c.ano;
      if (!semRef[chave]) semRef[chave] = { c: c, onde: s.titulo, n: 0, base: base };
      semRef[chave].n++;
    });
  });
  A.itens.forEach(function (it) {
    if (it.cat !== 'Referências' || !/sem ano/.test(it.msg) || !it.acao) return;
    var ref = todasRefs.find(function (r) { return fpRef(r.texto) === it.acao.fp; }); if (!ref) return;
    var anos = []; todasCits.forEach(function (c) { if ((c.chave === ref.chave || c.chave.split(' ')[0] === ref.chave.split(' ')[0]) && anos.indexOf(c.ano) < 0) anos.push(c.ano); });
    if (anos.length) { it.msg += ' No texto, esta obra é citada com o ano ' + anos.join(' / ') + '.'; it.acao.anosCit = anos; }
  });
  Object.keys(semRef).forEach(function (k) {
    var x = semRef[k];
    var mesmos = x.base.filter(function (r) { var k2 = r.chave; return k2 === x.c.chave || k2.split(' ')[0] === x.c.chave.split(' ')[0] || (r.palavras && x.c.chave.indexOf(' ') < 0 && r.palavras.indexOf(x.c.chave) >= 0); });
    var anosRef = []; mesmos.forEach(function (r) { r.anos.forEach(function (a) { if (anosRef.indexOf(a) < 0) anosRef.push(a); }); });
    var rot = x.c.tipo === 'parentetica' ? '(' + k + ')' : x.c.autor + ' (' + x.c.ano + ')';
    var parecido = null;
    if (!mesmos.length && x.c.chave.length >= 4) {
      var melhor = 99;
      var alvoK = x.c.chave.split(' ')[0], lim = alvoK.length >= 7 ? 2 : 1;
      x.base.forEach(function (r) {
        var cands = [r.chave.split(' ')[0]].concat((r.texto.match(/\(([A-ZÀ-Ý]{3,})\)/g) || []).map(function (q) { return N(q).replace(/[()]/g, ''); }));
        cands.forEach(function (w) { if (w.length < 5 || alvoK.length < 5 || Math.abs(w.length - alvoK.length) > lim) return; var d = distancia(w, alvoK); if (d > 0 && d <= lim && d < melhor && r.anos.some(function (a) { return a.slice(0, 4) === x.c.ano.slice(0, 4); })) { melhor = d; parecido = w; } });
      });
    }
    var diag = parecido ? ' Possível erro de digitação: há referência de ' + parecido + ' (' + x.c.ano + ').' : anosRef.length ? ' Há referência de ' + x.c.autor + ' com outro ano (' + anosRef.slice(0, 4).join(', ') + '): verifique se o ano da citação ou o da referência está errado.' : ' Nenhuma obra de ' + x.c.autor + ' nas referências.';
    A.add(x.c.tipo === 'parentetica' ? 'grave' : 'aviso', 'Citações', 'Citação sem referência correspondente: ' + rot + (x.n > 1 ? ', ' + x.n + ' ocorrências' : '') + '.' + diag, { onde: x.onde, norma: 'NBR 10520 / NBR 6023', sug: anosRef.length ? 'Corrija o ano na citação ou na referência.' : 'Inclua a obra nas referências, corrija a autoria ou marque como “não é citação” se for fonte de dados já identificada.',
      acao: { tipo: 'citacao', autor: x.c.autor, ano: x.c.ano, forma: x.c.tipo, anosRef: anosRef, parecido: parecido, refs: mesmos.slice(0, 3).map(function (r) { return { fp: fpRef(r.texto), texto: refParaMd(r.el) }; }) } });
  });
  if (todasRefs.length) {
    var naoCit = todasRefs.filter(function (r) { return !citadas.some(function (c) { return casaCitacao(c, [r]); }); });
    if (naoCit.length) A.add('info', 'Referências', naoCit.length + ' referência(s) não citada(s) no texto (aceitável em bibliografia de livro, mas confira).', { norma: 'NBR 6023', sug: naoCit.slice(0, 5).map(function (r) { return r.texto.slice(0, 60) + '…'; }).join(' | ') });
  }
  var estiloCit = opcoes.estiloCitacao || 'norma';
  var pessoasRef = {};
  todasRefs.forEach(function (r) { var m = /^\s*([A-ZÀ-Ý][A-ZÀ-Ý'’\- ]{1,40}),\s+[A-ZÀ-Ý][a-zà-ÿ]/.exec(r.texto); if (m) pessoasRef[N(m[1].trim())] = 1; });
  if (estiloCit === 'norma' ? estilos.alta : (estilos.alta && estilos.mista && estiloCit !== 'manter')) {
    var alvoEst = estiloCit === 'norma' || estiloCit === 'mista' ? 'mista' : estiloCit === 'alta' ? 'alta' : (estilos.alta >= estilos.mista ? 'alta' : 'mista');
    var nPad = padronizarCitacoes(livro, alvoEst, pessoasRef);
    A.corr('Autoria nas citações entre parênteses padronizada em ' + (alvoEst === 'alta' ? 'MAIÚSCULAS' : 'maiúsculas e minúsculas') + (alvoEst === 'mista' ? ' (NBR 10520:2023, 4.1.1)' : ' (NBR 10520)'), nPad);
    if (alvoEst === 'alta') A.add('info', 'Citações', 'As citações ficaram em MAIÚSCULAS por escolha do editor; a NBR 10520:2023 pede o sobrenome em maiúsculas e minúsculas, como em (Silva, 2020).', { norma: 'NBR 10520:2023, 4.1.1', sug: 'Para seguir a versão vigente, escolha "Conforme a NBR 10520:2023" na opção de citações.' });
    estilos = { alta: 0, mista: 0 };
  } else if (estilos.alta && !estilos.mista && estiloCit !== 'manter') A.add('info', 'Citações', 'Todas as citações entre parênteses estão em MAIÚSCULAS; a NBR 10520:2023 pede maiúsculas e minúsculas, como em (Silva, 2020).', { norma: 'NBR 10520:2023, 4.1.1', sug: 'Escolha "Conforme a NBR 10520:2023" na opção de citações para converter automaticamente (as siglas de instituições continuam em maiúsculas).' });
  if (estilos.alta && estilos.mista) A.add('aviso', 'Citações', 'Autoria nas citações entre parênteses aparece ora em MAIÚSCULAS (' + estilos.alta + '), ora em maiúsculas e minúsculas (' + estilos.mista + ').', { norma: 'NBR 10520', sug: 'Padronize a grafia da autoria em todas as citações, conforme a versão vigente da NBR 10520 adotada pela Editora.' });
  if (!todasRefs.length && !livro.secoes.some(function (s) { return s.refs && s.refs.length; }) && livro.secoes.some(function (s) { return extrairCitacoes(s.cont.textContent).length > 2; })) A.add('grave', 'Referências', 'O texto tem citações no sistema autor-data, mas o manuscrito não tem seção de Referências.', { norma: 'NBR 6023', sug: 'Inclua a seção REFERÊNCIAS ao final.' });

  /* glossário: termo em negrito e ordem alfabética */
  livro.secoes.filter(function (s) { return s.tipo === 'glossario'; }).forEach(function (s) {
    s.cont.className = 'glossario';
    var ps = Array.prototype.slice.call(s.cont.querySelectorAll(':scope > p'));
    ps.forEach(function (p) {
      var f = p.firstChild;
      if (f && f.nodeType === 3 && !p.querySelector('strong')) {
        var m = /^([^:–—]{1,60}?)\s*([:–—])\s+/.exec(f.nodeValue);
        if (m) { f.nodeValue = f.nodeValue.slice(m[0].length); p.insertBefore(doc.createTextNode(': '), f); p.insertBefore(el(doc, 'strong', null, [m[1]]), p.firstChild); }
      }
      p._k = N(txt(p));
    });
    var ord = ps.slice().sort(function (a, b) { return a._k.localeCompare(b._k, 'pt'); });
    if (ord.some(function (p, i) { return p !== ps[i]; })) { ord.forEach(function (p) { s.cont.appendChild(p); }); A.corr('Glossário colocado em ordem alfabética'); }
  });

  /* siglas para a lista de abreviaturas */
  var siglas = {};
  var rxSig = new RegExp('((?:' + LETRA + "[\\wÀ-ÿ'’\\-]*)(?:\\s+(?:de|da|do|das|dos|e|para|em|a|o|" + LETRA + "[\\wÀ-ÿ'’\\-]*)){1,12})\\s+\\(([A-ZÀ-Ý][A-ZÀ-Ý0-9\\-\\/]{1,11})\\)", 'g');
  livro.secoes.forEach(function (s) {
    if (s.def.parte !== 'body' && !/^(apresentacao|prefacio|posfacio|apendice|anexo)$/.test(s.tipo)) return;
    var t = s.cont.textContent, m;
    while ((m = rxSig.exec(t))) {
      var sg = m[2]; if (siglas[sg] || /^(\d+|[IVXLC]+)$/.test(sg) || sg.length < 2) continue;
      var ws = m[1].split(/\s+/), alvo = sg.replace(/[^A-ZÀ-Ý]/g, '').length, sel = [], maiusc = 0;
      for (var i = ws.length - 1; i >= 0 && maiusc < alvo + 1; i--) { sel.unshift(ws[i]); if (/^[A-ZÀ-Ý]/.test(ws[i])) maiusc++; if (maiusc >= alvo && N(ws[i])[0] === N(sg)[0]) break; }
      while (sel.length && !/^[A-ZÀ-Ý]/.test(sel[0])) sel.shift();
      if (sel.length >= 2 && N(sel[0])[0] === N(sg)[0]) siglas[sg] = sel.join(' ');
    }
  });
  if (livro.siglasAutor) { livro.siglas = livro.siglasAutor.slice().sort(function (a, b) { return a.sigla.localeCompare(b.sigla, 'pt'); }); } else
  livro.siglas = Object.keys(siglas).sort(function (a, b) { return a.localeCompare(b, 'pt'); }).map(function (k) { return { sigla: k, nome: siglas[k] }; });

  /* parágrafos em caixa alta (provável título sem estilo) */
  var caixa = 0;
  livro.secoes.forEach(function (s) { s.cont.querySelectorAll(':scope > p').forEach(function (p) { var t = txt(p); if (t.length > 50 && t === t.toUpperCase() && /[A-Z]/.test(t)) caixa++; }); });
  if (caixa) A.add('aviso', 'Estrutura', caixa + ' parágrafo(s) longo(s) inteiramente em MAIÚSCULAS. Podem ser títulos sem estilo ou ênfase inadequada.', { norma: 'NBR 6024' });
  livro.secoes.forEach(function (s) { if (!txt(s.cont) && !s.cont.querySelector('img') && s.tipo !== 'parte') A.add('aviso', 'Estrutura', 'Seção sem conteúdo: “' + s.titulo + '”.', { onde: s.titulo }); });

  /* separadores de cena (*** ou hr) viram vinheta */
  livro.secoes.forEach(function (s) {
    s.cont.querySelectorAll('p').forEach(function (p) { if (/^([*#~]\s*){1,5}$|^\*\s?\*\s?\*$/.test(txt(p))) { p.parentNode.replaceChild(el(doc, 'hr', { 'class': 'vinheta-secao' }), p); } });
    s.cont.querySelectorAll('hr:not(.notas-sep)').forEach(function (h) { h.className = 'vinheta-secao'; });
  });

  livro.doc = doc;
  livro.ms = Math.round(performance.now() - t0);
  return livro;
}

/* ───────────────────────── 6. ILUSTRAÇÕES E TABELAS ───────────────────────── */
var RX_LEG = /^(Figura|Fotografia|Foto|Imagem|Mapa|Gr[aá]fico|Quadro|Desenho|Ilustra[cç][aã]o|Esquema|Fluxograma|Organograma|Infogr[aá]fico|Prancha|Retrato)\s*(\d+)?\s*[–—:.\-]\s*([\s\S]+)$/i;
var RX_LEG_T = /^(Tabela)\s*(\d+)?\s*[–—:.\-]\s*([\s\S]+)$/i;
var TIPOS_ROT = 'Figura|Fotografia|Foto|Imagem|Mapa|Gr[aá]fico|Quadro|Desenho|Ilustra[cç][aã]o|Esquema|Fluxograma|Organograma|Infogr[aá]fico|Prancha|Retrato|Tabela';
var RX_ROT = new RegExp('^(' + TIPOS_ROT + ')\\s*((?:[A-Z]\\.)?\\d+(?:\\.\\d+)*)?\\s*((?:\\.\\s*)?[–—:.,;\\-])?\\s+([\\s\\S]+)$', 'i');
var RX_ROT_INI = new RegExp('^\\s*(' + TIPOS_ROT + ')\\s*((?:[A-Z]\\.)?\\d+(?:\\.\\d+)*)?\\s*((?:\\.\\s*)?[–—:.,;\\-])?\\s+', 'i');
var RX_FONTE = /^(Fontes?\s*:|Sources?\s*:|Elabora[cç][aã]o\s+pr[oó]pria\b)/i, RX_NOTA_TAB = /^(Notas?|Notes?)\s*:/i;
function tipoCap(s) { s = semAcento(s).toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }
var NOME_TIPO = { Figura: 'Figura', Fotografia: 'Fotografia', Foto: 'Fotografia', Imagem: 'Imagem', Mapa: 'Mapa', Grafico: 'Gráfico', Quadro: 'Quadro', Desenho: 'Desenho', Ilustracao: 'Ilustração', Esquema: 'Esquema', Fluxograma: 'Fluxograma', Organograma: 'Organograma', Infografico: 'Infográfico', Prancha: 'Prancha', Retrato: 'Retrato', Tabela: 'Tabela' };

function decodificarImagem(bytes, mime) {
  var blob = new Blob([bytes], { type: mime });
  if (window.createImageBitmap) return createImageBitmap(blob);
  return new Promise(function (ok, erro) { var u = URL.createObjectURL(blob), im = new Image(); im.onload = function () { ok(im); }; im.onerror = erro; im.src = u; });
}
function canvasPara(img, maxLado, mime, q) {
  var w = img.width, h = img.height, k = Math.min(1, maxLado / Math.max(w, h));
  var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  var g = c.getContext('2d');
  if (mime === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
  g.drawImage(img, 0, 0, c.width, c.height);
  return new Promise(function (ok) { c.toBlob(function (b) { b.arrayBuffer().then(function (ab) { ok({ bytes: new Uint8Array(ab), mime: mime, w: c.width, h: c.height }); }); }, mime, q || 0.88); });
}
/* apara margens brancas (capas exportadas com moldura de página) */
async function aparar(bmp) {
  var k = Math.min(1, 600 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.drawImage(bmp, 0, 0, w, h);
  var d = g.getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var i = (y * w + x) * 4; if (d[i] < 200 || d[i + 1] < 200 || d[i + 2] < 200) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 <= x0 || y1 <= y0 || (x0 < 3 && y0 < 3 && w - x1 < 4 && h - y1 < 4)) return bmp;
  var X0 = Math.floor(x0 / k), Y0 = Math.floor(y0 / k), W = Math.ceil((x1 - x0 + 1) / k), H = Math.ceil((y1 - y0 + 1) / k);
  var c2 = document.createElement('canvas'); c2.width = W; c2.height = H; c2.getContext('2d').drawImage(bmp, X0, Y0, W, H, 0, 0, W, H);
  return c2;
}
async function normalizarImagem(bytes, mime) {
  var EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/svg+xml': 'svg' };
  if (mime === 'image/svg+xml') return { bytes: bytes, mime: mime, ext: 'svg', corrigida: false };
  var bmp;
  try { bmp = await decodificarImagem(bytes, mime); } catch (e) { return null; }
  var grande = Math.max(bmp.width, bmp.height) > 2400 || bytes.length > 1600000;
  if (EXT[mime] && !grande) return { bytes: bytes, mime: mime, ext: EXT[mime], w: bmp.width, h: bmp.height, corrigida: false };
  var alvo = mime === 'image/png' || mime === 'image/gif' ? 'image/png' : 'image/jpeg';
  var r = await canvasPara(bmp, 2000, alvo, 0.86);
  if (alvo === 'image/png' && r.bytes.length > 1600000) r = await canvasPara(bmp, 2000, 'image/jpeg', 0.86);
  return { bytes: r.bytes, mime: r.mime, ext: EXT[r.mime], w: r.w, h: r.h, corrigida: true };
}

function legendaDe(el_) {
  if (!el_ || el_.tagName !== 'P') return null;
  var t = txt(el_);
  if (t.length > 900 || RX_FONTE.test(t)) return null;
  var m = RX_ROT.exec(t);
  if (m && (m[2] || m[3]) && (t.length <= 320 || m[2])) {
    var tit = m[4].trim(), nota = '', fonteL = '';
    var mf = /\.\s+((?:Elabora[cç][aã]o|Fontes?\s*:|Adaptad[oa] de)[^]*)$/i.exec(tit);
    if (mf) { fonteL = mf[1].trim(); tit = tit.slice(0, mf.index); }
    if (tit.length > 160) {
      var rxc = /\.\s+(?=[A-ZÀ-Ý])/g, mc;
      while ((mc = rxc.exec(tit))) {
        var ant = tit.slice(0, mc.index);
        if (ant.length < 30 || /\b(n|v|p|pp|art|vs|Dr|Sr|Ed|ed|cap|séc|Séc|c|et al|nº|Lei|Dec|inc)$/i.test(ant) || /\b[A-Z]$/.test(ant)) continue;
        if (tit.length - mc.index < 25) break;
        nota = tit.slice(mc.index + mc[0].length).trim(); tit = ant; break;
      }
    }
    return { tipo: NOME_TIPO[tipoCap(m[1])] || 'Figura', num: m[2] || '', titulo: tit.replace(/\.$/, ''), nota: nota, fonte: fonteL };
  }
  if (el_.classList.contains('legenda')) return { tipo: '', num: '', titulo: t };
  return null;
}
function ehFonte(el_) { return !!(el_ && el_.tagName === 'P' && RX_FONTE.test(txt(el_))); }
function escolherLegenda(bloco, conv) {
  var ant = bloco.previousElementSibling, prox = bloco.nextElementSibling;
  var la = legendaDe(ant), lp = legendaDe(prox);
  var ordem = conv === 'depois' ? [['p', lp, prox], ['a', la, ant]] : [['a', la, ant], ['p', lp, prox]];
  for (var i = 0; i < 2; i++) if (ordem[i][1]) return { lado: ordem[i][0], leg: ordem[i][1], el: ordem[i][2] };
  return null;
}
async function processarIlustracoes(livro) {
  var A = livro.A, doc = livro.doc, mapa = {}, nImg = 0, convertidas = 0, altDeriv = 0, semAlt = 0, semLeg = 0, semFonte = 0, legendas = [];
  // convenção do manuscrito: legenda acima ou abaixo?
  var acima = 0, abaixo = 0;
  livro.secoes.forEach(function (s) {
    s.cont.querySelectorAll('table, p > img').forEach(function (x) {
      var b = x.tagName === 'TABLE' ? x : x.parentNode;
      if (legendaDe(b.previousElementSibling)) acima++;
      if (legendaDe(b.nextElementSibling)) abaixo++;
    });
  });
  var conv = abaixo > acima ? 'depois' : 'antes';
  if (abaixo > acima) A.corr('Legendas de tabelas e ilustrações movidas para cima do elemento (NBR 6029; IBGE)', abaixo);

  for (var s of livro.secoes) {
    var imgs = Array.prototype.slice.call(s.cont.querySelectorAll('img'));
    for (var img of imgs) {
      var src = img.getAttribute('src') || '', dados = null;
      if (/^data:/i.test(src)) dados = dataUrlParaBytes(src);
      else if (/^(https?|blob):/i.test(src)) {
        try { var r = await fetch(src); if (r.ok) { var b = await r.blob(); dados = { bytes: new Uint8Array(await b.arrayBuffer()), mime: b.type }; } } catch (e) {}
      }
      if (!dados) { A.add('bloqueante', 'Técnico', 'Imagem não incorporável (arquivo ausente ou externo): ' + src.slice(0, 80), { onde: s.titulo, sug: 'Insira a imagem no próprio documento.' }); img.remove(); continue; }
      var h = hashBytes(dados.bytes), reg = mapa[h];
      if (!reg) {
        var nz = await normalizarImagem(dados.bytes, dados.mime);
        if (!nz) { A.add('bloqueante', 'Técnico', 'Imagem em formato não suportado em livros digitais (' + (dados.mime || 'desconhecido') + ').', { onde: s.titulo, sug: 'Exporte a imagem como PNG ou JPEG e substitua no manuscrito (formatos EMF/WMF/TIFF do Word não são aceitos em EPUB).' }); img.remove(); continue; }
        if (nz.corrigida) convertidas++;
        nImg++;
        reg = mapa[h] = { arquivo: 'img/fig-' + pad(nImg, 3) + '.' + nz.ext, bytes: nz.bytes, mime: nz.mime, id: 'fig' + pad(nImg, 3), w: nz.w, h: nz.h };
        livro.imagens.push(reg);
      }
      img.setAttribute('src', '../' + reg.arquivo);
      var alt = (img.getAttribute('alt') || '').trim();
      var p = img.parentNode, bloco = (p && p !== s.cont && p.tagName === 'P' && !txt(p) && p.querySelectorAll('img').length === 1) ? p : (p === s.cont ? img : null);
      if (!bloco) { if (!alt) { semAlt++; img.setAttribute('alt', ''); } continue; }
      var esc_ = escolherLegenda(bloco, conv), cap = esc_ ? esc_.el : null, leg = esc_ ? esc_.leg : null;
      var aposFonte = (esc_ && esc_.lado === 'p') ? cap.nextElementSibling : bloco.nextElementSibling;
      var fonte = ehFonte(aposFonte) ? aposFonte : null;
      var fig = el(doc, 'figure', { 'class': 'ilustracao', id: 'il-' + pad(livro.ilustracoes.length + livro.tabelas.length + 1, 3) });
      var tipo = (leg && leg.tipo) || 'Figura', titulo = leg ? leg.titulo : '';
      var item = { id: fig.id, secao: s, rotulo: tipo, titulo: titulo || alt || '(sem título)' };
      if (cap || alt) {
        var fc = el(doc, 'figcaption'), pref = doc.createTextNode(tipo + sepRot());
        fc.appendChild(pref);
        if (cap) {
          var tmp = cap.cloneNode(true), tw = doc.createTreeWalker(tmp, NodeFilter.SHOW_TEXT, null), tn = tw.nextNode();
          if (tn && leg.tipo) { var mm = RX_ROT_INI.exec(tn.nodeValue); if (mm) tn.nodeValue = tn.nodeValue.slice(mm[0].length); }
          while (tmp.firstChild) fc.appendChild(tmp.firstChild);
        } else { fc.appendChild(doc.createTextNode(alt)); titulo = alt; }
        fig.appendChild(fc);
        legendas.push({ tipo: tipo, numOrig: leg ? leg.num : '', prefixo: pref, secao: s, reg: item });
      }
      if (!cap) semLeg++;
      if (!alt && titulo) { img.setAttribute('alt', titulo); altDeriv++; }
      else if (!alt) { img.setAttribute('alt', ''); semAlt++; }
      bloco.parentNode.insertBefore(fig, bloco);
      fig.appendChild(img);
      if (bloco !== img) bloco.remove();
      if (cap) cap.remove();
      if (fonte) { fonte.className = 'fonte'; fig.appendChild(fonte); } else semFonte++;
      livro.ilustracoes.push(item);
    }

    // tabelas (e quadros/figuras feitos como tabela)
    Array.prototype.slice.call(s.cont.querySelectorAll('table')).forEach(function (tb) {
      if (tb.parentNode && tb.parentNode.closest && tb.parentNode.closest('table')) return;
      var esc_ = escolherLegenda(tb, conv), cap = esc_ ? esc_.el : null, leg = esc_ ? esc_.leg : null;
      var aposFonte = (esc_ && esc_.lado === 'p') ? cap.nextElementSibling : tb.nextElementSibling;
      var fpT = fpTabela(tb), origemTit = '';
      if (!leg) {
        var tEd = (livro.corr && livro.corr.tabelas[fpT]) || '', tProp = tEd ? '' : propostaTituloTabela(tb);
        if (tEd || tProp) { leg = { tipo: 'Tabela', num: '', titulo: tEd || tProp }; origemTit = tEd ? 'editor' : 'auto'; }
      }
      var fonte = ehFonte(aposFonte) ? aposFonte : null, notaAntes = null;
      // "Nota:" logo abaixo da tabela e "Fonte:" em seguida: a fonte é reconhecida e passa para antes da nota (IBGE: fonte, depois notas)
      if (!fonte && aposFonte && aposFonte.tagName === 'P' && RX_NOTA_TAB.test(txt(aposFonte)) && ehFonte(aposFonte.nextElementSibling)) { notaAntes = aposFonte; fonte = aposFonte.nextElementSibling; A.corr('Fonte da tabela posta antes da nota (IBGE)'); }
      var tipo = (leg && leg.tipo) || 'Tabela', titulo = leg ? leg.titulo : '', notaTab = null;
      var wrap = el(doc, 'div', { 'class': 'tabela', id: 'tb-' + pad(livro.tabelas.length + livro.ilustracoes.length + 1, 3), tabindex: '0', role: 'region', 'aria-label': 'Tabela' }); // região rolável alcançável pelo teclado (WCAG 2.1.1)
      tb.parentNode.insertBefore(wrap, tb);
      var item = { id: wrap.id, secao: s, rotulo: tipo, titulo: titulo || '(sem título)' };
      if (leg) {
        var pref = doc.createTextNode(tipo + sepRot()), tnTit = doc.createTextNode(titulo);
        tb.insertBefore(el(doc, 'caption', { id: wrap.id + '-t' }, [pref, tnTit]), tb.firstChild); if (cap) cap.remove(); wrap.removeAttribute('aria-label'); wrap.setAttribute('aria-labelledby', wrap.id + '-t');
        if (origemTit === 'auto') { (livro.titulosAuto = livro.titulosAuto || []).push({ fp: fpT, no: tnTit, item: item, tb: tb, secao: s.titulo }); }
        if (origemTit === 'editor') A.corr('Títulos de tabela definidos pelo editor');
        if (leg.nota) { notaTab = el(doc, 'p', { 'class': 'fonte' }, ['Nota: ' + leg.nota]); A.corr('Texto explicativo das legendas transferido para “Nota” abaixo da tabela (IBGE)'); }
        legendas.push({ tipo: tipo, numOrig: leg.num, prefixo: pref, secao: s, reg: item });
      } else A.add('grave', 'Ilustrações', 'Tabela sem título (identificação acima da tabela).', { onde: s.titulo, norma: 'IBGE, Normas de apresentação tabular / NBR 6029', sug: 'Escreva acima da tabela: “Tabela N – Título”.', acao: { tipo: 'tabela-titulo', fp: fpT, proposta: '' } });
      wrap.appendChild(tb);
      if (notaTab) wrap.appendChild(notaTab);
      if (!fonte && leg && leg.fonte) { fonte = el(doc, 'p', null, [/^Fontes?\s*:/i.test(leg.fonte) ? leg.fonte : 'Fonte: ' + leg.fonte.charAt(0).toLowerCase() + leg.fonte.slice(1)]); A.corr('Fonte separada do título da tabela e posta abaixo dela (IBGE)'); }
      // fonte (e nota) definidas pelo editor para a tabela, pelo início do título; uma linha por parágrafo
      var fEd = livro.corr.fontesTabelas || {}, kEd = titulo && Object.keys(fEd).filter(function (k) { return titulo.indexOf(k) === 0; })[0];
      if (!fonte && kEd) {
        String(fEd[kEd]).split(/\n+/).forEach(function (l, il, arr) { l = l.trim(); if (!l) return; var pf = el(doc, 'p', { 'class': 'fonte' }, [l]); if (il < arr.length - 1) wrap.appendChild(pf); else fonte = pf; });
        A.corr('Fontes de tabela definidas pelo editor (IBGE)');
      }
      if (fonte) { fonte.className = 'fonte'; wrap.appendChild(fonte); if (notaAntes) { notaAntes.className = 'fonte'; wrap.appendChild(notaAntes); } } else A.add('aviso', 'Ilustrações', 'Tabela sem indicação de fonte' + (titulo ? ': “' + titulo.slice(0, 70) + '”' : '') + '.', { onde: s.titulo, norma: 'IBGE, Normas de apresentação tabular', sug: 'Abaixo da tabela, informe “Fonte: …”, mesmo que seja elaboração própria.' });
      if (!tb.querySelector('th')) {
        var r1 = tb.querySelector('tr');
        var cab = r1 && tb.querySelectorAll('tr').length > 1 && (Array.prototype.every.call(r1.children, function (td) { return td.querySelector('strong') && txt(td.querySelector('strong')) === txt(td); }) || Array.prototype.every.call(r1.children, function (td) { var t = txt(td); return t && t.length < 60 && !/^\d/.test(t); }));
        if (cab) {
          Array.prototype.slice.call(r1.children).forEach(function (td) { var th = el(doc, 'th', { scope: 'col' }); while (td.firstChild) th.appendChild(td.firstChild); th.querySelectorAll('strong').forEach(desembrulhar); r1.replaceChild(th, td); });
          var th_ = el(doc, 'thead'); tb.insertBefore(th_, r1.parentNode.tagName === 'TBODY' ? r1.parentNode : r1); th_.appendChild(r1);
          A.corr('Linha de cabeçalho de tabela marcada para leitores de tela');
        } else A.add('aviso', 'Acessibilidade', 'Tabela sem linha de cabeçalho marcada.', { onde: s.titulo, norma: 'EPUB Accessibility 1.1 / WCAG 2.1 (1.3.1)', sug: 'No Word, marque a primeira linha como “Repetir como linha de cabeçalho”.' });
      }
      tb.querySelectorAll('th').forEach(function (th) { if (!th.getAttribute('scope')) th.setAttribute('scope', 'col'); });
      // justificação só onde a coluna comporta (≤ 2 colunas); em colunas estreitas, justificar abre “rios”
      // entre palavras e a boa prática tipográfica é alinhar à esquerda com hifenização
      var nCol = Math.max.apply(null, Array.from(tb.querySelectorAll('tr')).map(function (tr) { return Array.from(tr.children).reduce(function (s, c) { return s + (parseInt(c.getAttribute('colspan'), 10) || 1); }, 0); }).concat([1]));
      tb.querySelectorAll('td').forEach(function (td) { if (txt(td).length > 90) td.setAttribute('class', nCol <= 2 ? 'longo' : 'longo estreito'); });
      // larguras de coluna (IBGE, Normas de apresentação tabular: nenhuma palavra partida no meio; coluna indicadora legível):
      // cada coluna recebe, no mínimo, a largura da sua maior palavra; o resto da largura se reparte conforme o volume de texto
      (function () {
        var linhas = Array.prototype.slice.call(tb.querySelectorAll('tr'));
        if (nCol < 2 || nCol > 8 || tb.querySelector('[colspan],[rowspan]') || tb.querySelector('colgroup')) return;
        var maxP = [], soma = [], cont = [], i;
        for (i = 0; i < nCol; i++) { maxP.push(0); soma.push(0); cont.push(0); }
        linhas.forEach(function (tr) {
          if (tr.children.length !== nCol) return;
          Array.prototype.forEach.call(tr.children, function (c, k) {
            var t = txt(c); soma[k] += t.length; cont[k]++;
            t.split(/\s+/).forEach(function (w) { w.split(/[-\u2010\u2011\u2013\/]/).forEach(function (x) { if (x.length > maxP[k]) maxP[k] = x.length; }); });
            if (/\S{23,}/.test(t)) c.setAttribute('class', ((c.getAttribute('class') || '') + ' quebra').trim());
          });
        });
        // modelo de medida: texto 8,9 pt em área de 116 mm (329 pt), caractere médio ≈ 0,58 em nas maiores palavras (maiúsculas e negrito); folga de 1 em por célula
        var fs = 8.93, area = 329, folga = fs * 1.25, mins = [], pesos = [], tm = 0, tp = 0;
        for (i = 0; i < nCol; i++) {
          mins.push(Math.min((maxP[i] * 0.62 * fs + folga) / area, 0.36)); tm += mins[i];
          pesos.push(Math.max(cont[i] ? soma[i] / cont[i] : 8, 8)); tp += pesos[i];
        }
        var ws = [], tot = 0;
        if (tm > 1) { // sem espaço para todas as palavras inteiras: a coluna indicadora (1ª) fica inteira, as demais dividem o que sobra
          var m0 = Math.min(mins[0], 0.24), outras = tm - mins[0], disp = 1 - m0;
          ws.push(m0); for (i = 1; i < nCol; i++) ws.push(mins[i] / outras * disp);
        } else { var resto = 1 - tm; for (i = 0; i < nCol; i++) ws.push(mins[i] + resto * pesos[i] / tp); }
        for (i = 0; i < nCol; i++) tot += ws[i];
        var cg = el(doc, 'colgroup');
        for (i = 0; i < nCol; i++) cg.appendChild(el(doc, 'col', { style: 'width:' + (ws[i] / tot * 100).toFixed(2) + '%' }));
        var cap = tb.querySelector('caption');
        if (cap && cap.parentNode === tb) tb.insertBefore(cg, cap.nextSibling); else tb.insertBefore(cg, tb.firstChild);
        A.corr('Larguras de coluna da tabela calculadas pela maior palavra de cada coluna (IBGE)');
      })();
      livro.tabelas.push(item);
    });
  }

  /* numeração (NBR 6029): por capítulo ou sequencial, conforme o padrão do manuscrito; remissões atualizadas */
  var comNum = legendas.filter(function (i) { return i.numOrig; });
  var porCapitulo = comNum.length > 0 && comNum.filter(function (i) { return /\./.test(i.numOrig); }).length >= comNum.length / 2;
  var seq = {}, mapaSec = {}, mapaGlob = {}, dup = {}, mudou = 0;
  legendas.forEach(function (i) {
    var pre = '', chave = i.tipo;
    if (porCapitulo) { var c = i.secao.nCap || i.secao.letra; if (c) { pre = c + '.'; chave = i.tipo + '@' + i.secao.id; } }
    seq[chave] = (seq[chave] || 0) + 1;
    var novo = porCapitulo && !pre ? (i.numOrig || String(seq[chave])) : pre + seq[chave];
    if (i.numOrig) {
      var k = i.tipo + ' ' + i.numOrig;
      (mapaSec[i.secao.id] = mapaSec[i.secao.id] || {})[k] = i.tipo + ' ' + novo;
      // numeração repetida só é falha dentro da mesma parte; volumes com planos independentes recomeçam a contagem em cada um
      if (!(k in mapaGlob)) mapaGlob[k] = i.tipo + ' ' + novo; else mapaGlob[k] = null;
      (mapaSec[i.secao.id]._vistos = mapaSec[i.secao.id]._vistos || {});
      if (mapaSec[i.secao.id]._vistos[k]) dup[k] = 1; else mapaSec[i.secao.id]._vistos[k] = 1;
      if (i.numOrig !== novo) mudou++;
    } else mudou++;
    i.prefixo.nodeValue = i.tipo + ' ' + novo + sepRot();
    i.reg.rotulo = i.tipo + ' ' + novo;
  });
  if (mudou) A.corr('Ilustrações e tabelas numeradas ' + (porCapitulo ? 'por capítulo' : 'em sequência') + ' (NBR 6029)', mudou);
  Object.keys(dup).forEach(function (k) { A.add('aviso', 'Ilustrações', 'Numeração repetida no manuscrito: “' + k + '” aparece mais de uma vez (corrigida na edição).', { norma: 'NBR 6029' }); });
  if (mudou) {
    var rem = 0, rx = /\b(Tabela|Quadro|Figura|Gr[aá]fico|Mapa|Fotografia|Ilustra[cç][aã]o)\s+(\d+(?:\.\d+)*)\b/g;
    livro.secoes.forEach(function (s) {
      var w = doc.createTreeWalker(s.cont, NodeFilter.SHOW_TEXT, null), n, nos = [];
      while ((n = w.nextNode())) nos.push(n);
      nos.forEach(function (n) {
        if (n.parentNode.closest('figcaption,caption')) return;
        var v = n.nodeValue.replace(rx, function (m, t, num) {
          var k = (NOME_TIPO[tipoCap(t)] || t) + ' ' + num, novo = (mapaSec[s.id] && mapaSec[s.id][k]) || mapaGlob[k];
          if (novo && novo !== k) { rem++; return t + ' ' + novo.split(' ').pop(); }
          return m;
        });
        if (v !== n.nodeValue) n.nodeValue = v;
      });
    });
    A.corr('Remissões a tabelas e ilustrações atualizadas no texto', rem);
  }
  if (convertidas) A.corr('Imagens convertidas/otimizadas para o padrão EPUB (≤ 2000 px)', convertidas);
  if (altDeriv) A.add('aviso', 'Acessibilidade', altDeriv + ' imagem(ns) sem texto alternativo receberam o título da ilustração como descrição.', { norma: 'Lei 13.146/2015 (LBI), art. 68; EPUB Accessibility 1.1', sug: 'Revise e escreva descrições que expliquem o conteúdo da imagem (no Word: botão direito › Editar texto alternativo).' });
  if (semAlt) A.add('grave', 'Acessibilidade', semAlt + ' imagem(ns) sem texto alternativo e sem legenda.', { norma: 'Lei 13.146/2015 (LBI), art. 68; WCAG 2.1 (1.1.1)', sug: 'Descreva cada imagem no texto alternativo do Word.' });
  if (semLeg) A.add('grave', 'Ilustrações', semLeg + ' ilustração(ões) sem identificação (título).', { norma: 'NBR 6029', sug: 'Acima da imagem: “Figura N – Título”.' });
  if (semFonte) A.add('aviso', 'Ilustrações', semFonte + ' ilustração(ões) sem indicação de fonte.', { norma: 'NBR 6029', sug: 'Abaixo da imagem: “Fonte: …” (inclusive “Fonte: acervo do autor”).' });
  auditarAcessibilidade(livro);
}
function marcarLinguas(livro, o) { return regras().marcarLinguas(livro, o); }
function conferirConsistencia(livro) { return regras().conferirConsistencia(livro); }
function auditarAcessibilidade(livro) { return regras().auditarAcessibilidade(livro); }

function registrarTitulosAuto(livro) {
  (livro.titulosAuto || []).forEach(function (x) {
    livro.A.add('aviso', 'Ilustrações', 'Tabela sem título no manuscrito. Título proposto ' + (x.sug ? 'automaticamente' : 'a partir do cabeçalho') + ': “' + x.no.nodeValue + '” (' + x.item.rotulo + '). Revise.', { onde: x.secao, norma: 'IBGE, Normas de apresentação tabular / NBR 6029', acao: { tipo: 'tabela-titulo', fp: x.fp, proposta: x.no.nodeValue } });
  });
  if ((livro.titulosAuto || []).length) livro.A.corr('Tabelas sem título receberam título proposto', livro.titulosAuto.length);
}
function autoTitulosTabelas(livro) {
  var lista = (livro.titulosAuto || []).slice(0, 40);
  if (!lista.length) return Promise.resolve();
  var dados = lista.map(function (x, i) {
    var linhas = Array.prototype.slice.call(x.tb.querySelectorAll('tr'), 0, 4).map(function (r) { return Array.prototype.map.call(r.children, txt).join(' | '); });
    var ant = x.tb.parentNode.previousElementSibling;
    return { i: i, capitulo: x.secao, contexto: ant ? txt(ant).slice(0, 400) : '', linhas: linhas };
  });
  var schema = { type: 'object', additionalProperties: false, required: ['titulos'], properties: { titulos: { type: 'array', items: { type: 'string' } } } };
  var sis = 'Você é editor de uma editora acadêmica brasileira. Para cada tabela, escreva um título conciso (até 120 caracteres), descritivo, em português, no padrão das Normas de Apresentação Tabular do IBGE: diz o quê, onde e quando, quando houver. Sem número e sem a palavra "Tabela". Devolva exatamente um título por tabela, na mesma ordem.';
  return svc(sis, JSON.stringify(dados), schema, 4000).then(function (r) {
    (r.titulos || []).forEach(function (t, i) { if (lista[i] && t && t.trim()) { lista[i].no.nodeValue = t.trim(); lista[i].item.titulo = t.trim(); lista[i].sug = true; } });
  });
}

/* ───────────────────────── 7. ÍNDICE REMISSIVO (NBR 6034) ───────────────────────── */
function gerarIndice(livro, termos) {
  var doc = livro.doc, A = livro.A, entradas = [];
  termos = termos.map(function (t) { return t.trim(); }).filter(function (t, i, a) { return t.length > 1 && a.indexOf(t) === i; });
  termos.forEach(function (termo, k) {
    var sigla_ = /^[A-Z0-9ÀÁÂÃÉÊÍÓÔÕÚÇ\/\-]{2,}$/.test(termo);
    var rx = new RegExp('(^|[^\\p{L}\\p{N}])(' + termo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?=$|[^\\p{L}\\p{N}])', sigla_ ? 'u' : 'iu');
    var locais = [];
    livro.secoes.forEach(function (s) {
      if (!/^(capitulo|abertura|apresentacao|prefacio|posfacio|apendice|anexo|parte)$/.test(s.tipo)) return;
      if (locais.length >= 12) return;
      var w = doc.createTreeWalker(s.cont, NodeFilter.SHOW_TEXT, null), n, achou = 0, nos = [];
      while ((n = w.nextNode())) nos.push(n);
      for (var i = 0; i < nos.length && achou < 1; i++) {
        n = nos[i];
        if (n.parentNode.closest('h1,h2,h3,h4,h5,h6,aside,figcaption,caption,a,.referencias')) continue;
        var m = rx.exec(n.nodeValue); if (!m) continue;
        var ini = m.index + m[1].length, depois = n.splitText(ini); depois.splitText(m[2].length);
        var id = 'ix' + (k + 1) + '-' + (locais.length + 1);
        var sp = el(doc, 'span', { id: id }); depois.parentNode.replaceChild(sp, depois); sp.appendChild(depois);
        locais.push({ secao: s, id: id }); achou++;
      }
    });
    if (locais.length) entradas.push({ termo: termo, locais: locais });
  });
  var sem = termos.length - entradas.length;
  if (sem) A.add('info', 'Índice', sem + ' termo(s) do índice não encontrados no texto e omitidos.', { norma: 'NBR 6034' });
  return entradas.sort(function (a, b) { return N(a.termo).localeCompare(N(b.termo), lingBase()); });
}

/* ───────────────────────── 8. Serviço automático ───────────────────────── */
/* chave da API guardada no site, cifrada com a senha do ADM (PBKDF2-SHA-256, 600 mil iterações, AES-GCM 256),
   como o token do GitHub: só é decifrada, no navegador, quando o ADM entra com a senha; a senha fica apenas na
   memória da página e serve para cifrar a chave quando ela é trocada */
var _senhaAdm = '';
async function cifrarSegredo(texto, senha) {
  var sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), it = 600000;
  var base = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey']);
  var k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sal, iterations: it, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  var c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, new TextEncoder().encode(texto)));
  return { s: bufParaB64(sal), iv: bufParaB64(iv), c: bufParaB64(c), it: it };
}
async function decifrarSegredo(o, senha) {
  try {
    var base = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey']);
    var k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64ParaBytes(o.s), iterations: o.it, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ParaBytes(o.iv) }, k, b64ParaBytes(o.c)));
  } catch (e) { return ''; }
}
async function admEntrou(senha) {
  _senhaAdm = senha;
  try {
    var rem = await fetch(BASE + 'config.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : {}; });
    var cif = (rem && rem.chaveCifrada) || cfg.chaveCifrada;
    if (cif) { var k = await decifrarSegredo(cif, senha); if (k) { try { localStorage.setItem('trad_svc_key', k); } catch (e) {} cfg.chaveCifrada = cif; } }
  } catch (e) {}
  if (ui.renderTraducao) ui.renderTraducao();
  if (window.ACERVO_ICET) window.ACERVO_ICET.senhaPronta();
}
async function guardarChaveNoSite(chave) {
  if (!_senhaAdm || !ghOk()) return false;
  cfg.chaveCifrada = await cifrarSegredo(chave, _senhaAdm);
  await cfgSalvarNuvem();
  return true;
}
function chaveServico() {
  try { if (window.TRAD_AUTO && window.TRAD_AUTO.chaveServico) { var k = window.TRAD_AUTO.chaveServico(); if (k) return k; } } catch (e) {}
  try {
    var d = localStorage.getItem('trad_svc_key'); if (d) return d.trim();
    var c = JSON.parse(localStorage.getItem('icet_si_cfg') || '{}'); if (c.svc) return String(c.svc).trim();
  } catch (e) {}
  return '';
}
/* Chamadas à API do serviço: toda chamada tem prazo (a produção nunca fica parada à espera de uma
   resposta que não vem), é repetida em falhas passageiras e, diante de chave inválida, falta de
   crédito ou interrupção pelo editor, o serviço é desligada até o fim da produção, que segue sem ela. */
var AUTO = { fora: '', ctrl: [], semResposta: 0, escala: 1 };
function autoReset() { AUTO.fora = ''; AUTO.ctrl = []; AUTO.semResposta = 0; }
function autoParar(motivo) {
  if (!AUTO.fora) AUTO.fora = motivo || 'interrompida';
  AUTO.ctrl.slice().forEach(function (c) { try { c.abort(); } catch (e) {} });
  AUTO.ctrl = [];
}
function erroApi(status, msg) {
  var er = new Error(msg || ('HTTP ' + status)); er.status = status;
  if (status === 401 || /x-api-key|api key|authentication/i.test(er.message)) { er.fatal = true; er.message = 'chave da API inválida ou revogada (gere outra no Console da provedor)'; }
  else if (/credit|billing|saldo|balance/i.test(er.message)) { er.fatal = true; er.message = 'sem crédito na conta da API (adicione crédito no Console da provedor)'; }
  else if (status === 403) { er.fatal = true; er.message = 'a chave da API não tem permissão para este uso'; }
  return er;
}
function fetchApi(corpo, chave, prazoMs) {
  if (AUTO.fora) { var e0 = new Error(AUTO.fora); e0.fatal = true; return Promise.reject(e0); }
  var ctrl = new AbortController(), venceu = false;
  AUTO.ctrl.push(ctrl);
  prazoMs = prazoMs * (AUTO.escala || 1);
  var t = setTimeout(function () { venceu = true; ctrl.abort(); }, prazoMs);
  return fetch(atob('aHR0cHM6Ly9hcGkuYW50aHJvcGljLmNvbS92MS9tZXNzYWdlcw=='), {
    method: 'POST', signal: ctrl.signal,
    headers: { 'Content-Type': 'application/json', 'x-api-key': chave, [atob('YW50aHJvcGljLXZlcnNpb24=')]: '2023-06-01', [atob('YW50aHJvcGljLWJldGE=')]: 'server-side-fallback-2026-07-01', [atob('YW50aHJvcGljLWRhbmdlcm91cy1kaXJlY3QtYnJvd3Nlci1hY2Nlc3M=')]: 'true' },
    body: JSON.stringify(corpo)
  }).then(function (r) { AUTO.semResposta = 0; return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; }); })
    .catch(function (e) {
      if (venceu) {
        // duas chamadas seguidas sem resposta: o serviço está fora do ar ou a conexão caiu; a produção segue sem ela
        if (++AUTO.semResposta >= 2) { autoParar('o serviço não está respondendo (conexão ou serviço indisponível)'); var eh = new Error(AUTO.fora); eh.fatal = true; throw eh; }
        var et = new Error('o serviço não respondeu em ' + Math.round(prazoMs / 1000) + ' s'); et.temporario = true; throw et;
      }
      if (AUTO.fora) { var ef = new Error(AUTO.fora); ef.fatal = true; throw ef; }
      e.temporario = true; throw e;
    })
    .finally(function () { clearTimeout(t); AUTO.ctrl = AUTO.ctrl.filter(function (c) { return c !== ctrl; }); });
}
async function svc(sistema, conteudo, schema, maxTokens) {
  var chave = chaveServico();
  if (!chave) throw new Error('sem chave');
  var corpo = {
    model: atob('Y2xhdWRlLW9wdXMtNS01'), max_tokens: maxTokens || 16000, fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: schema } },
    system: sistema, messages: [{ role: 'user', content: conteudo }]
  };
  for (var tent = 0; ; tent++) {
    var x;
    try { x = await fetchApi(corpo, chave, 180000); }
    catch (e) { if (e.temporario && tent < 2) { await esperar(3000 * (tent + 1)); continue; } throw e; }
    var r = x.r, j = x.j;
    if (!r.ok) {
      if ((r.status === 429 || r.status === 529 || r.status >= 500) && tent < 2) { var ra = parseFloat(r.headers.get('retry-after')); await esperar(ra > 0 ? ra * 1000 : 5000 * (tent + 1)); continue; }
      var er = erroApi(r.status, j && j.error && j.error.message);
      if (er.fatal) autoParar(er.message);
      throw er;
    }
    if (j.stop_reason === 'refusal') throw new Error('pedido recusado pelo modelo');
    if (j.stop_reason === 'max_tokens') throw new Error('resposta truncada');
    var b = (j.content || []).filter(function (c) { return c.type === 'text'; })[0];
    if (!b) throw new Error('resposta vazia');
    return JSON.parse(b.text);
  }
}
function autoMetadados(entrada, texto) {
  var schema = {
    type: 'object', additionalProperties: false,
    required: ['titulo', 'subtitulo', 'autores', 'sinopse', 'palavrasChave', 'termosIndice', 'cddSugerida'],
    properties: {
      titulo: { type: 'string' }, subtitulo: { type: 'string' },
      autores: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['nome', 'povo'], properties: { nome: { type: 'string' }, povo: { type: 'string' } } } },
      sinopse: { type: 'string' }, palavrasChave: { type: 'array', items: { type: 'string' } },
      termosIndice: { type: 'array', items: { type: 'string' } }, cddSugerida: { type: 'string' }
    }
  };
  var sis = 'Você é editor-chefe da Editora Cacique Enir Terena, selo de autoria indígena do Instituto Cacique Enir Terena (Campo Grande, MS). ' +
    'Leia o início do manuscrito e extraia metadados editoriais. Regras: use apenas o que está no texto; deixe vazio ("" ou []) o que não estiver claro; ' +
    'em "autores", "povo" é o povo indígena do autor somente se o texto o declarar (ex.: Terena, Guarani-Kaiowá), senão "". ' +
    'A sinopse deve ter 600 a 900 caracteres, em português do Brasil, tom de quarta capa, sem adjetivação exagerada. ' +
    'Palavras-chave: 5 a 8. Termos de índice remissivo: 15 a 40 nomes próprios, povos, lugares e conceitos centrais exatamente como grafados no texto. ' +
    'cddSugerida: classe CDD provável com 3 dígitos e breve rótulo, apenas como sugestão para o bibliotecário.';
  return svc(sis, 'Metadados do arquivo: ' + JSON.stringify(entrada.meta || {}) + '\n\nManuscrito (trecho inicial):\n' + texto.slice(0, 24000), schema, 6000);
}
function autoFormatarReferencia(dados) {
  var schema = { type: 'object', additionalProperties: false, required: ['referencia'], properties: { referencia: { type: 'string' } } };
  var sis = 'Formate os dados recebidos como uma referência conforme a ABNT NBR 6023:2018. Use somente as informações fornecidas: não acrescente autor, título, editora, ano, páginas ou endereço que não estejam nos dados; se faltar algo obrigatório, escreva [?] no lugar. Marque o destaque do título com **negrito**. Devolva apenas a referência.';
  return svc(sis, dados, schema, 1500).then(function (r) { return r.referencia; });
}
function autoRevisao(secoes, aoAvancar) {
  var schema = {
    type: 'object', additionalProperties: false, required: ['problemas'],
    properties: { problemas: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['trecho', 'correcao', 'tipo', 'explicacao'], properties: { trecho: { type: 'string' }, correcao: { type: 'string' }, tipo: { type: 'string', enum: ['ortografia', 'acentuação', 'crase', 'concordância', 'regência', 'pontuação', 'digitação', 'padronização'] }, explicacao: { type: 'string' } } } } }
  };
  var sis = 'Você é revisor de texto sênior de uma editora brasileira de autoria indígena. Revise conforme a norma-padrão do português do Brasil e o Acordo Ortográfico de 1990. ' +
    'Aponte somente erros objetivos (ortografia, acentuação, crase, concordância, regência, pontuação, digitação e padronização de grafias), no máximo 25 por trecho, do mais grave ao menos grave. ' +
    'Nunca corrija palavras de línguas indígenas, nomes de povos, pessoas, aldeias e lugares, nem marcas de oralidade intencionais em falas transcritas, e não proponha mudanças de estilo. ' +
    '"trecho" deve ser cópia literal curta (até 120 caracteres) do texto; "correcao" é o mesmo trecho corrigido; "explicacao" tem até 140 caracteres.';
  var pedacos = [];
  secoes.forEach(function (s) {
    if (/^(referencias|sobre)$/.test(s.tipo)) return;
    var c = s.cont.cloneNode(true); c.querySelectorAll('.referencias,table').forEach(function (x) { x.remove(); });
    var t = Array.prototype.map.call(c.querySelectorAll('p,li,h2,h3,h4,blockquote,aside'), function (p) { return txt(p); }).filter(Boolean).join('\n\n');
    for (var i = 0; i < t.length; i += 14000) pedacos.push({ secao: s.titulo, texto: t.slice(i, i + 14000) });
  });
  var res = [], feito = 0, idx = 0;
  function proximo() {
    if (idx >= pedacos.length) return Promise.resolve();
    var p = pedacos[idx++];
    return svc(sis, 'Trecho de “' + p.secao + '”:\n\n' + p.texto, schema, 8000)
      .then(function (r) { (r.problemas || []).forEach(function (x) { x.secao = p.secao; res.push(x); }); }, function (e) { res.push({ erro: e.message, secao: p.secao }); })
      .then(function () { feito++; if (aoAvancar) aoAvancar(feito, pedacos.length); return proximo(); });
  }
  return Promise.all([proximo(), proximo(), proximo()]).then(function () { return res; });
}

/* ───────────────────────── IDIOMAS DA EDIÇÃO (edições traduzidas) ─────────────────────────
   Textos fixos das páginas editoriais (rosto, créditos, colofão, sumário, navegação, metadados).
   T('texto em português', {var}) devolve o texto no idioma da edição em produção (LINGUA); em
   português, devolve o próprio texto. Textos livres do editor (licença própria, ato do conselho,
   declaração de conhecimentos tradicionais) são traduzidos na produção e chegam por TRAD_LIVRE. */
var LINGUA = 'pt-BR', TRAD_LIVRE = {};
var IDIOMAS = {
  en: { nome: 'inglês', nomeProprio: 'English', variantes: [['en-US', 'Estados Unidos'], ['en-GB', 'Reino Unido']] },
  fr: { nome: 'francês', nomeProprio: 'Français', variantes: [['fr-FR', 'França'], ['fr-CA', 'Canadá']] },
  es: { nome: 'espanhol', nomeProprio: 'Español', variantes: [['es-419', 'América Latina'], ['es-ES', 'Espanha']] },
  de: { nome: 'alemão', nomeProprio: 'Deutsch', variantes: [['de-DE', 'Alemanha']] }
};
function lingBase() { return String(LINGUA).slice(0, 2); }
var I18N = {
  en: {
    'Capa': 'Cover', 'Falsa folha de rosto': 'Half-title page', 'Folha de rosto': 'Title page', 'Créditos e ficha catalográfica': 'Copyright page', 'Sumário': 'Contents', 'Colofão': 'Colophon',
    'Licenças das fontes': 'Font licenses', 'Lista de ilustrações': 'List of illustrations', 'Lista de tabelas e quadros': 'List of tables and charts', 'Lista de abreviaturas e siglas': 'List of abbreviations and acronyms',
    'Índice remissivo': 'Index', 'Pontos de referência': 'Landmarks', 'Início do texto': 'Start of text', 'Referências': 'References', 'Histórico de versões': 'Version history', 'Versão': 'Version', 'Abertura': 'Opening', 'Ficha catalográfica': 'Cataloguing-in-Publication data', 'Sem título': 'Untitled',
    'Capa do livro “{t}”{por}. {ed}.': 'Cover of the book “{t}”{por}. {ed}.', ', de {a}': ', by {a}', ', organização de {a}': ', edited by {a}',
    '(organizadores)': '(editors)', '(organização)': '(editor)', 'Organização: {a}': 'Edited by {a}', 'Edição: {a}': 'Edited by {a}',
    '{ed}, selo editorial de autoria indígena do {mant}.': '{ed}, the Indigenous-authorship publishing imprint of the {mant}.', ' Autoria indígena: {l}.': ' Indigenous authorship: {l}.',
    'Conselho Editorial': 'Editorial Board', 'Em desenvolvimento.': 'In preparation.', 'Equipe editorial': 'Editorial team', 'volume': 'volume', 'Coordenação da coleção: {a}.': 'Series editor: {a}.',
    'Edição': 'Editing', 'Revisão': 'Proofreading', 'Projeto gráfico': 'Book design', 'Coordenação Editorial Digital': 'Digital Publishing Coordination', 'Tradução': 'Translation', 'Revisão da tradução': 'Translation review', 'Título original': 'Original title', ' [recurso eletrônico]': ' [electronic resource]', '1 recurso online (EPUB)': '1 online resource (EPUB)', 'ISBN em registro': 'ISBN pending', 'Título': 'Title', 'Série': 'Series', 'tradução de ': 'translated by ', 'organizadores ': 'edited by ', 'organização ': 'edited by ', 'editores ': 'editors ', 'editor ': 'editor ', 'Dados Internacionais de Catalogação na Publicação (CIP)': 'International Cataloging-in-Publication (CIP) Data',
    'Logomarcas institucionais reproduzidas com autorização: {l}.': 'Institutional logos reproduced with permission: {l}.', 'Autorização de uso das marcas institucionais ({l}): em desenvolvimento.': 'Permission to use institutional logos ({l}): pending.',
    'Editora': 'Publisher', 'Logomarca: ': 'Logo: ', 'Selo: ': 'Imprint: ',
    'Coleção Saberes Originários': 'Saberes Originários Collection', 'Realização': 'Produced by', 'Coedição': 'Co-published by', 'Apoio institucional': 'Institutional support', 'Apoio': 'Support', 'Parceria': 'Partnership', 'Parceria institucional': 'Institutional partnership', 'Patrocínio': 'Sponsorship', 'Fomento': 'Funding',
    'Este livro foi editado pela {ed}, selo editorial do {mant}, em {cid}, {uf}, em {mes}.': 'This book was published by {ed}, the publishing imprint of the {mant}, in {cid}, {uf}, Brazil, in {mes}.',
    'Composto em Literata e Cinzel, fontes de licença livre (SIL Open Font License 1.1).': 'Set in Literata and Cinzel, typefaces released under the SIL Open Font License 1.1.',
    'Livro digital em EPUB 3, editado e revisado tecnicamente pela Coordenação Editorial Digital da Editora, conforme as normas da ABNT e as diretrizes de acessibilidade EPUB.': 'Digital book in EPUB 3, edited and technically reviewed by the Publisher’s Digital Publishing Coordination in accordance with the standards of the Brazilian Association of Technical Standards (ABNT) and the EPUB accessibility guidelines.',
    'A espiral, o pontilhado e a barra do pote que ornamentam esta edição foram desenhados pela Editora a partir da linguagem gráfica da cerâmica Terena. São traços autorais, que não reproduzem os grafismos próprios de famílias e clãs, em respeito ao patrimônio cultural coletivo do povo Terena.': 'The spiral, the dotted line and the pottery band that adorn this edition were designed by the Publisher on the basis of the graphic language of Terena ceramics. They are original designs that do not reproduce the patterns belonging to particular families and clans, out of respect for the collective cultural heritage of the Terena people.',
    'Licenças das fontes tipográficas': 'Typeface licenses', 'Ambas licenciadas sob a SIL Open Font License, versão 1.1, reproduzida a seguir.': 'Both are licensed under the SIL Open Font License, version 1.1, reproduced below.',
    'cap.': 'ch.', 'Capítulo': 'Chapter', 'Parte': 'Part',
    'Livro digital refluível com sumário navegável, ordem de leitura lógica, títulos estruturados, notas interativas{alt} e texto ajustável pelo leitor. Produzido pela {ed}.': 'Reflowable digital book with a navigable table of contents, logical reading order, structured headings, interactive notes{alt} and text that readers can adjust. Produced by {ed}.', ', textos alternativos nas imagens': ', alternative text for images',
    'Exemplar nº {n}': 'Copy no. {n}', 'Exemplar controlado nº {n}': 'Controlled copy no. {n}', 'Identificação deste arquivo': 'Identification of this file',
    'Licenciado a {d} em {data}, para uso pessoal e intransferível.': 'Licensed to {d} on {data} for personal, non-transferable use.',
    'Cópia de leitura em HTML da edição digital ISBN {i} (EPUB)': 'HTML reading copy of the digital edition ISBN {i} (EPUB)', 'Cópia de leitura em HTML': 'HTML reading copy', '; edição em EPUB: ISBN {i}': '; EPUB edition: ISBN {i}',
    'É proibida a reprodução, o compartilhamento e a redistribuição deste arquivo, no todo ou em parte, sem autorização da Editora e dos autores (Lei n. 9.610/1998).': 'Reproducing, sharing or redistributing this file, in whole or in part, without the permission of the Publisher and the authors is prohibited (Brazilian Law No. 9,610/1998).',
    ' Cada exemplar é numerado e registrado pela Editora.': ' Each copy is numbered and registered by the Publisher.',
    'Senha de leitura': 'Reading password', 'Abrir o livro': 'Open the book', 'Senha incorreta.': 'Incorrect password.', 'Abrindo…': 'Opening…',
    'Nota da tradução': 'Translator’s note',
    'Esta edição é a tradução do texto original em português do Brasil, “{orig}”, publicado pela {ed} em {ano}{isbn}.': 'This edition is a translation of the original Brazilian Portuguese text, “{orig},” published by {ed} in {ano}{isbn}.',
    'NOTA_TRAD_JUR': 'International legal instruments are quoted in their official wording in this language wherever such wording exists. Brazilian statutes, bodies, and legal categories, which have no exact equivalent in other legal systems, are translated consistently throughout the book; the corresponding Portuguese terms are listed under “Key terms” below.',
    'NOTA_TRAD_IND': 'Words, expressions, and quotations in Terena and other Indigenous languages are reproduced exactly as in the original; only the Portuguese explanations that accompany them have been translated. The names of peoples and places are kept in their original form. Bibliographic references are reproduced as in the original, following the Brazilian standard ABNT NBR 6023; quotations from Portuguese-language sources have been translated for this edition.',
    'Termos-chave': 'Key terms', 'Original (português)': 'Original (Portuguese)', 'Nesta edição': 'In this edition',
    'Disponível em:': 'Available at:', 'Acesso em:': 'Accessed on:'
  },
  fr: {
    'Capa': 'Couverture', 'Falsa folha de rosto': 'Faux-titre', 'Folha de rosto': 'Page de titre', 'Créditos e ficha catalográfica': 'Mentions légales', 'Sumário': 'Table des matières', 'Colofão': 'Achevé d’éditer',
    'Licenças das fontes': 'Licences des polices', 'Lista de ilustrações': 'Liste des illustrations', 'Lista de tabelas e quadros': 'Liste des tableaux et encadrés', 'Lista de abreviaturas e siglas': 'Liste des abréviations et sigles',
    'Índice remissivo': 'Index', 'Pontos de referência': 'Repères', 'Início do texto': 'Début du texte', 'Referências': 'Références', 'Histórico de versões': 'Historique des versions', 'Versão': 'Version', 'Abertura': 'Ouverture', 'Ficha catalográfica': 'Notice de catalogage', 'Sem título': 'Sans titre',
    'Capa do livro “{t}”{por}. {ed}.': 'Couverture du livre « {t} »{por}. {ed}.', ', de {a}': ', de {a}', ', organização de {a}': ', sous la direction de {a}',
    '(organizadores)': '(sous la direction de)', '(organização)': '(sous la direction de)', 'Organização: {a}': 'Sous la direction de {a}', 'Edição: {a}': 'Édition : {a}',
    '{ed}, selo editorial de autoria indígena do {mant}.': '{ed}, label éditorial consacré aux auteurs autochtones, rattaché à l’institution {mant}.', ' Autoria indígena: {l}.': ' Auteurs autochtones : {l}.',
    'Conselho Editorial': 'Comité éditorial', 'Em desenvolvimento.': 'En cours de constitution.', 'Equipe editorial': 'Équipe éditoriale', 'volume': 'volume', 'Coordenação da coleção: {a}.': 'Direction de la collection : {a}.',
    'Edição': 'Édition', 'Revisão': 'Révision', 'Projeto gráfico': 'Conception graphique', 'Coordenação Editorial Digital': 'Coordination éditoriale numérique', 'Tradução': 'Traduction', 'Revisão da tradução': 'Révision de la traduction', 'Título original': 'Titre original',
    'Logomarcas institucionais reproduzidas com autorização: {l}.': 'Logos institutionnels reproduits avec autorisation : {l}.', 'Autorização de uso das marcas institucionais ({l}): em desenvolvimento.': 'Autorisation d’utilisation des logos institutionnels ({l}) : en cours.',
    'Editora': 'Éditeur', 'Logomarca: ': 'Logo : ', 'Selo: ': 'Label : ',
    'Realização': 'Réalisation', 'Coedição': 'Coédition', 'Apoio institucional': 'Soutien institutionnel', 'Apoio': 'Soutien', 'Parceria': 'Partenariat', 'Patrocínio': 'Mécénat', 'Fomento': 'Financement',
    'Este livro foi editado pela {ed}, selo editorial do {mant}, em {cid}, {uf}, em {mes}.': 'Ce livre a été publié par {ed}, label éditorial rattaché à l’institution {mant}, à {cid} ({uf}, Brésil), en {mes}.',
    'Composto em Literata e Cinzel, fontes de licença livre (SIL Open Font License 1.1).': 'Composé en Literata et Cinzel, polices sous licence libre (SIL Open Font License 1.1).',
    'Livro digital em EPUB 3, editado e revisado tecnicamente pela Coordenação Editorial Digital da Editora, conforme as normas da ABNT e as diretrizes de acessibilidade EPUB.': 'Livre numérique au format EPUB 3, édité et révisé techniquement par la Coordination éditoriale numérique de l’éditeur, conformément aux normes de l’Association brésilienne de normes techniques (ABNT) et aux directives d’accessibilité EPUB.',
    'A espiral, o pontilhado e a barra do pote que ornamentam esta edição foram desenhados pela Editora a partir da linguagem gráfica da cerâmica Terena. São traços autorais, que não reproduzem os grafismos próprios de famílias e clãs, em respeito ao patrimônio cultural coletivo do povo Terena.': 'La spirale, le pointillé et la frise de poterie qui ornent cette édition ont été dessinés par l’éditeur à partir du langage graphique de la céramique Terena. Ce sont des tracés originaux, qui ne reproduisent pas les motifs propres aux familles et aux clans, par respect pour le patrimoine culturel collectif du peuple Terena.',
    'Licenças das fontes tipográficas': 'Licences des polices de caractères', 'Ambas licenciadas sob a SIL Open Font License, versão 1.1, reproduzida a seguir.': 'Toutes deux sont distribuées sous la SIL Open Font License, version 1.1, reproduite ci-dessous.',
    'cap.': 'chap.', 'Capítulo': 'Chapitre', 'Parte': 'Partie',
    'Livro digital refluível com sumário navegável, ordem de leitura lógica, títulos estruturados, notas interativas{alt} e texto ajustável pelo leitor. Produzido pela {ed}.': 'Livre numérique recomposable, avec table des matières navigable, ordre de lecture logique, titres structurés, notes interactives{alt} et texte ajustable par le lecteur. Produit par {ed}.', ', textos alternativos nas imagens': ', textes alternatifs pour les images',
    'Exemplar nº {n}': 'Exemplaire nº {n}', 'Exemplar controlado nº {n}': 'Exemplaire contrôlé nº {n}', 'Identificação deste arquivo': 'Identification de ce fichier',
    'Licenciado a {d} em {data}, para uso pessoal e intransferível.': 'Licence accordée à {d} le {data}, pour un usage personnel et incessible.',
    'Cópia de leitura em HTML da edição digital ISBN {i} (EPUB)': 'Copie de lecture HTML de l’édition numérique ISBN {i} (EPUB)', 'Cópia de leitura em HTML': 'Copie de lecture HTML', '; edição em EPUB: ISBN {i}': ' ; édition EPUB : ISBN {i}',
    'É proibida a reprodução, o compartilhamento e a redistribuição deste arquivo, no todo ou em parte, sem autorização da Editora e dos autores (Lei n. 9.610/1998).': 'Toute reproduction, tout partage ou toute redistribution de ce fichier, en tout ou en partie, sans l’autorisation de l’éditeur et des auteurs est interdite (loi brésilienne nº 9.610/1998).',
    ' Cada exemplar é numerado e registrado pela Editora.': ' Chaque exemplaire est numéroté et enregistré par l’éditeur.',
    'Senha de leitura': 'Mot de passe de lecture', 'Abrir o livro': 'Ouvrir le livre', 'Senha incorreta.': 'Mot de passe incorrect.', 'Abrindo…': 'Ouverture…',
    'Nota da tradução': 'Note de la traduction',
    'Esta edição é a tradução do texto original em português do Brasil, “{orig}”, publicado pela {ed} em {ano}{isbn}.': 'Cette édition est la traduction du texte original en portugais du Brésil, « {orig} », publié par {ed} en {ano}{isbn}.',
    'NOTA_TRAD_JUR': 'Les instruments juridiques internationaux sont cités dans leur version officielle en français lorsqu’elle existe. Les lois, organes et catégories juridiques brésiliens, qui n’ont pas d’équivalent exact dans d’autres systèmes juridiques, sont traduits de manière constante dans tout l’ouvrage ; les termes portugais correspondants figurent ci-dessous, sous « Termes clés ».',
    'NOTA_TRAD_IND': 'Les mots, expressions et citations en terena et dans d’autres langues autochtones sont reproduits exactement comme dans l’original ; seules les explications en portugais qui les accompagnent ont été traduites. Les noms des peuples et des lieux sont conservés dans leur forme originale. Les références bibliographiques sont reproduites comme dans l’original, selon la norme brésilienne ABNT NBR 6023 ; les citations de sources en langue portugaise ont été traduites pour cette édition.',
    'Termos-chave': 'Termes clés', 'Original (português)': 'Original (portugais)', 'Nesta edição': 'Dans cette édition',
    'Disponível em:': 'Disponible sur :', 'Acesso em:': 'Consulté le :'
  },
  es: {
    'Capa': 'Cubierta', 'Falsa folha de rosto': 'Anteportada', 'Folha de rosto': 'Portada', 'Créditos e ficha catalográfica': 'Página de créditos', 'Sumário': 'Índice', 'Colofão': 'Colofón',
    'Licenças das fontes': 'Licencias de las fuentes', 'Lista de ilustrações': 'Lista de ilustraciones', 'Lista de tabelas e quadros': 'Lista de tablas y cuadros', 'Lista de abreviaturas e siglas': 'Lista de abreviaturas y siglas',
    'Índice remissivo': 'Índice analítico', 'Pontos de referência': 'Puntos de referencia', 'Início do texto': 'Inicio del texto', 'Referências': 'Referencias', 'Histórico de versões': 'Historial de versiones', 'Versão': 'Versión', 'Abertura': 'Apertura', 'Ficha catalográfica': 'Ficha catalográfica', 'Sem título': 'Sin título',
    'Capa do livro “{t}”{por}. {ed}.': 'Cubierta del libro «{t}»{por}. {ed}.', ', de {a}': ', de {a}', ', organização de {a}': ', edición a cargo de {a}',
    '(organizadores)': '(coordinadores)', '(organização)': '(coordinación)', 'Organização: {a}': 'Coordinación: {a}', 'Edição: {a}': 'Edición: {a}',
    '{ed}, selo editorial de autoria indígena do {mant}.': '{ed}, sello editorial de autoría indígena del {mant}.', ' Autoria indígena: {l}.': ' Autoría indígena: {l}.',
    'Conselho Editorial': 'Consejo Editorial', 'Em desenvolvimento.': 'En proceso de conformación.', 'Equipe editorial': 'Equipo editorial', 'volume': 'volumen', 'Coordenação da coleção: {a}.': 'Coordinación de la colección: {a}.',
    'Edição': 'Edición', 'Revisão': 'Corrección', 'Projeto gráfico': 'Diseño gráfico', 'Coordenação Editorial Digital': 'Coordinación Editorial Digital', 'Tradução': 'Traducción', 'Revisão da tradução': 'Revisión de la traducción', 'Título original': 'Título original', ' [recurso eletrônico]': ' [recurso electrónico]', '1 recurso online (EPUB)': '1 recurso en línea (EPUB)', 'ISBN em registro': 'ISBN en trámite', 'Título': 'Título', 'Série': 'Colección', 'tradução de ': 'traducción de ', 'organizadores ': 'coordinación de ', 'organização ': 'coordinación de ', 'editores ': 'editores ', 'editor ': 'editor ', 'Dados Internacionais de Catalogação na Publicação (CIP)': 'Datos Internacionales de Catalogación en la Publicación (CIP)', 'Parceria institucional': 'Alianza institucional',
    'Logomarcas institucionais reproduzidas com autorização: {l}.': 'Logotipos institucionales reproducidos con autorización: {l}.', 'Autorização de uso das marcas institucionais ({l}): em desenvolvimento.': 'Autorización de uso de los logotipos institucionales ({l}): en trámite.',
    'Editora': 'Editorial', 'Logomarca: ': 'Logotipo: ', 'Selo: ': 'Sello: ',
    'Coleção Saberes Originários': 'Colección Saberes Originarios', 'Realização': 'Realización', 'Coedição': 'Coedición', 'Apoio institucional': 'Apoyo institucional', 'Apoio': 'Apoyo', 'Parceria': 'Alianza', 'Patrocínio': 'Patrocinio', 'Fomento': 'Financiamiento',
    'Este livro foi editado pela {ed}, selo editorial do {mant}, em {cid}, {uf}, em {mes}.': 'Este libro fue editado por {ed}, sello editorial del {mant}, en {cid}, {uf}, Brasil, en {mes}.',
    'Composto em Literata e Cinzel, fontes de licença livre (SIL Open Font License 1.1).': 'Compuesto en Literata y Cinzel, fuentes de licencia libre (SIL Open Font License 1.1).',
    'Livro digital em EPUB 3, editado e revisado tecnicamente pela Coordenação Editorial Digital da Editora, conforme as normas da ABNT e as diretrizes de acessibilidade EPUB.': 'Libro digital en EPUB 3, editado y revisado técnicamente por la Coordinación Editorial Digital de la editorial, conforme a las normas de la Asociación Brasileña de Normas Técnicas (ABNT) y a las directrices de accesibilidad EPUB.',
    'A espiral, o pontilhado e a barra do pote que ornamentam esta edição foram desenhados pela Editora a partir da linguagem gráfica da cerâmica Terena. São traços autorais, que não reproduzem os grafismos próprios de famílias e clãs, em respeito ao patrimônio cultural coletivo do povo Terena.': 'La espiral, el punteado y la franja de la vasija que adornan esta edición fueron diseñados por la editorial a partir del lenguaje gráfico de la cerámica Terena. Son trazos de autor, que no reproducen los grafismos propios de familias y clanes, en respeto al patrimonio cultural colectivo del pueblo Terena.',
    'Licenças das fontes tipográficas': 'Licencias de las fuentes tipográficas', 'Ambas licenciadas sob a SIL Open Font License, versão 1.1, reproduzida a seguir.': 'Ambas se distribuyen bajo la SIL Open Font License, versión 1.1, que se reproduce a continuación.',
    'cap.': 'cap.', 'Capítulo': 'Capítulo', 'Parte': 'Parte',
    'Livro digital refluível com sumário navegável, ordem de leitura lógica, títulos estruturados, notas interativas{alt} e texto ajustável pelo leitor. Produzido pela {ed}.': 'Libro digital adaptable, con índice navegable, orden de lectura lógico, títulos estructurados, notas interactivas{alt} y texto ajustable por el lector. Producido por {ed}.', ', textos alternativos nas imagens': ', textos alternativos en las imágenes',
    'Exemplar nº {n}': 'Ejemplar n.º {n}', 'Exemplar controlado nº {n}': 'Ejemplar controlado n.º {n}', 'Identificação deste arquivo': 'Identificación de este archivo',
    'Licenciado a {d} em {data}, para uso pessoal e intransferível.': 'Licenciado a {d} el {data}, para uso personal e intransferible.',
    'Cópia de leitura em HTML da edição digital ISBN {i} (EPUB)': 'Copia de lectura en HTML de la edición digital ISBN {i} (EPUB)', 'Cópia de leitura em HTML': 'Copia de lectura en HTML', '; edição em EPUB: ISBN {i}': '; edición en EPUB: ISBN {i}',
    'É proibida a reprodução, o compartilhamento e a redistribuição deste arquivo, no todo ou em parte, sem autorização da Editora e dos autores (Lei n. 9.610/1998).': 'Se prohíbe la reproducción, la difusión y la redistribución de este archivo, total o parcial, sin autorización de la editorial y de los autores (Ley brasileña n.º 9.610/1998).',
    ' Cada exemplar é numerado e registrado pela Editora.': ' Cada ejemplar está numerado y registrado por la editorial.',
    'Senha de leitura': 'Contraseña de lectura', 'Abrir o livro': 'Abrir el libro', 'Senha incorreta.': 'Contraseña incorrecta.', 'Abrindo…': 'Abriendo…',
    'Nota da tradução': 'Nota de la traducción',
    'Esta edição é a tradução do texto original em português do Brasil, “{orig}”, publicado pela {ed} em {ano}{isbn}.': 'Esta edición es la traducción del texto original en portugués de Brasil, «{orig}», publicado por {ed} en {ano}{isbn}.',
    'NOTA_TRAD_JUR': 'Los instrumentos jurídicos internacionales se citan en su versión oficial en español cuando esta existe. Las leyes, los órganos y las categorías jurídicas brasileñas, que no tienen equivalente exacto en otros ordenamientos jurídicos, se traducen de manera uniforme en todo el libro; los términos portugueses correspondientes figuran a continuación, en «Términos clave».',
    'NOTA_TRAD_IND': 'Las palabras, expresiones y citas en terena y en otras lenguas indígenas se reproducen exactamente como en el original; solo se han traducido las explicaciones en portugués que las acompañan. Los nombres de los pueblos y de los lugares se conservan en su forma original. Las referencias bibliográficas se reproducen como en el original, conforme a la norma brasileña ABNT NBR 6023; las citas de fuentes en portugués se han traducido para esta edición.',
    'Termos-chave': 'Términos clave', 'Original (português)': 'Original (portugués)', 'Nesta edição': 'En esta edición',
    'Disponível em:': 'Disponible en:', 'Acesso em:': 'Consultado el:'
  },
  de: {
    'Capa': 'Umschlag', 'Falsa folha de rosto': 'Schmutztitel', 'Folha de rosto': 'Titelseite', 'Créditos e ficha catalográfica': 'Impressum', 'Sumário': 'Inhalt', 'Colofão': 'Kolophon',
    'Licenças das fontes': 'Schriftlizenzen', 'Lista de ilustrações': 'Abbildungsverzeichnis', 'Lista de tabelas e quadros': 'Tabellen- und Übersichtenverzeichnis', 'Lista de abreviaturas e siglas': 'Abkürzungsverzeichnis',
    'Índice remissivo': 'Register', 'Pontos de referência': 'Orientierungspunkte', 'Início do texto': 'Textbeginn', 'Referências': 'Literaturverzeichnis', 'Histórico de versões': 'Versionsgeschichte', 'Versão': 'Version', 'Abertura': 'Eröffnung', 'Ficha catalográfica': 'Bibliografische Information', 'Sem título': 'Ohne Titel',
    'Capa do livro “{t}”{por}. {ed}.': 'Umschlag des Buches „{t}“{por}. {ed}.', ', de {a}': ' von {a}', ', organização de {a}': ', herausgegeben von {a}',
    '(organizadores)': '(Hrsg.)', '(organização)': '(Hrsg.)', 'Organização: {a}': 'Herausgegeben von {a}', 'Edição: {a}': 'Herausgegeben von {a}',
    '{ed}, selo editorial de autoria indígena do {mant}.': '{ed}, Verlagsmarke für indigene Autorschaft der Einrichtung {mant}.', ' Autoria indígena: {l}.': ' Indigene Autorschaft: {l}.',
    'Conselho Editorial': 'Herausgeberbeirat', 'Em desenvolvimento.': 'In Vorbereitung.', 'Equipe editorial': 'Redaktion', 'volume': 'Band', 'Coordenação da coleção: {a}.': 'Reihenherausgeber: {a}.',
    'Edição': 'Lektorat', 'Revisão': 'Korrektorat', 'Projeto gráfico': 'Gestaltung', 'Coordenação Editorial Digital': 'Digitale Verlagskoordination', 'Tradução': 'Übersetzung', 'Revisão da tradução': 'Revision der Übersetzung', 'Título original': 'Originaltitel',
    'Logomarcas institucionais reproduzidas com autorização: {l}.': 'Institutionelle Logos mit Genehmigung wiedergegeben: {l}.', 'Autorização de uso das marcas institucionais ({l}): em desenvolvimento.': 'Genehmigung zur Verwendung der institutionellen Logos ({l}): in Bearbeitung.',
    'Editora': 'Verlag', 'Logomarca: ': 'Logo: ', 'Selo: ': 'Verlagsmarke: ',
    'Realização': 'Realisierung', 'Coedição': 'Mitherausgabe', 'Apoio institucional': 'Institutionelle Unterstützung', 'Apoio': 'Unterstützung', 'Parceria': 'Partnerschaft', 'Patrocínio': 'Sponsoring', 'Fomento': 'Förderung',
    'Este livro foi editado pela {ed}, selo editorial do {mant}, em {cid}, {uf}, em {mes}.': 'Dieses Buch wurde im {mes} von {ed}, der Verlagsmarke der Einrichtung {mant}, in {cid}, {uf}, Brasilien, herausgegeben.',
    'Composto em Literata e Cinzel, fontes de licença livre (SIL Open Font License 1.1).': 'Gesetzt aus der Literata und der Cinzel, freien Schriften unter der SIL Open Font License 1.1.',
    'Livro digital em EPUB 3, editado e revisado tecnicamente pela Coordenação Editorial Digital da Editora, conforme as normas da ABNT e as diretrizes de acessibilidade EPUB.': 'Digitales Buch im Format EPUB 3, herausgegeben und technisch geprüft von der Digitalen Verlagskoordination nach den Normen der Brasilianischen Vereinigung für Technische Normen (ABNT) und den EPUB-Richtlinien zur Barrierefreiheit.',
    'A espiral, o pontilhado e a barra do pote que ornamentam esta edição foram desenhados pela Editora a partir da linguagem gráfica da cerâmica Terena. São traços autorais, que não reproduzem os grafismos próprios de famílias e clãs, em respeito ao patrimônio cultural coletivo do povo Terena.': 'Die Spirale, die gepunktete Linie und das Gefäßband, die diese Ausgabe schmücken, hat der Verlag nach der Formensprache der Terena-Keramik entworfen. Es sind eigene Gestaltungen, die die Muster einzelner Familien und Clans nicht wiedergeben, aus Achtung vor dem kollektiven kulturellen Erbe des Volkes der Terena.',
    'Licenças das fontes tipográficas': 'Schriftlizenzen', 'Ambas licenciadas sob a SIL Open Font License, versão 1.1, reproduzida a seguir.': 'Beide stehen unter der SIL Open Font License, Version 1.1, die nachfolgend wiedergegeben ist.',
    'cap.': 'Kap.', 'Capítulo': 'Kapitel', 'Parte': 'Teil',
    'Livro digital refluível com sumário navegável, ordem de leitura lógica, títulos estruturados, notas interativas{alt} e texto ajustável pelo leitor. Produzido pela {ed}.': 'Digitales Buch mit umfließendem Text, navigierbarem Inhaltsverzeichnis, logischer Lesereihenfolge, strukturierten Überschriften, interaktiven Anmerkungen{alt} und anpassbarer Schrift. Herausgegeben von {ed}.', ', textos alternativos nas imagens': ', Alternativtexten für Abbildungen',
    'Exemplar nº {n}': 'Exemplar Nr. {n}', 'Exemplar controlado nº {n}': 'Kontrolliertes Exemplar Nr. {n}', 'Identificação deste arquivo': 'Kennzeichnung dieser Datei',
    'Licenciado a {d} em {data}, para uso pessoal e intransferível.': 'Lizenziert für {d} am {data} zur persönlichen, nicht übertragbaren Nutzung.',
    'Cópia de leitura em HTML da edição digital ISBN {i} (EPUB)': 'HTML-Lesekopie der digitalen Ausgabe ISBN {i} (EPUB)', 'Cópia de leitura em HTML': 'HTML-Lesekopie', '; edição em EPUB: ISBN {i}': '; EPUB-Ausgabe: ISBN {i}',
    'É proibida a reprodução, o compartilhamento e a redistribuição deste arquivo, no todo ou em parte, sem autorização da Editora e dos autores (Lei n. 9.610/1998).': 'Die Vervielfältigung, Weitergabe und Verbreitung dieser Datei, ganz oder teilweise, ist ohne Genehmigung des Verlags und der Autorinnen und Autoren untersagt (brasilianisches Gesetz Nr. 9.610/1998).',
    ' Cada exemplar é numerado e registrado pela Editora.': ' Jedes Exemplar wird vom Verlag nummeriert und registriert.',
    'Senha de leitura': 'Lesepasswort', 'Abrir o livro': 'Buch öffnen', 'Senha incorreta.': 'Falsches Passwort.', 'Abrindo…': 'Wird geöffnet…',
    'Nota da tradução': 'Anmerkung zur Übersetzung',
    'Esta edição é a tradução do texto original em português do Brasil, “{orig}”, publicado pela {ed} em {ano}{isbn}.': 'Diese Ausgabe ist die Übersetzung des brasilianisch-portugiesischen Originals „{orig}“, erschienen bei {ed}, {ano}{isbn}.',
    'NOTA_TRAD_JUR': 'Internationale Rechtsinstrumente werden in ihrer amtlichen deutschen Fassung zitiert, sofern eine solche vorliegt. Brasilianische Gesetze, Organe und Rechtsbegriffe, die in anderen Rechtsordnungen keine genaue Entsprechung haben, werden im gesamten Buch einheitlich übersetzt; die portugiesischen Originalbegriffe sind unten unter „Schlüsselbegriffe“ aufgeführt.',
    'NOTA_TRAD_IND': 'Wörter, Ausdrücke und Zitate auf Terena und in anderen indigenen Sprachen werden genau wie im Original wiedergegeben; übersetzt wurden nur die portugiesischen Erläuterungen, die sie begleiten. Volksbezeichnungen und Ortsnamen bleiben in ihrer ursprünglichen Form. Die Literaturangaben folgen wie im Original der brasilianischen Norm ABNT NBR 6023; Zitate aus portugiesischsprachigen Quellen wurden für diese Ausgabe übersetzt.',
    'Termos-chave': 'Schlüsselbegriffe', 'Original (português)': 'Original (Portugiesisch)', 'Nesta edição': 'In dieser Ausgabe',
    'Disponível em:': 'Verfügbar unter:', 'Acesso em:': 'Zugriff am:'
  }
};
var LIC_I18N = {
  en: { 'cc-by': 'Attribution 4.0 International (CC BY 4.0)', 'cc-by-sa': 'Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)', 'cc-by-nc': 'Attribution-NonCommercial 4.0 International (CC BY-NC 4.0)', 'cc-by-nc-sa': 'Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)', 'cc-by-nc-nd': 'Attribution-NonCommercial-NoDerivatives 4.0 International (CC BY-NC-ND 4.0)', frase: 'This work is licensed under the Creative Commons {l} license.', todos: 'All rights reserved. No part of this work may be reproduced, stored or transmitted by any means without the prior written permission of the authors and the publisher (Brazilian Copyright Law, Law No. 9,610/1998).' },
  fr: { 'cc-by': 'Attribution 4.0 International (CC BY 4.0)', 'cc-by-sa': 'Attribution - Partage dans les Mêmes Conditions 4.0 International (CC BY-SA 4.0)', 'cc-by-nc': 'Attribution - Pas d’Utilisation Commerciale 4.0 International (CC BY-NC 4.0)', 'cc-by-nc-sa': 'Attribution - Pas d’Utilisation Commerciale - Partage dans les Mêmes Conditions 4.0 International (CC BY-NC-SA 4.0)', 'cc-by-nc-nd': 'Attribution - Pas d’Utilisation Commerciale - Pas de Modification 4.0 International (CC BY-NC-ND 4.0)', frase: 'Cette œuvre est mise à disposition selon les termes de la licence Creative Commons {l}.', todos: 'Tous droits réservés. Aucune partie de cet ouvrage ne peut être reproduite, stockée ou transmise, par quelque moyen que ce soit, sans l’autorisation préalable et écrite des auteurs et de l’éditeur (loi brésilienne nº 9.610/1998 sur le droit d’auteur).' },
  es: { 'cc-by': 'Atribución 4.0 Internacional (CC BY 4.0)', 'cc-by-sa': 'Atribución-CompartirIgual 4.0 Internacional (CC BY-SA 4.0)', 'cc-by-nc': 'Atribución-NoComercial 4.0 Internacional (CC BY-NC 4.0)', 'cc-by-nc-sa': 'Atribución-NoComercial-CompartirIgual 4.0 Internacional (CC BY-NC-SA 4.0)', 'cc-by-nc-nd': 'Atribución-NoComercial-SinDerivadas 4.0 Internacional (CC BY-NC-ND 4.0)', frase: 'Esta obra está bajo una licencia Creative Commons {l}.', todos: 'Todos los derechos reservados. Ninguna parte de esta obra puede ser reproducida, almacenada o transmitida por ningún medio sin la autorización previa y por escrito de los autores y de la editorial (Ley brasileña n.º 9.610/1998, de derechos de autor).' },
  de: { 'cc-by': 'Namensnennung 4.0 International (CC BY 4.0)', 'cc-by-sa': 'Namensnennung - Weitergabe unter gleichen Bedingungen 4.0 International (CC BY-SA 4.0)', 'cc-by-nc': 'Namensnennung - Nicht kommerziell 4.0 International (CC BY-NC 4.0)', 'cc-by-nc-sa': 'Namensnennung - Nicht kommerziell - Weitergabe unter gleichen Bedingungen 4.0 International (CC BY-NC-SA 4.0)', 'cc-by-nc-nd': 'Namensnennung - Nicht kommerziell - Keine Bearbeitungen 4.0 International (CC BY-NC-ND 4.0)', frase: 'Dieses Werk ist lizenziert unter der Creative-Commons-Lizenz {l}.', todos: 'Alle Rechte vorbehalten. Kein Teil dieses Werkes darf ohne vorherige schriftliche Genehmigung der Autorinnen und Autoren sowie des Verlags in irgendeiner Form vervielfältigt, gespeichert oder übertragen werden (brasilianisches Urheberrechtsgesetz, Gesetz Nr. 9.610/1998).' }
};
/* rótulos de ilustrações e tabelas (NBR 6029) no idioma da edição; Quadro e Tabela seguem distintos */
var TIPOS_I18N = {
  en: { Figura: 'Figure', Fotografia: 'Photograph', Imagem: 'Image', Mapa: 'Map', 'Gráfico': 'Graph', Quadro: 'Chart', Desenho: 'Drawing', 'Ilustração': 'Illustration', Esquema: 'Diagram', Fluxograma: 'Flowchart', Organograma: 'Organizational chart', 'Infográfico': 'Infographic', Prancha: 'Plate', Retrato: 'Portrait', Tabela: 'Table' },
  fr: { Figura: 'Figure', Fotografia: 'Photographie', Imagem: 'Image', Mapa: 'Carte', 'Gráfico': 'Graphique', Quadro: 'Encadré', Desenho: 'Dessin', 'Ilustração': 'Illustration', Esquema: 'Schéma', Fluxograma: 'Logigramme', Organograma: 'Organigramme', 'Infográfico': 'Infographie', Prancha: 'Planche', Retrato: 'Portrait', Tabela: 'Tableau' },
  es: { Figura: 'Figura', Fotografia: 'Fotografía', Imagem: 'Imagen', Mapa: 'Mapa', 'Gráfico': 'Gráfico', Quadro: 'Cuadro', Desenho: 'Dibujo', 'Ilustração': 'Ilustración', Esquema: 'Esquema', Fluxograma: 'Diagrama de flujo', Organograma: 'Organigrama', 'Infográfico': 'Infografía', Prancha: 'Lámina', Retrato: 'Retrato', Tabela: 'Tabla' },
  de: { Figura: 'Abbildung', Fotografia: 'Fotografie', Imagem: 'Bild', Mapa: 'Karte', 'Gráfico': 'Diagramm', Quadro: 'Übersicht', Desenho: 'Zeichnung', 'Ilustração': 'Illustration', Esquema: 'Schema', Fluxograma: 'Flussdiagramm', Organograma: 'Organigramm', 'Infográfico': 'Infografik', Prancha: 'Tafel', Retrato: 'Porträt', Tabela: 'Tabelle' }
};
function T(k, v) {
  var b = lingBase(), s = (b !== 'pt' && I18N[b] && I18N[b][k]) || k;
  if (v) s = s.replace(/\{(\w+)\}/g, function (m, x) { return x in v ? v[x] : m; });
  return s;
}
function TL(s) { return (lingBase() !== 'pt' && TRAD_LIVRE[s]) || s; }
function tipoT(t) { var b = lingBase(); return (b !== 'pt' && TIPOS_I18N[b] && TIPOS_I18N[b][t]) || t; }
function edicaoT(n) {
  n = String(n || '1').replace(/\D/g, '') || '1'; var b = lingBase(), k = parseInt(n, 10);
  if (b === 'en') return n + (k % 100 >= 11 && k % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][k % 10] || 'th') + ' edition';
  if (b === 'fr') return n + (k === 1 ? 're' : 'e') + ' édition';
  if (b === 'es') return n + '.ª edición';
  if (b === 'de') return n + '. Auflage';
  return n + 'ª edição';
}
function mesAnoT(d) { return lingBase() === 'pt' ? MESES[d.getMonth()] + ' de ' + d.getFullYear() : new Intl.DateTimeFormat(LINGUA, { month: 'long', year: 'numeric' }).format(d); }
function dataT(d) { return d.toLocaleDateString(lingBase() === 'pt' ? 'pt-BR' : LINGUA); }

/* ───────────────────────── 9. ELEMENTOS EDITORIAIS ───────────────────────── */
var ORNAMENTOS = ['vinheta.svg', 'espiral.svg', 'faixa.svg', 'pontos.svg', 'pontos-v.svg'];
var FONTES_EPUB = ['literata-regular.woff', 'literata-italic.woff', 'literata-bold.woff', 'literata-bolditalic.woff', 'cinzel-regular.woff', 'cinzel-bold.woff'];
var _fontesCanvas = null;
function fontesCanvas() {
  if (_fontesCanvas) return _fontesCanvas;
  var defs = [['EB Cinzel', 'cinzel-bold.woff', '700', 'normal'], ['EB Cinzel', 'cinzel-regular.woff', '400', 'normal'], ['EB Literata', 'literata-italic.woff', '400', 'italic'], ['EB Literata', 'literata-regular.woff', '400', 'normal']];
  _fontesCanvas = Promise.all(defs.map(function (d) { var f = new FontFace(d[0], 'url(' + BASE + 'fontes/' + d[1] + ')', { weight: d[2], style: d[3] }); return f.load().then(function (x) { document.fonts.add(x); }).catch(function () {}); }));
  return _fontesCanvas;
}
function quebrarLinhas(g, texto, largura) {
  var palavras = String(texto).split(/\s+/), linhas = [], l = '';
  palavras.forEach(function (w) { var t = l ? l + ' ' + w : w; if (g.measureText(t).width > largura && l) { linhas.push(l); l = w; } else l = t; });
  if (l) linhas.push(l);
  return linhas;
}
function faixaGrafismo(g, y, alt, W) {
  var n = 20, w = W / n;
  for (var i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? '#8B3A0F' : '#B8862B';
    g.beginPath(); g.moveTo(i * w, y + alt); g.lineTo(i * w + w / 2, y); g.lineTo(i * w + w, y + alt); g.closePath(); g.fill();
    g.fillStyle = '#F2C45A'; var cx = i * w + w / 2, cy = y + alt * 0.62, r = alt * 0.16;
    g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy); g.closePath(); g.fill();
  }
}
function losangos(g, cx, y) {
  g.strokeStyle = '#B8862B'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 330, y); g.lineTo(cx - 60, y); g.moveTo(cx + 60, y); g.lineTo(cx + 330, y); g.stroke();
  [[-38, 13, '#B8862B'], [38, 13, '#B8862B'], [0, 26, '#8B3A0F'], [0, 10, '#F2C45A']].forEach(function (d) { g.fillStyle = d[2]; g.beginPath(); g.moveTo(cx + d[0], y - d[1]); g.lineTo(cx + d[0] + d[1], y); g.lineTo(cx + d[0], y + d[1]); g.lineTo(cx + d[0] - d[1], y); g.closePath(); g.fill(); });
}
function retArred(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
async function gerarCapa(o, logos) {
  o = Object.assign({}, o, { titulo: (o.titulo || '').trim() || T('Sem título') });
  await fontesCanvas();
  var W = 1600, H = 2560, c = document.createElement('canvas'); c.width = W; c.height = H;
  var g = c.getContext('2d');
  var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2a1405'); gr.addColorStop(0.55, '#150A01'); gr.addColorStop(1, '#0A0603');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.06; g.fillStyle = '#F2C45A';
  for (var yy = 260; yy < 1980; yy += 120) for (var xx = (yy / 120) % 2 ? 60 : 0; xx < W; xx += 120) { g.beginPath(); g.moveTo(xx, yy - 30); g.lineTo(xx + 30, yy); g.lineTo(xx, yy + 30); g.lineTo(xx - 30, yy); g.closePath(); g.fill(); }
  g.globalAlpha = 1;
  faixaGrafismo(g, 70, 90, W);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  var omc = marcaCfgObra(), lCapa = marcaLogo(logos, varMarca(omc.capa, lumHex('#1d0e03'), 'cor'));
  if (lCapa && lCapa.dados) {
    var imc = await decodificarImagem(lCapa.dados.bytes, lCapa.dados.mime), lwc = 440, lhc = Math.round(lwc * imc.height / imc.width);
    g.drawImage(imc, (W - lwc) / 2, 150, lwc, lhc);
  } else {
    g.fillStyle = '#E8A853'; g.font = '400 44px "EB Cinzel", serif';
    try { g.letterSpacing = '10px'; } catch (e) {}
    g.fillText(cfg.editora.nome.toUpperCase(), W / 2, 300);
    try { g.letterSpacing = '0px'; } catch (e) {}
  }
  var tam = 150, linhas;
  do { g.font = '700 ' + tam + 'px "EB Cinzel", serif'; linhas = quebrarLinhas(g, o.titulo || 'Sem título', 1340); tam -= 6; } while ((linhas.length > 5 || linhas.some(function (l) { return g.measureText(l).width > 1400; })) && tam > 60);
  tam += 6;
  var lh = tam * 1.12, y = 820 - (linhas.length - 1) * lh / 2;
  g.fillStyle = '#F7F2E8';
  linhas.forEach(function (l, i) { g.fillText(l, W / 2, y + i * lh); });
  y += (linhas.length - 1) * lh + 110;
  losangos(g, W / 2, y);
  y += 110;
  var nomes = pessoas(o.autores).map(function (p) { return p.nome; });
  var orgs = pessoas(o.organizadores).map(function (p) { return p.nome; });
  var linhaAut = nomes.length ? nomes : orgs.length ? orgs : [];
  // todos os autores, sem "e outros": acima de seis nomes, dois por linha
  if (linhaAut.length > 6) { var par = []; for (var ia = 0; ia < linhaAut.length; ia += 2) par.push(linhaAut.slice(ia, ia + 2).join('  ◆  ')); linhaAut = par; }
  var yA = 1820 - Math.max(0, linhaAut.length - 3) * 68;
  // subtítulo inteiro, nunca cortado: o corpo diminui até caber entre o título e os autores
  if (o.subtitulo) {
    g.fillStyle = '#EDE4C8';
    var tSub = 60, lSub, lhSub, dispSub = yA - 70 - y;
    do { g.font = 'italic 400 ' + tSub + 'px "EB Literata", serif'; lSub = quebrarLinhas(g, o.subtitulo, 1300); lhSub = tSub * 1.3; tSub -= 2; } while (lSub.length * lhSub > dispSub && tSub > 30);
    lSub.forEach(function (l, i) { g.fillText(l, W / 2, y + i * lhSub); });
  }
  // nomes inteiros, sem corte nas bordas: o corpo diminui se algum nome for largo demais
  g.fillStyle = '#E8A853';
  var tAut = 58; do { g.font = '400 ' + tAut + 'px "EB Cinzel", serif'; tAut -= 2; } while (tAut > 34 && linhaAut.some(function (n) { return g.measureText(n).width > W - 180; }));
  linhaAut.forEach(function (n, i) { g.fillText(n, W / 2, yA + i * 76); });
  if (!nomes.length && orgs.length) { g.font = 'italic 400 40px "EB Literata", serif'; g.fillText(orgs.length > 1 ? T('(organizadores)') : T('(organização)'), W / 2, yA + linhaAut.length * 76); }
  // régua de logomarcas
  g.fillStyle = '#F7F2E8'; g.fillRect(0, 2090, W, 360);
  var tiles = logos.filter(function (l) { return !l.marcaEditora; }).slice(0, 6), tw = 230, gap = 26, x0 = (W - (tiles.length * tw + (tiles.length - 1) * gap)) / 2;
  for (var i = 0; i < tiles.length; i++) {
    var L = tiles[i], x = x0 + i * (tw + gap), ty = 2155;
    g.fillStyle = L.fundo || '#ffffff'; retArred(g, x, ty, tw, tw, 18); g.fill();
    g.strokeStyle = 'rgba(61,29,8,.18)'; g.lineWidth = 2; g.stroke();
    if (L.dados) {
      try {
        var bmp = await decodificarImagem(L.dados.bytes, L.dados.mime), pd = 16, k = Math.min((tw - 2 * pd) / bmp.width, (tw - 2 * pd) / bmp.height);
        g.drawImage(bmp, x + (tw - bmp.width * k) / 2, ty + (tw - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
      } catch (e) {}
    } else { g.fillStyle = '#3d1d08'; g.font = '700 46px "EB Cinzel", serif'; g.fillText(L.sigla, x + tw / 2, ty + tw / 2 + 16); }
  }
  faixaGrafismo(g, 2470, 90, W);
  return new Promise(function (ok) { c.toBlob(function (b) { b.arrayBuffer().then(function (ab) { ok(new Uint8Array(ab)); }); }, 'image/jpeg', 0.9); });
}

function caixaAltaTit(x) { var l = String(x).replace(/[^A-Za-zÀ-ÿ]/g, ''); return l.length >= 4 && l === l.toUpperCase(); }
function tituloCaso(t) {
  var PART = /^(de|da|do|das|dos|e|em|a|o|as|os|para|com|na|no|nas|nos|por|sobre|à|ao|aos|às|y|del|la|el)$/i;
  return String(t).toLowerCase().split(/(\s+)/).map(function (w, i) {
    if (/^\s+$/.test(w) || (i && PART.test(w))) return w;
    return w.split(/([\-‑])/).map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1); }).join('');
  }).join('').replace(/\b(Ii|Iii|Iv|Vi|Vii|Viii|Ix|Xi|Xii)\b/g, function (r) { return r.toUpperCase(); });
}
function frase(lista) { return lista.length <= 1 ? (lista[0] || '') : lista.slice(0, -1).join(', ') + ({ en: ' and ', fr: ' et ', es: ' y ', de: ' und ' }[lingBase()] || ' e ') + lista[lista.length - 1]; }
function edCip(n) {
  if (lingBase() !== 'en') return n + '. ed.';
  var k = +n, s = (k % 100 >= 11 && k % 100 <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[k % 10] || 'th');
  return k + s + ' ed.';
}
function dataExtensa(iso) {
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); if (!m) return String(iso || '');
  var meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  return (+m[3]) + ' de ' + meses[+m[2] - 1] + ' de ' + m[1];
}
/* Coleção (série monográfica): o título da coleção é o mesmo em todos os volumes e idiomas, porque é ele que o ISSN identifica. */
function issnValido(s) {
  s = String(s || '').trim().toUpperCase(); if (!/^\d{4}-\d{3}[\dX]$/.test(s)) return false;
  var d = s.replace('-', ''), t = 0; for (var i = 0; i < 7; i++) t += (8 - i) * (+d[i]);
  var c = (11 - (t % 11)) % 11; return (c === 10 ? 'X' : String(c)) === d[7];
}
function serieMencao(o) { var v = String(o.serieVolume || '').trim(); return T(o.serie) + (v ? ', ' + T('volume') + ' ' + v : ''); }
function serieFicha(o) { var v = String(o.serieVolume || '').trim(); return o.serie + (issnValido(o.serieIssn) ? ', ISSN ' + o.serieIssn.trim() : '') + (v ? ' ; v. ' + v : ''); }
function fichaCatalografica(o, livro) {
  var aut = pessoas(o.autores), org = pessoas(o.organizadores), edt = pessoas(o.editores);
  var entradaTitulo = !aut.length || aut.length > 3;
  var principal = entradaTitulo ? '' : nomeFicha(aut[0].nome);
  var resp = aut.length ? frase(aut.map(function (p) { return p.nome; })) : '';
  if (org.length) resp += (resp ? ' ; ' : '') + T(org.length > 1 ? 'organizadores ' : 'organização ') + frase(org.map(function (p) { return p.nome; }));
  if (edt.length) resp += (resp ? ' ; ' : '') + T(edt.length > 1 ? 'editores ' : 'editor ') + frase(edt.map(function (p) { return p.nome; }));
  if (o._traducao && o._traducao.tradutorInformado) resp += (resp ? ' ; ' : '') + T('tradução de ') + o._traducao.tradutorInformado;
  var titulo = o.titulo + T(' [recurso eletrônico]') + (o.subtitulo ? ' : ' + o.subtitulo : '') + (resp ? ' / ' + resp : '') + '.';
  var ed = (o.edicao || '1').replace(/\D/g, '') || '1';
  var local = o.local || (cfg.editora.cidade + ', ' + cfg.editora.uf);
  var sepF = o.semTravessao === false ? ' – ' : '. ';
  var imprenta = edCip(ed).replace(/\.$/, '') + sepF + local + ' : ' + cfg.editora.nome + ', ' + o.ano + '.';
  var descBase = T('1 recurso online (EPUB)') + (livro.ilustracoes.length ? ' : il.' : '');
  var desc = descBase + (o.serie ? (/\.$/.test(descBase) ? sepF.replace(/^\. /, ' ') : sepF) + '(' + serieFicha(o) + ')' : '');
  var assuntos = String(o.assuntos || '').split(/\n|;/).map(function (x) { return x.trim(); }).filter(Boolean);
  var secund = [];
  aut.slice(entradaTitulo ? 0 : 1).forEach(function (p) { secund.push(nomeFicha(p.nome)); });
  org.forEach(function (p) { secund.push(nomeFicha(p.nome) + ', org.'); });
  edt.forEach(function (p) { secund.push(nomeFicha(p.nome) + ', ed.'); });
  if (!entradaTitulo) secund.push(T('Título'));
  if (o.serie) secund.push(T('Série'));
  var pistas = assuntos.map(function (a, i) { return (i + 1) + '. ' + a.replace(/\.$/, '') + '.'; }).join(' ') + (secund.length ? ' ' + secund.map(function (s, i) { return romano(i + 1) + '. ' + s.replace(/\.$/, '') + '.'; }).join(' ') : '');
  return { principal: principal, titulo: titulo, imprenta: imprenta, desc: desc, isbn: o.isbn ? 'ISBN ' + isbnFormatado(o.isbn) : (o.preparacaoSemIsbn ? T('ISBN em registro') : ''), pistas: pistas.trim(), cdd: o.cdd, cdu: o.cdu, cutter: o.cutter };
}

var PROGRAMA_TXT = {
  pt: { t: 'Programa Saberes Originários de Mato Grosso do Sul', p: [
    'O saber originário é ciência viva. Foi construído por gerações, na terra, na língua e na prática, e merece ocupar o lugar que lhe cabe na ciência, na tecnologia e na educação do país.',
    'O Programa Saberes Originários nasce dessa convicção. É executado pelo Instituto Federal de Educação, Ciência e Tecnologia de Mato Grosso do Sul (IFMS), instituição pública de ensino, pesquisa, inovação e extensão tecnológica, e pelo Instituto Cacique Enir Terena (ICET), nos termos do Acordo de Cooperação Técnica nº 051/2026. Une o rigor da ciência e da tecnologia à autoria indígena para registrar, proteger e difundir os conhecimentos dos povos originários.',
    'A Editora Cacique Enir Terena, selo editorial de autoria indígena, é uma de suas frentes. A Coleção Saberes Originários reúne os resultados em livros que levam, juntas, a chancela da instituição científica e a voz de quem detém o saber.'] },
  en: { t: 'Original Knowledge Program of Mato Grosso do Sul', p: [
    'Original knowledge is living science. It was built over generations, on the land, in language and in practice, and it deserves its rightful place in the science, technology and education of the country.',
    'The Original Knowledge Program (Programa Saberes Originários) was born of that conviction. It is carried out by the Federal Institute of Education, Science and Technology of Mato Grosso do Sul (IFMS), a public institution of teaching, research, innovation and technological outreach, and by the Cacique Enir Terena Institute (ICET), under Technical Cooperation Agreement No. 051/2026. It joins the rigor of science and technology to Indigenous authorship in order to record, protect and share the knowledge of the Original Peoples.',
    'Editora Cacique Enir Terena, the Indigenous-authorship publishing imprint, is one of its fronts. The Saberes Originários Collection gathers the results in books that carry, together, the endorsement of a scientific institution and the voice of those who hold the knowledge.'] },
  es: { t: 'Programa Saberes Originarios de Mato Grosso do Sul', p: [
    'El saber originario es ciencia viva. Fue construido a lo largo de generaciones, en la tierra, en la lengua y en la práctica, y merece ocupar el lugar que le corresponde en la ciencia, la tecnología y la educación del país.',
    'El Programa Saberes Originarios nace de esa convicción. Lo ejecutan el Instituto Federal de Educación, Ciencia y Tecnología de Mato Grosso do Sul (IFMS), institución pública de enseñanza, investigación, innovación y extensión tecnológica, y el Instituto Cacique Enir Terena (ICET), en los términos del Acuerdo de Cooperación Técnica n.º 051/2026. Une el rigor de la ciencia y la tecnología con la autoría indígena para registrar, proteger y difundir los conocimientos de los pueblos originarios.',
    'La Editora Cacique Enir Terena, sello editorial de autoría indígena, es uno de sus frentes. La Colección Saberes Originarios reúne los resultados en libros que llevan, juntos, el aval de una institución científica y la voz de quienes poseen el saber.'] }
};
function orn(doc, nome, cls) { return el(doc, 'img', { 'class': cls, src: '../img/' + nome + '.svg', alt: '', role: 'presentation' }); }
function regua(doc, logos) {
  logos = logos.filter(function (l) { return !l.marcaEditora; });
  var div = el(doc, 'div', { 'class': 'regua' });
  var papeis = [];
  logos.forEach(function (l) { if (papeis.indexOf(l.papel) < 0) papeis.push(l.papel); });
  papeis.forEach(function (p) {
    var grupo = el(doc, 'div', { 'class': 'grupo' + (/^Parceria/.test(p) ? ' parceria' : '') }); div.appendChild(grupo);
    grupo.appendChild(el(doc, 'p', { 'class': 'papel' }, [T(p)]));
    var linha = el(doc, 'div', { 'class': 'logos' });
    logos.filter(function (l) { return l.papel === p; }).forEach(function (l) {
      var bg = /^#[0-9a-f]{3,8}$/i.test(l.fundo || '') ? l.fundo : '#ffffff';
      var cl = 'logo-tile' + (l.destaque ? ' grande' : '') + (l.proporcao > 1.6 ? ' larga' : '') + (l.id === 'ifms' ? ' ifms-dest' : '');
      if (l.arquivoEpub) linha.appendChild(el(doc, 'span', { 'class': cl, style: 'background-color:' + bg }, [el(doc, 'img', { src: '../' + l.arquivoEpub, alt: T('Logomarca: ') + l.nome + ' (' + l.sigla + ')' + (l.rotulo ? ', ' + l.rotulo : '') })]));
      else linha.appendChild(el(doc, 'span', { 'class': 'logo-tile texto', style: 'background-color:#f7f2e8;color:#3d1d08' }, [l.sigla]));
    });
    grupo.appendChild(linha);
  });
  return div;
}

async function montarEditoriais(livro, o, logos) {
  var doc = livro.doc, A = livro.A, extras = [];
  o = Object.assign({}, o, { titulo: (o.titulo || '').trim() || T('Sem título') });
  var aut = pessoas(o.autores), org = pessoas(o.organizadores), edt = pessoas(o.editores);
  var nomesAut = aut.map(function (p) { return p.nome; }), nomesOrg = org.map(function (p) { return p.nome; }), nomesEd = edt.map(function (p) { return p.nome; });
  function sec(tipo, et, role, titulo, cls) { return { tipo: tipo, def: { et: et, role: role, parte: 'front' }, id: tipo, titulo: titulo, cont: el(doc, 'div', cls ? { 'class': cls } : null), subtitulos: [], gerada: true }; }

  // capa
  var capa = sec('capa', 'cover', '', T('Capa'), 'capa');
  capa.cont.appendChild(el(doc, 'img', { src: '../img/capa.jpg', alt: T('Capa do livro “{t}”{por}. {ed}.', { t: o.titulo + (o.subtitulo ? ': ' + o.subtitulo : ''), por: nomesAut.length ? T(', de {a}', { a: frase(nomesAut) }) : nomesOrg.length ? T(', organização de {a}', { a: frase(nomesOrg) }) : '', ed: cfg.editora.nome }), role: 'doc-cover' }));
  extras.push(capa);

  // falsa folha de rosto
  var falsa = sec('falsa-rosto', 'halftitlepage', '', T('Falsa folha de rosto'), 'falsa-rosto');
  falsa.cont.appendChild(el(doc, 'p', null, [o.titulo]));
  if (o.serie) falsa.cont.appendChild(el(doc, 'p', { 'class': 'f-colecao' }, [serieMencao(o)]));
  var om = marcaCfgObra();
  marcaImgs(doc, logos, varMarca(om.falsaRosto, LUM_PAGINA, 'pb'), 'f-marca').forEach(function (n) { falsa.cont.appendChild(n); });
  extras.push(falsa);

  // folha de rosto
  var rosto = sec('rosto', 'titlepage', '', T('Folha de rosto'), 'rosto');
  rosto.cont.appendChild(orn(doc, 'faixa', 'faixa'));
  if (nomesAut.length) rosto.cont.appendChild(el(doc, 'p', { 'class': 'r-autores' }, linhas(doc, nomesAut)));
  else if (nomesOrg.length) rosto.cont.appendChild(el(doc, 'p', { 'class': 'r-autores' }, linhas(doc, nomesOrg).concat([el(doc, 'br'), (nomesOrg.length > 1 ? T('(organizadores)') : T('(organização)'))])));
  rosto.cont.appendChild(el(doc, 'h1', { 'class': 'r-titulo' }, [o.titulo]));
  if (o.subtitulo) rosto.cont.appendChild(el(doc, 'p', { 'class': 'r-subtitulo' }, [o.subtitulo]));
  if (nomesAut.length && nomesOrg.length) rosto.cont.appendChild(el(doc, 'p', null, [T('Organização: {a}', { a: frase(nomesOrg) })]));
  if (nomesEd.length) rosto.cont.appendChild(el(doc, 'p', null, [lingBase() === 'pt' && nomesEd.length > 1 ? 'Editores: ' + frase(nomesEd) : T('Edição: {a}', { a: frase(nomesEd) })]));
  rosto.cont.appendChild(el(doc, 'p', { 'class': 'r-edicao' }, [edicaoT(o.edicao)]));
  var imgsRosto = marcaImgs(doc, logos, varMarca(om.rosto, LUM_PAGINA, 'cor'), 'r-marca'), marcaCor = imgsRosto.length > 0;
  var selo = logos.find(function (l) { return l.id === 'icet' && l.arquivoEpub; });
  if (marcaCor) imgsRosto.forEach(function (n) { rosto.cont.appendChild(n); });
  else {
    if (selo && !logos.some(function (l) { return l.destaque && l.arquivoEpub; })) rosto.cont.appendChild(el(doc, 'img', { 'class': 'r-selo', src: '../' + selo.arquivoEpub, alt: T('Selo: ') + cfg.editora.nome }));
    rosto.cont.appendChild(el(doc, 'p', { 'class': 'r-local' }, [cfg.editora.nome]));
  }
  rosto.cont.appendChild(el(doc, 'p', null, [(o.local || (cfg.editora.cidade + ', ' + cfg.editora.uf)), el(doc, 'br'), String(o.ano)]));
  if (!marcaCor) rosto.cont.appendChild(regua(doc, logos));
  extras.push(rosto);

  // verso da folha de rosto: créditos, conselho, ficha catalográfica
  var cred = sec('creditos', 'copyright-page', '', T('Créditos e ficha catalográfica'), 'creditos');
  // com a marca da Editora na folha de rosto, a régua de realização e apoio abre o verso (créditos)
  if (marcaCor) cred.cont.appendChild(regua(doc, logos));
  var autoresTodos = nomesAut.length ? nomesAut : nomesOrg;
  var LIC = {
    'todos': 'Todos os direitos reservados. Nenhuma parte desta obra pode ser reproduzida, armazenada ou transmitida, por qualquer meio, sem autorização prévia e por escrito dos autores e da editora (Lei nº 9.610/1998).',
    'cc-by': 'Esta obra está licenciada sob a licença Creative Commons Atribuição 4.0 Internacional (CC BY 4.0).',
    'cc-by-sa': 'Esta obra está licenciada sob a licença Creative Commons Atribuição-CompartilhaIgual 4.0 Internacional (CC BY-SA 4.0).',
    'cc-by-nc': 'Esta obra está licenciada sob a licença Creative Commons Atribuição-NãoComercial 4.0 Internacional (CC BY-NC 4.0).',
    'cc-by-nc-sa': 'Esta obra está licenciada sob a licença Creative Commons Atribuição-NãoComercial-CompartilhaIgual 4.0 Internacional (CC BY-NC-SA 4.0).',
    'cc-by-nc-nd': 'Esta obra está licenciada sob a licença Creative Commons Atribuição-NãoComercial-SemDerivações 4.0 Internacional (CC BY-NC-ND 4.0).'
  };
  var licTxt = (o.direitosTexto || '').trim() ? TL(o.direitosTexto.trim().replace(/^©\s*\d{4}\s*[^.]*\.\s*/, '')) : (LIC[o.licenca] || LIC.todos);
  var LI = LIC_I18N[lingBase()];
  if (LI && !(o.direitosTexto || '').trim()) licTxt = /^cc-/.test(o.licenca) && LI[o.licenca] ? LI.frase.replace('{l}', LI[o.licenca]) : LI.todos;
  livro.direitos = '© ' + o.ano + ' ' + frase(autoresTodos) + '. ' + licTxt;
  cred.cont.appendChild(el(doc, 'p', { 'class': 'direitos' }, ['© ' + o.ano + ' ' + frase(autoresTodos), el(doc, 'br'), licTxt]));
  var doiCr = doiObra(o); if (doiCr) cred.cont.appendChild(el(doc, 'p', { 'class': 'doi' }, ['DOI: ', el(doc, 'a', { href: 'https://doi.org/' + doiCr }, ['https://doi.org/' + doiCr])]));
  var indig = aut.concat(org, edt).filter(function (p) { return p.indigena; });
  cred.cont.appendChild(el(doc, 'p', { 'class': 'selo-politica' }, [T('{ed}, selo editorial de autoria indígena do {mant}.', { ed: cfg.editora.nome, mant: cfg.editora.mantenedora }) + (indig.length ? T(' Autoria indígena: {l}.', { l: frase(indig.map(function (p) { return p.nome + ' (' + p.povo + ')'; })) }) : '')]));
  if (o.serie) cred.cont.appendChild(el(doc, 'p', { 'class': 'colecao' }, [serieMencao(o) + '.' + ((o.serieCoord || '').trim() ? ' ' + T('Coordenação da coleção: {a}.', { a: o.serieCoord.trim() }) : '') + (issnValido(o.serieIssn) ? ' ISSN ' + o.serieIssn.trim() + '.' : '')]));
  if (o.ctDeclaracao && o.ctTexto) cred.cont.appendChild(el(doc, 'p', null, [TL(o.ctTexto)]));
  if ((o.notaPrograma || '').trim()) cred.cont.appendChild(el(doc, 'p', { 'class': 'nota-programa' }, [TL(o.notaPrograma.trim())]));
  if (cfg.conselho.length) {
    cred.cont.appendChild(el(doc, 'h2', null, [T('Conselho Editorial')]));
    var ul = el(doc, 'ul');
    cfg.conselho.forEach(function (m) { ul.appendChild(el(doc, 'li', null, [m.nome + (m.vinculo ? ', ' + TL(m.vinculo) : '')])); });
    cred.cont.appendChild(ul);
  } else if (cfg.editora.conselhoAto) {
    cred.cont.appendChild(el(doc, 'h2', null, [T('Conselho Editorial')]));
    cred.cont.appendChild(el(doc, 'p', null, [TL('Constituído e ' + cfg.editora.conselhoAto.replace(/^\s*/, '').replace(/\.?\s*$/, '.'))]));
  } else if (o.emitirComPendencias) {
    cred.cont.appendChild(el(doc, 'h2', null, [T('Conselho Editorial')]));
    cred.cont.appendChild(el(doc, 'p', null, [T('Em desenvolvimento.')]));
  }
  // avaliação por pares e histórico de versões (registrados no módulo Metadados e registros)
  var reg = o.registro || {}, av = reg.avaliacao || {};
  if (av.decisao === 'aprovada' || av.decisao === 'aprovada-ajustes') {
    var modal = { 'duplo-cego': 'por pares em sistema duplo-cego', 'simples-cego': 'por pares em sistema simples-cego', 'aberta': 'por pares em sistema aberto', 'conselho': 'pelo Conselho Editorial' }[av.modalidade] || 'por pares';
    var dtAp = av.dataAprovacao ? dataExtensa(av.dataAprovacao) : '';
    cred.cont.appendChild(el(doc, 'p', { 'class': 'avaliacao' }, [TL('Obra avaliada ' + modal + (+av.pareceristas > 0 ? ', com ' + av.pareceristas + ' parecer' + (+av.pareceristas > 1 ? 'es' : '') : '') + ', e aprovada pelo Conselho Editorial' + (dtAp ? ' em ' + dtAp : '') + (av.ato ? ' (' + av.ato.replace(/\.?\s*$/, '') + ')' : '') + '.')]));
  }
  var versoes = (reg.versoes || []).filter(function (v) { return v && v.versao; });
  if (versoes.length) {
    cred.cont.appendChild(el(doc, 'h2', null, [T('Histórico de versões')]));
    var ulv = el(doc, 'ul', { 'class': 'versoes' });
    versoes.forEach(function (v) { ulv.appendChild(el(doc, 'li', null, [T('Versão') + ' ' + v.versao + (v.data ? ' (' + dataExtensa(v.data) + ')' : '') + (v.descricao ? ': ' + TL(v.descricao.replace(/\.?\s*$/, '.')) : '')])); });
    cred.cont.appendChild(ulv);
  }
  var eq = cfg.equipe, linhasEq = [['Edição', eq.editor], ['Revisão', eq.revisao], ['Projeto gráfico', eq.projetoGrafico], ['Capa', eq.capa], ['Coordenação Editorial Digital', eq.diagramacao]].concat(o._traducao ? [['Tradução', o._traducao.tradutor], ['Revisão da tradução', o._traducao.revisor]] : []).filter(function (x) { return x[1]; });
  if (linhasEq.length) {
    cred.cont.appendChild(el(doc, 'h2', null, [T('Equipe editorial')]));
    var ul2 = el(doc, 'ul'); linhasEq.forEach(function (x) { ul2.appendChild(el(doc, 'li', null, [T(x[0]) + ': ' + x[1]])); }); cred.cont.appendChild(ul2);
  }
  var f = fichaCatalografica(o, livro), cip = cipOficial(o);
  if (o._traducao) cred.cont.appendChild(el(doc, 'p', { 'class': 'titulo-original' }, [T('Título original') + ': ', el(doc, 'i', null, [o._traducao.tituloOriginal])]));
  var ficha = el(doc, 'div', { 'class': 'ficha', role: 'region', 'aria-label': T('Ficha catalográfica') });
  if (cip) {
    var pc = function (c, t) { return el(doc, 'p', { 'class': c }, [t]); };
    ficha.setAttribute('class', 'ficha-cbl');
    ficha.appendChild(el(doc, 'p', { 'class': 'cip' }, linhas(doc, ['Dados Internacionais de Catalogação na Publicação (CIP)', '(Câmara Brasileira do Livro, SP, Brasil)'])));
    var qd = el(doc, 'div', { 'class': 'quadro' });
    qd.appendChild(pc('tit', cip.titulo)); qd.appendChild(pc('fmt', cip.formato));
    cip.notas.forEach(function (n) { qd.appendChild(pc('nota', n)); });
    qd.appendChild(pc('pistas', cip.assuntos.map(function (a, i) { return (i + 1) + '. ' + a; }).join(' ') + (cip.secundarias ? ' ' + cip.secundarias : '.')));
    qd.appendChild(el(doc, 'p', { 'class': 'num' }, [el(doc, 'span', { 'class': 'cdd' }, [(cip.classe === 'CDU' ? 'CDU-' + cip.cdu : 'CDD-' + cip.cdd)]), cip.numero + ' ']));
    ficha.appendChild(qd);
    ficha.appendChild(pc('cip', 'Índices para catálogo sistemático:')); ficha.appendChild(pc('ind', cip.indice));
    ficha.appendChild(pc('bib', cip.bibliotecaria + ' - Bibliotecária - ' + cip.crb));
  } else {
  ficha.appendChild(el(doc, 'p', { 'class': 'cip' }, [T('Dados Internacionais de Catalogação na Publicação (CIP)')]));
  var corpo = el(doc, 'div', { 'class': 'corpo' });
  if (f.cutter) corpo.appendChild(el(doc, 'span', { 'class': 'cutter' }, [f.cutter]));
  if (f.principal) corpo.appendChild(el(doc, 'p', null, [f.principal]));
  corpo.appendChild(el(doc, 'p', null, [f.titulo + (o.semTravessao === false ? ' – ' : ' ') + f.imprenta]));
  corpo.appendChild(el(doc, 'p', null, [f.desc]));
  if (f.isbn) corpo.appendChild(el(doc, 'p', null, [f.isbn]));
  if (f.pistas) corpo.appendChild(el(doc, 'p', null, [f.pistas]));
  var cl = [f.cdd ? 'CDD ' + f.cdd : '', f.cdu ? 'CDU ' + f.cdu : ''].filter(Boolean);
  if (cl.length) corpo.appendChild(el(doc, 'p', { 'class': 'cdd' }, linhas(doc, cl)));
  ficha.appendChild(corpo);
  }
  cred.cont.appendChild(ficha);
  if (cip) { /* a ficha da CBL já traz a bibliotecária e o CRB */ }
  else if (eq.bibliotecario && eq.crb) cred.cont.appendChild(el(doc, 'p', { 'class': 'ficha-autoria' }, ['Ficha catalográfica elaborada por ' + eq.bibliotecario + ', ' + eq.crb]));
  else if (o.emitirComPendencias && !o.ocultarResponsavelFicha) cred.cont.appendChild(el(doc, 'p', { 'class': 'ficha-autoria' }, ['Ficha catalográfica elaborada por: ' + (eq.bibliotecario ? eq.bibliotecario + ', com registro no CRB em desenvolvimento.' : 'em desenvolvimento (bibliotecário(a) responsável e registro no CRB).')]));
  var parceiros = logos.filter(function (l) { return !l.marcaEditora; });
  var semAut = parceiros.filter(function (l) { return !l.autorizado; });
  var comAut = parceiros.filter(function (l) { return l.autorizado && l.arquivoEpub; }).map(function (l) { return l.sigla; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
  if (comAut.length) cred.cont.appendChild(el(doc, 'p', { 'class': 'ficha-autoria' }, [T('Logomarcas institucionais reproduzidas com autorização: {l}.', { l: frase(comAut) })]));
  if (o.emitirComPendencias && semAut.length) cred.cont.appendChild(el(doc, 'p', { 'class': 'ficha-autoria' }, [T('Autorização de uso das marcas institucionais ({l}): em desenvolvimento.', { l: frase(semAut.map(function (l) { return l.sigla; }).filter(function (v, i, arr) { return arr.indexOf(v) === i; })) })]));
  var ed = cfg.editora;
  var contato = [ed.nome, ed.mantenedora, ed.endereco, (ed.cidade + ', ' + ed.uf), ed.email, ed.site].filter(Boolean);
  // contato da Editora: no colofão, junto da marca, quando houver marca; senão, no fim dos créditos
  if (!marcaCor) { cred.cont.appendChild(el(doc, 'h2', null, [T('Editora')])); contato.forEach(function (l) { cred.cont.appendChild(el(doc, 'p', null, [l])); }); }
  livro._contatoEditora = marcaCor ? contato : null;
  var imgsCred = marcaImgs(doc, logos, varMarca(om.creditos, LUM_PAGINA, 'pb'), 'cr-marca');
  if (imgsCred.length) { var pcm = el(doc, 'p', { 'class': 'cr-marca-p' }); imgsCred.forEach(function (n) { pcm.appendChild(n); }); cred.cont.appendChild(pcm); }
  extras.push(cred);
  livro.ficha = f;

  // listas (NBR 6029, elementos opcionais)
  var minimo = o.listas === 'sempre' ? 1 : o.listas === 'nunca' ? 1e9 : 3;
  function lista(id, et, titulo, itens) {
    var s = sec(id, et, '', titulo, 'lista');
    s.cont.appendChild(el(doc, 'h1', { 'class': 'titulo-centro' }, [titulo]));
    s.cont.appendChild(orn(doc, 'pontos', 'pontilhado'));
    var ol = el(doc, 'ol');
    itens.forEach(function (it) { ol.appendChild(el(doc, 'li', null, [el(doc, 'a', { href: '#', 'data-alvo': it.alvo }, [it.texto])])); });
    s.cont.appendChild(ol); return s;
  }
  livro.listasGeradas = [];
  if (livro.ilustracoes.length >= minimo) { var li = lista('lista-ilustracoes', 'loi', T('Lista de ilustrações'), livro.ilustracoes.map(function (x) { return { alvo: x.id, texto: x.rotulo + sepRot() + x.titulo }; })); livro.listasGeradas.push(li); }
  if (livro.tabelas.length >= minimo) { var lt = lista('lista-tabelas', 'lot', T('Lista de tabelas e quadros'), livro.tabelas.map(function (x) { return { alvo: x.id, texto: x.rotulo + sepRot() + x.titulo }; })); livro.listasGeradas.push(lt); }
  if (livro.siglas.length >= minimo) {
    var ls = sec('lista-siglas', '', '', T('Lista de abreviaturas e siglas'), 'lista');
    ls.cont.appendChild(el(doc, 'h1', { 'class': 'titulo-centro' }, [T('Lista de abreviaturas e siglas')]));
    var dl = el(doc, 'dl');
    livro.siglas.forEach(function (x) { dl.appendChild(el(doc, 'dt', null, [el(doc, 'strong', null, [x.sigla])])); dl.appendChild(el(doc, 'dd', null, [x.nome])); });
    ls.cont.appendChild(dl); livro.listasGeradas.push(ls);
  }

  // sumário (NBR 6027)
  var sum = sec('sumario', 'toc', 'doc-toc', T('Sumário'));
  livro.sumario = sum;

  // colofão e licenças
  var col = { tipo: 'colofao', def: { et: 'colophon', role: 'doc-colophon', parte: 'back' }, id: 'colofao', titulo: T('Colofão'), cont: el(doc, 'div', { 'class': 'colofao' }), subtitulos: [], gerada: true };
  var d = new Date();
  var imgsCol = marcaImgs(doc, logos, varMarca(om.colofao, LUM_PAGINA, 'pb'), 'c-marca');
  if (imgsCol.length) imgsCol.forEach(function (n) { col.cont.appendChild(n); });
  else col.cont.appendChild(orn(doc, 'espiral', 'emblema'));
  col.cont.appendChild(el(doc, 'p', null, [T('Este livro foi editado pela {ed}, selo editorial do {mant}, em {cid}, {uf}, em {mes}.', { ed: cfg.editora.nome, mant: cfg.editora.mantenedora, cid: cfg.editora.cidade, uf: cfg.editora.uf, mes: mesAnoT(d) })]));
  col.cont.appendChild(el(doc, 'p', null, [T('Composto em Literata e Cinzel, fontes de licença livre (SIL Open Font License 1.1).')]));
  col.cont.appendChild(el(doc, 'p', null, [T('Livro digital em EPUB 3, editado e revisado tecnicamente pela Coordenação Editorial Digital da Editora, conforme as normas da ABNT e as diretrizes de acessibilidade EPUB.')]));
  col.cont.appendChild(el(doc, 'p', { 'class': 'arte' }, [T('A espiral, o pontilhado e a barra do pote que ornamentam esta edição foram desenhados pela Editora a partir da linguagem gráfica da cerâmica Terena. São traços autorais, que não reproduzem os grafismos próprios de famílias e clãs, em respeito ao patrimônio cultural coletivo do povo Terena.')]));
  if (livro._contatoEditora) col.cont.appendChild(el(doc, 'p', { 'class': 'c-contato' }, linhas(doc, livro._contatoEditora)));
  col.cont.appendChild(el(doc, 'p', null, [el(doc, 'a', { href: 'licencas.xhtml' }, [T('Licenças das fontes tipográficas')])]));
  var lic = { tipo: 'licencas', def: { et: '', role: '', parte: 'back' }, id: 'licencas', titulo: T('Licenças das fontes'), cont: el(doc, 'div', { 'class': 'licencas' }), subtitulos: [], gerada: true, naoLinear: true };
  lic.cont.appendChild(el(doc, 'h1', { 'class': 'titulo-centro' }, [T('Licenças das fontes')]));
  var ofl = '';
  try { ofl = await (await fetch(BASE + 'fontes/OFL-Literata.txt')).text(); } catch (e) {}
  lic.cont.appendChild(el(doc, 'p', null, ['Literata, Copyright 2017 The Literata Project Authors (https://github.com/googlefonts/literata). Cinzel, Copyright 2020 The Cinzel Project Authors (https://github.com/NDISCOVER/Cinzel). ' + T('Ambas licenciadas sob a SIL Open Font License, versão 1.1, reproduzida a seguir.')]));
  if (ofl) lic.cont.appendChild(el(doc, 'pre', null, [ofl.replace(/^Copyright[^\n]*\n+/, '')]));
  var prog = null, PT_ = PROGRAMA_TXT[lingBase()];
  if (PT_ && (o.serie || '').trim()) {
    prog = sec('programa', '', '', PT_.t, 'programa-saberes');
    prog.cont.appendChild(orn(doc, 'faixa', 'faixa'));
    prog.cont.appendChild(el(doc, 'h1', { 'class': 'titulo-centro' }, [PT_.t]));
    prog.cont.appendChild(orn(doc, 'pontos', 'pontilhado'));
    PT_.p.forEach(function (tx, i) { prog.cont.appendChild(el(doc, 'p', { 'class': i === 0 ? 'abertura' : '' }, [tx])); });
    var linhaP = el(doc, 'div', { 'class': 'logos-programa' });
    ['ifms', 'icet'].forEach(function (id) {
      var l = logos.find(function (x) { return x.id === id && x.arquivoEpub; }); if (!l) return;
      var bg = /^#[0-9a-f]{3,8}$/i.test(l.fundo || '') ? l.fundo : '#ffffff';
      linhaP.appendChild(el(doc, 'span', { 'class': 'logo-tile ' + (id === 'ifms' ? 'ifms-dest' : 'icet-dest'), style: 'background-color:' + bg }, [el(doc, 'img', { src: '../' + l.arquivoEpub, alt: T('Logomarca: ') + l.nome + ' (' + l.sigla + ')' })]));
    });
    prog.cont.appendChild(linhaP);
  }
  return { capa: capa, falsa: falsa, rosto: rosto, creditos: cred, programa: prog, sumario: sum, colofao: col, licencas: lic };
}

/* ───────────────────────── 10. EMPACOTAMENTO EPUB 3 ───────────────────────── */
var XML = '<?xml version="1.0" encoding="UTF-8"?>\n';
function serial(no) { return new XMLSerializer().serializeToString(no).replace(/ xmlns="http:\/\/www\.w3\.org\/1999\/xhtml"/g, ''); }
function xhtml(titulo, corpoHtml, tipoBody) {
  return XML + '<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="' + LINGUA + '" lang="' + LINGUA + '">\n<head>\n<meta charset="UTF-8"/>\n<title>' + esc(titulo) + '</title>\n<link rel="stylesheet" type="text/css" href="../css/livro.css"/>\n</head>\n<body' + (tipoBody ? ' epub:type="' + tipoBody + '"' : '') + '>\n' + corpoHtml + '\n</body>\n</html>\n';
}
function limparControles(s) { return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, ''); }

function capitular(doc, cont) {
  var p = cont.firstElementChild, k = 0;
  while (p && k++ < 8 && (p.tagName !== 'P' || p.className || txt(p).length < 120)) p = p.nextElementSibling;
  if (!p || p.tagName !== 'P' || p.className) return;
  var t = p.firstChild; if (!t || t.nodeType !== 3) return;
  var m = /^(\s*[“"‘'«(]?\s*)([A-Za-zÀ-ÿ])/.exec(t.nodeValue); if (!m || txt(p).length < 120) return;
  t.nodeValue = t.nodeValue.slice(m[0].length);
  p.insertBefore(el(doc, 'span', { 'class': 'capitular' }, [m[1].trim() + m[2]]), t);
  p.className = 'abre-texto';
}
function montarSecaoHtml(livro, s) {
  var doc = livro.doc, d = s.def, cls = d.parte === 'front' ? 'pre' : d.parte === 'back' ? 'pos' : 'texto';
  var attrs = { id: s.id, 'class': cls + ' ' + s.tipo };
  if (d.et) attrs['epub:type'] = d.et;
  if (d.role && s.tipo !== 'sumario') attrs.role = d.role;
  var secEl = el(doc, s.tipo === 'sumario' ? 'nav' : 'section', attrs);
  if (s.tipo === 'sumario') { secEl.setAttribute('class', 'sumario'); secEl.setAttribute('role', 'doc-toc'); secEl.setAttribute('aria-labelledby', 't-sumario'); }
  if (s.gerada) {
    while (s.cont.firstChild) secEl.appendChild(s.cont.firstChild);
    if (s.tipo === 'creditos' || s.tipo === 'programa' || s.tipo === 'falsa-rosto' || s.tipo === 'rosto' || s.tipo === 'capa' || s.tipo === 'colofao') secEl.setAttribute('aria-label', s.titulo);
    if (s.cont.className) secEl.setAttribute('class', (secEl.getAttribute('class') || '') + ' ' + s.cont.className);
    return secEl;
  }
  if (d.semTitulo) { secEl.setAttribute('aria-label', s.titulo); secEl.appendChild(orn(doc, 'pontos-v', 'pontos-v')); }
  else if (s.tipo === 'parte') {
    secEl.appendChild(orn(doc, 'espiral', 'emblema'));
    if (s.rotulo) secEl.appendChild(el(doc, 'span', { 'class': 'rotulo-parte' }, [s.rotulo]));
    secEl.appendChild(el(doc, 'h1', { id: 't-' + s.id }, [s.titulo]));
    secEl.appendChild(orn(doc, 'faixa', 'faixa'));
  } else if (s.tipo === 'capitulo' || s.tipo === 'abertura') {
    var ab = el(doc, 'div', { 'class': 'abre-capitulo' });
    ab.appendChild(orn(doc, 'espiral', 'emblema'));
    if (s.rotulo) ab.appendChild(el(doc, 'span', { 'class': 'rotulo-cap' }, [s.rotulo]));
    var h1 = el(doc, 'h1', { id: 't-' + s.id });
    if (s.numero) h1.appendChild(el(doc, 'span', { 'class': 'indicativo' }, [s.numero]));
    h1.appendChild(doc.createTextNode(s.titulo));
    if (s.tipo === 'abertura' && !s.tituloOrig) secEl.setAttribute('aria-label', T('Abertura'));
    else ab.appendChild(h1);
    ab.appendChild(orn(doc, 'pontos', 'pontilhado'));
    secEl.appendChild(ab);
    if (s.autoria) secEl.appendChild(el(doc, 'p', { 'class': 'autoria-cap' }, [s.autoria]));
    capitular(doc, s.cont);
    var antesNotas = s.cont.querySelector(':scope > hr.notas-sep');
    var fim = el(doc, 'p', { 'class': 'finis' }, [orn(doc, 'espiral', '')]);
    if (antesNotas) s.cont.insertBefore(fim, antesNotas); else s.cont.appendChild(fim);
  } else {
    secEl.appendChild(el(doc, 'h1', { id: 't-' + s.id, 'class': 'titulo-centro' }, [s.titulo]));
    secEl.appendChild(orn(doc, 'pontos', 'pontilhado'));
  }
  if (s.cont.className) secEl.setAttribute('class', secEl.getAttribute('class') + ' ' + s.cont.className);
  while (s.cont.firstChild) secEl.appendChild(s.cont.firstChild);
  return secEl;
}

function preencherSumario(livro, ordem) {
  var doc = livro.doc, sum = livro.sumario;
  sum.cont.appendChild(el(doc, 'h1', { id: 't-sumario', 'class': 'titulo-centro' }, [T('Sumário')]));
  sum.cont.appendChild(orn(doc, 'pontos', 'pontilhado'));
  var ol = el(doc, 'ol'), olParte = null;
  ordem.forEach(function (s) {
    if (!s.def.sum || s.gerada) return;
    var li, a;
    if (s.tipo === 'parte') {
      li = el(doc, 'li', { 'class': 's-parte' }, [el(doc, 'a', { href: s.arquivo }, [(s.rotulo ? s.rotulo + sepRot() : '') + s.titulo])]);
      olParte = el(doc, 'ol'); li.appendChild(olParte); ol.appendChild(li); return;
    }
    var alvo = (olParte && (s.tipo === 'capitulo' || s.tipo === 'abertura')) ? olParte : ol;
    if (!(s.tipo === 'capitulo' || s.tipo === 'abertura')) olParte = null;
    a = el(doc, 'a', { href: s.arquivo });
    if (s.numero) a.appendChild(el(doc, 'span', { 'class': 's-num' }, [s.numero]));
    a.appendChild(doc.createTextNode((s.rotulo ? s.rotulo + sepRot() : '') + s.titulo));
    li = el(doc, 'li', { 'class': s.tipo === 'capitulo' ? 's-cap' : '' }, [a]);
    if (s.autoria) li.appendChild(el(doc, 'span', { 'class': 's-autoria' }, [s.autoria]));
    var maxN = livro.modo === 'abnt' ? 3 : 2;
    var subs = s.subtitulos.filter(function (x) { return x.nivel <= maxN; });
    if (subs.length && /^(capitulo|abertura|apendice|anexo)$/.test(s.tipo)) {
      var pilha = [{ nivel: 1, ol: el(doc, 'ol') }];
      li.appendChild(pilha[0].ol);
      subs.forEach(function (x) {
        while (pilha.length > 1 && pilha[pilha.length - 1].nivel >= x.nivel) pilha.pop();
        var topo = pilha[pilha.length - 1];
        var a2 = el(doc, 'a', { href: s.arquivo + '#' + x.id });
        if (x.ind) a2.appendChild(el(doc, 'span', { 'class': 's-num' }, [x.ind]));
        a2.appendChild(doc.createTextNode(x.texto));
        var li2 = el(doc, 'li', null, [a2]);
        topo.ol.appendChild(li2);
        var sub = el(doc, 'ol'); li2.appendChild(sub);
        pilha.push({ nivel: x.nivel, ol: sub });
      });
      li.querySelectorAll('ol').forEach(function (o_) { if (!o_.children.length) o_.remove(); });
    }
    alvo.appendChild(li);
  });
  sum.cont.appendChild(ol);
}

function navXhtml(livro, ordem, landmarks) {
  function itens(lista) {
    return '<ol>\n' + lista.map(function (s) {
      var sub = '';
      if (s.subtitulos.length && /^(capitulo|abertura|apendice|anexo)$/.test(s.tipo)) {
        var nivel2 = s.subtitulos.filter(function (x) { return x.nivel === 2; });
        if (nivel2.length) sub = '<ol>' + nivel2.map(function (x) { return '<li><a href="text/' + s.arquivo + '#' + x.id + '">' + esc((x.ind ? x.ind + ' ' : '') + x.texto) + '</a></li>'; }).join('') + '</ol>';
      }
      return '<li><a href="text/' + s.arquivo + '">' + esc(rotuloNav(s)) + '</a>' + sub + '</li>';
    }).join('\n') + '\n</ol>';
  }
  var visiveis = ordem.filter(function (s) { return !s.naoLinear && s.tipo !== 'capa'; });
  var corpo = '<nav epub:type="toc" id="toc" role="doc-toc"><h1>' + T('Sumário') + '</h1>\n' + itens(visiveis) + '</nav>\n';
  corpo += '<nav epub:type="landmarks" id="landmarks" hidden=""><h2>' + T('Pontos de referência') + '</h2><ol>' + landmarks.map(function (l) { return '<li><a epub:type="' + l[0] + '" href="text/' + l[1] + '">' + esc(l[2]) + '</a></li>'; }).join('') + '</ol></nav>';
  return XML + '<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="' + LINGUA + '" lang="' + LINGUA + '">\n<head><meta charset="UTF-8"/><title>' + T('Sumário') + '</title><link rel="stylesheet" type="text/css" href="css/livro.css"/></head>\n<body>\n' + corpo + '\n</body>\n</html>\n';
}
function linhas(doc, nomes) { var out = []; nomes.forEach(function (n, i) { if (i) out.push(el(doc, 'br')); out.push(n); }); return out; }
function rotuloNav(s) { return (s.numero ? s.numero + ' ' : '') + (s.rotulo ? s.rotulo + sepRot() : '') + s.titulo; }
function ncx(livro, ordem, idPub, titulo) {
  var k = 0;
  var pontos = ordem.filter(function (s) { return !s.naoLinear; }).map(function (s) { k++; return '<navPoint id="np' + k + '" playOrder="' + k + '"><navLabel><text>' + esc(rotuloNav(s)) + '</text></navLabel><content src="text/' + s.arquivo + '"/></navPoint>'; }).join('\n');
  return XML + '<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1" xml:lang="' + LINGUA + '">\n<head><meta name="dtb:uid" content="' + esc(idPub) + '"/><meta name="dtb:depth" content="1"/><meta name="dtb:totalPageCount" content="0"/><meta name="dtb:maxPageNumber" content="0"/></head>\n<docTitle><text>' + esc(titulo) + '</text></docTitle>\n<navMap>\n' + pontos + '\n</navMap>\n</ncx>\n';
}

async function empacotar(livro, o, logos, editoriais, opcoes) {
  var A = livro.A, doc = livro.doc;
  o = Object.assign({}, o, { titulo: (o.titulo || '').trim() || T('Sem título') });
  var zip = new window.JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file('META-INF/container.xml', XML + '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>\n');
  zip.file('META-INF/com.apple.ibooks.display-options.xml', XML + '<display_options><platform name="*"><option name="specified-fonts">true</option></platform></display_options>\n');

  var manifesto = [], arquivos = {};
  function add(caminho, dados, mime, id, props) { zip.file('OEBPS/' + caminho, dados); manifesto.push({ id: id, href: caminho, mime: mime, props: props }); arquivos[caminho] = true; }

  // CSS e fontes
  var css = await (await fetch(BASE + 'livro.css?v=' + VERSAO + '-20261220')).text();
  add('css/livro.css', css, 'text/css', 'css');
  for (var i = 0; i < FONTES_EPUB.length; i++) {
    var fb = new Uint8Array(await (await fetch(BASE + 'fontes/' + FONTES_EPUB[i])).arrayBuffer());
    add('fontes/' + FONTES_EPUB[i], fb, 'application/font-woff', 'font-' + i);
  }
  for (var oi = 0; oi < ORNAMENTOS.length; oi++) add('img/' + ORNAMENTOS[oi], await (await fetch(BASE + ORNAMENTOS[oi] + '?v=' + Date.now())).text(), 'image/svg+xml', 'orn-' + ORNAMENTOS[oi].replace(/\.svg$/, ''));

  // capa
  var capaBytes;
  var fonteCapa = o.capaPropria || (!o.capaGerada && livro.meta.capa) || '';
  if (fonteCapa) { var dc = dataUrlParaBytes(fonteCapa); var nz = dc && await normalizarImagem(dc.bytes, dc.mime); if (nz) { var bm = await decodificarImagem(nz.bytes, nz.mime); nz = await canvasPara(await aparar(bm), 2560, 'image/jpeg', 0.9); } capaBytes = nz ? nz.bytes : null; }
  if (capaBytes && fonteCapa) { var omA = marcaCfgObra(); if (omA.capaAutores) { try { capaBytes = await carimbarMarca(capaBytes, logos, omA.capaAutores, omA.capaPosicao); A.corr('Marca da Editora aplicada na capa enviada pelos autores'); } catch (e) { A.add('aviso', 'Capa', 'Não foi possível aplicar a marca da Editora na capa: ' + e.message, {}); } } }
  if (!capaBytes) capaBytes = await gerarCapa(o, logos);
  livro.capaBytes = capaBytes;
  add('img/capa.jpg', capaBytes, 'image/jpeg', 'img-capa', 'cover-image');

  // logomarcas
  logos.forEach(function (l) {
    if (!l.dados || !l.arquivoEpub) return;
    add(l.arquivoEpub, l.dados.bytes, l.dados.mime === 'image/png' || l.dados.mime === 'image/svg+xml' ? l.dados.mime : 'image/jpeg', 'logo-' + l.id);
  });
  // ilustrações
  livro.imagens.forEach(function (im) { add(im.arquivo, im.bytes, im.mime, im.id); });

  // ordem de leitura
  var ed = editoriais;
  var pre = livro.secoes.filter(function (s) { return s.def.parte === 'front' && !/^(apresentacao|prefacio)$/.test(s.tipo); });
  var aprPref = livro.secoes.filter(function (s) { return /^(apresentacao|prefacio)$/.test(s.tipo); });
  var corpo = livro.secoes.filter(function (s) { return s.def.parte === 'body'; });
  var pos = livro.secoes.filter(function (s) { return s.def.parte === 'back'; });
  var indiceSec = null;
  var ordem = [ed.capa, ed.falsa, ed.rosto, ed.creditos].concat(ed.programa ? [ed.programa] : [], pre, livro.listasGeradas || [], [ed.sumario], ed.notaTraducao ? [ed.notaTraducao] : [], aprPref, corpo, pos);
  // nomes de arquivo
  var nCap = 0;
  ordem.forEach(function (s) { s.arquivo = (s.tipo === 'capitulo' || s.tipo === 'abertura') ? 'cap-' + pad(++nCap) + '.xhtml' : (s.gerada ? s.id : s.id.replace(/[^a-z0-9\-]/gi, '')) + '.xhtml'; });

  // índice remissivo
  if (opcoes.indice) {
    var termos = String(o.termosIndice || '').split(/\n|;/).concat(livro.termosIndice || []).map(function (t) { return t.trim(); }).filter(Boolean);
    if (termos.length) {
      var entradas = gerarIndice(livro, termos);
      if (entradas.length) {
        indiceSec = { tipo: 'indice', def: { et: 'index', role: 'doc-index', parte: 'back', sum: true }, id: 'indice', titulo: T('Índice remissivo'), cont: el(doc, 'div', { 'class': 'indice-remissivo' }), subtitulos: [], arquivo: 'indice.xhtml' };
        var letraAt = '', ul = null;
        entradas.forEach(function (e) {
          var L = N(e.termo)[0] || '#';
          if (L !== letraAt) { letraAt = L; indiceSec.cont.appendChild(el(doc, 'h2', null, [L])); ul = el(doc, 'ul'); indiceSec.cont.appendChild(ul); }
          var li = el(doc, 'li', null, [e.termo + ': ']);
          e.locais.forEach(function (lc, j) {
            if (j) li.appendChild(doc.createTextNode(', '));
            var lab = lc.secao.numero ? T('cap.') + ' ' + lc.secao.numero : (lc.secao.rotulo ? lc.secao.rotulo.replace(T('Capítulo'), T('cap.')) : lc.secao.titulo.length > 28 ? lc.secao.titulo.slice(0, 26) + '…' : lc.secao.titulo);
            li.appendChild(el(doc, 'a', { href: lc.secao.arquivo + '#' + lc.id }, [lab]));
          });
          ul.appendChild(li);
        });
        ordem.push(indiceSec);
        A.corr('Índice remissivo com links gerado (NBR 6034)', entradas.length);
      }
    } else A.add('info', 'Índice', 'Índice remissivo não gerado: nenhum termo informado.', { norma: 'NBR 6034', sug: 'Informe os termos na aba “Dados da obra” ou ative o serviço para sugestão automática.' });
  }
  var sobre = ordem.filter(function (s) { return s.tipo === 'sobre'; });
  ordem = ordem.filter(function (s) { return s.tipo !== 'sobre'; }).concat(sobre, [ed.colofao, ed.licencas]);
  ed.colofao.arquivo = 'colofao.xhtml'; ed.licencas.arquivo = 'licencas.xhtml';
  // remissões de listas e índice usam o nome do arquivo da seção
  var alvos = {};
  livro.ilustracoes.concat(livro.tabelas).forEach(function (x) { alvos[x.id] = x.secao.arquivo + '#' + x.id; });
  var porId = {}; livro.secoes.forEach(function (s) { porId[s.id] = s; });
  livro.secoes.forEach(function (s) { s.cont.querySelectorAll('a[data-nota]').forEach(function (a) { var d = porId[a.getAttribute('data-nota')]; if (d && d !== s && d.arquivo) a.setAttribute('href', d.arquivo + a.getAttribute('href')); a.removeAttribute('data-nota'); }); });
  (livro.listasGeradas || []).forEach(function (ls) { ls.cont.querySelectorAll('a[data-alvo]').forEach(function (a) { a.setAttribute('href', alvos[a.getAttribute('data-alvo')] || '#'); a.removeAttribute('data-alvo'); }); });
  preencherSumario(livro, ordem);

  // gera cada XHTML
  var paginas = [], ids = {}, links = [];
  ordem.forEach(function (s, k) {
    var secEl = montarSecaoHtml(livro, s);
    // identificador de bloco (data-b): permite medir no PDF em que página cada bloco começa e, depois,
    // marcar no EPUB a paginação equivalente (paginarEpub); é retirado do EPUB final nessa etapa
    if (!s.naoLinear) [secEl].concat(Array.prototype.slice.call(secEl.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,dt,figure,div.tabela'))).forEach(function (e) { e.setAttribute('data-b', 'b' + (livro._nb = (livro._nb || 0) + 1)); });
    var html = limparControles(serial(secEl));
    var tipoBody = s.def.parte === 'front' ? 'frontmatter' : s.def.parte === 'back' ? 'backmatter' : 'bodymatter';
    var arq = xhtml(s.tipo === 'capa' ? o.titulo : s.titulo, html, tipoBody);
    paginas.push({ s: s, arq: arq });
    var dd = new DOMParser().parseFromString(arq, 'application/xhtml+xml');
    if (dd.getElementsByTagName('parsererror').length) A.add('bloqueante', 'Técnico', 'XHTML malformado em ' + s.arquivo + ': ' + txt(dd.getElementsByTagName('parsererror')[0]).slice(0, 160), { onde: s.titulo });
    ids[s.arquivo] = {};
    Array.prototype.forEach.call(dd.querySelectorAll('[id]'), function (e) { if (ids[s.arquivo][e.id]) A.add('bloqueante', 'Técnico', 'Identificador duplicado “' + e.id + '” em ' + s.arquivo, { onde: s.titulo }); ids[s.arquivo][e.id] = 1; });
    Array.prototype.forEach.call(dd.querySelectorAll('a[href]'), function (a) { links.push({ de: s.arquivo, href: a.getAttribute('href') }); });
    Array.prototype.forEach.call(dd.querySelectorAll('img'), function (im) { var src = (im.getAttribute('src') || '').replace(/^\.\.\//, ''); if (!arquivos[src]) A.add('bloqueante', 'Técnico', 'Imagem referenciada e não empacotada: ' + src, { onde: s.titulo }); });
    add('text/' + s.arquivo, arq, 'application/xhtml+xml', 'x-' + s.arquivo.replace(/\.xhtml$/, '').replace(/[^a-z0-9\-]/gi, ''), dd.querySelector('svg') ? 'svg' : null);
  });
  var quebrados = 0;
  links.forEach(function (l) {
    if (/^(https?:|mailto:|tel:)/i.test(l.href)) return;
    var p = l.href.split('#'), arq = p[0] || l.de, frag = p[1];
    if (!ids[arq]) { quebrados++; return; }
    if (frag && !ids[arq][frag]) quebrados++;
  });
  if (quebrados) A.add('bloqueante', 'Técnico', quebrados + ' link(s) interno(s) quebrado(s).', {});
  livro.ordem = ordem; livro.paginas = paginas;

  // nav, ncx, opf
  var landmarks = [['cover', ed.capa.arquivo, T('Capa')], ['titlepage', ed.rosto.arquivo, T('Folha de rosto')], ['toc', ed.sumario.arquivo, T('Sumário')]];
  var primeiro = ordem.find(function (s) { return s.def.parte === 'body'; }); if (primeiro) landmarks.push(['bodymatter', primeiro.arquivo, T('Início do texto')]);
  var bib = ordem.find(function (s) { return s.tipo === 'referencias'; }); if (bib) landmarks.push(['bibliography', bib.arquivo, T('Referências')]);
  if (indiceSec) landmarks.push(['index', indiceSec.arquivo, T('Índice remissivo')]);
  var idPub = isbnValido(o.isbn) ? 'urn:isbn:' + isbnLimpo(o.isbn) : 'urn:uuid:' + (livro.uuid || (livro.uuid = uuid()));
  add('nav.xhtml', navXhtml(livro, ordem, landmarks), 'application/xhtml+xml', 'nav', 'nav');
  add('toc.ncx', ncx(livro, ordem, idPub, o.titulo), 'application/x-dtbncx+xml', 'ncx');

  var aut = pessoas(o.autores), org = pessoas(o.organizadores), edt = pessoas(o.editores);
  var md = ['<dc:identifier id="pub-id">' + esc(idPub) + '</dc:identifier>',
    '<dc:title id="titulo">' + esc(o.titulo) + '</dc:title>', '<meta refines="#titulo" property="title-type">main</meta>'];
  if (doiObra(o)) md.splice(1, 0, '<dc:identifier id="doi">doi:' + esc(doiObra(o)) + '</dc:identifier>', '<meta refines="#doi" property="identifier-type" scheme="onix:codelist5">06</meta>');
  if (o.subtitulo) md.push('<dc:title id="subtitulo">' + esc(o.subtitulo) + '</dc:title>', '<meta refines="#subtitulo" property="title-type">subtitle</meta>');
  aut.forEach(function (p, i) { md.push('<dc:creator id="aut' + i + '">' + esc(p.nome) + '</dc:creator>', '<meta refines="#aut' + i + '" property="role" scheme="marc:relators">aut</meta>', '<meta refines="#aut' + i + '" property="file-as">' + esc(nomeFicha(p.nome)) + '</meta>'); });
  org.forEach(function (p, i) { md.push('<dc:creator id="org' + i + '">' + esc(p.nome) + '</dc:creator>', '<meta refines="#org' + i + '" property="role" scheme="marc:relators">edt</meta>', '<meta refines="#org' + i + '" property="file-as">' + esc(nomeFicha(p.nome)) + '</meta>'); });
  edt.forEach(function (p, i) { md.push('<dc:contributor id="edt' + i + '">' + esc(p.nome) + '</dc:contributor>', '<meta refines="#edt' + i + '" property="role" scheme="marc:relators">edt</meta>', '<meta refines="#edt' + i + '" property="file-as">' + esc(nomeFicha(p.nome)) + '</meta>'); });
  md.push('<dc:language>' + LINGUA + '</dc:language>'); (livro.linguas || []).forEach(function (l) { if (l !== LINGUA) md.push('<dc:language>' + l + '</dc:language>'); }); md.push('<dc:publisher>' + esc(cfg.editora.nome) + '</dc:publisher>', '<dc:date>' + esc(/^\d{4}$/.test(o.ano) ? o.ano : String(new Date().getFullYear())) + '</dc:date>');
  String(o.palavrasChave || '').split(/;|\n/).map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (k) { md.push('<dc:subject>' + esc(k) + '</dc:subject>'); });
  if (o.sinopse) md.push('<dc:description>' + esc(o.sinopse) + '</dc:description>');
  md.push('<dc:rights>' + esc(livro.direitos) + '</dc:rights>');
  if (isbnValido(o.isbnImpresso)) md.push('<dc:source>urn:isbn:' + isbnLimpo(o.isbnImpresso) + '</dc:source>');
  if (o._traducao) {
    if (isbnValido(o._traducao.isbnOriginal)) md.push('<dc:source>urn:isbn:' + isbnLimpo(o._traducao.isbnOriginal) + '</dc:source>');
    if (o._traducao.tradutorInformado) md.push('<dc:contributor id="trl0">' + esc(o._traducao.tradutorInformado) + '</dc:contributor>', '<meta refines="#trl0" property="role" scheme="marc:relators">trl</meta>');
  }
  md.push('<meta property="dcterms:modified">' + new Date().toISOString().replace(/\.\d+Z$/, 'Z') + '</meta>');
  if (o.serie) md.push('<meta property="belongs-to-collection" id="serie">' + esc(o.serie) + '</meta>', '<meta refines="#serie" property="collection-type">series</meta>');
  if (o.serie && /^\d+$/.test(String(o.serieVolume || '').trim())) md.push('<meta refines="#serie" property="group-position">' + String(o.serieVolume).trim() + '</meta>');
  if (o.serie && issnValido(o.serieIssn)) md.push('<meta refines="#serie" property="dcterms:identifier">urn:issn:' + o.serieIssn.trim() + '</meta>');
  md.push('<meta name="cover" content="img-capa"/>');
  // acessibilidade (metadados schema.org)
  md.push('<meta property="schema:accessMode">textual</meta>', '<meta property="schema:accessMode">visual</meta>');
  var a11yGrave = A.itens.some(function (x) { return x.cat === 'Acessibilidade' && (x.sev === 'grave' || x.sev === 'bloqueante'); });
  md.push('<meta property="schema:accessModeSufficient">textual' + (a11yGrave ? ',visual' : '') + '</meta>');
  ['tableOfContents', 'readingOrder', 'structuralNavigation', 'displayTransformability'].concat(a11yGrave ? [] : ['alternativeText']).concat(indiceSec ? ['index'] : []).forEach(function (f) { md.push('<meta property="schema:accessibilityFeature">' + f + '</meta>'); });
  md.push('<meta property="schema:accessibilityHazard">none</meta>');
  md.push('<meta property="schema:accessibilitySummary">' + esc(T('Livro digital refluível com sumário navegável, ordem de leitura lógica, títulos estruturados, notas interativas{alt} e texto ajustável pelo leitor. Produzido pela {ed}.', { alt: a11yGrave ? '' : T(', textos alternativos nas imagens'), ed: cfg.editora.nome })) + '</meta>');
  if (!a11yGrave && !A.itens.some(function (x) { return x.cat === 'Técnico' && x.sev === 'bloqueante'; })) md.push('<meta property="dcterms:conformsTo">EPUB Accessibility 1.1 - WCAG 2.1 Level AA</meta>', '<meta property="a11y:certifiedBy">' + esc(cfg.editora.nome) + '</meta>');
  var man = manifesto.map(function (m) { return '<item id="' + m.id + '" href="' + esc(m.href) + '" media-type="' + m.mime + '"' + (m.props ? ' properties="' + m.props + '"' : '') + '/>'; }).join('\n    ');
  var spine = ordem.map(function (s) { return '<itemref idref="x-' + s.arquivo.replace(/\.xhtml$/, '').replace(/[^a-z0-9\-]/gi, '') + '"' + (s.naoLinear ? ' linear="no"' : '') + '/>'; }).join('\n    ');
  var opf = XML + '<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id" xml:lang="' + LINGUA + '" dir="ltr">\n  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">\n    ' + md.join('\n    ') + '\n  </metadata>\n  <manifest>\n    ' + man + '\n  </manifest>\n  <spine toc="ncx">\n    ' + spine + '\n  </spine>\n</package>\n';
  zip.file('OEBPS/content.opf', opf);
  var blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip', compression: 'DEFLATE', compressionOptions: { level: 9 } });
  livro.css = css;
  return blob;
}

/* Paginação equivalente no EPUB (EPUB 3 page-list; EPUB Accessibility 1.1): recebe {bloco: página} medido
   no PDF da obra, insere marcadores doc-pagebreak no início do primeiro bloco de cada página, gera a lista
   de páginas no nav e declara pageBreakMarkers/pageNavigation nos metadados. O leitor passa a poder ir à
   página N e citar por página, com a mesma numeração do PDF. */
async function paginarEpub(blob, pag, fonte, ancoras) {
  var zip = await window.JSZip.loadAsync(blob), prim = {}, porB = {}, lista = [], EPUB_NS = 'http://www.idpf.org/2007/ops';
  Object.keys(pag).forEach(function (b) { var n = pag[b]; if (!prim[n] || +b.slice(1) < +prim[n].slice(1)) prim[n] = b; });
  Object.keys(prim).forEach(function (n) { porB[prim[n]] = +n; });
  // páginas que começam no meio de um bloco (parágrafo longo): marcador antes da primeira palavra da página
  var anc = {}; (ancoras || []).forEach(function (a) { if (!prim[a.n]) (anc[a.b] = anc[a.b] || []).push(a); });
  function marca(d, n) { var sp = d.createElementNS(XHTML_NS, 'span'); sp.setAttributeNS(EPUB_NS, 'epub:type', 'pagebreak'); sp.setAttribute('role', 'doc-pagebreak'); sp.setAttribute('id', 'pg-' + n); sp.setAttribute('aria-label', String(n)); return sp; }
  var arqs = Object.keys(zip.files).filter(function (f) { return /^OEBPS\/text\/[^\/]+\.xhtml$/.test(f); });
  for (var i = 0; i < arqs.length; i++) {
    var f = arqs[i], src = await zip.file(f).async('string'), d = new DOMParser().parseFromString(src, 'application/xhtml+xml');
    Array.prototype.forEach.call(d.querySelectorAll('[data-b]'), function (e) {
      var b = e.getAttribute('data-b'); e.removeAttribute('data-b');
      (anc[b] || []).forEach(function (a) {
        var tw = d.createTreeWalker(e, 4), t, feito = false;
        while (!feito && (t = tw.nextNode())) {
          var i = t.nodeValue.replace(/\u00a0/g, ' ').indexOf(a.texto);
          if (i < 0) continue;
          var resto = t.splitText(i); t.parentNode.insertBefore(marca(d, a.n), resto); feito = true;
          lista.push({ n: a.n, href: 'text/' + f.split('/').pop() + '#pg-' + a.n });
        }
      });
      if (!porB[b]) return;
      var n = porB[b];
      e.insertBefore(marca(d, n), e.firstChild);
      lista.push({ n: n, href: 'text/' + f.split('/').pop() + '#pg-' + n });
    });
    zip.file(f, XML + new XMLSerializer().serializeToString(d).replace(/^<\?xml[^>]*>\s*/, ''));
  }
  lista.sort(function (a, b) { return a.n - b.n; });
  var nav = await zip.file('OEBPS/nav.xhtml').async('string');
  nav = nav.replace('</body>', '<nav epub:type="page-list" id="page-list" hidden=""><h2>Lista de páginas</h2><ol>' + lista.map(function (x) { return '<li><a href="' + x.href + '">' + x.n + '</a></li>'; }).join('') + '</ol></nav>\n</body>');
  zip.file('OEBPS/nav.xhtml', nav);
  var opf = await zip.file('OEBPS/content.opf').async('string');
  opf = opf.replace('</metadata>', '<meta property="schema:accessibilityFeature">pageBreakMarkers</meta>\n    <meta property="schema:accessibilityFeature">pageNavigation</meta>\n  </metadata>')
    .replace(/(<meta property="schema:accessibilitySummary">[^<]*?)\.?<\/meta>/, function (m, a) { return a + '. Paginação equivalente: ' + esc(fonte || 'edição em PDF desta obra') + '.</meta>'; });
  zip.file('OEBPS/content.opf', opf);
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  return { blob: await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip', compression: 'DEFLATE', compressionOptions: { level: 9 } }), paginas: lista.length };
}

/* ───────────────────────── 11. AUDITORIA EDITORIAL ───────────────────────── */
function auditarObra(o, A, logos) {
  if (!o.titulo) A.add('bloqueante', 'Metadados', 'Título da obra não informado.', { sug: 'Preencha na aba “Dados da obra”.' });
  var aut = pessoas(o.autores), org = pessoas(o.organizadores), edt = pessoas(o.editores);
  if (!aut.length && !org.length && !edt.length) A.add('bloqueante', 'Metadados', 'Nenhum autor ou organizador informado.', { sug: 'Informe um por linha: Nome completo; Povo (se indígena).' });
  if (cfg.regras.exigeAutorIndigena && (aut.length || org.length) && !aut.concat(org).some(function (p) { return p.indigena; }))
    A.add('bloqueante', 'Selo', 'Política do selo: nenhum autor ou organizador indígena declarado. Autores não indígenas só podem publicar se ao menos um dos autores for indígena.', { norma: 'Política editorial da Editora Cacique Enir Terena', sug: 'Indique o povo do(s) autor(es) indígena(s) após ponto e vírgula, por exemplo: Maria Terena; Terena.' });
  if (!o.isbn && o.preparacaoSemIsbn) A.add('info', 'ISBN', 'Versão de preparação, sem ISBN: a ficha catalográfica indica “ISBN em registro”. Esta versão instrui o pedido do ISBN e não deve circular como edição publicada.', { norma: 'Lei 10.753/2003 (Política Nacional do Livro), art. 6º', sug: 'Ao receber o ISBN, informe-o em “Dados da obra”, desmarque a versão de preparação e regere para o lançamento.' });
  else if (!o.isbn) A.add('bloqueante', 'ISBN', 'ISBN do livro digital não informado.', { norma: 'Lei 10.753/2003 (Política Nacional do Livro), art. 6º', sug: 'Solicite o ISBN do e-book à Câmara Brasileira do Livro (agência brasileira do ISBN). O e-book precisa de ISBN próprio, diferente do impresso.' });
  else if (!isbnValido(o.isbn)) A.add('bloqueante', 'ISBN', 'ISBN inválido (dígito verificador não confere): ' + o.isbn, { norma: 'ISO 2108', sug: 'Confira o número junto à agência do ISBN.' });
  else {
    if (!/^97[89](65|85)/.test(isbnLimpo(o.isbn))) A.add('aviso', 'ISBN', 'ISBN sem prefixo de grupo brasileiro (978-65 ou 978-85).', { norma: 'ISO 2108' });
    if (o.isbnHtml && !isbnValido(o.isbnHtml)) A.add('grave', 'ISBN', 'ISBN da versão HTML inválido (dígito verificador).', { norma: 'ISO 2108' });
    if (o.isbnHtml && isbnLimpo(o.isbnHtml) === isbnLimpo(o.isbn)) A.add('bloqueante', 'ISBN', 'O ISBN da versão HTML é igual ao do EPUB. Cada formato exige ISBN próprio.', { norma: 'ISO 2108' });
    if (o.isbnImpresso && isbnLimpo(o.isbnImpresso) === isbnLimpo(o.isbn)) A.add('bloqueante', 'ISBN', 'O ISBN do e-book é igual ao do livro impresso. Cada formato exige ISBN próprio.', { norma: 'ISO 2108' });
  }
  var dec = !!o.emitirComPendencias;
  if (!cfg.conselho.length && cfg.editora.conselhoAto) A.add('info', 'Conselho', 'Conselho Editorial indicado pelo ato de constituição (' + cfg.editora.conselhoAto + '), sem a relação nominal dos membros.', { sug: 'Para publicar os nomes, cadastre-os na aba “Editora e conselho”.' });
  else if (!cfg.conselho.length && dec) A.add('info', 'Conselho', 'Conselho editorial declarado como “em desenvolvimento” no verso da folha de rosto (emissão com pendências declaradas).', { sug: 'Ao definir o conselho, cadastre-o na aba “Editora e conselho” e emita nova versão.' });
  else if (!cfg.conselho.length) A.add('bloqueante', 'Conselho', 'Conselho editorial não cadastrado. O selo exige a relação do conselho no verso da folha de rosto.', { norma: 'Política editorial da Editora', sug: 'Cadastre os membros na aba “Editora e conselho”.' });
  var cipA = cipOficial(o);
  if (cipA) A.add('info', 'Ficha', 'Ficha catalográfica oficial da Câmara Brasileira do Livro, nº ' + cipA.numero + ', ' + (cipA.classe === 'CDU' ? 'CDU ' + cipA.cdu : 'CDD ' + cipA.cdd) + ', ' + cipA.bibliotecaria + ', ' + cipA.crb + '. O texto da CBL é reproduzido sem alteração.', { norma: 'Lei 4.084/1962; Lei 10.753/2003, art. 6º' });
  else if ((!cfg.equipe.bibliotecario || !cfg.equipe.crb) && o.ocultarResponsavelFicha) A.add('info', 'Ficha', 'Responsável pela ficha catalográfica omitido nesta versão por decisão do editor.', { norma: 'Lei 4.084/1962; Lei 10.753/2003, art. 6º' });
  else if ((!cfg.equipe.bibliotecario || !cfg.equipe.crb) && dec) A.add('info', 'Ficha', 'Responsável pela ficha catalográfica declarado como “em desenvolvimento” (emissão com pendências declaradas).', { norma: 'Lei 4.084/1962; Lei 10.753/2003, art. 6º' });
  else if (!cfg.equipe.bibliotecario || !cfg.equipe.crb) A.add('grave', 'Ficha', 'Ficha catalográfica sem bibliotecário(a) responsável e registro no CRB.', { norma: 'Lei 4.084/1962 (profissão de bibliotecário); Lei 10.753/2003, art. 6º', sug: 'A ficha (CIP) deve ser elaborada e assinada por bibliotecário(a) com registro no CRB.' });
  if (!o.cdd && !o.cdu) A.add('grave', 'Ficha', 'Classificação (CDD ou CDU) não informada na ficha catalográfica.', { sug: 'O(a) bibliotecário(a) define a classificação.' });
  if (!String(o.assuntos || '').trim()) A.add('grave', 'Ficha', 'Assuntos (cabeçalhos de assunto) não informados na ficha catalográfica.', { sug: 'Cabeçalhos definidos pelo(a) bibliotecário(a), com vocabulário controlado.' });
  if (aut.length > 3 && !cipA) A.add('info', 'Ficha', 'Obra com ' + aut.length + ' autores: pela AACR2, a entrada principal da ficha é pelo título, com os autores em entradas secundárias. Confirme com o(a) bibliotecário(a).', {});
  if (!o.cutter && !cipA) A.add('aviso', 'Ficha', 'Notação de autor (Cutter-Sanborn ou PHA) não informada.', {});
  if (!o.sinopse) A.add('aviso', 'Metadados', 'Sinopse não informada (usada pelas lojas e bibliotecas digitais).', {});
  if (!o.palavrasChave) A.add('aviso', 'Metadados', 'Palavras-chave não informadas.', {});
  if (!/^\d{4}$/.test(o.ano || '')) A.add('grave', 'Metadados', 'Ano de publicação inválido.', {});
  logos.forEach(function (l) {
    if (!l.dados && o.emitirComPendencias) A.add('grave', 'Marcas', 'Logomarca oficial de ' + l.sigla + ' não carregada: a régua de marcas mostra a sigla no lugar.', { sug: 'Envie o arquivo oficial na aba “Logomarcas” e emita nova versão.' });
    else if (!l.dados) A.add('bloqueante', 'Marcas', 'Logomarca oficial de ' + l.sigla + ' não carregada.', { sug: 'Envie o arquivo oficial (PNG ou JPG, ao menos 600 px) na aba “Logomarcas”, obtido no manual de identidade visual da instituição.' });
    else if (!l.autorizado && dec) A.add('info', 'Marcas', 'Autorização de uso da marca ' + l.sigla + ' declarada como “em desenvolvimento” nos créditos.', { norma: 'Lei 9.279/1996' });
    else if (!l.autorizado) A.add('grave', 'Marcas', 'Uso da marca ' + l.sigla + ' sem autorização registrada.', { norma: 'Lei 9.279/1996 (propriedade industrial) e manuais de identidade visual', sug: 'Obtenha autorização formal da instituição e marque “uso autorizado” na aba “Logomarcas”.' });
  });
}
function acoesPadrao(A) {
  A.itens.forEach(function (i) {
    if (i.acao) return;
    var m = i.msg;
    if (i.cat === 'Conselho' || (i.cat === 'Ficha' && /bibliotec/i.test(m))) i.acao = { tipo: 'aba', aba: 'ed', rotulo: 'Abrir “Editora e conselho”' };
    else if (i.cat === 'Marcas') i.acao = { tipo: 'aba', aba: 'lg', rotulo: 'Abrir “Logomarcas”' };
    else if (i.cat === 'ISBN') i.acao = { tipo: 'campo', campo: 'isbn' };
    else if (i.cat === 'Ficha' && /CDD|CDU/.test(m)) i.acao = { tipo: 'campo', campo: 'cdd' };
    else if (i.cat === 'Ficha' && /Assuntos/.test(m)) i.acao = { tipo: 'campo', campo: 'assuntos' };
    else if (i.cat === 'Ficha' && /Cutter/.test(m)) i.acao = { tipo: 'campo', campo: 'cutter' };
    else if (i.cat === 'Metadados' && /Sinopse/.test(m)) i.acao = { tipo: 'campo', campo: 'sinopse' };
    else if (i.cat === 'Metadados' && /Palavras/.test(m)) i.acao = { tipo: 'campo', campo: 'palavrasChave' };
    else if (i.cat === 'Metadados' && /Título/.test(m)) i.acao = { tipo: 'campo', campo: 'titulo' };
    else if (i.cat === 'Metadados' && /autor/i.test(m)) i.acao = { tipo: 'campo', campo: 'autores' };
    else if (i.cat === 'Selo') i.acao = { tipo: 'campo', campo: 'autores' };
  });
}
function resumoAuditoria(A, final) {
  var pontos = 100;
  A.itens.forEach(function (i) { pontos -= PESO[i.sev] || 0; });
  pontos = Math.max(0, pontos);
  var b = A.conta('bloqueante'), g = A.conta('grave');
  var status = b ? 'REPROVADO PARA PUBLICAÇÃO' : g ? 'APROVADO COM RESSALVAS' : 'APROVADO PARA PUBLICAÇÃO';
  if (final && b) status = 'EMITIDO POR DECISÃO DO EDITOR, COM PENDÊNCIAS';
  else if (final && (g || A.itens.some(function (i) { return /em desenvolvimento/.test(i.msg); }))) status = 'VERSÃO FINAL EMITIDA COM PENDÊNCIAS DECLARADAS';
  if (obra && obra.preparacaoSemIsbn && !isbnValido(obra.isbn) && !b) status = 'VERSÃO DE PREPARAÇÃO, SEM ISBN' + (g ? ', COM RESSALVAS' : '');
  return { pontos: pontos, status: status, classe: b ? (final ? 'ress' : 'rep') : g ? 'ress' : 'apr', b: b, g: g, a: A.conta('aviso'), i: A.conta('info') };
}
function relatorioPendencias(ac, oAlt) {
  var o = oAlt || obra, P = [], d = new Date(), E = oAlt ? { arquivado: !!oAlt._arquivo } : estado, A = !oAlt && estado.livro && estado.livro.A;
  function add(grupo, item, como) { P.push({ g: grupo, i: item, c: como || '' }); }
  if (!o.titulo) add('Dados da obra', 'Título', 'Aba Dados da obra.');
  if (!String(o.autores || '').trim() && !String(o.organizadores || '').trim()) add('Dados da obra', 'Autoria', 'Um nome por linha: Nome completo; Povo.');
  if (!o.sinopse) add('Dados da obra', 'Sinopse', 'Usada no catálogo e no pedido do ISBN.');
  if (!o.assuntos) add('Dados da obra', 'Assuntos', 'Definidos com o(a) bibliotecário(a).');
  if (!o.cdd && !o.cdu) add('Ficha catalográfica', 'Classificação CDD ou CDU', 'Definida pelo(a) bibliotecário(a).');
  if (!cipOficial(o) && (!cfg.equipe.bibliotecario || !cfg.equipe.crb)) add('Ficha catalográfica', 'Bibliotecário(a) responsável e registro no CRB', 'Lei 4.084/1962.');
  if (!cfg.conselho.length && !cfg.editora.conselhoAto) add('Editora', 'Conselho Editorial', 'Aba Editora e conselho.');
  var regP = o.registro || {}, avP = regP.avaliacao || {};
  if (!avP.decisao) add('Editora', 'Avaliação da obra pelo Conselho Editorial', 'Registre a modalidade, os pareceres e a aprovação no botão "Metadados e registros". Aparece nos créditos do livro.');
  else if (avP.decisao === 'nao-aprovada') add('Editora', 'Obra não aprovada pelo Conselho Editorial', 'A publicação depende de nova avaliação.');
  if (regP.dataPublicacao && !regP.depositoData) {
    var lim = new Date(regP.dataPublicacao + 'T12:00:00'); lim.setDate(lim.getDate() + 30);
    add('Depósito legal', 'Depósito legal na Biblioteca Nacional até ' + lim.toLocaleDateString('pt-BR'), 'Lei 10.994/2004 e IN FBN 001/2026: 30 dias corridos após a publicação; livro só digital: um exemplar em PDF/A-2 ou PDF/A-3, em CD ou DVD. Veja "Metadados e registros".');
  }
  if (!isbnValido(o.isbn)) add('ISBN', 'ISBN do livro digital', o.preparacaoSemIsbn ? 'Em registro: esta é a versão de preparação. Envie o PDF e os dados à agência do ISBN.' : 'Solicite à agência do ISBN ou marque “Versão de preparação, sem ISBN”.');
  if (oAlt) { if (!E.arquivado) add('Produção', 'Projeto e manuscrito arquivados', 'Inclua o projeto (.json) e o manuscrito na mesma versão do Acervo.'); }
  else if (!estado.entrada) add('Produção', 'Manuscrito', 'Envie o manuscrito na aba Produção.');
  else if (!estado.epub) add('Produção', 'Livro ainda não gerado', 'Clique em Regerar.');
  if (A) A.itens.filter(function (x) { return x.sev === 'bloqueante' || x.sev === 'grave'; }).forEach(function (x) { add('Auditoria (' + x.sev + ')', x.cat + ': ' + x.msg, x.sug || ''); });
  (ac && ac.pendencias || []).forEach(function (x) { add('Acervo', x, ''); });
  var etapas = ['Concluir os dados da obra, o conselho e a ficha catalográfica.', 'Gerar a versão de preparação, sem ISBN, e conferir a auditoria.', 'Registrar a versão de preparação no Acervo.', 'Gerar o PDF (arquivo de impressão, Salvar como PDF) e solicitar o ISBN à agência, com os dados da obra.', 'Aprovação da obra pelo Conselho Editorial e portaria assinada.', 'Ao receber o ISBN: informá-lo em Dados da obra, desmarcar a versão de preparação e regerar.', 'Registrar a versão de lançamento no Acervo e publicar.', 'Depósito legal na Biblioteca Nacional, em até 30 dias da publicação.'];
  var porG = {}; P.forEach(function (x) { (porG[x.g] = porG[x.g] || []).push(x); });
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Pendências | ' + esc(o.titulo || 'obra') + '</title><style>body{font:15px/1.55 Georgia,serif;max-width:860px;margin:2rem auto;padding:0 1rem;color:#1b1b1b}h1{font-size:1.4rem;margin:0}h2{font-size:1.05rem;border-bottom:2px solid #8a5a00;padding-bottom:.2rem;margin-top:1.6rem}table{width:100%;border-collapse:collapse;font-size:.9rem}td,th{border-bottom:1px solid #ddd;padding:.35rem .4rem;text-align:left;vertical-align:top}th{background:#f3ead8}.ok{color:#166534}.meta{color:#555;font-size:.85rem}ol li{margin:.25rem 0}</style></head><body>' +
    '<h1>Relatório de pendências</h1><p class="meta">' + esc(cfg.editora.nome) + ' · ' + esc(o.titulo || '(sem título)') + (o.subtitulo ? ': ' + esc(o.subtitulo) : '') + ' · ' + d.toLocaleString('pt-BR') + '</p>' +
    '<p><b>Situação:</b> ' + (A ? esc(resumoAuditoria(A, o.emitirComPendencias, o).status) : 'livro ainda não gerado nesta sessão') + (ac && ac.situacao ? ' · Acervo: ' + esc(ac.situacao) + (ac.versao ? ', versão ' + esc(ac.versao) : '') : '') + '</p>' +
    (P.length ? Object.keys(porG).map(function (g) { return '<h2>' + esc(g) + '</h2><table><tr><th style="width:55%">Pendência</th><th>Como resolver</th></tr>' + porG[g].map(function (x) { return '<tr><td>' + esc(x.i) + '</td><td>' + esc(x.c) + '</td></tr>'; }).join('') + '</table>'; }).join('') : '<p class="ok">Nenhuma pendência encontrada.</p>') +
    '<h2>Etapas até o lançamento</h2><ol>' + etapas.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ol></body></html>';
}
var CHECKLIST = [
  ['Selo', 'Política do selo (autoria indígena)'], ['Conselho', 'Conselho editorial'], ['ISBN', 'ISBN do livro digital (Lei 10.753/2003)'],
  ['Ficha', 'Ficha catalográfica — CIP'], ['Metadados', 'Metadados da publicação'], ['Estrutura', 'Estrutura e numeração (NBR 6029 e 6024)'],
  ['Citações', 'Citações (NBR 10520)'], ['Notas', 'Notas de rodapé (NBR 10520)'], ['Referências', 'Referências (NBR 6023)'],
  ['Ilustrações', 'Ilustrações e tabelas (NBR 6029; IBGE)'], ['Índice', 'Índice remissivo (NBR 6034)'], ['Marcas', 'Logomarcas institucionais'],
  ['Acessibilidade', 'Acessibilidade (LBI, art. 68; EPUB Accessibility 1.1)'], ['Técnico', 'Integridade técnica do EPUB 3'], ['Revisão', 'Revisão linguística ']
];
function relatorioHtml(livro, o, res, revisao) {
  var A = livro.A, d = new Date();
  var porCat = {};
  A.itens.forEach(function (i) { var r = { bloqueante: 3, grave: 2, aviso: 1, info: 0 }[i.sev]; porCat[i.cat] = Math.max(porCat[i.cat] || 0, r); });
  var linhasCheck = CHECKLIST.map(function (c) {
    var r = porCat[c[0]] || 0, rot = r === 3 ? '✗ Bloqueante' : r === 2 ? '✗ Grave' : r === 1 ? '⚠ Avisos' : '✓ Conforme';
    if (c[0] === 'Revisão' && !revisao) rot = '— Não executada';
    return '<tr class="r' + r + '"><td>' + esc(c[1]) + '</td><td>' + rot + '</td></tr>';
  }).join('');
  var ordemSev = { bloqueante: 0, grave: 1, aviso: 2, info: 3 };
  var itens = A.itens.slice().sort(function (a, b) { return ordemSev[a.sev] - ordemSev[b.sev]; }).map(function (i) {
    return '<tr class="s-' + i.sev + '"><td><b>' + i.sev.toUpperCase() + '</b></td><td>' + esc(i.cat) + '</td><td>' + esc(i.msg) + (i.sug ? '<br><small>➜ ' + esc(i.sug) + '</small>' : '') + '</td><td>' + esc(i.onde) + '</td><td>' + esc(i.norma) + '</td></tr>';
  }).join('');
  var corr = Object.keys(A.correcoes).map(function (k) { return '<tr><td>' + esc(k) + '</td><td style="text-align:right">' + A.correcoes[k] + '</td></tr>'; }).join('');
  var rev = (revisao || []).filter(function (r) { return !r.erro; }).map(function (r) { return '<tr><td>' + esc(r.secao) + '</td><td>' + esc(r.tipo) + '</td><td>' + esc(r.trecho) + '</td><td><b>' + esc(r.correcao) + '</b></td><td>' + esc(r.explicacao) + '</td></tr>'; }).join('');
  var errosRev = (revisao || []).filter(function (r) { return r.erro; });
  return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Auditoria editorial: ' + esc(o.titulo) + '</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
    'body{font-family:Georgia,serif;color:#1c140c;max-width:1100px;margin:0 auto;padding:24px 16px;background:#fbf8f2}h1{font-size:1.5rem;margin:0 0 .3rem}h2{font-size:1.1rem;margin:2rem 0 .6rem;border-bottom:2px solid #8B3A0F;padding-bottom:.3rem}' +
    'table{border-collapse:collapse;width:100%;font-size:.86rem;background:#fff}td,th{border:1px solid #e3d9c6;padding:.4rem .5rem;vertical-align:top;text-align:left}th{background:#f1e8d6}' +
    '.selo{display:inline-block;padding:.5rem 1rem;border-radius:6px;font-weight:bold;color:#fff;margin:.6rem 0}.apr{background:#2D6A4F}.ress{background:#b7791f}.rep{background:#9b1c1c}' +
    '.s-bloqueante td:first-child{color:#9b1c1c}.s-grave td:first-child{color:#c2410c}.s-aviso td:first-child{color:#a16207}.s-info td:first-child{color:#475569}' +
    '.r3 td:last-child,.r2 td:last-child{color:#9b1c1c;font-weight:bold}.r1 td:last-child{color:#a16207}.r0 td:last-child{color:#2D6A4F;font-weight:bold}small{color:#555}' +
    '.meta{font-size:.9rem;color:#444}.num{font-size:2rem;font-weight:bold}</style></head><body>' +
    '<p class="meta">' + esc(cfg.editora.nome) + ' · Coordenação Editorial Digital · v' + VERSAO + ' · ' + d.toLocaleString('pt-BR') + '</p>' +
    '<h1>Relatório de auditoria editorial</h1><p><b>' + esc(o.titulo) + '</b>' + (o.subtitulo ? ': ' + esc(o.subtitulo) : '') + '<br>' + esc(frase(pessoas(o.autores).concat(pessoas(o.organizadores)).map(function (p) { return p.nome; }))) + '</p>' +
    '<div class="selo ' + res.classe + '">' + res.status + '</div> <span class="num">' + res.pontos + '</span>/100' +
    '<p class="meta">' + res.b + ' bloqueante(s) · ' + res.g + ' grave(s) · ' + res.a + ' aviso(s) · ' + res.i + ' informação(ões) · ' + livro.ordem.length + ' arquivos de conteúdo · ' + livro.imagens.length + ' imagem(ns) · ' + livro.tabelas.length + ' tabela(s)</p>' +
    '<h2>Verificação por requisito</h2><table><tr><th>Requisito</th><th>Resultado</th></tr>' + linhasCheck + '</table>' +
    '<h2>Ocorrências</h2>' + (itens ? '<table><tr><th>Nível</th><th>Área</th><th>Ocorrência e providência</th><th>Local</th><th>Base normativa</th></tr>' + itens + '</table>' : '<p>Nenhuma ocorrência.</p>') +
    (function () { var C = o.correcoes || {}; var l = [['Correções de texto (revisão e citações)', (C.textos || []).length], ['Títulos de tabela definidos', Object.keys(C.tabelas || {}).length], ['Referências incluídas', (C.refsNovas || []).length], ['Referências corrigidas', Object.keys(C.refsEdit || {}).length], ['Ocorrências marcadas como “não é citação”', Object.keys(C.citIgnorar || {}).length]].filter(function (x) { return x[1]; });
      return l.length ? '<h2>Decisões do editor registradas no projeto</h2><table><tr><th>Decisão</th><th>Qtd.</th></tr>' + l.map(function (x) { return '<tr><td>' + x[0] + '</td><td style="text-align:right">' + x[1] + '</td></tr>'; }).join('') + '</table>' : ''; })() +
    '<h2>Correções automáticas aplicadas</h2>' + (corr ? '<table><tr><th>Correção</th><th>Qtd.</th></tr>' + corr + '</table>' : '<p>Nenhuma.</p>') +
    (revisao ? '<h2>Revisão linguística assistida automaticamente (sugestões, não aplicadas)</h2>' + (rev ? '<table><tr><th>Seção</th><th>Tipo</th><th>Trecho</th><th>Sugestão</th><th>Motivo</th></tr>' + rev + '</table>' : '<p>Nenhum problema objetivo apontado.</p>') + (errosRev.length ? '<p><small>' + errosRev.length + ' trecho(s) não puderam ser revisados: ' + esc(errosRev[0].erro) + '</small></p>' : '') : '') +
    (String(o.notasRevisao || '').trim() ? '<h2>Notas da revisão técnica</h2><p class="meta">Pontos verificados pela Coordenação Editorial Digital que dependem de decisão ou de fonte dos autores. Nada foi alterado no texto quanto a eles.</p><ol>' + o.notasRevisao.split(/\n+/).filter(function (l) { return l.trim(); }).map(function (l) { return '<li>' + esc(l.trim()) + '</li>'; }).join('') + '</ol>' : '') +
    ((o.exemplares || []).length ? '<h2>Exemplares controlados em HTML</h2><table><tr><th>Nº</th><th>Destinatário</th><th>Data</th></tr>' + o.exemplares.map(function (x) { return '<tr><td>' + String(x.n).padStart(3, '0') + '</td><td>' + esc(x.destinatario) + '</td><td>' + esc(x.data) + '</td></tr>'; }).join('') + '</table>' : '') +
    (o.emitirComPendencias ? '<h2>Emissão</h2><p>Versão final emitida por decisão do editor. Pendências declaradas no próprio livro como “em desenvolvimento”: ' + esc([!cfg.conselho.length ? 'conselho editorial' : '', !(cfg.equipe.bibliotecario && cfg.equipe.crb) ? 'responsável pela ficha catalográfica (CRB)' : '', estado.logos.some(function (l) { return !l.autorizado; }) ? 'autorização de uso das marcas' : ''].filter(Boolean).join('; ') || 'nenhuma') + '.</p>' : '') +
    '<h2>Observações do auditor</h2><p class="meta">Este relatório verifica a conformidade formal do livro digital com as normas da ABNT aplicáveis a livros (NBR 6029, 6027, 6024, 6023, 10520 e 6034), com a legislação do livro (Lei 10.753/2003), com a política do selo e com as diretrizes de acessibilidade EPUB. ' +
    'A ficha catalográfica é gerada em formato de rascunho a partir dos dados informados e deve ser conferida e assinada por bibliotecário(a) com registro no CRB. A revisão de conteúdo, a revisão técnica especializada e a aprovação do conselho editorial continuam sendo atos humanos indispensáveis.</p>' +
    '</body></html>';
}

/* ───────────────────────── 12. PRÉVIA E PDF ───────────────────────── */
function cssParaNavegador(css) {
  return css.replace(/url\("\.\.\/fontes\//g, 'url("' + BASE + 'fontes/').replace(/url\("\.\.\/img\/([\w\-]+\.svg)"\)/g, function (m, f) { return 'url("' + BASE + f + '")'; });
}
function trocarImagens(html, livro, logos) {
  var mapa = {}; ORNAMENTOS.forEach(function (f) { mapa['img/' + f] = BASE + f; });
  if (livro.capaBytes) mapa['img/capa.jpg'] = livro._capaUrl || (livro._capaUrl = URL.createObjectURL(new Blob([livro.capaBytes], { type: 'image/jpeg' })));
  livro.imagens.forEach(function (im) { mapa[im.arquivo] = im._url || (im._url = URL.createObjectURL(new Blob([im.bytes], { type: im.mime }))); });
  logos.forEach(function (l) { if (l.arquivoEpub && l.dados) mapa[l.arquivoEpub] = l.dados.url; });
  return html.replace(/src="\.\.\/(img\/[^"]+)"/g, function (m, p) { return 'src="' + (mapa[p] || p) + '"'; });
}
function corpoDe(arq) { var m = /<body[^>]*>([\s\S]*)<\/body>/.exec(arq); return m ? m[1] : ''; }
function htmlPrevia(livro, k, logos) {
  var p = livro.paginas[k];
  return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><style>' + cssParaNavegador(livro.css) + 'body{margin:1.6em 8%;font-size:17px;background:#fffdf8}</style></head><body>' + trocarImagens(corpoDe(p.arq), livro, logos).replace(/href="([^"#:]*\.xhtml)(#[^"]*)?"/g, 'href="#" data-arq="$1"') + '</body></html>';
}
/* cada imagem é convertida uma única vez por livro, e só quando usada: antes a conversão de todas as
   imagens se repetia a cada página, o que esgotava a memória do navegador em livros grandes e ilustrados */
var _mapaDados = new WeakMap();
function trocarImagensDados(html, livro, logos) {
  var c = _mapaDados.get(livro);
  if (!c || c.logos !== logos) { c = { logos: logos, url: {} }; _mapaDados.set(livro, c); }
  function url(p) {
    if (c.url[p] !== undefined) return c.url[p];
    var v = null, f = p.replace(/^img\//, '');
    if (ORNAMENTOS.indexOf(f) >= 0) v = BASE + f;
    else if (p === 'img/capa.jpg' && livro.capaBytes) v = bytesParaDataUrl(livro.capaBytes, 'image/jpeg');
    if (!v) { var im = livro.imagens.find(function (x) { return x.arquivo === p; }); if (im) v = bytesParaDataUrl(im.bytes, im.mime); }
    if (!v) { var l = logos.find(function (x) { return x.arquivoEpub === p && x.dados; }); if (l) v = l.dados.url; }
    return (c.url[p] = v || p);
  }
  return html.replace(/src="\.\.\/(img\/[^"]+)"/g, function (m, p) { return 'src="' + url(p) + '"'; });
}
/* Hifenização pt-BR para a saída impressa (PDF): os motores de impressão do navegador não trazem
   dicionário de hifenização do português, e texto justificado sem partição abre “rios” entre palavras.
   Insere hífens condicionais (U+00AD) segundo a divisão silábica (Acordo Ortográfico de 1990, Base XX):
   consoante simples vai para a sílaba seguinte; separam-se rr, ss, sc, sç, xc e consoantes heterossilábicas;
   não se separam os grupos consonantais (bl, br, cl, cr, dr, fl, fr, gl, gr, pl, pr, tr, vr), os dígrafos
   ch, lh, nh nem qu/gu + vogal. Encontros vocálicos nunca são partidos (evita erro entre hiato e ditongo).
   Palavras em língua indígena ou estrangeira (com k, w, y), siglas, itálicos, títulos, referências e ficha
   ficam intactos. O EPUB não recebe U+00AD: os leitores hifenizam pelo CSS e a leitura por voz fica limpa. */
var SIL_VOG = 'aeiouáàâãéêíóôõúü', SIL_GRUPOS = /^(?:[bcfgpv][lr]|dr|tr|ch|lh|nh|qu|gu)$/;
function silabarPt(w) {
  var l = w.toLowerCase(), n = l.length, tipo = [], cortes = [], i;
  for (i = 0; i < n; i++) tipo.push(SIL_VOG.indexOf(l[i]) >= 0 ? 'V' : 'C');
  for (i = 1; i < n - 1; i++) if (l[i] === 'u' && (l[i - 1] === 'q' || l[i - 1] === 'g') && tipo[i + 1] === 'V') tipo[i] = 'C';
  i = 0; while (i < n && tipo[i] === 'C') i++;
  while (i < n) {
    while (i < n && tipo[i] === 'V') i++;
    var s = i; while (i < n && tipo[i] === 'C') i++;
    if (i >= n) break;
    var run = l.slice(s, i), k = run.length, c;
    if (k === 1) c = s;
    else c = SIL_GRUPOS.test(run.slice(-2)) ? i - 2 : i - 1;
    if (c === 2 && /^sub[lr]/.test(l)) c = 3;
    if (c >= 2 && n - c >= 3) cortes.push(c);
  }
  if (!cortes.length) return w;
  var out = '', a = 0; cortes.forEach(function (c) { out += w.slice(a, c) + '­'; a = c; });
  return out + w.slice(a);
}
var HIFEN_PULAR = '.credito-citacao,h1,h2,h3,h4,h5,h6,em,i,cite,code,pre,p.ref,.referencias p,.rosto,.falsa-rosto,.capa,.parte,.rotulo-cap,.dedicatoria,.epigrafe,.autoria-cap,.regua,.finis,.ilustracao .legenda,[lang]:not([lang^="pt"])';
function hifenizarHtml(html) {
  var d = new DOMParser().parseFromString('<!DOCTYPE html><html lang="pt-BR"><body>' + html + '</body></html>', 'text/html');
  var tw = d.createTreeWalker(d.body, 4), nos = [], t;
  while ((t = tw.nextNode())) nos.push(t);
  nos.forEach(function (no) {
    var pai = no.parentElement; if (!pai || pai.closest(HIFEN_PULAR)) return;
    no.nodeValue = no.nodeValue.replace(/(^|[^\wÀ-ÿ@\/.:­-])([A-Za-zÀ-ÖØ-öø-ÿ]{7,})(?=$|[^\wÀ-ÿ@\/­])/g, function (m, pre, w) {
      if (/[kwyKWY]/.test(w) || /th|sh|ph|ck|[^aeiouáàâãéêíóôõúüsrlmzxn]$/i.test(w) || /[A-ZÀ-Þ].*[A-ZÀ-Þ]/.test(w)) return m;
      return pre + silabarPt(w);
    });
  });
  return d.body.innerHTML;
}
/* Executado na página de impressão, já com as fontes carregadas: mede, na largura da mancha impressa
   (148 − 17 − 15 = 116 mm), onde cada hífen condicional caiu e remove os que não quebraram linha.
   A quebra de linha é gulosa, então retirar as oportunidades não usadas não altera a diagramação,
   e a camada de texto do PDF fica limpa para busca, cópia e leitores de tela. */
var AJUSTE_HIFENS_JS = '(function(){var b=document.body,w0=b.style.width;b.style.width="116mm";' +
  'var tw=document.createTreeWalker(b,4),nos=[],t;while((t=tw.nextNode()))if(t.nodeValue.indexOf("\\u00AD")>=0){var cx=t.parentNode&&t.parentNode.closest?t.parentNode.closest("td:first-child,th:first-child"):null;if(cx)t.nodeValue=t.nodeValue.replace(/\\u00AD/g,"");else nos.push(t);}' +
  'var r=document.createRange(),usados=0;var dec=nos.map(function(no){var v=no.nodeValue,k={};' +
  'for(var i=v.indexOf("\\u00AD");i>=0;i=v.indexOf("\\u00AD",i+1)){if(i===0||i===v.length-1)continue;' +
  'r.setStart(no,i-1);r.setEnd(no,i+2);var q=r.getClientRects(),t0=q.length?q[0].top:0,br=false;' +
  'for(var m=1;m<q.length;m++)if(q[m].top>t0+2)br=true;if(br){k[i]=1;usados++;}}return k;});' +
  'nos.forEach(function(no,j){var v=no.nodeValue,s="",k=dec[j];for(var i=0;i<v.length;i++)if(v[i]!=="\\u00AD"||k[i])s+=v[i];no.nodeValue=s;});' +
  'b.style.width=w0;document.documentElement.setAttribute("data-hifens",String(usados));})();';
/* PDF: fólio (número da página) no rodapé, contado desde a capa para coincidir com o número de página
   do leitor de PDF e omitido nas páginas pré-textuais de abertura. Sumário e listas recebem o número da
   página de cada entrada (NBR 6027 e 6029) quando a paginação é informada em opc.paginas ({alvo: página});
   opc.reservar compõe um primeiro passe com o espaço do número já reservado, para que a paginação medida
   não mude no passe final. Chromium não implementa target-counter(), daí os dois passes. */
var SEM_FOLIO = ['capa', 'falsa-rosto', 'rosto', 'creditos', 'programa', 'dedicatoria', 'epigrafe'];
function htmlImpressao(livro, logos, o, opc) {
  opc = opc || {};
  var css = cssParaNavegador(livro.css) + '@page{size:148mm 210mm;margin:18mm 15mm 20mm 17mm;@bottom-center{content:counter(page);font-family:"Literata",Georgia,serif;font-size:8.5pt;color:#8C2F1C;vertical-align:top;padding-top:5mm}}' +
    '@page semfolio{@bottom-center{content:none}}' + SEM_FOLIO.map(function (t) { return '.pg-' + t; }).join(',') + '{page:semfolio}' +
    'body{margin:0;font-size:10.5pt}.pg{break-before:page;page-break-before:always}.pg:first-child{break-before:auto}.capa img{width:100%;height:auto}' +
    // capa inteira dentro da área útil da página (116 × 172 mm), sem cortes: o Chromium recorta tudo o que passa da margem
    '@page capa{@bottom-center{content:none}}@media print{.pg-capa{page:capa;height:172mm;display:flex;align-items:center;justify-content:center}' +
    '.pg-capa section{margin:0!important;padding:0!important;text-align:center;line-height:0}' +
    '.pg-capa img{display:block;width:auto!important;height:auto!important;max-width:116mm!important;max-height:171mm!important;margin:0 auto!important;box-shadow:0 0 0 .2mm #c9b79c}}' +
    // no PDF, o título da tabela sai do <caption> para um parágrafo preso à tabela (o navegador não segura caption + 1ª linha na mesma página)
    '.cap-tab{font-size:.85em;color:#2E1A10;line-height:1.3;text-align:justify;text-align-last:center;text-indent:0;margin:0 0 .5em;break-inside:avoid;page-break-inside:avoid;break-after:avoid-page;page-break-after:avoid}tr{break-inside:avoid;page-break-inside:avoid}thead,thead tr{break-after:avoid;page-break-after:avoid}.cap-tab+table{break-before:avoid-page;page-break-before:avoid}' +
    // entradas com número de página: título justificado à esquerda, número alinhado à margem direita na última linha
    '.com-pag{display:grid!important;grid-template-columns:1fr auto;column-gap:.7em;padding-left:0!important;text-indent:0!important}' +
    '.com-pag .s-tit{display:block;text-align:justify;text-align-last:left}nav.sumario .com-pag .s-tit{padding-left:3em;text-indent:-3em}nav.sumario .s-parte .com-pag .s-tit{padding-left:0;text-indent:0}' +
    '.s-pag{align-self:end;text-align:right;width:2.2em;font-variant-numeric:tabular-nums lining-nums;font-weight:400;color:#1c140c}.s-pag.reserva{visibility:hidden}' +
    // no PDF nada pode rolar: a caixa da tabela com rolagem (overflow-x:auto, para telas estreitas) virava, ao imprimir no Windows,
    // uma barra de rolagem cinza sobre o texto e cortava a margem direita; tudo flui normalmente na página
    '@media print{html,body,.pg,section,.tabela{overflow:visible!important}.tabela{max-width:100%}::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}' +
    (typeof window !== 'undefined' && window.EBOOK_TAB_CSS ? window.EBOOK_TAB_CSS : '') + 'table{max-width:100%!important}td,th{overflow-wrap:normal}td.quebra,th.quebra{overflow-wrap:anywhere}img,svg{max-width:100%!important}}';
  var corpo = livro.paginas.filter(function (p) { return !p.s.naoLinear; }).map(function (p) {
    var h = corpoDe(p.arq).replace(/href="[\w\-]+\.xhtml#/g, 'href="#').replace(/href="([\w\-]+)\.xhtml"/g, 'href="#pgf-$1"').replace(/<table>\s*<caption>([\s\S]*?)<\/caption>/g, '<p class="cap-tab">$1</p><table>');
    if (/^(sumario|lista)/.test(p.s.tipo) && (opc.paginas || opc.reservar)) {
      h = h.replace(/<a href="#([^"]+)"([^>]*)>([\s\S]*?)<\/a>/g, function (m, alvo, at, dentro) {
        var n = opc.paginas ? opc.paginas[alvo] : null;
        var num = n ? '<span class="s-pag">' + n + '</span>' : '<span class="s-pag reserva">000</span>';
        return '<a href="#' + alvo + '" class="com-pag"' + at + '><span class="s-tit">' + dentro + '</span>' + num + '</a>';
      });
    }
    var id = String(p.s.arquivo || '').replace(/\.xhtml$/, '');
    return '<div class="pg pg-' + p.s.tipo + '"' + (id ? ' id="pgf-' + id + '"' : '') + '>' + trocarImagensDados(lingBase() === 'pt' ? hifenizarHtml(h) : h, livro, logos) + '</div>';
  }).join('\n');
  return '<!DOCTYPE html><html lang="' + LINGUA + '"><head><meta charset="UTF-8"><title>' + esc(o.titulo) + '</title><style>' + css + '</style></head><body>' + corpo + '<script>document.fonts.ready.then(function(){' + AJUSTE_HIFENS_JS + 'setTimeout(function(){window.print();},400);});<\/script></body></html>';
}

/* ───────────────────────── 12b. HTML DE LEITURA (CÓPIA CONTROLADA) ─────────────────────────
   Arquivo único, que abre em qualquer navegador sem instalação nem internet: fontes, imagens e
   ornamentos embutidos. Identifica a edição pelo ISBN (o próprio do HTML, quando registrado na
   Agência Brasileira do ISBN, ou o do EPUB, de que é cópia de leitura). Opcionalmente é exemplar
   numerado e nominal (marca em todas as telas) e cifrado com senha (AES-GCM 256, chave derivada por
   PBKDF2-SHA-256): sem a senha o texto não pode ser lido nem copiado do arquivo. */
var CSS_LEITURA = 'img.marca-clara{display:inline-block!important}img.marca-escura{display:none!important}@media screen{html{background:#efe6d6}body{max-width:36em;margin:0 auto;padding:0 1.4em 4em;font-size:18px;line-height:1.6;background:#fffdf8;box-shadow:0 0 2.5em rgba(60,30,10,.12)}' +
  '.pg{padding:3.5em 0 2.5em;border-bottom:1px dotted #D9C5A8}.pg:last-child{border-bottom:0}.pg-capa{padding-top:1.5em}.pg-capa img{display:block;width:100%;max-width:30em;height:auto;margin:0 auto;box-shadow:0 .4em 1.4em rgba(0,0,0,.25)}' +
  '.barra{position:sticky;top:0;z-index:9;display:flex;justify-content:space-between;align-items:center;gap:1em;margin:0 -1.4em;padding:.55em 1.4em;background:#8C2F1C;color:#fff;font:600 .78em/1.25 "Literata",Georgia,serif}' +
  '.barra a{color:#fff;text-decoration:none;border:1px solid rgba(255,255,255,.45);border-radius:2em;padding:.25em .9em;white-space:nowrap}.barra span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.barra small{display:block;font-weight:400;opacity:.85}' +
  'aside.nota{border-top:1px dotted #D9C5A8;padding-top:.3em}:target{scroll-margin-top:3.6em}}' +
  '@media screen and (max-width:40em){body{font-size:16.5px;padding:0 1em 3em}.barra{margin:0 -1em;padding:.5em 1em}}' +
  '.exemplar{border:1px solid #D9C5A8;border-radius:.4em;padding:1em 1.2em;font-size:.88em;background:#fbf5ea}.exemplar h2{font-size:1.05em;margin:0 0 .6em;text-align:left}.exemplar p{text-indent:0;margin:0 0 .5em}' +
  '.cofre{max-width:24em;margin:18vh auto;padding-top:1.6em;text-align:center;font-family:"Literata",Georgia,serif}.cofre p,.cofre label{text-indent:0;text-align:center;text-align-last:center}.cofre label{display:block;margin-top:1em}.cofre h1{font-size:1.3em}.cofre input{font:inherit;padding:.5em .7em;width:100%;box-sizing:border-box;border:1px solid #b9a385;border-radius:.3em;margin:.8em 0}' +
  '.cofre button{font:inherit;background:#8C2F1C;color:#fff;border:0;border-radius:2em;padding:.5em 1.6em;cursor:pointer}.cofre .erro{color:#9b1c1c;min-height:1.4em}' +
  '@media print{.barra{display:none}}';
async function htmlLeitura(livro, logos, o, opc) {
  opc = opc || {};
  var h = htmlImpressao(livro, logos, o).replace(/<script>[\s\S]*?<\/script>/, '');
  // embute fontes e ornamentos servidos pela Editora
  var urls = {}, rx = new RegExp(BASE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^"\')\\s]+', 'g'), m;
  while ((m = rx.exec(h))) urls[m[0]] = 1;
  for (var u in urls) {
    var mime = /\.woff2$/.test(u) ? 'font/woff2' : /\.woff$/.test(u) ? 'font/woff' : /\.svg$/.test(u) ? 'image/svg+xml' : /\.png$/.test(u) ? 'image/png' : 'image/jpeg';
    urls[u] = bytesParaDataUrl(new Uint8Array(await (await fetch(u)).arrayBuffer()), mime);
  }
  h = h.replace(rx, function (x) { return typeof urls[x] === 'string' ? urls[x] : x; });
  var isbnEpub = isbnValido(o.isbn) ? isbnFormatado(o.isbn) : '', isbnH = isbnValido(o.isbnHtml) ? isbnFormatado(o.isbnHtml) : '';
  var ident = isbnH ? 'ISBN ' + isbnH + ' (HTML)' + (isbnEpub ? T('; edição em EPUB: ISBN {i}', { i: isbnEpub }) : '') : (isbnEpub ? T('Cópia de leitura em HTML da edição digital ISBN {i} (EPUB)', { i: isbnEpub }) : T('Cópia de leitura em HTML'));
  var ex = opc.exemplar ? String(opc.exemplar).padStart(3, '0') : '';
  var barra = '<div class="barra"><span>' + esc(o.titulo) + (ex ? '<small>' + T('Exemplar nº {n}', { n: ex }) + ' · ' + esc(opc.destinatario || '') + '</small>' : '<small>' + esc(ident) + '</small>') + '</span><a href="#pgf-sumario">' + T('Sumário') + '</a></div>';
  var aviso = '<div class="pg pg-exemplar"><section class="exemplar" aria-label="' + T('Identificação deste arquivo') + '"><h2>' + (ex ? T('Exemplar controlado nº {n}', { n: ex }) : T('Identificação deste arquivo')) + '</h2>' +
    (ex ? '<p>' + T('Licenciado a {d} em {data}, para uso pessoal e intransferível.', { d: '<strong>' + esc(opc.destinatario || '') + '</strong>', data: dataT(new Date()) }) + '</p>' : '') +
    '<p>' + esc(ident) + '. ' + esc(cfg.editora.nome) + ', ' + esc(cfg.editora.cidade) + ', ' + esc(cfg.editora.uf) + ', ' + esc(o.ano || '') + '.</p>' +
    '<p>' + T('É proibida a reprodução, o compartilhamento e a redistribuição deste arquivo, no todo ou em parte, sem autorização da Editora e dos autores (Lei n. 9.610/1998).') + (ex ? T(' Cada exemplar é numerado e registrado pela Editora.') : '') + '</p></section></div>';
  h = h.replace(/(<div class="pg pg-creditos"[\s\S]*?<\/div>\s*)(?=<div class="pg )/, '$1' + aviso);
  var meta = '<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="author" content="' + esc(cfg.editora.nome) + '">' +
    (isbnH ? '<meta name="dc.identifier" content="urn:isbn:' + isbnLimpo(o.isbnHtml) + '">' : '') + (isbnEpub ? '<meta name="dc.relation" content="urn:isbn:' + isbnLimpo(o.isbn) + '">' : '') + (ex ? '<meta name="exemplar" content="' + ex + '">' : '');
  h = h.replace('<meta charset="UTF-8">', '<meta charset="UTF-8">' + meta).replace('</style>', CSS_LEITURA + '</style>');
  var i = h.indexOf('<body>') + 6, j = h.lastIndexOf('</body>'), corpo = barra + h.slice(i, j);
  if (!opc.senha) return h.slice(0, i) + corpo + h.slice(j);
  // cifra o corpo: só a senha abre o texto
  var enc = new TextEncoder(), sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), ITER = 310000;
  var base = await crypto.subtle.importKey('raw', enc.encode(opc.senha), 'PBKDF2', false, ['deriveKey']);
  var chave = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sal, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  var cif = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, chave, enc.encode(corpo)));
  var lH = marcaLogo(logos, varMarca(marcaCfgObra().html, LUM_PAGINA, 'cor'));
  var trava = '<div class="cofre" role="main">' + (lH && lH.dados ? '<img src="' + bytesParaDataUrl(lH.dados.bytes, lH.dados.mime) + '" alt="' + esc(cfg.editora.nome) + '" style="width:12em;max-width:70%;height:auto;margin:0 auto 1.4em;display:block">' : '') + '<h1>' + esc(o.titulo) + '</h1><p>' + (ex ? T('Exemplar nº {n}', { n: ex }) + ' · ' + esc(opc.destinatario || '') : esc(cfg.editora.nome)) + '</p>' +
    '<form id="abrir"><label for="senha">' + T('Senha de leitura') + '</label><input id="senha" type="password" autocomplete="current-password" autofocus><button type="submit">' + T('Abrir o livro') + '</button></form><p class="erro" id="erro" role="alert"></p>' +
    '<p style="font-size:.8em;opacity:.75">' + esc(ident) + '</p></div>';
  var js = '(function(){var d=JSON.parse(document.getElementById("cofre-dados").textContent);function b(x){return Uint8Array.from(atob(x),function(c){return c.charCodeAt(0)})}' +
    'document.getElementById("abrir").addEventListener("submit",function(e){e.preventDefault();var s=document.getElementById("senha").value,er=document.getElementById("erro");er.textContent=' + JSON.stringify(T('Abrindo…')) + ';' +
    'crypto.subtle.importKey("raw",new TextEncoder().encode(s),"PBKDF2",false,["deriveKey"]).then(function(k){return crypto.subtle.deriveKey({name:"PBKDF2",salt:b(d.s),iterations:d.n,hash:"SHA-256"},k,{name:"AES-GCM",length:256},false,["decrypt"])})' +
    '.then(function(k){return crypto.subtle.decrypt({name:"AES-GCM",iv:b(d.i)},k,b(d.c))}).then(function(t){document.body.innerHTML=new TextDecoder().decode(t);if(location.hash){var a=document.getElementById(location.hash.slice(1));if(a)a.scrollIntoView()}},function(){er.textContent=' + JSON.stringify(T('Senha incorreta.')) + '})})})();';
  var dados = JSON.stringify({ s: bufParaB64(sal), i: bufParaB64(iv), n: ITER, c: bufParaB64(cif) });
  return h.slice(0, i) + trava + '<script type="application/json" id="cofre-dados">' + dados + '<\/script><script>' + js + '<\/script>' + h.slice(j);
}

/* ───────────────────────── 12c. TRADUÇÃO ESPECIALIZADA ─────────────────────────
   Gera edições traduzidas (inglês, francês, espanhol, alemão) a partir do livro já processado em
   português, com a mesma estrutura: capítulos, notas, tabelas, ilustrações, índice, sumário e páginas
   editoriais. Etapas: (1) glossário terminológico pesquisado (instrumentos internacionais, órgãos,
   categorias jurídicas brasileiras, etnônimos e termos indígenas, geografia), com fontes; (2) tradução
   por segmentos, com a formatação preservada por marcas numeradas; (3) verificação automática de cada
   segmento (marcas, números, chamadas autor-data, resíduo de português, extensão, travessões);
   (4) revisão bilíngue independente; (5) composição da edição no idioma, com tipografia própria e nota
   da tradução. A memória de tradução fica no navegador (IndexedDB) e pode ser exportada e reimportada
   com as correções do revisor humano. */
var TRAD_PADRAO = { variante: '', tradutor: '', revisor: '', assuntos: '', isbn: '', isbnHtml: '', titulo: '', subtitulo: '', glossario: '', capa: '', glossarioSug: null };
var NOME_LINGUA = { 'en-US': 'inglês (Estados Unidos)', 'en-GB': 'inglês (Reino Unido)', 'fr-FR': 'francês (França)', 'fr-CA': 'francês (Canadá)', 'es-419': 'espanhol (América Latina)', 'es-ES': 'espanhol (Espanha)', 'de-DE': 'alemão (Alemanha)' };
var TRAD_USO = { entrada: 0, cache: 0, saida: 0, chamadas: 0, web: 0 };
/* habilidades de tradução (editora/habilidades.js): processo registrado da Editora aplicado a cada idioma */
function HAB() { return window.HAB_TRAD || null; }
function habTexto(chave) { var h = HAB(); return h ? h.texto(lingBase(), chave) : ''; }
function habParam(k, padrao) { var h = HAB(); return h ? h.parametro(lingBase(), k, padrao) : padrao; }
var TRAD_FATOS = [], TRAD_AUDIT = 0, TRAD_ASSIST = false;
function tradCfg(b) { var t = (obra.traducoes || {})[b] || {}; var c = mesclar(clone(TRAD_PADRAO), t); if (!c.variante) c.variante = IDIOMAS[b].variantes[0][0]; if (t.sel === undefined) c.sel = b === 'en'; if (!Array.isArray(c.sugeridos)) c.sugeridos = []; return c; }
function tradGuardar(b, campos) { obra.traducoes = obra.traducoes || {}; obra.traducoes[b] = mesclar(tradCfg(b), campos || {}); obraGuardar(); }
function esperar(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

/* chamada ao serviço para a tradução: sistema em cache (o glossário se repete em todas as chamadas),
   novas tentativas em sobrecarga, continuação de pause_turn quando há pesquisa na web */
async function svcTrad(p) {
  var chave = chaveServico(); if (!chave) throw new Error('sem chave de acesso configurada');
  var corpo = {
    model: habParam('modelo', atob('Y2xhdWRlLW9wdXMtNS01')), max_tokens: p.maxTokens || 32000, fallbacks: 'default',
    output_config: { effort: p.effort || 'high' },
    system: [{ type: 'text', text: p.sistema, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: p.conteudo }]
  };
  if (p.schema) corpo.output_config.format = { type: 'json_schema', schema: p.schema };
  if (p.web) corpo.tools = [{ type: habParam('ferramentaWeb', 'web_search_20260209'), name: 'web_search', max_uses: p.web }];
  var acumulado = [], tent = 0, voltas = 0;
  for (;;) {
    var x;
    try { x = await fetchApi(corpo, chave, 600000); }
    catch (e) { if (e.temporario && tent++ < 4) { await esperar(4000 * tent); continue; } throw e; }
    var r = x.r, j = x.j;
    if (!r.ok) {
      if ((r.status === 429 || r.status === 529 || r.status >= 500) && tent++ < 5) { var ra = parseFloat(r.headers.get('retry-after')); await esperar(ra > 0 ? ra * 1000 : 5000 * Math.pow(2, tent - 1)); continue; }
      // chave inválida, sem permissão ou sem crédito: não adianta continuar os demais lotes
      var er = erroApi(r.status, j && j.error && j.error.message);
      if (er.fatal) autoParar(er.message);
      throw er;
    }
    var u = j.usage || {};
    TRAD_USO.entrada += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0); TRAD_USO.cache += u.cache_read_input_tokens || 0; TRAD_USO.saida += u.output_tokens || 0; TRAD_USO.chamadas++;
    if (u.server_tool_use && u.server_tool_use.web_search_requests) TRAD_USO.web += u.server_tool_use.web_search_requests;
    acumulado = acumulado.concat(j.content || []);
    if (j.stop_reason === 'pause_turn' && voltas++ < 6) { corpo.messages = [corpo.messages[0], { role: 'assistant', content: acumulado }]; continue; }
    if (j.stop_reason === 'refusal') throw new Error('pedido recusado pelo modelo');
    if (j.stop_reason === 'max_tokens') throw new Error('resposta truncada');
    var textos = acumulado.filter(function (x) { return x.type === 'text'; }).map(function (x) { return x.text; });
    if (!textos.length) throw new Error('resposta vazia');
    if (p.schema) return JSON.parse(textos[textos.length - 1]);
    return textos.join('\n');
  }
}

/* memória de tradução (IndexedDB): chave = idioma + resumo SHA-256 do segmento com suas marcas */
var _tmDb = null;
function tmAbrir() {
  if (_tmDb) return _tmDb;
  _tmDb = new Promise(function (ok) {
    try { var r = indexedDB.open('icet_traducao', 1); r.onupgradeneeded = function () { r.result.createObjectStore('tm'); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ok(null); }; } catch (e) { ok(null); }
  });
  return _tmDb;
}
async function tmLer(chaves) {
  var db = await tmAbrir(), out = {}; if (!db) return out;
  await Promise.all(chaves.map(function (k) { return new Promise(function (ok) { try { var q = db.transaction('tm').objectStore('tm').get(k); q.onsuccess = function () { if (q.result) out[k] = q.result; ok(); }; q.onerror = function () { ok(); }; } catch (e) { ok(); } }); }));
  return out;
}
async function tmGravar(pares) {
  var db = await tmAbrir(); if (!db || !pares.length) return;
  await new Promise(function (ok) { try { var tx = db.transaction('tm', 'readwrite'), st = tx.objectStore('tm'); pares.forEach(function (p) { st.put(p.v, p.k); }); tx.oncomplete = ok; tx.onerror = ok; } catch (e) { ok(); } });
}
async function resumoHash(s) { var b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))); return Array.prototype.map.call(b.slice(0, 12), function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }

/* ── segmentação com marcas de formatação ── */
var TRAD_BLOCO = /^(P|H[1-6]|LI|TD|TH|DT|DD|FIGCAPTION|CAPTION|BLOCKQUOTE|DIV|ASIDE|SECTION|NAV|UL|OL|DL|TABLE|THEAD|TBODY|TFOOT|TR|FIGURE|HR|HEADER|FOOTER|PRE)$/;
var TRAD_FIXO = /^(PRE|CODE|SCRIPT|STYLE|SVG|MATH|IMG|KBD|SAMP|BR|WBR)$/;
function tag(e) { return String(e.tagName || '').toUpperCase(); }
function tradPular(e) { var l = e.getAttribute && e.getAttribute('lang'); return TRAD_FIXO.test(tag(e)) || (e.getAttribute && e.getAttribute('translate') === 'no') || (l && !/^pt/i.test(l)) || (e.classList && (e.classList.contains('ref') || e.classList.contains('rotulo-trad'))); }
function temLetra(s) { return /[A-Za-zÀ-ÿ]/.test(s || ''); }
function escMarc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function desescMarc(s) { return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
function paraMarcacao(e, mapa) {
  var s = '';
  Array.prototype.forEach.call(e.childNodes, function (n) {
    if (n.nodeType === 3) { s += escMarc(n.nodeValue); return; }
    if (n.nodeType !== 1) return;
    // elementos sem palavras (chamadas de nota, âncoras, imagens) e trechos que não se traduzem ficam fixos
    if (tradPular(n) || !temLetra(n.textContent)) { var kx = mapa.push({ n: n, fixo: true }); s += '<x' + kx + '/>'; return; }
    var k = mapa.push({ n: n });
    s += '<g' + k + '>' + paraMarcacao(n, mapa) + '</g' + k + '>';
  });
  return s;
}
/* reconstrói o conteúdo traduzido; devolve { frag } ou { erro } sem alterar o documento */
function deMarcacao(marc, mapa, doc) {
  var rx = /<(\/?)([gx])(\d+)(\/?)>/g, pilha = [{ no: doc.createDocumentFragment(), k: 0 }], usados = {}, m, ult = 0;
  function texto(t) { if (t) pilha[pilha.length - 1].no.appendChild(doc.createTextNode(desescMarc(t))); }
  while ((m = rx.exec(marc))) {
    texto(marc.slice(ult, m.index)); ult = rx.lastIndex;
    var k = +m[3], info = mapa[k - 1];
    if (!info) return { erro: 'marca inexistente ' + m[0] };
    if (m[2] === 'x') {
      if (m[1] || !m[4] || !info.fixo) return { erro: 'marca malformada ' + m[0] };
      if (usados[k]) return { erro: 'marca repetida ' + m[0] };
      usados[k] = 1; pilha[pilha.length - 1].no.appendChild(info.n.cloneNode(true)); continue;
    }
    if (info.fixo || m[4]) return { erro: 'marca malformada ' + m[0] };
    if (!m[1]) { if (usados[k]) return { erro: 'marca repetida ' + m[0] }; usados[k] = 1; pilha.push({ no: info.n.cloneNode(false), k: k }); }
    else { var topo = pilha.pop(); if (!topo || topo.k !== k) return { erro: 'marcas cruzadas em ' + m[0] }; pilha[pilha.length - 1].no.appendChild(topo.no); }
  }
  texto(marc.slice(ult));
  if (pilha.length !== 1) return { erro: 'marca não fechada' };
  for (var i = 1; i <= mapa.length; i++) if (!usados[i]) return { erro: 'marca omitida ' + (mapa[i - 1].fixo ? '<x' + i + '/>' : '<g' + i + '>') };
  return { frag: pilha[0].no };
}
function coletarSegmentos(raiz, doc, out, ctx) {
  if (raiz.nodeType !== 1 || tradPular(raiz)) return;
  var kids = Array.prototype.slice.call(raiz.childNodes);
  var misto = kids.some(function (c) { return c.nodeType === 1 && TRAD_BLOCO.test(tag(c)); });
  if (!misto) { if (temLetra(raiz.textContent)) out.push(segDeElemento(raiz, ctx)); else numerosLocais(raiz); return; }
  var run = [];
  function fechar() {
    if (run.length && run.some(function (n) { return temLetra(n.textContent) && !(n.nodeType === 1 && tradPular(n)); })) {
      var sp = doc.createElement('span'); sp.setAttribute('class', 'seg-t'); raiz.insertBefore(sp, run[0]);
      run.forEach(function (n) { sp.appendChild(n); }); out.push(segDeElemento(sp, ctx));
    }
    run = [];
  }
  kids.forEach(function (c) { if (c.nodeType === 1 && TRAD_BLOCO.test(tag(c))) { fechar(); coletarSegmentos(c, doc, out, ctx); } else run.push(c); });
  fechar();
}
/* células e trechos só numéricos não passam pela tradução: o formato dos números é ajustado ao idioma (inglês: 1,693,535 e 63.78%) */
function numerosLocais(raiz) {
  if (!/^en/i.test(String(LINGUA || ''))) return;
  var w = raiz.ownerDocument.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null), t;
  while ((t = w.nextNode())) t.nodeValue = t.nodeValue.replace(/\d[\d.,]*\d/g, function (m) {
    if (m.indexOf(',') >= 0) return m.replace(/\./g, '\u0000').replace(/,/g, '.').replace(/\u0000/g, ',');
    if (/^\d{1,3}(\.\d{3})+$/.test(m)) return m.replace(/\./g, ',');
    return m;
  });
}
function segDeElemento(e, ctx) { var mapa = []; return { el: e, mapa: mapa, src: paraMarcacao(e, mapa).replace(/\s+/g, ' ').trim(), secao: ctx.titulo, tipo: tag(e) === 'H1' || /^H[2-6]$/.test(tag(e)) ? 'titulo' : 'texto' }; }
function segVirtual(texto, tipo, secao, aplicar) { return { src: escMarc(String(texto).replace(/\s+/g, ' ').trim()), mapa: [], tipo: tipo, secao: secao || '', aplicar: aplicar, virtual: true }; }

/* rótulos de tabelas e ilustrações e conectivos das referências: tradução determinística */
function protegerRotulos(livro, doc) {
  var tipos = Object.keys(TIPOS_I18N.en).join('|');
  var rx = new RegExp('^(\\s*)(' + tipos + ')\\s+(\\S+?)(\\.\\s|\\s–\\s|\\s-\\s|:\\s)');
  livro.secoes.forEach(function (s) {
    s.cont.querySelectorAll('caption,figcaption').forEach(function (c) {
      var w = doc.createTreeWalker(c, NodeFilter.SHOW_TEXT, null), t;
      while ((t = w.nextNode()) && !temLetra(t.nodeValue)) {}
      if (!t) return;
      var m = rx.exec(t.nodeValue); if (!m) return;
      var sp = doc.createElement('span'); sp.setAttribute('class', 'rotulo-trad'); sp.textContent = m[1] + tipoT(m[2]) + ' ' + m[3] + m[4];
      t.nodeValue = t.nodeValue.slice(m[0].length); t.parentNode.insertBefore(sp, t);
    });
  });
  livro.ilustracoes.concat(livro.tabelas).forEach(function (x) { x.rotulo = String(x.rotulo || '').replace(/^(\S+)/, function (w) { return tipoT(w); }); });
  livro.secoes.forEach(function (s) {
    if (s.rotulo) s.rotulo = s.rotulo.replace(/^Capítulo\b/, T('Capítulo')).replace(/^Parte\b/, T('Parte'));
  });
}
var MESES_ABREV = {
  en: ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'],
  fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juill.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
  es: ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sept.', 'oct.', 'nov.', 'dic.'],
  de: ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.']
};
function conectivosReferencias(livro) {
  var b = lingBase(), ms = MESES_ABREV[b], pt = ['jan', 'fev', 'mar', 'abr', 'maio', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var rxMes = new RegExp('(' + T('Acesso em:').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\d{1,2}\\s+)(' + pt.join('|') + ')\\.?', 'g');
  livro.secoes.forEach(function (s) {
    s.cont.querySelectorAll('p.ref').forEach(function (p) {
      var w = p.ownerDocument.createTreeWalker(p, NodeFilter.SHOW_TEXT, null), n;
      while ((n = w.nextNode())) {
        var v = n.nodeValue.replace(/Disponível em:/g, T('Disponível em:')).replace(/Acesso em:/g, T('Acesso em:'));
        if (ms) v = v.replace(rxMes, function (m, a, mes) { return a + ms[pt.indexOf(mes)]; });
        if (v !== n.nodeValue) n.nodeValue = v;
      }
    });
  });
}
/* tipografia do idioma de chegada: aspas e espaços da pontuação francesa */
function tipografiaIdioma(livro) {
  var b = lingBase();
  livro.secoes.forEach(function (s) {
    var w = livro.doc.createTreeWalker(s.cont, NodeFilter.SHOW_TEXT, null), n, nos = [];
    while ((n = w.nextNode())) nos.push(n);
    nos.forEach(function (n) {
      if (n.parentNode.closest('pre,code,p.ref,[lang]:not([lang^="pt"])')) return;
      var v = n.nodeValue;
      if (b === 'fr') v = v.replace(/“\s*/g, '«\u00A0').replace(/\s*”/g, '\u00A0»').replace(/([^\s\d])\s*([;!?])(?=\s|$|[»)\]])/g, '$1\u202F$2').replace(/([^\s\d:\/])\s*:(?=\s|$)/g, '$1\u00A0:');
      else if (b === 'es') v = v.replace(/“/g, '«').replace(/”/g, '»');
      else if (b === 'de') v = v.replace(/[“”]/g, function (c) { return c === '“' ? '„' : '“'; });
      if (v !== n.nodeValue) n.nodeValue = v;
    });
  });
}

/* ── verificação automática de cada segmento traduzido ── */
var TRAD_TERMOS_IND = [];   // expressões em línguas indígenas do livro (glossário: categoria indigena, decisão manter)
var PT_RESIDUO = /\b(não|também|são|então|você|pelo|pela|pelos|pelas|isso|aquilo|está|estão|têm|através|após|porém|contudo|entretanto|sobretudo|ainda|já|onde|quando|cujo|cuja)\b|ções\b|ção\b/gi;
function numerosDe(s) { return (String(s).replace(/<[^>]+>/g, ' ').match(/\d+(?:[.,\u00A0\u202F ]\d{3})*(?:[.,]\d+)?/g) || []).map(function (x) { return x.replace(/[.,\u00A0\u202F ]/g, ''); }); }
function citacoesDe(s) { var out = [], rx = /\b([A-ZÀ-Ý][A-ZÀ-Ý'’-]+(?:\s+[A-ZÀ-Ý][A-ZÀ-Ý'’-]+)*)(?=,\s*(?:\d{4}|s\.\s?d\.)|\s+et\s+al\.)/g, m; s = String(s).replace(/<[^>]+>/g, ''); while ((m = rx.exec(s))) if (m[1].length > 2) out.push(m[1]); return out; }
function verificarSeg(seg, t) {
  var prob = [];
  if (!t || !t.trim()) return ['tradução vazia'];
  if (!seg.virtual) { var r = deMarcacao(t, seg.mapa, seg.el.ownerDocument); if (r.erro) prob.push('formatação: ' + r.erro); }
  var ns = numerosDe(seg.src), nt = numerosDe(t).slice();
  var faltam = ns.filter(function (x) { var i = nt.indexOf(x); if (i >= 0) { nt.splice(i, 1); return false; } return true; });
  if (faltam.length) prob.push('número ausente ou alterado: ' + faltam.slice(0, 4).join(', '));
  var ct = desescMarc(t);
  citacoesDe(seg.src).forEach(function (c) { if (ct.indexOf(c) < 0) prob.push('chamada autor-data alterada: ' + c); });
  if (seg.tipo !== 'sigla') {
    var palavras = ct.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length, res = (ct.replace(/\[[^\]]*\]/g, '').match(PT_RESIDUO) || []).length;
    if (res >= 2 && res / Math.max(palavras, 1) > 0.05) prob.push('trecho aparentemente não traduzido (português remanescente)');
  }
  var ls = seg.src.replace(/<[^>]+>/g, '').length, lt = t.replace(/<[^>]+>/g, '').length;
  if (ls > 60 && (lt / ls < 0.45 || lt / ls > 2.2)) prob.push('extensão desproporcional ao original (possível omissão ou acréscimo)');
  if (/[—–]/.test(ct) && !/[—–]/.test(desescMarc(seg.src))) prob.push('travessão como pontuação');
  // palavras, expressões e citações em terena ou outra língua indígena: idênticas ao original, letra por letra
  var sp = desescMarc(seg.src).replace(/<[^>]+>/g, ''), tp = ct.replace(/<[^>]+>/g, '');
  TRAD_TERMOS_IND.forEach(function (termo) {
    var rx = new RegExp('(^|[^\\p{L}])(' + termo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?=$|[^\\p{L}])', 'giu'), m;
    while ((m = rx.exec(sp))) { if (tp.indexOf(m[2]) < 0) { prob.push('expressão em língua indígena alterada ou traduzida: ' + m[2]); break; } }
  });
  if (HAB()) HAB().verificar(lingBase(), seg.src, t, seg.tipo).forEach(function (x) { if (prob.indexOf(x) < 0) prob.push(x); });
  return prob;
}

/* ── prompts ── */
function sisGlossario(lng) {
  return 'Você é terminólogo e pesquisador jurídico, com domínio de direito constitucional brasileiro, direito internacional dos direitos humanos, direito dos povos indígenas, propriedade intelectual, antropologia, etnologia indígena, história e geografia do Brasil. ' +
    'Vai preparar o glossário obrigatório da tradução de um livro acadêmico do português do Brasil para ' + NOME_LINGUA[lng] + '.\n' +
    'Para cada termo candidato, defina o equivalente que a tradução deve usar. Categorias: juridico (leis, institutos, tribunais, decisões, instrumentos internacionais), instituicao (órgãos, entidades, programas, conselhos), indigena (etnônimos, palavras em línguas indígenas, nomes de aldeias e terras indígenas), geografia (biomas, rios, regiões, unidades da federação), conceito (termos técnicos e acadêmicos), sigla.\n' +
    'Decisões: "traduzir" (usar o equivalente), "manter" (fica como no original, p. ex. palavras em língua indígena, nomes de pessoas, aldeias e lugares), "manter-sigla" (a sigla fica no original e o nome por extenso é traduzido).\n' +
    'Regras: (1) para tratados, convenções, declarações, relatórios e órgãos internacionais (ONU, OIT, OEA, Comissão e Corte Interamericana, UNESCO, OMPI, CDB) use a denominação oficial no idioma de chegada e confirme-a na web, de preferência em fontes oficiais (un.org, ohchr.org, ilo.org, oas.org, corteidh.or.cr, wipo.int, unesco.org, cbd.int); (2) para leis e órgãos brasileiros sem equivalente, adote a tradução descritiva mais usada na literatura jurídica e em documentos oficiais de organismos internacionais sobre o Brasil; (3) etnônimos ficam na forma do original (com maiúscula e sem flexão), e palavras, expressões e citações em terena, guarani ou outra língua indígena ficam idênticas ao original: classifique-as como categoria "indigena" e decisão "manter", com "alvo" igual ao original; (4) nunca invente denominação oficial: se não houver versão oficial, diga em "fonte" que é tradução descritiva; (5) informe a URL consultada em "fonte" quando pesquisar.\n' +
    'Ao final da resposta, devolva um único bloco ```json``` com {"termos":[{"pt":"…","alvo":"…","categoria":"…","decisao":"…","fonte":"…"}]}, incluindo todos os termos candidatos que exigem decisão (pode omitir palavras comuns sem ambiguidade).' + (HAB() ? HAB().texto(lng.slice(0, 2), 'glossario') : '');
}
function sisTraducao(lng, glossario) {
  var b = lng.slice(0, 2);
  var tipog = { en: 'aspas “ ” e ‘ ’; maiúsculas de título no estilo Chicago nos títulos', fr: 'aspas « » com espaço inseparável interno; espaço fino inseparável antes de ; ! ? e espaço inseparável antes de :; maiúscula só na primeira palavra dos títulos', es: 'comillas « » (e “ ” dentro delas); ¿ ? e ¡ !; maiúscula só na primeira palavra dos títulos', de: 'aspas „ “ e ‚ ‘; substantivos com maiúscula; ortografia reformada' }[b];
  return 'Você é tradutor jurídico sênior, com o rigor de um tradutor público juramentado e especialização em direito constitucional, direito internacional dos direitos humanos, direito dos povos indígenas e propriedade intelectual, e em antropologia, etnologia indígena, história e geografia. ' +
    'Traduz do português do Brasil para ' + NOME_LINGUA[lng] + ' um livro acadêmico de autoria indígena, com qualidade de publicação.\n\nPRINCÍPIOS\n' +
    '1. Fidelidade integral: traduza tudo, sem omitir, resumir, acrescentar, explicar nem alterar o argumento. Preserve o registro, o tom e a voz dos autores, inclusive a primeira pessoa e as marcas de oralidade.\n' +
    '2. Terminologia: o GLOSSÁRIO abaixo é obrigatório e deve ser seguido de forma idêntica em todo o livro. Termos marcados "manter" ficam como no original.\n' +
    '3. Instrumentos e órgãos internacionais: use a denominação oficial e, ao citar ou parafrasear o texto de tratado, convenção, declaração ou decisão, a redação oficial no idioma de chegada quando a conhecer com segurança; se não houver versão oficial ou houver dúvida, traduza com fidelidade, sem inventar redação oficial.\n' +
    '4. Direito brasileiro: traduza a denominação de leis, decretos, órgãos e institutos conforme o glossário; mantenha número e ano (ex.: Lei nº 6.001/1973 com o número no padrão do idioma). "art." e "inciso" seguem a forma usual do idioma jurídico de chegada.\n' +
    '5. Línguas indígenas e nomes: palavras, expressões, frases, cantos e citações em terena, guarani ou qualquer outra língua indígena são copiados EXATAMENTE como no original, letra por letra, com apóstrofos, acentos, til e maiúsculas, sem traduzir, adaptar, transliterar nem corrigir; quando o original traz ao lado a explicação em português (entre parênteses, após vírgula ou dois-pontos), traduza só essa explicação. Etnônimos (Terena, Guarani, Kaiowá…) ficam na forma do original, com maiúscula e sem flexão, em qualquer idioma. Não traduza nomes de pessoas, aldeias, terras indígenas, rios e lugares. Siglas ficam no original.\n' +
    '6. Citações e referências: mantenha intactas as chamadas autor-data (SILVA, 2020, p. 15), "et al.", "apud", "In:" e as chamadas de nota. Citações diretas de fontes em português são traduzidas. Se a citação reproduz texto publicado originalmente no idioma de chegada e você conhece com segurança a redação original exata, use-a.\n' +
    '7. Números e datas: preserve todos os números em algarismos; adapte separadores e formato de datas às normas do idioma.\n' +
    '8. Tipografia do idioma: ' + tipog + '. Não use travessão (— ou –) como pontuação: use vírgula, dois-pontos ou parênteses.\n' +
    '9. Formatação: o texto traz marcas <gN>…</gN> (itálico, negrito, links, sobrescritos) e <xN/> (chamadas de nota, âncoras, rótulos e imagens, que não se traduzem). Reproduza TODAS as marcas, cada uma uma única vez e com o mesmo número, envolvendo as palavras correspondentes da tradução (a posição pode mudar conforme a sintaxe). Não crie marcas. Mantenha os escapes &amp; &lt; &gt;.\n' +
    '10. Tipos de segmento: "titulo" (título de capítulo ou seção: sem ponto final, regras de maiúsculas do idioma; preserve a numeração inicial); "sigla" (nome por extenso de uma sigla: mantenha o nome oficial em português e acrescente a tradução entre colchetes, ex.: Fundação Nacional dos Povos Indígenas [tradução]); "indice" (termo de índice remissivo: use exatamente a forma empregada no corpo da tradução e no glossário); "meta" (título do livro, sinopse, palavras-chave e textos editoriais).\n' +
    'Devolva somente o JSON pedido, com um item para cada id recebido.' + (HAB() ? HAB().texto(b, 'traducao') : '') + '\n\nGLOSSÁRIO (português ⇒ ' + NOME_LINGUA[lng] + ')\n' + glossario;
}
function sisRevisao(lng, glossario) {
  return 'Você é auditor técnico sênior de tradução, com domínio nativo de ' + NOME_LINGUA[lng] + ', com especialização jurídica (direitos humanos, direito indígena, direito constitucional brasileiro, propriedade intelectual) e em antropologia, história e geografia. ' +
    'Recebe pares (original em português do Brasil, tradução) de um livro acadêmico. Compare frase a frase e corrija apenas erros reais: sentido alterado, omissão ou acréscimo, termo jurídico ou técnico impreciso, desvio do glossário, falso cognato, número, data ou chamada autor-data alterados, etnônimo, nome próprio ou expressão em língua indígena traduzidos ou alterados (devem ser idênticos ao original, letra por letra; só a explicação em português que os acompanha é traduzida), gramática, ortografia, regência, concordância, tipografia do idioma, travessão usado como pontuação, marcas <gN>…</gN> e <xN/> perdidas, repetidas ou deslocadas. ' +
    'Não reescreva por preferência de estilo. Para cada segmento que precise de correção, devolva a tradução completa já corrigida (com todas as marcas), o tipo, a gravidade e o motivo em português (até 160 caracteres). Segmentos corretos não aparecem na resposta.' + (HAB() ? HAB().texto(lng.slice(0, 2), 'revisao') : '') + '\n\nGLOSSÁRIO\n' + glossario;
}
/* auditoria independente (habilidade): auditor que não participou da tradução, sem o histórico das rodadas anteriores */
function sisAuditoria(lng, glossario) {
  return 'Auditor técnico sênior de tradução, com domínio nativo de ' + NOME_LINGUA[lng] + ' e especialização jurídica (direitos humanos, direito indígena, direito constitucional brasileiro, propriedade intelectual), em antropologia, história e geografia. ' +
    'Recebe pares (original em português do Brasil, tradução) de um livro acadêmico. Para cada segmento com erro real, devolva a tradução completa corrigida (com todas as marcas <gN>…</gN> e <xN/>), o tipo, a gravidade e o motivo em português (até 160 caracteres). Segmentos corretos não aparecem na resposta.' +
    (HAB() ? HAB().texto(lng.slice(0, 2), 'auditoria') + HAB().texto(lng.slice(0, 2), 'revisao') : '') + '\n\nGLOSSÁRIO\n' + glossario;
}
var SCHEMA_FATOS = { type: 'object', additionalProperties: false, required: ['itens'], properties: { itens: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'situacao', 'observacao', 'fonte'], properties: { id: { type: 'string' }, situacao: { type: 'string', enum: ['confirmado', 'divergente', 'não localizado'] }, observacao: { type: 'string' }, fonte: { type: 'string' } } } } } };
/* verificação em fonte primária (habilidade, opcional): leis, datas, números e nomes oficiais conferidos na web; só informa, não altera o texto */
async function verificarFatos(segs, lng, prog, relato) {
  var rxF = /\b(Lei|Decreto|Portaria|Resolução|Instrução Normativa|Emenda Constitucional|Medida Provisória|Convenção|Declaração|Tratado|Protocolo|art\.|artigo|processo|registro)\b|\d+([.,]\d+)?\s?%|\b(1[5-9]|20)\d{2}\b/i;
  var alvo = segs.filter(function (s) { return s.tipo === 'texto' && !s.virtual && rxF.test(desescMarc(s.src).replace(/<[^>]+>/g, '')); });
  var lotes = []; for (var i = 0; i < alvo.length; i += 12) lotes.push(alvo.slice(i, i + 12));
  var sis = habTexto('fatos') || 'Confira os dados de fato em fontes primárias e informe confirmado, divergente ou não localizado, com a fonte.', out = [];
  for (var j = 0; j < lotes.length; j++) {
    prog('Verificação em fonte primária: ' + (j + 1) + '/' + lotes.length + ' lotes');
    try {
      var texto = await svcTrad({ sistema: sis, conteudo: JSON.stringify({ trechos: lotes[j].map(function (s) { return { id: s.id, original: desescMarc(s.src).replace(/<[^>]+>/g, '') }; }) }) + '\n\nAo final, devolva um bloco ```json``` com {"itens":[{"id":"…","situacao":"confirmado|divergente|não localizado","observacao":"…","fonte":"…"}]} só para os trechos com dado a conferir.', web: 8, effort: 'high', maxTokens: 32000 });
      var r = jsonDoTexto(texto);
      if (!r) r = await svcTrad({ sistema: 'Converta a lista do texto recebido para o JSON pedido, sem alterar nenhum valor.', conteudo: texto, schema: SCHEMA_FATOS, effort: 'low', maxTokens: 16000 });
      var por = {}; lotes[j].forEach(function (s) { por[s.id] = s; });
      (r.itens || []).forEach(function (x) { if (por[x.id]) out.push({ seg: por[x.id], situacao: x.situacao, observacao: x.observacao, fonte: x.fonte }); });
    } catch (e) {
      if (e.fatal) throw e;
      if (e.status === 400 || /web_search|tool/i.test(e.message)) { relato.push('Verificação em fonte primária interrompida: pesquisa na web indisponível nesta conta (' + e.message + ').'); break; }
      relato.push('Verificação em fonte primária de um lote não concluída: ' + e.message);
    }
  }
  var div = out.filter(function (x) { return x.situacao !== 'confirmado'; }).length;
  relato.push('Verificação em fonte primária: ' + alvo.length + ' trechos com dados de fato; ' + out.length + ' itens conferidos; ' + div + ' divergentes ou não localizados (ver relatório).');
  return out;
}

var SCHEMA_TRAD = { type: 'object', additionalProperties: false, required: ['segmentos'], properties: { segmentos: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 't'], properties: { id: { type: 'string' }, t: { type: 'string' } } } } } };
var SCHEMA_REV = { type: 'object', additionalProperties: false, required: ['correcoes'], properties: { correcoes: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 't', 'tipo', 'gravidade', 'motivo'], properties: { id: { type: 'string' }, t: { type: 'string' }, tipo: { type: 'string', enum: ['sentido', 'omissão', 'acréscimo', 'terminologia', 'glossário', 'número', 'citação', 'nome próprio', 'gramática', 'ortografia', 'tipografia', 'formatação', 'registro'] }, gravidade: { type: 'string', enum: ['alta', 'média', 'baixa'] }, motivo: { type: 'string' } } } } } };
var SCHEMA_GLOS = { type: 'object', additionalProperties: false, required: ['termos'], properties: { termos: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['pt', 'alvo', 'categoria', 'decisao', 'fonte'], properties: { pt: { type: 'string' }, alvo: { type: 'string' }, categoria: { type: 'string' }, decisao: { type: 'string' }, fonte: { type: 'string' } } } } } };

/* candidatos ao glossário: siglas, termos do índice, títulos, legislação, nomes institucionais, itálicos */
function candidatosGlossario(livro, termosIndice) {
  var cont = {}, ctx = {};
  function add(t, c) { t = String(t || '').replace(/\s+/g, ' ').trim().replace(/[.,;:]$/, ''); if (t.length < 3 || t.length > 120) return; cont[t] = (cont[t] || 0) + 1; if (c && !ctx[t]) ctx[t] = c; }
  (livro.siglas || []).forEach(function (x) { add(x.sigla + ' (' + x.nome + ')'); });
  (termosIndice || []).forEach(function (t) { add(t); add(t); });
  var rxLeg = /\b(?:Lei(?: Complementar)?|Decreto(?:-Lei)?|Portaria|Resolução|Instrução Normativa|Emenda Constitucional|Medida Provisória|Projeto de Lei|Convenção|Declaração|Pacto|Protocolo|Acordo|Tratado|Constituição|Estatuto|Código|Súmula|Recurso Extraordinário|Ação Direta|Arguição de Descumprimento|Opinião Consultiva|Caso)\b[^.;:()\n]{0,90}/g;
  var rxInst = /\b(?:[A-ZÁÉÍÓÚÂÊÔÃÕÇ][\wÀ-ÿ-]+(?:\s+(?:de|da|do|dos|das|e|para|sobre|em)\s+|\s+)){1,7}[A-ZÁÉÍÓÚÂÊÔÃÕÇ][\wÀ-ÿ-]+/g;
  livro.secoes.forEach(function (s) {
    add(s.titulo);
    s.cont.querySelectorAll('h2,h3,h4').forEach(function (h) { add(txt(h).replace(/^\d+(\.\d+)*\s*/, '')); });
    s.cont.querySelectorAll('p:not(.ref),li,td,blockquote,aside').forEach(function (p) {
      var t = txt(p), m;
      while ((m = rxLeg.exec(t))) add(m[0], t.slice(Math.max(0, m.index - 60), m.index + 140));
      while ((m = rxInst.exec(t))) if (m.index > 0 && !/[.!?]\s*$/.test(t.slice(0, m.index))) add(m[0], t.slice(Math.max(0, m.index - 60), m.index + 140));
    });
    s.cont.querySelectorAll('p:not(.ref) i, p:not(.ref) em, li i, li em').forEach(function (e) { var t = txt(e); if (t.split(/\s+/).length <= 5) add(t, txt(e.parentNode).slice(0, 160)); });
    // palavras com grafia de línguas indígenas (k, w, y, ỹ, ñ, apóstrofo interno), sozinhas ou em sequência
    s.cont.querySelectorAll('p:not(.ref),li,td,blockquote,h2,h3,h4').forEach(function (p) {
      var t = txt(p), rxInd = /(?:[A-Za-zÀ-ÿĩũẽỹ]*(?:[kwyỹĩũẽñ]|[a-zà-ÿ][’'][a-zà-ÿ])[A-Za-zÀ-ÿĩũẽỹ’'-]*)(?:\s+[A-Za-zÀ-ÿĩũẽỹ’'-]*(?:[kwyỹĩũẽñ]|[a-zà-ÿ][’'][a-zà-ÿ])[A-Za-zÀ-ÿĩũẽỹ’'-]*)*/gi, m;
      while ((m = rxInd.exec(t))) { var w = m[0]; if (w.length >= 4 && !/^(d|n|l|D|N|L)[’']/.test(w)) { add(w, t.slice(Math.max(0, m.index - 60), m.index + 120)); add(w); } }
    });
  });
  return Object.keys(cont).filter(function (t) { return cont[t] >= 2 || /^(Lei|Decreto|Convenção|Declaração|Constituição|Estatuto|Pacto|Protocolo|Caso|Opinião)/.test(t); })
    .sort(function (a, b) { return cont[b] - cont[a]; }).slice(0, 480).map(function (t) { return { termo: t, n: cont[t], contexto: ctx[t] || '' }; });
}
function jsonDoTexto(t) {
  var m = /```json\s*([\s\S]*?)```/i.exec(t) || /(\{[\s\S]*"termos"[\s\S]*\})\s*$/.exec(t);
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch (e) { return null; }
}
async function montarGlossario(livro, lng, termosIndice, prog, relato) {
  var cand = candidatosGlossario(livro, termosIndice), termos = [], web = 12;
  for (var i = 0; i < cand.length; i += 120) {
    var lote = cand.slice(i, i + 120);
    prog('Glossário: pesquisa terminológica (' + Math.min(i + 120, cand.length) + '/' + cand.length + ' termos)');
    var conteudo = 'Livro: ' + (obra.titulo || '') + (obra.subtitulo ? ': ' + obra.subtitulo : '') + '\nTermos candidatos (com frequência e contexto):\n' + lote.map(function (c) { return '- ' + c.termo + ' (' + c.n + '×)' + (c.contexto ? ' | contexto: ' + c.contexto.replace(/\s+/g, ' ') : ''); }).join('\n');
    var r = null;
    try {
      var texto = await svcTrad({ sistema: sisGlossario(lng), conteudo: conteudo, web: web, effort: 'high', maxTokens: 48000 });
      r = jsonDoTexto(texto);
      if (!r) r = await svcTrad({ sistema: 'Converta a lista de termos do texto recebido para o JSON pedido, sem alterar nenhum valor.', conteudo: texto, schema: SCHEMA_GLOS, effort: 'low', maxTokens: 32000 });
    } catch (e) {
      if (web && (e.status === 400 || /web_search|tool/i.test(e.message))) { web = 0; relato.push('Pesquisa na web indisponível nesta conta da API; o glossário foi feito sem consulta online (' + e.message + ').'); i -= 120; continue; }
      throw e;
    }
    (r && r.termos || []).forEach(function (x) { if (x && x.pt && x.alvo) termos.push(x); });
  }
  return termos;
}
function glossarioTexto(termosSug, editor) {
  var linhas = [], vistos = {};
  String(editor || '').split('\n').forEach(function (l) { var m = /^\s*(.+?)\s*(?:=|⇒|=>|->)\s*(.+?)\s*$/.exec(l); if (m) { vistos[m[1].toLowerCase()] = 1; linhas.push(m[1] + ' ⇒ ' + m[2] + ' [definido pela Editora]'); } });
  (termosSug || []).forEach(function (x) { if (vistos[String(x.pt).toLowerCase()]) return; vistos[String(x.pt).toLowerCase()] = 1; linhas.push(x.pt + ' ⇒ ' + x.alvo + ' [' + x.categoria + '; ' + x.decisao + ']'); });
  return linhas.join('\n');
}

/* tradução em lotes, com memória, verificação, nova tentativa e revisão bilíngue */
async function traduzirSegmentos(segs, lng, glossario, prog, relato) {
  var chaves = await Promise.all(segs.map(function (s) { return resumoHash(lng + '|' + s.tipo + '|' + s.src); }));
  segs.forEach(function (s, i) { s.k = chaves[i]; s.id = 's' + (i + 1); });
  var mem = await tmLer(chaves), novos = [];
  segs.forEach(function (s) { var m = mem[s.k]; if (m && m.t && !verificarSeg(s, m.t).some(function (p) { return /formatação|vazia/.test(p); })) { s.t = m.t; s.origem = m.origem || 'memória'; s.revisado = !!m.revisado; } });
  var pend = segs.filter(function (s) { return !s.t; });
  relato.push(segs.length + ' segmentos; ' + (segs.length - pend.length) + ' recuperados da memória de tradução.');
  if (TRAD_ASSIST) {
    // tradução assistida (sem chave): o que falta vai num pacote de lotes; com tudo na memória, a edição é composta
    if (pend.length) { var ex = new Error('faltam ' + pend.length + ' trechos para a tradução assistida'); ex.assistida = true; ex.pacote = pacoteAssistido(pend, segs.length, lng, glossario); throw ex; }
    segs.forEach(function (s) { s.prob = verificarSeg(s, s.t); });
    relato.push('Tradução assistida: todos os trechos vieram da memória de tradução (traduzidos, revisados e auditados fora do motor pela habilidade do idioma); verificações automáticas refeitas aqui.');
    return [];
  }
  var sis = sisTraducao(lng, glossario);
  // lotes por seção, até ~5.000 caracteres
  var lotes = [], atual = [], tam = 0;
  pend.forEach(function (s) { if (atual.length && (tam + s.src.length > 5000 || atual.length >= 60 || atual[0].secao !== s.secao)) { lotes.push(atual); atual = []; tam = 0; } atual.push(s); tam += s.src.length; });
  if (atual.length) lotes.push(atual);
  var feitos = 0, idx = 0;
  function memoria(lista) { return tmGravar(lista.filter(function (s) { return s.t && !verificarSeg(s, s.t).some(function (p) { return /formatação|vazia/.test(p); }); }).map(function (s) { return { k: s.k, v: { src: s.src, t: s.t, lng: lng, tipo: s.tipo, origem: s.origem === 'humano' ? 'humano' : 'auto', revisado: !!s.revisado, data: new Date().toISOString() } }; })); }
  async function traduzLote(lote, aviso) {
    var conteudo = JSON.stringify({ secao: lote[0].secao, observacao: aviso || undefined, segmentos: lote.map(function (s) { return { id: s.id, tipo: s.tipo, texto: s.src }; }) });
    var r = await svcTrad({ sistema: sis, conteudo: conteudo, schema: SCHEMA_TRAD, effort: 'high', maxTokens: 32000 });
    var por = {}; (r.segmentos || []).forEach(function (x) { por[x.id] = x.t; });
    lote.forEach(function (s) { if (por[s.id] != null) { s.t = por[s.id]; s.origem = 'tradução'; } });
    await memoria(lote);
  }
  async function trabalhador() {
    while (idx < lotes.length) {
      var lote = lotes[idx++];
      try { await traduzLote(lote); } catch (e) { if (e.fatal) throw e; relato.push('Lote de “' + lote[0].secao + '”: ' + e.message + '; repetido em partes menores.'); for (var q = 0; q < lote.length; q += 8) { try { await traduzLote(lote.slice(q, q + 8)); } catch (e2) { if (e2.fatal) throw e2; relato.push('Falha persistente em “' + lote[0].secao + '”: ' + e2.message); } } }
      feitos++; prog('Tradução: ' + feitos + '/' + lotes.length + ' lotes');
    }
  }
  await Promise.all([trabalhador(), trabalhador(), trabalhador()]);
  // verificação automática e nova tentativa individual, com o problema apontado
  var falhos = segs.filter(function (s) { s.prob = verificarSeg(s, s.t); return s.prob.length; });
  for (var f = 0; f < falhos.length; f++) {
    var s = falhos[f]; prog('Verificação: corrigindo ' + (f + 1) + '/' + falhos.length + ' segmentos apontados');
    try {
      var ant = s.t;
      await traduzLote([s], 'A tradução anterior deste segmento foi recusada pela verificação automática: ' + s.prob.join('; ') + '. Tradução recusada: ' + (ant || '(vazia)') + '. Refaça-a corrigindo esses pontos.');
      var np = verificarSeg(s, s.t); if (np.length >= s.prob.length && ant && !verificarSeg(s, ant).some(function (p) { return /formatação|vazia/.test(p); })) { s.t = ant; } else s.prob = np;
    } catch (e) {}
    s.prob = verificarSeg(s, s.t);
  }
  // revisão bilíngue independente
  var revisar = segs.filter(function (s) { return s.t && !s.revisado; }), rlotes = [], ra = [], rt = 0;
  revisar.forEach(function (s) { if (ra.length && (rt + s.src.length > 6000 || ra.length >= 50)) { rlotes.push(ra); ra = []; rt = 0; } ra.push(s); rt += s.src.length; });
  if (ra.length) rlotes.push(ra);
  var sisR = sisRevisao(lng, glossario), ri = 0, rf = 0, correcoes = [];
  async function revisor() {
    while (ri < rlotes.length) {
      var lote = rlotes[ri++];
      try {
        var r = await svcTrad({ sistema: sisR, conteudo: JSON.stringify({ pares: lote.map(function (s) { return { id: s.id, tipo: s.tipo, original: s.src, traducao: s.t, verificacao: s.prob && s.prob.length ? s.prob : undefined }; }) }), schema: SCHEMA_REV, effort: 'high', maxTokens: 32000 });
        var por = {}; lote.forEach(function (s) { por[s.id] = s; });
        (r.correcoes || []).forEach(function (c) {
          var s = por[c.id]; if (!s || !c.t || c.t === s.t) return;
          var pn = verificarSeg(s, c.t);
          if (pn.some(function (p) { return /formatação|vazia/.test(p); })) return;
          correcoes.push({ seg: s, antes: s.t, depois: c.t, tipo: c.tipo, gravidade: c.gravidade, motivo: c.motivo });
          s.t = c.t; s.prob = pn;
        });
        lote.forEach(function (s) { s.revisado = true; });
        await memoria(lote);
      } catch (e) { if (e.fatal) throw e; relato.push('Revisão de um lote não concluída: ' + e.message); }
      rf++; prog('Revisão bilíngue: ' + rf + '/' + rlotes.length + ' lotes');
    }
  }
  await Promise.all([revisor(), revisor(), revisor()]);
  // auditoria independente (habilidade): nova rodada por auditor que não participou da tradução
  var rodadas = +habParam('rodadasRevisao', 1), tamA = +habParam('loteAuditoria', 40);
  if (rodadas >= 2) {
    var sisA = sisAuditoria(lng, glossario), alotes = [], aa = [], at = 0, ai = 0, af = 0, nA = 0;
    segs.filter(function (s) { return s.t; }).forEach(function (s) { if (aa.length && (at + s.src.length > 6000 || aa.length >= tamA)) { alotes.push(aa); aa = []; at = 0; } aa.push(s); at += s.src.length; });
    if (aa.length) alotes.push(aa);
    var auditor = async function () {
      while (ai < alotes.length) {
        var lote = alotes[ai++];
        try {
          var r = await svcTrad({ sistema: sisA, conteudo: JSON.stringify({ pares: lote.map(function (s) { return { id: s.id, tipo: s.tipo, original: s.src, traducao: s.t }; }) }), schema: SCHEMA_REV, effort: 'high', maxTokens: 32000 });
          var por = {}; lote.forEach(function (s) { por[s.id] = s; });
          (r.correcoes || []).forEach(function (c) {
            var s = por[c.id]; if (!s || !c.t || c.t === s.t) return;
            var pn = verificarSeg(s, c.t); if (pn.some(function (p) { return /formatação|vazia/.test(p); })) return;
            correcoes.push({ seg: s, antes: s.t, depois: c.t, tipo: c.tipo, gravidade: c.gravidade, motivo: 'auditoria independente: ' + c.motivo, rodada: 'auditoria' });
            s.t = c.t; s.prob = pn; nA++;
          });
          await memoria(lote);
        } catch (e) { if (e.fatal) throw e; relato.push('Auditoria independente de um lote não concluída: ' + e.message); }
        af++; prog('Auditoria independente: ' + af + '/' + alotes.length + ' lotes');
      }
    };
    await Promise.all([auditor(), auditor(), auditor()]);
    TRAD_AUDIT = nA; relato.push('Auditoria independente da tradução: ' + alotes.length + ' lotes, ' + nA + ' correções.');
  }
  TRAD_FATOS = HAB() && HAB().verificarFatos() ? await verificarFatos(segs, lng, prog, relato) : [];
  await memoria(segs);
  return correcoes;

}

/* ── edição traduzida completa ── */
async function traduzirEdicao(b, prog, opts) {
  var tc = tradCfg(b), lng = tc.variante, relato = [];
  TRAD_ASSIST = !!(opts && opts.assistida);
  if (!estado.entrada) throw new Error('Envie o manuscrito e gere a edição em português primeiro.');
  if (!chaveServico() && !TRAD_ASSIST) throw new Error('Configure a chave de acesso no painel para traduzir, ou use a tradução assistida (sem chave).');
  var antes = { u: clone(TRAD_USO) };
  LINGUA = lng; TRAD_LIVRE = {};
  try {
    prog('Preparando o livro');
    var opcoes = { numeracao: obra.numeracao, indice: obra.indice, dedicatoria: obra.dedicatoria, epigrafe: obra.epigrafe, correcoes: obra.correcoes, estiloCitacao: obra.estiloCitacao };
    var livro = await processar(estado.entrada, opcoes, function () {});
    await processarIlustracoes(livro);
    marcarLinguas(livro, obra);
    conferirConsistencia(livro);
    (estado.titulosSug || []).forEach(function (x) { (livro.titulosAuto || []).forEach(function (y) { if (y.item.id === x.id) { y.no.nodeValue = x.t; y.item.titulo = x.t; } }); });
    var doc = livro.doc;
    protegerRotulos(livro, doc);
    var termosIndice = String(obra.termosIndice || '').split(/\n|;/).concat(livro.termosIndice || []).map(function (t) { return t.trim(); }).filter(function (t, i, a) { return t && a.indexOf(t) === i; });
    // glossário (reaproveitado entre execuções; refeito quando o editor pede)
    var termosSug = tc.glossarioSug;
    if ((!termosSug || !termosSug.length) && TRAD_ASSIST) termosSug = [];
    else if (!termosSug || !termosSug.length) { termosSug = await montarGlossario(livro, lng, termosIndice, prog, relato); tradGuardar(b, { glossarioSug: termosSug }); }
    // glossário base da habilidade: as soluções já confirmadas prevalecem sobre a pesquisa automática; as decisões da Editora prevalecem sobre tudo
    TRAD_FATOS = []; TRAD_AUDIT = 0;
    if (HAB()) {
      var gb = HAB().glossarioBase(b);
      if (gb.length) { termosSug = (termosSug || []).filter(function (x) { return !gb.some(function (g) { return String(g.pt).toLowerCase() === String(x.pt).toLowerCase(); }); }); termosSug = gb.concat(termosSug); }
      HAB().definirGlossario(b, termosSug);
      if (HAB().rotulo(b)) relato.push('Habilidade de tradução aplicada: ' + HAB().rotulo(b) + '; glossário base com ' + gb.length + ' termos confirmados.');
    }
    TRAD_TERMOS_IND = (termosSug || []).filter(function (x) { return /indigena/i.test(x.categoria) && /manter/i.test(x.decisao); }).map(function (x) { return String(x.pt).trim(); })
      .concat(String(tc.glossario || '').split('\n').map(function (l) { var m = /^\s*(.+?)\s*=\s*(.+?)\s*$/.exec(l); return m && m[1] === m[2] ? m[1] : ''; }))
      .filter(function (t, i, a) { return t && t.length >= 3 && a.indexOf(t) === i; });
    if (TRAD_TERMOS_IND.length) relato.push(TRAD_TERMOS_IND.length + ' expressões em línguas indígenas protegidas (reproduzidas exatamente como no original): ' + TRAD_TERMOS_IND.slice(0, 12).join(', ') + (TRAD_TERMOS_IND.length > 12 ? '…' : '') + '.');
    var glossario = glossarioTexto(termosSug, tc.glossario) + '\n' + Object.keys(TIPOS_I18N[b]).map(function (k) { return k + ' ⇒ ' + TIPOS_I18N[b][k] + ' [rótulo de ilustração ou tabela]'; }).join('\n') + '\nFonte: ⇒ ' + ({ en: 'Source:', fr: 'Source :', es: 'Fuente:', de: 'Quelle:' }[b]) + '\nNota: ⇒ ' + ({ en: 'Note:', fr: 'Note :', es: 'Nota:', de: 'Anmerkung:' }[b]);
    // segmentos do texto e da estrutura
    var segs = [];
    livro.secoes.forEach(function (s) {
      if (s.titulo) segs.push(segVirtual(s.titulo, 'titulo', s.titulo, function (t) { s.titulo = t; }));
      coletarSegmentos(s.cont, doc, segs, { titulo: s.titulo });
    });
    (livro.siglas || []).forEach(function (x) { segs.push(segVirtual(x.nome, 'sigla', 'Lista de siglas', function (t) { x.nome = t; })); });
    var termosT = termosIndice.slice();
    termosIndice.forEach(function (t, i) { segs.push(segVirtual(t, 'indice', 'Índice remissivo', function (v) { termosT[i] = v; })); });
    var oT = clone(obra);
    function meta(campo, valor, f) { if (valor && String(valor).trim()) segs.push(segVirtual(valor, 'meta', 'Dados da obra', f || function (t) { oT[campo] = t; })); }
    if (!tc.titulo) meta('titulo', obra.titulo); if (!tc.subtitulo) meta('subtitulo', obra.subtitulo);
    meta('sinopse', obra.sinopse);
    String(obra.palavrasChave || '').split(/;|\n/).map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (k, i) { meta('pc', k, function (t) { (oT._pc = oT._pc || [])[i] = t; }); });
    function livre(v) { if (v && String(v).trim()) meta('', v, function (t) { TRAD_LIVRE[v] = t; }); }
    if (obra.ctDeclaracao) livre(obra.ctTexto);
    livre((obra.notaPrograma || '').trim());
    if ((obra.direitosTexto || '').trim()) livre(obra.direitosTexto.trim().replace(/^©\s*\d{4}\s*[^.]*\.\s*/, ''));
    if (cfg.editora.conselhoAto) livre('Constituído e ' + cfg.editora.conselhoAto.replace(/^\s*/, '').replace(/\.?\s*$/, '.'));
    cfg.conselho.forEach(function (m) { livre(m.vinculo); });
    var correcoes = await traduzirSegmentos(segs, lng, glossario, prog, relato);
    // aplica ao documento
    prog('Compondo a edição');
    var naoAplicados = [];
    segs.forEach(function (s) {
      if (!s.t) { naoAplicados.push(s); return; }
      if (s.virtual) { s.aplicar(desescMarc(s.t).replace(/<[^>]+>/g, '').trim()); return; }
      var r = deMarcacao(s.t, s.mapa, doc);
      if (r.erro) { naoAplicados.push(s); return; }
      while (s.el.firstChild) s.el.removeChild(s.el.firstChild);
      s.el.appendChild(r.frag);
    });
    livro.secoes.forEach(function (s) { s.cont.querySelectorAll('span.seg-t').forEach(function (sp) { while (sp.firstChild) sp.parentNode.insertBefore(sp.firstChild, sp); sp.remove(); }); });
    conectivosReferencias(livro);
    tipografiaIdioma(livro);
    livro.secoes.forEach(function (s) {
      s.subtitulos.forEach(function (x) { var h = s.cont.querySelector('#' + CSS.escape(x.id)); if (h) x.texto = txt(h).replace(/^\d+(\.\d+)*\s*/, ''); });
    });
    livro.ilustracoes.concat(livro.tabelas).forEach(function (x) {
      var w = doc.getElementById(x.id) || (x.secao && x.secao.cont.querySelector('#' + CSS.escape(x.id))); if (!w) return;
      var c = w.querySelector('caption,figcaption'); if (!c) return;
      var cc = c.cloneNode(true); cc.querySelectorAll('.rotulo-trad').forEach(function (e) { e.remove(); }); x.titulo = txt(cc).trim();
    });
    livro.termosIndice = [];
    await alinharIndice(livro, termosIndice, termosT, segs, lng, glossario, prog, relato);
    // dados da edição traduzida
    oT.titulo = tc.titulo || oT.titulo; oT.subtitulo = tc.subtitulo || (tc.titulo ? '' : oT.subtitulo);
    oT.palavrasChave = (oT._pc || []).filter(Boolean).join('; '); delete oT._pc;
    oT.termosIndice = termosT.join('\n');
    if (tc.assuntos) oT.assuntos = tc.assuntos;
    oT.isbn = tc.isbn; oT.isbnHtml = tc.isbnHtml; oT.isbnImpresso = '';
    oT.capaPropria = tc.capa || ''; oT.capaGerada = !tc.capa;
    oT._traducao = { lingua: lng, tradutor: tc.tradutor || cfg.equipe.diagramacao || cfg.editora.nome, tradutorInformado: tc.tradutor, revisor: tc.revisor, tituloOriginal: obra.titulo + (obra.subtitulo ? ': ' + obra.subtitulo : ''), isbnOriginal: obra.isbn };
    var logos = await logosDaObra();
    auditarObra(oT, livro.A, logos);
    var ed = await montarEditoriais(livro, oT, logos);
    ed.notaTraducao = notaDaTraducao(livro, oT, termosSug, b);
    var blob = await empacotar(livro, oT, logos, ed, opcoes);
    // auditoria da tradução
    var restantes = segs.filter(function (s) { return s.t && s.prob && s.prob.length; });
    if (naoAplicados.length) livro.A.add('grave', 'Tradução', naoAplicados.length + ' segmento(s) ficaram em português por falha na tradução ou na formatação. Veja o relatório da tradução.', {});
    if (restantes.length) livro.A.add('aviso', 'Tradução', restantes.length + ' segmento(s) com apontamento da verificação automática após a revisão. Confira no relatório da tradução.', {});
    livro.A.add('info', 'Tradução', 'Tradução digital do motor, com glossário pesquisado, verificação automática de cada trecho e auditoria técnica final; dispensa revisor nativo.', { sug: 'A tradução com fé pública (juramentada), quando exigida para fins oficiais, só pode ser feita e assinada por tradutor e intérprete público matriculado em Junta Comercial (Lei nº 14.195/2021).' });
    var divF = (TRAD_FATOS || []).filter(function (x) { return x.situacao !== 'confirmado'; }).length;
    if (divF) livro.A.add('aviso', 'Tradução', divF + ' dado(s) de fato divergentes ou não localizados na verificação em fonte primária. O que se confirma fica; o que não se confirma sai e é substituído por dado equivalente, com fonte de qualidade igual ou superior.', {});
    if (isbnValido(tc.isbn) && isbnLimpo(tc.isbn) === isbnLimpo(obra.isbn)) livro.A.add('bloqueante', 'Tradução', 'A edição em ' + NOME_LINGUA[lng] + ' está com o mesmo ISBN da edição em português. Cada idioma e cada formato precisam de ISBN próprio.', { norma: 'ABNT NBR ISO 2108' });
    acoesPadrao(livro.A);
    var res = resumoAuditoria(livro.A, obra.emitirComPendencias);
    var uso = { entrada: TRAD_USO.entrada - antes.u.entrada, cache: TRAD_USO.cache - antes.u.cache, saida: TRAD_USO.saida - antes.u.saida, chamadas: TRAD_USO.chamadas - antes.u.chamadas, web: TRAD_USO.web - antes.u.web };
    var edicao = { b: b, lng: lng, livro: livro, logos: logos, o: oT, epub: blob, res: res, segs: segs, correcoes: correcoes, naoAplicados: naoAplicados, glossario: termosSug, relato: relato, uso: uso, data: new Date(), fatos: TRAD_FATOS, habilidade: HAB() ? HAB().rotulo(b) : '' };
    edicao.relatorio = relatorioTraducao(edicao);
    return edicao;
  } finally { LINGUA = 'pt-BR'; TRAD_TERMOS_IND = []; }
}
/* o índice remissivo é gerado procurando cada termo no texto traduzido: quando a tradução isolada do termo
   não coincide com a forma usada nos trechos, pede-se a forma exata empregada neles */
function textoTraduzido(livro) { return livro.secoes.filter(function (s) { return /^(capitulo|abertura|apresentacao|prefacio|posfacio|apendice|anexo|parte)$/.test(s.tipo); }).map(function (s) { var c = s.cont.cloneNode(true); c.querySelectorAll('h1,h2,h3,h4,h5,h6,aside,figcaption,caption,a,.referencias').forEach(function (e) { e.remove(); }); return c.textContent; }).join('\n'); }
function termoNoTexto(termo, texto) { var sig = /^[A-Z0-9ÀÁÂÃÉÊÍÓÔÕÚÇ\/\-]{2,}$/.test(termo); return new RegExp('(^|[^\\p{L}\\p{N}])' + termo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=$|[^\\p{L}\\p{N}])', sig ? 'u' : 'iu').test(texto); }
async function alinharIndice(livro, termosPt, termosT, segs, lng, glossario, prog, relato) {
  var texto = textoTraduzido(livro), faltam = [];
  termosT.forEach(function (t, i) {
    if (!t || termoNoTexto(t, texto)) return;
    var rx = new RegExp(termosPt[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    var ex = segs.filter(function (s) { return s.tipo === 'texto' && s.t && rx.test(desescMarc(s.src)); }).slice(0, 3).map(function (s) { return { original: desescMarc(s.src).replace(/<\/?[gx]\d+\/?>/g, ''), traducao: desescMarc(s.t).replace(/<\/?[gx]\d+\/?>/g, '') }; });
    if (ex.length) faltam.push({ i: i, pt: termosPt[i], proposto: t, trechos: ex });
  });
  if (!faltam.length) return;
  prog('Índice: alinhando ' + faltam.length + ' termo(s) à forma usada no texto');
  if (TRAD_ASSIST || !chaveServico()) {
    var okL = alinharIndiceLocal(faltam, termosT, texto);
    relato.push('Índice remissivo: ' + okL + ' de ' + faltam.length + ' termo(s) alinhados à forma usada no texto traduzido, por semelhança, sem chave de API.' + (okL < faltam.length ? ' Os demais ficaram com a forma proposta na tradução; confira no relatório.' : ''));
    return;
  }
  try {
    var r = await svcTrad({ sistema: 'Você ajusta os termos do índice remissivo de uma tradução para ' + NOME_LINGUA[lng] + '. Para cada termo, devolva a expressão exatamente como aparece nas traduções dos trechos fornecidos (mesmas palavras, sem flexão diferente), que corresponda ao termo em português. Se o termo não aparece em nenhum trecho traduzido, devolva o termo proposto sem mudança.\n\nGLOSSÁRIO\n' + glossario, conteudo: JSON.stringify({ termos: faltam.map(function (f) { return { id: String(f.i), termo_pt: f.pt, proposto: f.proposto, trechos: f.trechos }; }) }), schema: { type: 'object', additionalProperties: false, required: ['termos'], properties: { termos: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'termo'], properties: { id: { type: 'string' }, termo: { type: 'string' } } } } } }, effort: 'medium', maxTokens: 16000 });
    var ok = 0; (r.termos || []).forEach(function (x) { var i = +x.id; if (x.termo && termoNoTexto(x.termo, texto)) { termosT[i] = x.termo; ok++; } });
    relato.push('Índice remissivo: ' + ok + ' de ' + faltam.length + ' termo(s) alinhados à forma usada no texto traduzido.');
  } catch (e) {
    if (e.fatal) throw e;
    var okE = alinharIndiceLocal(faltam, termosT, texto);
    relato.push('Alinhamento do índice pelo serviço não concluído (' + e.message + '); ' + okE + ' de ' + faltam.length + ' termo(s) alinhados por semelhança, sem o serviço.');
  }
}
/* Alinhamento do índice sem serviço: nos trechos traduzidos onde o termo original aparece, procura a sequência de
   palavras mais parecida com o termo proposto (trigramas de caracteres, sem acentos) e usa a forma do texto. */
function alinharIndiceLocal(faltam, termosT, texto) {
  function nrm(x) { return String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function tri(x) { x = ' ' + nrm(x) + ' '; var o = {}; for (var i = 0; i < x.length - 2; i++) o[x.substr(i, 3)] = 1; return o; }
  function sim(a, b) { var A = tri(a), B = tri(b), ic = 0, un = 0, k; for (k in A) { un++; if (B[k]) ic++; } for (k in B) if (!A[k]) un++; return un ? ic / un : 0; }
  var ok = 0;
  faltam.forEach(function (f) {
    var n = f.proposto.trim().split(/\s+/).length, melhor = '', nota = 0;
    f.trechos.forEach(function (tr) {
      var w = String(tr.traducao).split(/\s+/).map(function (x) { return x.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); }).filter(Boolean);
      for (var len = Math.max(1, n - 1); len <= n + 1; len++) for (var i = 0; i + len <= w.length; i++) { var c = w.slice(i, i + len).join(' '), sc = sim(c, f.proposto); if (sc > nota) { nota = sc; melhor = c; } }
    });
    if (melhor && nota >= 0.55 && termoNoTexto(melhor, texto)) {
      if (/^[A-ZÀ-Ý]/.test(f.proposto) && /^[a-zà-ÿ]/.test(melhor)) melhor = melhor.charAt(0).toUpperCase() + melhor.slice(1);
      termosT[f.i] = melhor; ok++;
    }
  });
  return ok;
}
function notaDaTraducao(livro, o, termosSug, b) {
  var doc = livro.doc, s = { tipo: 'nota-traducao', def: { et: '', role: '', parte: 'front' }, id: 'nota-traducao', titulo: T('Nota da tradução'), cont: el(doc, 'div', { 'class': 'nota-traducao' }), subtitulos: [], gerada: true };
  s.cont.appendChild(el(doc, 'h1', { 'class': 'titulo-centro' }, [T('Nota da tradução')]));
  s.cont.appendChild(orn(doc, 'pontos', 'pontilhado'));
  s.cont.appendChild(el(doc, 'p', null, [T('Esta edição é a tradução do texto original em português do Brasil, “{orig}”, publicado pela {ed} em {ano}{isbn}.', { orig: o._traducao.tituloOriginal, ed: cfg.editora.nome, ano: obra.ano, isbn: isbnValido(o._traducao.isbnOriginal) ? ' (ISBN ' + isbnFormatado(o._traducao.isbnOriginal) + ')' : '' })]));
  s.cont.appendChild(el(doc, 'p', null, [T('NOTA_TRAD_JUR')]));
  s.cont.appendChild(el(doc, 'p', null, [T('NOTA_TRAD_IND')]));
  var chave = (termosSug || []).filter(function (x) { return /juridico|instituicao/.test(x.categoria) && /traduzir|manter-sigla/.test(x.decisao) && x.alvo && x.alvo !== x.pt; })
    .sort(function (a, c) { return a.pt.localeCompare(c.pt, 'pt'); }).slice(0, 60);
  if (chave.length) {
    s.cont.appendChild(el(doc, 'h2', null, [T('Termos-chave')]));
    var dl = el(doc, 'dl', { 'class': 'termos-chave' });
    chave.forEach(function (x) { dl.appendChild(el(doc, 'dt', { lang: 'pt-BR' }, [x.pt])); dl.appendChild(el(doc, 'dd', null, [x.alvo])); });
    s.cont.appendChild(dl);
  }
  return s;
}
/* relatório: habilidade aplicada, etapa por etapa, e verificação em fonte primária */
function habRelatorio(ed) {
  var h = HAB() && HAB().paraIdioma(ed.b); if (!h) return '';
  var e = function (x) { return esc(String(x == null ? '' : x)); };
  var feito = { preparo: 1, glossario: 1, traducao: 1, verificacao: 1, revisao: 1, auditoria: +h.parametros.rodadasRevisao >= 2, fatos: ed.fatos && ed.fatos.length, composicao: 1 };
  return '<h2>Habilidade aplicada</h2><p>' + e(h.nome) + ', versão ' + e(h.versao) + ' (processo comum ' + e(h.base) + ').</p><table><tr><th>Etapa</th><th>Situação</th></tr>' +
    h.etapas.map(function (x) { return '<tr><td>' + e(x.nome) + '</td><td>' + (feito[x.id] ? 'executada pelo motor nesta tradução' : (x.automatica ? 'não executada nesta tradução (ative na aba Tradução)' : 'a cargo do responsável técnico; registrar no acervo')) + '</td></tr>'; }).join('') + '</table>';
}
function fatosRelatorio(ed) {
  if (!ed.fatos || !ed.fatos.length) return '';
  var e = function (x) { return esc(String(x == null ? '' : x)); };
  return '<h2>Verificação em fonte primária</h2><table><tr><th>Situação</th><th>Trecho original</th><th>Observação</th><th>Fonte</th></tr>' + ed.fatos.map(function (x) { return '<tr><td class="sev">' + e(x.situacao) + '</td><td>' + e(desescMarc(x.seg.src).replace(/<[^>]+>/g, '')) + '</td><td>' + e(x.observacao) + '</td><td>' + (/^https?:\/\//.test(x.fonte) ? '<a href="' + e(x.fonte) + '">' + e(x.fonte) + '</a>' : e(x.fonte)) + '</td></tr>'; }).join('') + '</table>';
}
function relatorioTraducao(ed) {
  var e = function (x) { return esc(String(x == null ? '' : x)); };
  var plano = function (m) { return e(desescMarc(String(m || '')).replace(/<\/?[gx]\d+\/?>/g, '')); };
  var custo = (ed.uso.entrada * 4 + ed.uso.cache * 0.4 + ed.uso.saida * 20) / 1e6 + ed.uso.web * 0.01;
  var pend = ed.segs.filter(function (s) { return s.prob && s.prob.length; });
  var h = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Relatório da tradução, ' + e(NOME_LINGUA[ed.lng]) + '</title><style>body{font:14px/1.5 Georgia,serif;max-width:70em;margin:2em auto;padding:0 1em;color:#2b1a10}h1{font-size:1.5em}h2{font-size:1.15em;margin-top:2em;border-bottom:1px solid #d9c5a8}table{border-collapse:collapse;width:100%;font-size:.92em}td,th{border:1px solid #e3d5bf;padding:.35em .5em;vertical-align:top;text-align:left}th{background:#f6eee0}.sev{font-weight:700;color:#9b1c1c}.ok{color:#2f6b2f}small{color:#6b5a48}</style></head><body>' +
    '<h1>Relatório da tradução: ' + e(ed.o.titulo) + '</h1><p>Idioma: <strong>' + e(NOME_LINGUA[ed.lng]) + '</strong> · Gerado em ' + e(ed.data.toLocaleString('pt-BR')) + ' · Situação da edição: <strong>' + e(ed.res.status) + '</strong> (' + ed.res.pontos + '/100)</p>' +
    '<p>Segmentos: ' + ed.segs.length + ' · Correções da revisão bilíngue: ' + ed.correcoes.length + ' · Com apontamento: ' + pend.length + ' · Não aplicados (ficaram em português): ' + ed.naoAplicados.length + '</p>' +
    '<p><small>Consumo da API nesta execução: ' + ed.uso.chamadas + ' chamadas, ' + ed.uso.entrada.toLocaleString('pt-BR') + ' tokens de entrada, ' + ed.uso.cache.toLocaleString('pt-BR') + ' de cache, ' + ed.uso.saida.toLocaleString('pt-BR') + ' de saída, ' + ed.uso.web + ' pesquisas na web; custo estimado US$ ' + custo.toFixed(2) + '.</small></p>' +
    '<p><small>Esta é uma tradução especializada de padrão editorial, com glossário pesquisado, verificação automática e revisão bilíngue. Não tem fé pública: a tradução juramentada só pode ser feita e assinada por tradutor e intérprete público matriculado em Junta Comercial (Lei nº 14.195/2021). A tradução passa por auditoria técnica final; a planilha bilíngue abaixo e a memória de tradução registram cada trecho para consulta.</small></p>' +
    habRelatorio(ed) + fatosRelatorio(ed) +
    (ed.relato.length ? '<h2>Registro do processo</h2><ul>' + ed.relato.map(function (x) { return '<li>' + e(x) + '</li>'; }).join('') + '</ul>' : '') +
    '<h2>Segmentos com apontamento</h2>' + (pend.length || ed.naoAplicados.length ? '<table><tr><th>Seção</th><th>Original</th><th>Tradução</th><th>Apontamento</th></tr>' + ed.naoAplicados.concat(pend).map(function (s) { return '<tr><td>' + e(s.secao) + '</td><td>' + plano(s.src) + '</td><td>' + plano(s.t) + '</td><td class="sev">' + e((s.prob || ['não aplicado']).join('; ') || 'não aplicado') + '</td></tr>'; }).join('') + '</table>' : '<p class="ok">Nenhum.</p>') +
    '<h2>Correções da revisão bilíngue</h2>' + (ed.correcoes.length ? '<table><tr><th>Tipo</th><th>Original</th><th>Antes</th><th>Depois</th><th>Motivo</th></tr>' + ed.correcoes.map(function (c) { return '<tr><td>' + e(c.tipo) + '<br><small>' + e(c.gravidade) + '</small></td><td>' + plano(c.seg.src) + '</td><td>' + plano(c.antes) + '</td><td>' + plano(c.depois) + '</td><td>' + e(c.motivo) + '</td></tr>'; }).join('') + '</table>' : '<p>Nenhuma.</p>') +
    '<h2>Glossário terminológico</h2><table><tr><th>Português</th><th>' + e(NOME_LINGUA[ed.lng]) + '</th><th>Categoria</th><th>Decisão</th><th>Fonte</th></tr>' + (ed.glossario || []).map(function (x) { return '<tr><td>' + e(x.pt) + '</td><td>' + e(x.alvo) + '</td><td>' + e(x.categoria) + '</td><td>' + e(x.decisao) + '</td><td>' + (/^https?:\/\//.test(x.fonte) ? '<a href="' + e(x.fonte) + '">' + e(x.fonte) + '</a>' : e(x.fonte)) + '</td></tr>'; }).join('') + '</table>' +
    '<h2>Planilha bilíngue (para a revisão humana)</h2><table><tr><th>#</th><th>Seção</th><th>Original</th><th>Tradução</th></tr>' + ed.segs.map(function (s, i) { return '<tr><td>' + (i + 1) + '</td><td><small>' + e(s.secao) + '</small></td><td>' + plano(s.src) + '</td><td>' + plano(s.t) + '</td></tr>'; }).join('') + '</table></body></html>';
  return h;
}
/* tradução assistida (sem chave de API): o motor exporta em lotes os trechos que faltam, com as instruções completas
   da habilidade do idioma e o glossário; a tradução é feita fora do motor (por exemplo, numa conversa com o Claude na
   assinatura do usuário) e a resposta volta para a memória de tradução, de onde o motor compõe a edição sem chave */
function pacoteAssistido(pend, total, lng, glossario) {
  var lotes = [], atual = [], tam = 0;
  pend.forEach(function (s) { if (atual.length && (tam + s.src.length > 14000 || atual.length >= 90)) { lotes.push(atual); atual = []; tam = 0; } atual.push(s); tam += s.src.length; });
  if (atual.length) lotes.push(atual);
  var b = lng.slice(0, 2);
  return {
    formato: 'icet-traducao-assistida/1', gerado: new Date().toISOString(), obra: { titulo: obra.titulo, subtitulo: obra.subtitulo, edicao: obra.edicao },
    idioma: b, variante: lng, habilidade: HAB() ? HAB().rotulo(b) : '', trechosNoLivro: total, trechosNestePacote: pend.length,
    comoUsar: 'Leve este arquivo a uma conversa com o Claude e peça: "Traduza este pacote do motor editorial seguindo as instruções dele." Traduza lote por lote; devolva um único arquivo JSON no formato descrito em "resposta". No motor, use "📥 Importar tradução assistida" e depois clique de novo em "📦 Tradução assistida". O motor só compõe a edição quando todos os trechos estiverem na memória; o que ainda faltar, ou o que for recusado pelas verificações, volta num novo pacote.',
    instrucoesDoTradutor: sisTraducao(lng, glossario),
    instrucoesDaRevisao: sisRevisao(lng, glossario).replace(/\n\nGLOSSÁRIO[\s\S]*$/, ''),
    instrucoesDaAuditoria: sisAuditoria(lng, glossario).replace(/\n\nGLOSSÁRIO[\s\S]*$/, ''),
    processo: 'Para cada lote: traduza seguindo "instrucoesDoTradutor"; revise o par original e tradução seguindo "instrucoesDaRevisao"; faça a auditoria independente seguindo "instrucoesDaAuditoria"; só então grave a tradução final. Preserve todas as marcas <gN>…</gN> e <xN/> exatamente, na ordem que o idioma pedir, e as entidades &amp; &lt; &gt;.',
    resposta: { formato: 'icet-traducao-assistida-resposta/1', idioma: b, variante: lng, segmentos: [{ k: '(o k de cada trecho, sem alterar)', tipo: '(o tipo, sem alterar)', original: '(o original, sem alterar)', traducao: '(a tradução final, com as mesmas marcas)' }] },
    lotes: lotes.map(function (l, i) { return { lote: i + 1, trechos: l.map(function (s) { return { k: s.k, tipo: s.tipo, secao: s.secao || '', original: s.src }; }) }; })
  };
}
function marcasDe(s) { return (String(s).match(/<\/?[gx]\d+\/?>/g) || []).slice().sort().join(' '); }
async function importarAssistida(j) {
  if (!j || !/^icet-traducao-assistida-resposta\//.test(j.formato || '') || !Array.isArray(j.segmentos)) throw new Error('arquivo não é uma resposta de tradução assistida do motor');
  var lng = j.variante || (IDIOMAS[j.idioma] && tradCfg(j.idioma).variante); if (!lng) throw new Error('idioma ausente na resposta');
  var pares = [], recusados = [], avisos = [], ant = LINGUA; LINGUA = lng;
  try {
    for (var i = 0; i < j.segmentos.length; i++) {
      var x = j.segmentos[i], t = String(x.traducao || '').trim();
      if (!x.k || !x.original || !t) { recusados.push({ k: x.k, motivo: 'trecho incompleto' }); continue; }
      if (await resumoHash(lng + '|' + x.tipo + '|' + x.original) !== x.k) { recusados.push({ k: x.k, motivo: 'original ou tipo alterado' }); continue; }
      if (marcasDe(x.original) !== marcasDe(t)) { recusados.push({ k: x.k, motivo: 'marcas de formatação diferentes do original' }); continue; }
      // números, chamadas e resíduos não recusam: podem ser legítimos (CF/88 ⇒ 1988 Constitution) e vão como apontamento para o relatório
      var pr = verificarSeg({ src: x.original, tipo: x.tipo, virtual: true }, t);
      if (pr.length) avisos.push({ k: x.k, avisos: pr });
      pares.push({ k: x.k, v: { src: x.original, t: t, lng: lng, tipo: x.tipo, origem: 'assistida', revisado: true, data: new Date().toISOString() } });
    }
  } finally { LINGUA = ant; }
  await tmGravar(pares);
  return { aceitos: pares.length, recusados: recusados, avisos: avisos, idioma: String(lng).slice(0, 2) };
}
/* memória de tradução: exportação para o revisor humano e reimportação das correções */
async function exportarMemoria(b) {
  var db = await tmAbrir(), lista = []; if (!db) return lista;
  await new Promise(function (ok) { var q = db.transaction('tm').objectStore('tm').openCursor(); q.onsuccess = function () { var c = q.result; if (!c) return ok(); if (String(c.value.lng || '').slice(0, 2) === b) lista.push({ k: c.key, tipo: c.value.tipo, original: desescMarc(c.value.src), traducao: desescMarc(c.value.t), origem: c.value.origem }); c.continue(); }; q.onerror = ok; });
  return lista;
}
/* memória completa: todos os registros do idioma, com os dados internos, para guardar no acervo junto do projeto
   e reabrir a edição traduzida no motor sem traduzir de novo */
async function exportarMemoriaCompleta(b) {
  var db = await tmAbrir(), lista = []; if (!db) return lista;
  await new Promise(function (ok) { var q = db.transaction('tm').objectStore('tm').openCursor(); q.onsuccess = function () { var c = q.result; if (!c) return ok(); if (String(c.value.lng || '').slice(0, 2) === b) lista.push({ k: c.key, v: c.value }); c.continue(); }; q.onerror = ok; });
  return lista;
}
async function importarMemoria(lista) {
  var db = await tmAbrir(); if (!db) return 0;
  var atuais = await tmLer(lista.map(function (x) { return x.k; })), pares = [];
  lista.forEach(function (x) { if (x.v && x.k) { pares.push({ k: x.k, v: x.v }); return; } var a = atuais[x.k]; if (!a || !x.traducao) return; var t = escMarc(x.traducao).replace(/&lt;(\/?[gx]\d+\/?)&gt;/g, '<$1>'); if (t === a.t) return; pares.push({ k: x.k, v: Object.assign({}, a, { t: t, origem: 'humano', revisado: true, data: new Date().toISOString() }) }); });
  await tmGravar(pares); return pares.length;
}
/* preenche os campos da aba Tradução a partir da obra: título e subtítulo em cada idioma e um glossário
   inicial com os termos jurídicos, institucionais e indígenas centrais do livro (só denominações seguras).
   Revisor e ISBN não são preenchidos: dependem de pessoa e de registro na Agência Brasileira do ISBN. */
async function sugerirTraducao(forcar) {
  var livro = estado.livro; if (!livro || !chaveServico()) return 0;
  var precisa = Object.keys(IDIOMAS).filter(function (b) { var t = tradCfg(b); return forcar || !t.titulo || !t.glossario || !t.tradutor; });
  if (!precisa.length) return 0;
  var titulos = (livro.ordem || livro.secoes || []).filter(function (s) { return !s.gerada && s.titulo; }).map(function (s) { return (s.rotulo ? s.rotulo + ': ' : '') + s.titulo; }).slice(0, 80);
  var dados = { titulo: obra.titulo, subtitulo: obra.subtitulo, sinopse: obra.sinopse, palavrasChave: obra.palavrasChave, siglas: (livro.siglas || []).map(function (x) { return x.sigla + ' = ' + x.nome; }), termosIndice: String(obra.termosIndice || '').split(/\n|;/).map(function (x) { return x.trim(); }).filter(Boolean), capitulos: titulos };
  var schema = { type: 'object', additionalProperties: false, required: ['idiomas'], properties: { idiomas: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['codigo', 'titulo', 'subtitulo', 'glossario'], properties: { codigo: { type: 'string', enum: ['en', 'fr', 'es', 'de'] }, titulo: { type: 'string' }, subtitulo: { type: 'string' }, glossario: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['pt', 'alvo'], properties: { pt: { type: 'string' }, alvo: { type: 'string' } } } } } } } } };
  var sis = 'Você é tradutor jurídico sênior e editor de obras acadêmicas sobre povos indígenas, direitos humanos, propriedade intelectual e geografia. Para cada idioma pedido (variantes: ' + precisa.map(function (b) { return tradCfg(b).variante; }).join(', ') + '), proponha: ' +
    '(1) o título e o subtítulo da edição traduzida, fiéis ao original e idiomáticos, com as regras de maiúsculas do idioma; (2) um glossário inicial de 20 a 40 termos centrais do livro (instrumentos e órgãos internacionais, leis e órgãos brasileiros, categorias jurídicas, conceitos-chave), ' +
    'apenas com equivalentes de que tenha certeza: denominações oficiais (ONU, OIT, OEA, Corte Interamericana, OMPI, UNESCO) ou traduções descritivas consagradas. Não inclua nomes de pessoas nem etnônimos, que não se traduzem. Use os termos em português exatamente como aparecem nos dados.';
  var r = await svcTrad({ sistema: sis, conteudo: 'Idiomas: ' + precisa.join(', ') + '\n' + JSON.stringify(dados), schema: schema, effort: 'medium', maxTokens: 16000 });
  var n = 0;
  (r.idiomas || []).forEach(function (x) {
    if (precisa.indexOf(x.codigo) < 0) return;
    var t = tradCfg(x.codigo), novo = {}, sug = t.sugeridos.slice();
    function pre(c, v) { if (v && (forcar || !t[c])) { novo[c] = v; if (sug.indexOf(c) < 0) sug.push(c); n++; } }
    pre('titulo', x.titulo); pre('subtitulo', x.subtitulo);
    pre('glossario', (x.glossario || []).filter(function (g) { return g.pt && g.alvo; }).map(function (g) { return g.pt + ' = ' + g.alvo; }).join('\n'));
    if (!t.tradutor) novo.tradutor = cfg.equipe.diagramacao || cfg.editora.nome;
    novo.sugeridos = sug; tradGuardar(x.codigo, novo);
  });
  return n;
}
function estimarTraducao() {
  var chars = 0; if (estado.livro && estado.livro.paginas) estado.livro.paginas.forEach(function (p) { chars += corpoDe(p.arq).replace(/<[^>]+>/g, '').length; });
  var tok = chars / 3.6, entrada = tok * 2.2 + 12000 * (tok / 1800), saida = tok * 1.25 * 2.6;
  return { chars: chars, usd: (entrada * 4 + saida * 20) / 1e6 };
}

/* ───────────────────────── 13. ORQUESTRAÇÃO ───────────────────────── */
var estado = { arquivo: null, entrada: null, livro: null, epub: null, relatorio: null, revisao: null, logos: [], rodando: false };

/* Marca da Editora: três versões (colorida, preta, branca). Em cada lugar do livro o editor escolhe
   “auto” (conforme o fundo), uma versão fixa ou nenhuma. Em fundo escuro, “auto” usa a branca; em fundo
   claro, a colorida (folha de rosto, capa, HTML) ou a preta (colofão, créditos, falsa folha de rosto). */
var LUM_PAGINA = 0.98, MARCA_LUGARES = [['rosto', 'Folha de rosto', 'cor'], ['falsaRosto', 'Falsa folha de rosto', 'pb'], ['creditos', 'Verso da folha de rosto (créditos)', 'pb'], ['colofao', 'Colofão', 'pb'], ['capa', 'Capa gerada pela Editora', 'cor'], ['capaAutores', 'Capa enviada pelos autores (carimbo)', 'cor'], ['html', 'HTML de leitura (tela de senha)', 'cor']];
function marcaCfgObra() { return mesclar(clone(OBRA_PADRAO.marcaEditora), obra.marcaEditora || {}); }
function lumHex(h) { var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(h || ''); if (!m) return 1; var c = [m[1], m[2], m[3]].map(function (x) { x = parseInt(x, 16) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
function varMarca(escolha, lum, preferida) { if (!escolha) return ''; if (escolha !== 'auto') return escolha; return lum < 0.45 ? 'branca' : preferida; }
function marcaLogo(logos, v) { return logos.find(function (l) { return l.marcaEditora === v && l.arquivoEpub; }); }
/* imagem da marca com versão para modo noturno (a branca aparece quando o leitor está em fundo escuro) */
function marcaImgs(doc, logos, v, cls) {
  var l = marcaLogo(logos, v); if (!l) return [];
  var out = [el(doc, 'img', { 'class': cls + ' marca-clara', src: '../' + l.arquivoEpub, alt: cfg.editora.nome })];
  var br = marcaLogo(logos, 'branca');
  if (v !== 'branca' && br) out.push(el(doc, 'img', { 'class': cls + ' marca-escura', src: '../' + br.arquivoEpub, alt: cfg.editora.nome }));
  return out;
}
/* carimba a marca na capa enviada pelos autores, escolhendo a versão pelo brilho da área */
async function carimbarMarca(bytes, logos, escolha, posicao) {
  var bm = await decodificarImagem(bytes, 'image/jpeg'), W = bm.width, H = bm.height;
  var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d'); g.drawImage(bm, 0, 0);
  var ref = marcaLogo(logos, 'cor') || marcaLogo(logos, 'pb') || marcaLogo(logos, 'branca'); if (!ref) return bytes;
  var lw = Math.round(W * 0.24), lh = Math.round(lw / (ref.proporcao || 1.67)), mx = Math.round(W * 0.05), my = Math.round(H * 0.03);
  var xs = [mx, Math.round((W - lw) / 2), W - mx - lw], cand = [];
  if (posicao !== 'rodape') xs.forEach(function (x) { cand.push([x, my]); });
  if (posicao !== 'topo') xs.forEach(function (x) { cand.push([x, H - my - lh]); });
  var lin = function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  // escolhe a área mais calma (menor variação de brilho), para a marca não cobrir título, nomes ou ilustração
  var melhor = null;
  cand.forEach(function (p) {
    var px = g.getImageData(p[0], p[1], lw, lh).data, soma = 0, q = 0, n = 0;
    for (var i = 0; i < px.length; i += 16) { var l = 0.2126 * lin(px[i]) + 0.7152 * lin(px[i + 1]) + 0.0722 * lin(px[i + 2]); soma += l; q += l * l; n++; }
    var media = soma / n, desvio = Math.sqrt(Math.max(0, q / n - media * media));
    if (!melhor || desvio < melhor.desvio) melhor = { x: p[0], y: p[1], lum: media, desvio: desvio };
  });
  var v = varMarca(escolha, melhor.lum, 'cor'), l = marcaLogo(logos, v); if (!l || !l.dados) return bytes;
  var im = await decodificarImagem(l.dados.bytes, l.dados.mime);
  g.drawImage(im, melhor.x, melhor.y, lw, Math.round(lw * im.height / im.width));
  var b = await new Promise(function (r) { c.toBlob(r, 'image/jpeg', 0.92); });
  return new Uint8Array(await b.arrayBuffer());
}
async function logosDaObra() {
  var lista = [];
  var sel = Array.isArray(obra.logosObra) && obra.logosObra.length ? obra.logosObra : null;
  for (var l of cfg.logos) {
    if (sel && sel.indexOf(l.id) < 0) continue;
    if (l.porObra && !(sel && sel.indexOf(l.id) >= 0) && (obra.logosExtra || []).indexOf(l.id) < 0) continue;
    var d = await logoDados(l), x = Object.assign({}, l, { dados: d });
    if (d && d.mime !== 'image/svg+xml') { try { var bm = await decodificarImagem(d.bytes, d.mime); x.proporcao = bm.width / bm.height; } catch (e) {} }
    if (d) x.arquivoEpub = 'img/logo-' + l.id + '.' + (d.mime === 'image/png' ? 'png' : d.mime === 'image/svg+xml' ? 'svg' : 'jpg');
    lista.push(x);
  }
  // marca da própria Editora (logomarca colorida para a folha de rosto, preta para o colofão)
  var mk = cfg.editora.marca || {};
  for (var v of ['cor', 'pb', 'branca']) {
    if (!mk[v]) continue;
    var lm = { id: 'editora-' + v, sigla: cfg.editora.nome, nome: cfg.editora.nome, papel: '', arquivo: mk[v], autorizado: true, marcaEditora: v };
    var dm = await logoDados(lm);
    if (dm) { try { var bmm = await decodificarImagem(dm.bytes, dm.mime); lm.proporcao = bmm.width / bmm.height; } catch (e) {} lm.dados = dm; lm.arquivoEpub = 'img/logo-editora-' + v + '.' + (dm.mime === 'image/png' ? 'png' : dm.mime === 'image/svg+xml' ? 'svg' : 'jpg'); lista.push(lm); }
  }
  return lista;
}
async function produzir(opcoesExtras) {
  aplicarIsbnRegistrado();
  if (estado.rodando) return;
  if (!estado.entrada) { ui.msg('Envie um manuscrito primeiro.', 'err'); return; }
  estado.rodando = true; autoReset(); ui.travar(true);
  var etapa = ui.etapa;
  try {
    ui.limparEtapas();
    etapa('ingestao', 'ok', estado.arquivo ? estado.arquivo.name : '');
    // metadados automaticamente (preenche apenas o que estiver vazio)
    var precisaMeta = !obra.titulo || !obra.autores && !obra.organizadores || !obra.sinopse || !obra.palavrasChave || !obra.termosIndice;
    if (estado.entrada.meta) {
      if (!obra.titulo && estado.entrada.meta.titulo) obra.titulo = estado.entrada.meta.titulo;
      if (!obra.subtitulo && estado.entrada.meta.subtitulo) obra.subtitulo = estado.entrada.meta.subtitulo;
    }
    if (chaveServico() && precisaMeta && !estado.metaAutoFeita) {
      etapa('auto-meta', 'rodando', 'aguardando o serviço…');
      var t0Meta = Date.now(), relMeta = setInterval(function () { etapa('auto-meta', 'rodando', 'aguardando o serviço (' + Math.round((Date.now() - t0Meta) / 1000) + ' s)'); }, 1000);
      try {
        var dtmp = new DOMParser().parseFromString('<body>' + estado.entrada.html + '</body>', 'text/html');
        var r = await autoMetadados(estado.entrada, txt(dtmp.body));
        _origemSug = {};
        function pre(c, v) { if (!obra[c] && v) { obra[c] = v; _origemSug[c] = 1; } }
        pre('titulo', r.titulo); pre('subtitulo', r.subtitulo);
        pre('autores', (r.autores || []).map(function (a) { return a.nome + (a.povo ? '; ' + a.povo : ''); }).join('\n'));
        pre('sinopse', r.sinopse); pre('palavrasChave', (r.palavrasChave || []).join('; '));
        pre('termosIndice', (r.termosIndice || []).join('\n'));
        if (r.cddSugerida) estado.cddSugerida = r.cddSugerida;
        estado.metaAutoFeita = true;
        etapa('auto-meta', 'ok', Object.keys(_origemSug).length + ' campo(s) sugeridos');
      } catch (e) { clearInterval(relMeta); etapa('auto-meta', 'aviso', 'serviço indisponível: ' + e.message); }
      clearInterval(relMeta);
      ui.preencherForm();
    } else etapa('auto-meta', chaveServico() ? 'pulado' : 'pulado', chaveServico() ? 'dados já preenchidos' : 'sem chave de acesso configurada');
    if (!obra.titulo && estado.entrada.meta && estado.entrada.meta.titulo) obra.titulo = estado.entrada.meta.titulo;
    if (!obra.autores && !obra.organizadores && estado.entrada.meta && estado.entrada.meta.autor) obra.autores = estado.entrada.meta.autor;
    obraGuardar();

    var opcoes = { numeracao: obra.numeracao, indice: obra.indice, dedicatoria: obra.dedicatoria, epigrafe: obra.epigrafe, correcoes: obra.correcoes, estiloCitacao: obra.estiloCitacao };
    var livro = await processar(estado.entrada, opcoes, etapa);
    if (!obra.titulo && livro.meta.titulo) obra.titulo = livro.meta.titulo;
    if (!obra.subtitulo && livro.meta.subtitulo) obra.subtitulo = livro.meta.subtitulo;
    aplicarMetaManuscrito(livro);
    obraGuardar(); ui.preencherForm();
    estado.livro = livro;
    etapa('ilustracoes', 'rodando');
    await processarIlustracoes(livro);
    marcarLinguas(livro, obra);
    conferirConsistencia(livro);
    if (chaveServico() && (livro.titulosAuto || []).length) { try { await autoTitulosTabelas(livro); } catch (e) { livro.A.add('info', 'Ilustrações', 'serviço indisponível para títulos de tabela: ' + e.message, {}); } }
    estado.titulosSug = (livro.titulosAuto || []).filter(function (x) { return x.sug; }).map(function (x) { return { id: x.item.id, t: x.no.nodeValue }; });
    registrarTitulosAuto(livro);
    metadadosAutomaticos(livro);
    etapa('ilustracoes', 'ok', livro.imagens.length + ' imagem(ns), ' + livro.tabelas.length + ' tabela(s)');

    var revisao = null;
    if (obra.revisaoAuto && chaveServico()) {
      etapa('auto-revisao', 'rodando', 'iniciando…');
      revisao = await autoRevisao(livro.secoes, function (f, t) { etapa('auto-revisao', 'rodando', f + '/' + t + ' trechos'); });
      var ok = revisao.filter(function (r) { return !r.erro; });
      ok.forEach(function (r) { if (r.trecho === r.correcao || (obra.correcoes.textos || []).some(function (c) { return c.de === r.trecho; })) return; livro.A.add('aviso', 'Revisão', '“' + r.trecho + '” → “' + r.correcao + '” (' + r.tipo + ')', { onde: r.secao, sug: r.explicacao, acao: { tipo: 'texto', de: r.trecho, para: r.correcao } }); });
      etapa('auto-revisao', revisao.some(function (r) { return r.erro; }) ? 'aviso' : 'ok', ok.length + ' sugestão(ões)' + (AUTO.fora ? '; serviço desligada: ' + AUTO.fora : ''));
    } else etapa('auto-revisao', 'pulado', obra.revisaoAuto ? 'sem chave de acesso configurada' : 'desligada');
    estado.revisao = revisao;

    etapa('editoriais', 'rodando');
    var logos = await logosDaObra();
    estado.logos = logos;
    auditarObra(obra, livro.A, logos);
    if (estado.cddSugerida && !obra.cdd) livro.A.add('info', 'Ficha', 'Sugestão de classificação  para o bibliotecário: ' + estado.cddSugerida, {});
    var ed = await montarEditoriais(livro, obra, logos);
    etapa('editoriais', 'ok', 'capa, folha de rosto, créditos, ficha, sumário' + (livro.listasGeradas.length ? ', ' + livro.listasGeradas.length + ' lista(s)' : ''));

    etapa('epub', 'rodando');
    var blob = await empacotar(livro, obra, logos, ed, opcoes);
    estado.epub = blob;
    etapa('epub', 'ok', (blob.size / 1024 / 1024).toFixed(2) + ' MB · ' + livro.ordem.length + ' arquivos');

    acoesPadrao(livro.A);
    var res = resumoAuditoria(livro.A, obra.emitirComPendencias);
    estado.res = res;
    estado.relatorio = relatorioHtml(livro, obra, res, revisao);
    etapa('auditoria', res.b ? 'erro' : res.g ? 'aviso' : 'ok', res.status + ' · ' + res.pontos + '/100');
    ui.resultado(livro, res);
    marcoFim();
    if (ui.renderPrep) ui.renderPrep();
    ui.msg('E-book gerado. ' + res.status + '.', res.b ? 'err' : 'ok');
    if (ui.renderTraducao) ui.renderTraducao();
    if (chaveServico() && !AUTO.fora && ui.preencherTraducao && Object.keys(IDIOMAS).some(function (b) { var t = tradCfg(b); return !t.titulo || !t.glossario; })) setTimeout(function () { ui.preencherTraducao(false); }, 300);
  } catch (e) {
    console.error(e);
    marcoFim(); ui.msg('Erro na produção: ' + e.message, 'err');
    ui.etapaErro(e.message);
  } finally { estado.rodando = false; ui.travar(false); }
}
/* preenche sinopse, palavras-chave e termos do índice quando nem o editor nem o serviço o fizeram */
function metadadosAutomaticos(livro) {
  var A = livro.A, feitos = [];
  if (!String(obra.palavrasChave || '').trim() && String(obra.assuntos || '').trim()) {
    obra.palavrasChave = obra.assuntos.split(/\n|;/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 8).join('; ');
    _origemSug.palavrasChave = 1; feitos.push('palavras-chave (dos assuntos da ficha)');
  }
  if (!String(obra.sinopse || '').trim()) {
    var si = sinopseExtrativa(livro);
    if (si) { obra.sinopse = si; _origemSug.sinopse = 1; feitos.push('sinopse (extraída da apresentação)');
      A.add('aviso', 'Metadados', 'Sinopse extraída automaticamente do início da apresentação. Uma sinopse de quarta capa deve ser redigida para o leitor: revise.', { acao: { tipo: 'campo', campo: 'sinopse' } }); }
  }
  if (obra.indice && !String(obra.termosIndice || '').trim()) {
    var tm = termosAutomaticos(livro);
    if (tm.length) { obra.termosIndice = tm.join('\n'); _origemSug.termosIndice = 1; feitos.push(tm.length + ' termos do índice (glossário, siglas e nomes recorrentes)');
      A.add('aviso', 'Índice', 'Termos do índice remissivo selecionados automaticamente (' + tm.length + '). Revise a lista.', { norma: 'NBR 6034', acao: { tipo: 'campo', campo: 'termosIndice' } }); }
  }
  if (feitos.length) { A.add('info', 'Metadados', 'Gerado automaticamente: ' + feitos.join('; ') + '.', {}); obraGuardar(); if (ui.preencherForm) ui.preencherForm(); }
}
function povosDaSecaoSobre(livro) {
  var mapa = {};
  livro.secoes.filter(function (s) { return s.tipo === 'sobre'; }).forEach(function (s) {
    s.cont.querySelectorAll('h2,h3,h4,h5,p').forEach(function (h) {
      var m = /^(.{5,90}?)\s*\(([^)]{3,40})\)\s*$/.exec(txt(h));
      if (m && !/\d/.test(m[2])) mapa[N(m[1].replace(/[‑–]/g, '-'))] = tituloCaso(m[2]);
    });
  });
  return mapa;
}
function aplicarMetaManuscrito(livro) {
  var m = livro.meta, f = m.ficha || {}, usados = [];
  function pre(c, v) { if (v && !String(obra[c] || '').trim()) { obra[c] = v; usados.push(c); } }
  pre('titulo', m.titulo); pre('subtitulo', m.subtitulo);
  if (m.autores && m.autores.length) pre('autores', m.autores.join('\n'));
  pre('isbn', f.isbn); pre('cdd', f.cdd); pre('cdu', f.cdu); pre('cutter', f.cutter);
  if (f.assuntos) pre('assuntos', f.assuntos.join('\n'));
  pre('direitosTexto', m.direitos);
  if (m.local && !obra.local) { obra.local = m.local; usados.push('local'); }
  var povos = povosDaSecaoSobre(livro), np = 0;
  ['autores', 'organizadores', 'editores'].forEach(function (c) {
    obra[c] = String(obra[c] || '').split('\n').map(function (l) {
      var pp = l.split(/\s*;\s*/); if (!pp[0].trim() || (pp[1] || '').trim()) return l;
      var povo = povos[N(pp[0].replace(/[‑–]/g, '-'))]; if (povo) { np++; return pp[0].trim() + '; ' + povo; } return l;
    }).join('\n');
  });
  if (np) usados.push('povo de ' + np + ' autor(es), pela seção sobre a autoria');
  if (usados.length) livro.A.add('info', 'Metadados', 'Dados lidos do próprio manuscrito: ' + usados.join(', ') + '. Confira na aba “Dados da obra”.', {});
  obraGuardar(); if (ui.preencherForm) ui.preencherForm();
}
/* manuscrito guardado neste navegador (IndexedDB), para retomar o projeto depois de fechar a página */
function msDb() { return new Promise(function (ok) { try { var r = indexedDB.open('icet_ebook_ms', 1); r.onupgradeneeded = function () { r.result.createObjectStore('ms'); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ok(null); }; } catch (e) { ok(null); } }); }
function msGuardar(file, titulo) { return msDb().then(function (db) { if (!db) return; return new Promise(function (ok) { try { var t = db.transaction('ms', 'readwrite'); t.objectStore('ms').put({ nome: file.name, tipo: file.type, blob: file, titulo: titulo || '', data: new Date().toISOString() }, 'atual'); t.oncomplete = ok; t.onerror = ok; } catch (e) { ok(); } }); }); }
function msLer() { return msDb().then(function (db) { if (!db) return null; return new Promise(function (ok) { try { var r = db.transaction('ms').objectStore('ms').get('atual'); r.onsuccess = function () { ok(r.result || null); }; r.onerror = function () { ok(null); }; } catch (e) { ok(null); } }); }); }
async function receberArquivo(file) {
  if (!file) return;
  // sem limite prático de tamanho: livros longos e com muitas imagens são o caso comum; as imagens são reduzidas
  // ao padrão EPUB (até 2000 px) durante a produção. Só arquivos acima do que o navegador consegue abrir são recusados.
  var mb = file.size / 1048576;
  if (mb > 1900) { ui.msg('Arquivo de ' + Math.round(mb) + ' MB: acima do que o navegador consegue abrir (cerca de 2 GB). Reduza as imagens no Word (Arquivo > Compactar imagens) e envie de novo.', 'err'); return; }
  marco('abrindo o manuscrito ' + file.name + ' (' + mb.toFixed(1) + ' MB)');
  ui.msg('Lendo ' + file.name + (mb > 60 ? ' (' + Math.round(mb) + ' MB; arquivos grandes levam alguns minutos, mantenha a página aberta)' : '') + '…');
  try {
    await libs();
    estado.arquivo = file; estado.metaAutoFeita = false; estado.cddSugerida = '';
    // figuras do manuscrito anterior (blob:) liberadas ao trocar de manuscrito; as do atual valem enquanto ele estiver aberto
    if (estado.entrada && estado.entrada.html) (estado.entrada.html.match(/blob:[^"')\s]+/g) || []).forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
    estado.entrada = null;
    await msGuardar(file, obra.titulo); // guardado antes da leitura: se a página cair, o manuscrito continua disponível
    estado.entrada = await lerArquivo(file);
    var novo = !!obra._arquivo && obra._arquivo !== file.name;
    if (novo) { var manter = { emitirComPendencias: obra.emitirComPendencias, preparacaoSemIsbn: obra.preparacaoSemIsbn, semTravessao: obra.semTravessao, estiloCitacao: obra.estiloCitacao, numeracao: obra.numeracao, revisaoAuto: obra.revisaoAuto, indice: obra.indice, listas: obra.listas, licenca: obra.licenca, marcaEditora: mesclar(clone(OBRA_PADRAO.marcaEditora), cfg.editora.marcaPadrao || {}) }; obra = mesclar(clone(OBRA_PADRAO), manter); ui.preencherForm(); }
    obra._arquivo = file.name;
    await produzir();
  } catch (e) { console.error(e); marcoFim(); ui.msg(e.message, 'err'); }
}
function baixar(blob, nome) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }

/* ───────────────────────── 14. INTERFACE (painel ADM) ───────────────────────── */
var ETAPAS = [
  ['ingestao', 'Ingestão do manuscrito'], ['auto-meta', 'Metadados assistidos automaticamente'], ['estrutura', 'Estrutura e hierarquia de títulos'],
  ['tipografia', 'Normalização tipográfica'], ['abnt', 'Normas ABNT (6029, 6024, 10520, 6023)'], ['ilustracoes', 'Ilustrações e tabelas'],
  ['auto-revisao', 'Revisão linguística automaticamente'], ['editoriais', 'Elementos editoriais e ficha catalográfica'], ['epub', 'Empacotamento EPUB 3'], ['auditoria', 'Auditoria final']
];
var CSS_PAINEL = '\
.ebm{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#EDE5CF;background:rgba(10,6,3,.55);border:1px solid rgba(242,196,90,.28);border-radius:12px;padding:1.2rem;margin-top:1rem}\
.ebm *{box-sizing:border-box}.ebm h3{font-family:Cinzel,Georgia,serif;color:#F2C45A;margin:0 0 .25rem;font-size:1.15rem}\
.ebm .sub{font-size:.8rem;color:rgba(247,242,232,.72);margin:0 0 1rem;line-height:1.5}\
.ebm .tabs{display:flex;gap:.3rem;flex-wrap:wrap;margin-bottom:1rem;border-bottom:1px solid rgba(242,196,90,.2)}\
.ebm .tab{background:none;border:0;border-bottom:2px solid transparent;color:rgba(247,242,232,.75);padding:.5rem .8rem;cursor:pointer;font-size:.82rem}\
.ebm .tab.on{color:#F2C45A;border-color:#F2C45A}.ebm .pane{display:none}.ebm .pane.on{display:block}\
.ebm .prep-painel{border:1px solid rgba(242,196,90,.45);border-radius:10px;padding:.6rem .9rem;margin-bottom:.9rem;background:rgba(242,196,90,.06)}.ebm .prep-painel summary{cursor:pointer;font-weight:700;color:#F2C45A}.ebm .prep-painel summary small{background:rgba(242,196,90,.2);border-radius:9px;padding:0 .45rem;margin-left:.3rem}.ebm .pp-card{border-top:1px solid rgba(242,196,90,.2);padding:.7rem 0 .2rem;margin-top:.5rem}.ebm .pp-card>small{font-size:.7rem;letter-spacing:.06em;text-transform:uppercase;opacity:.7}.ebm .pp-card h4{margin:.15rem 0;font-size:1.02rem}.ebm .pp-card ul{margin:.3rem 0;padding-left:1.1rem;font-size:.82rem}.ebm .pp-sub{font-size:.8rem;opacity:.8;margin:.2rem 0}.ebm .prep-painel .alerta{color:#ffb15c}.ebm .prep-painel a{color:#F2C45A}\
.ebm .drop{border:2px dashed rgba(242,196,90,.45);border-radius:10px;padding:1.6rem 1rem;text-align:center;cursor:pointer;background:rgba(242,196,90,.04);transition:.2s}\
.ebm .drop.sobre{background:rgba(242,196,90,.14)}.ebm .drop b{color:#F2C45A}.ebm .drop small{display:block;color:rgba(247,242,232,.6);margin-top:.4rem}\
.ebm .opc{display:flex;gap:1rem;flex-wrap:wrap;margin:1rem 0;font-size:.8rem;align-items:center}.ebm .opc label{display:flex;gap:.35rem;align-items:center}\
.ebm select,.ebm input[type=text],.ebm input[type=url],.ebm input[type=email],.ebm textarea{background:rgba(255,255,255,.06);border:1px solid rgba(242,196,90,.25);color:#F7F2E8;border-radius:6px;padding:.45rem .55rem;font-size:.82rem;width:100%;font-family:inherit}\
.ebm select{width:auto}.ebm select option{background:#1e1208}.ebm textarea{min-height:4.2rem;resize:vertical}\
.ebm .grade{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:.8rem}.ebm .campo label{display:block;font-size:.72rem;color:#E8A853;margin-bottom:.25rem;letter-spacing:.02em}\
.ebm .campo .sug{color:#52B788;font-size:.68rem;margin-left:.3rem}.ebm .campo .dica{font-size:.68rem;color:rgba(247,242,232,.55);margin-top:.2rem}\
.ebm .etapas{list-style:none;margin:1rem 0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:.3rem}\
.ebm .etapas li{display:flex;gap:.6rem;align-items:baseline;font-size:.8rem;padding:.35rem .55rem;border-radius:6px;background:rgba(255,255,255,.03)}\
.ebm .etapas .ic{width:1.1rem;text-align:center}.ebm .etapas .det{color:rgba(247,242,232,.6);font-size:.72rem;margin-left:auto;text-align:right}\
.ebm .etapas li.ok .ic{color:#52B788}.ebm .etapas li.aviso .ic{color:#E8A853}.ebm .etapas li.erro .ic{color:#f87171}.ebm .etapas li.rodando .ic{color:#F2C45A}\
.ebm .acoes{display:flex;gap:.5rem;flex-wrap:wrap;margin:.8rem 0}\
.ebm .bt{background:rgba(242,196,90,.12);border:1px solid rgba(242,196,90,.4);color:#F2C45A;border-radius:6px;padding:.5rem .85rem;font-size:.8rem;cursor:pointer}\
.ebm .bt.pri{background:#C4621A;border-color:#E8722A;color:#fff}.ebm .bt:disabled{opacity:.45;cursor:not-allowed}\
.ebm .msg{font-size:.8rem;margin:.5rem 0;min-height:1.1rem}.ebm .msg.err{color:#fca5a5}.ebm .msg.ok{color:#86efac}\
.ebm .placar{display:flex;gap:1rem;align-items:center;flex-wrap:wrap;margin:.6rem 0;padding:.8rem;border-radius:8px;background:rgba(255,255,255,.04)}\
.ebm .placar .st{font-weight:700;padding:.35rem .7rem;border-radius:5px;font-size:.78rem}.ebm .st.apr{background:#2D6A4F}.ebm .st.ress{background:#b7791f}.ebm .st.rep{background:#9b1c1c}\
.ebm .placar .pt{font-size:1.7rem;font-weight:700;color:#F2C45A}.ebm .placar .ct{font-size:.75rem;color:rgba(247,242,232,.75)}\
.ebm .filtros{display:flex;gap:.3rem;flex-wrap:wrap;margin:.5rem 0}.ebm .filtros button{font-size:.7rem;padding:.25rem .55rem}\
.ebm .ocorr{max-height:360px;overflow:auto;border:1px solid rgba(242,196,90,.15);border-radius:8px}\
.ebm .ocorr div{padding:.45rem .6rem;border-bottom:1px solid rgba(255,255,255,.05);font-size:.76rem;line-height:1.45}\
.ebm .ocorr .sv{font-weight:700;font-size:.66rem;text-transform:uppercase;margin-right:.4rem}.ebm .sv.bloqueante{color:#f87171}.ebm .sv.grave{color:#fb923c}.ebm .sv.aviso{color:#facc15}.ebm .sv.info{color:#94a3b8}\
.ebm .ocorr small{display:block;color:rgba(247,242,232,.6)}\
.ebm .previa{display:grid;grid-template-columns:1fr;gap:.5rem;margin-top:1rem}.ebm .previa iframe{width:100%;height:560px;border:1px solid rgba(242,196,90,.25);border-radius:8px;background:#fff}\
.ebm .capa-mini{max-width:150px;border-radius:6px;box-shadow:0 4px 18px rgba(0,0,0,.5)}\
.ebm .logos-ed{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:.8rem}\
.ebm .lg{border:1px solid rgba(242,196,90,.2);border-radius:8px;padding:.7rem;display:grid;gap:.45rem}\
.ebm .lg .vis{height:110px;border-radius:6px;display:flex;align-items:center;justify-content:center;overflow:hidden}.ebm .lg .vis img{max-height:96px;max-width:90%}\
.ebm .marca-ed{border:1px solid rgba(242,196,90,.35);border-radius:8px;padding:.8rem;margin:.6rem 0 1rem;display:grid;gap:.7rem}.ebm .marca-ed h4{margin:0;color:#F2C45A;font-size:.9rem}.ebm .marca-ed .vers{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:.6rem}.ebm .marca-ed .vis{height:90px;border-radius:6px;display:flex;align-items:center;justify-content:center;overflow:hidden;border:1px solid rgba(242,196,90,.2)}.ebm .marca-ed .vis img{max-height:74px;max-width:86%}.ebm .marca-ed .lug{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:.45rem .8rem}.ebm .marca-ed label{font-size:.74rem;display:grid;gap:.2rem}.ebm .marca-ed small{color:rgba(247,242,232,.65);font-size:.7rem;line-height:1.45}\
.ebm .tr-idiomas{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:.8rem;margin:.6rem 0}.ebm .tr-card{border:1px solid rgba(242,196,90,.3);border-radius:8px;padding:.75rem;display:grid;gap:.45rem}.ebm .tr-card h4{margin:0;color:#F2C45A;font-size:.92rem;display:flex;gap:.5rem;align-items:center}.ebm .tr-card label{font-size:.72rem;display:grid;gap:.2rem}.ebm .tr-card input[type=text],.ebm .tr-card select,.ebm .tr-card textarea{font-size:.78rem}.ebm .tr-card textarea{min-height:4.5rem}.ebm .tr-res{border:1px solid rgba(242,196,90,.25);border-radius:8px;padding:.7rem;margin:.6rem 0}.ebm .tr-passos{border:1px solid rgba(242,196,90,.45);border-radius:8px;padding:.7rem .8rem;margin:.6rem 0;display:grid;gap:.45rem}.ebm .tr-passos .passo{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;font-size:.8rem}.ebm .tr-passos .ok{color:#86efac}.ebm .tr-passos .falta{color:#fca5a5;font-weight:700}.ebm .tr-passos .bt{font-size:.75rem}.ebm .tr-res b{color:#F2C45A}.ebm .tr-res .acoes{margin-top:.4rem}\
.ebm .lg .falta{color:#fca5a5;font-size:.75rem;font-weight:700}.ebm .linha{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap}\
.ebm .acao{margin-top:.45rem;display:grid;gap:.35rem}.ebm .acao .linha{display:flex;gap:.35rem;flex-wrap:wrap}.ebm .acao .bt{font-size:.7rem;padding:.3rem .6rem;justify-self:start}.ebm .acao .feito{color:#86efac;font-size:.74rem}\
.ebm .aviso-box{border-left:3px solid #E8A853;background:rgba(232,168,83,.08);padding:.6rem .8rem;font-size:.76rem;border-radius:4px;margin:.6rem 0;line-height:1.5}';

var ui = {};
function montarUI(alvo) {
  if (!document.getElementById('ebm-css')) { var st = document.createElement('style'); st.id = 'ebm-css'; st.textContent = CSS_PAINEL; document.head.appendChild(st); }
  var raiz = document.createElement('div');
  raiz.className = 'ebm notranslate'; raiz.setAttribute('translate', 'no'); raiz.setAttribute('data-i18n-ignorar', '');
  raiz.innerHTML =
    '<h3>📚 ' + esc(cfg.editora.nome) + ' — Coordenação Editorial Digital</h3>' +
    '<p class="sub">Envie o manuscrito e a Coordenação Editorial Digital produz o livro digital completo, em EPUB 3, no padrão da Editora: capa, folha de rosto, créditos, conselho editorial, ficha catalográfica, sumário, normas da ABNT, notas, referências, índice e logomarcas. Ao final, faz uma auditoria rigorosa e entrega o relatório.</p>' +
    '<div class="tabs"><button class="tab on" data-p="prod">Produção</button><button class="tab" data-p="obra">Dados da obra</button><button class="tab" data-p="ed">Editora e conselho</button><button class="tab" data-p="lg">Logomarcas</button><button class="tab" data-p="tr">Tradução</button><button class="tab" data-p="ac">📚 Acervo</button></div>' +
    '<div class="pane on" data-p="prod">' +
      '<div class="prep-painel"></div>' +
      '<div class="drop" tabindex="0" role="button" aria-label="Enviar manuscrito"><b>Arraste o manuscrito aqui</b> ou clique para escolher<small>Qualquer formato: Word (.docx, .doc), LibreOffice (.odt, .fodt), PDF (inclusive digitalizado), RTF, EPUB, Pages, LaTeX, Markdown, texto, HTML, apresentações (.pptx, .odp), planilhas (.xlsx, .ods, .csv), e-mail (.eml), página salva (.mht) ou fotos das páginas. Pode enviar vários arquivos de uma vez (um por capítulo, por exemplo) ou um .zip: eles são juntados na ordem dos nomes. O .docx com estilos de título dá o resultado mais exato.</small><input type="file" multiple hidden></div>' +
      '<div class="opc">' +
        '<label>Numeração <select data-o="numeracao"><option value="auto">Automática</option><option value="abnt">Progressiva ABNT (1, 1.1, 1.1.1)</option><option value="capitulo">Capítulo 1, 2, 3</option><option value="nenhuma">Sem numeração</option></select></label>' +
        '<label>Listas <select data-o="listas"><option value="auto">Automáticas (3+ itens)</option><option value="sempre">Sempre</option><option value="nunca">Nunca</option></select></label>' +
        '<label>Citações <select data-o="estiloCitacao"><option value="norma">Conforme a NBR 10520:2023 (Silva, 2020)</option><option value="maioria">Padronizar pela maioria</option><option value="alta">AUTOR, ano</option><option value="mista">Autor, ano</option><option value="manter">Manter como no manuscrito</option></select></label>' +
        '<label><input type="checkbox" data-o="indice"> Índice remissivo</label>' +
        '<label><input type="checkbox" data-o="ocultarResponsavelFicha"> Omitir responsável pela ficha</label>' +
        '<label title="Padrão da Editora: rótulos e intervalos sem travessão, textos editoriais em frases corridas e auditoria de estilo que aponta travessões, setas e marcadores no texto"><input type="checkbox" data-o="semTravessao"> Estilo sem travessões</label>' +
        '<label title="Emite a versão final mesmo sem conselho, bibliotecário(a) ou autorização das marcas, declarando no livro: em desenvolvimento"><input type="checkbox" data-o="emitirComPendencias"> Versão final com pendências declaradas</label>' +
        '<label title="Gera EPUB, PDF e HTML completos sem ISBN, com a ficha catalográfica indicando “ISBN em registro”. Serve para instruir o pedido do ISBN e para leitura prévia; ao receber o número, informe-o em Dados da obra e regere para o lançamento"><input type="checkbox" data-o="preparacaoSemIsbn"> Versão de preparação, sem ISBN</label>' +
        '<label><input type="checkbox" data-o="revisaoAuto"> Revisão linguística automaticamente</label>' +
      '</div>' +
      '<div class="acoes"><button class="bt pri" data-a="regerar" disabled>⟳ Regerar com os dados atuais</button><button class="bt" data-a="epub" disabled>⬇ Baixar EPUB</button><button class="bt" data-a="rel" disabled>📋 Relatório de auditoria</button><button class="bt" data-a="pdf" disabled>🖨 PDF para impressão</button><button class="bt" data-a="sem-auto" type="button" hidden title="Interrompe as etapas automáticas em andamento; o livro é gerado sem elas">⏭ Continuar sem esta etapa</button><button class="bt" data-a="acervo" disabled title="Guarda EPUB, relatório e projeto como nova versão no Acervo da Editora">📚 Registrar no acervo</button><button class="bt" data-a="html" disabled title="Arquivo único que abre em qualquer navegador, sem instalação; pode ser exemplar numerado, nominal e protegido por senha">🔒 HTML de leitura (cópia controlada)</button></div>' +
      '<div class="acoes"><button class="bt" data-a="proj-salvar" type="button">💾 Salvar projeto</button><button class="bt" data-a="anunciar" type="button" title="Mostra esta obra no catálogo da página da Editora como “em análise pelo Conselho Editorial, ISBN em registro”">📣 Anunciar na página da Editora</button><button class="bt" data-a="desanunciar" type="button" title="Retira esta obra da lista de obras em análise da página">✖ Retirar do anúncio</button><button class="bt" data-a="proj-abrir" type="button">📂 Abrir projeto</button><button class="bt" data-a="prep-lista" type="button" title="Mostra os projetos arquivados no Acervo que ainda não foram concluídos, com as pendências de cada um e os botões para continuar">🗂 Projetos em preparação</button><button class="bt" data-a="metadados" type="button" title="Como citar (ABNT, APA, Chicago), RIS, BibTeX, CSL-JSON, ONIX 3.0 para livrarias, depósito de DOI na Crossref e marcações para o Google Acadêmico">🏷 Metadados e registros</button><button class="bt" data-a="difusao" type="button" title="Mapa dos destinos acadêmicos no mundo (DOAB, OAPEN, Zenodo, SciELO, WorldCat, Dialnet, HAL e outros), conferência por idioma, pacotes de envio e acompanhamento">🌍 Difusão internacional</button><button class="bt" data-a="pendencias" type="button" title="Relatório de tudo o que falta para concluir esta obra, do manuscrito ao lançamento">📋 Relatório de pendências</button><button class="bt" data-a="pacote" type="button" disabled title="Baixa EPUB, impressão para PDF, HTML de leitura, relatórios e projeto num único arquivo, prontos para o pedido do ISBN">📦 Pacote sem ISBN</button><input type="file" accept=".json,application/json" data-proj hidden><button class="bt" data-a="corr-limpar" type="button">↺ Desfazer correções do editor</button><span class="corr-total" style="font-size:.74rem;color:rgba(247,242,232,.7);align-self:center"></span></div>' +
      '<div class="msg" role="status" aria-live="polite"></div>' +
      '<ol class="etapas"></ol>' +
      '<div class="res" hidden><div class="placar"></div><div class="filtros"></div><div class="ocorr"></div>' +
      '<div class="previa"><div class="linha"><label style="font-size:.75rem">Prévia: <select data-a="pg"></select></label></div><iframe title="Prévia do livro" sandbox="allow-same-origin"></iframe></div></div>' +
    '</div>' +
    '<div class="pane" data-p="obra"><div class="grade">' +
      campo('titulo', 'Título', 'text') + campo('subtitulo', 'Subtítulo', 'text') +
      campo('autores', 'Autores (um por linha: Nome; Povo, se indígena)', 'area', 'Ex.: Maria da Silva Terena; Terena') +
      campo('organizadores', 'Organizadores (um por linha: Nome; Povo)', 'area') +
      campo('editores', 'Editores (um por linha: Nome; Povo)', 'area') +
      campo('edicao', 'Edição (número)', 'text') + campo('ano', 'Ano de publicação', 'text') +
      campo('local', 'Local de publicação', 'text', 'Padrão: ' + cfg.editora.cidade + ', ' + cfg.editora.uf) +
      campo('isbn', 'ISBN do e-book', 'text', 'Obrigatório (Lei 10.753/2003). Diferente do impresso.') + campo('isbnImpresso', 'ISBN do impresso (se houver)', 'text') + campo('isbnHtml', 'ISBN da versão HTML (se registrada)', 'text', 'Cada formato distribuído separadamente tem ISBN próprio, registrado na Agência Brasileira do ISBN.') +
      campo('serie', 'Série / coleção', 'text', 'Título da coleção, igual em todos os volumes e idiomas (o ISSN identifica este título).') + campo('serieVolume', 'Volume na coleção', 'text') + campo('serieIssn', 'ISSN da coleção', 'text', 'Preencha quando o Centro Brasileiro do ISSN atribuir o número.') + campo('serieCoord', 'Coordenação da coleção', 'text') +
      campo('cdd', 'CDD', 'text') + campo('cdu', 'CDU', 'text') + campo('cutter', 'Notação de autor (Cutter)', 'text') +
      campo('assuntos', 'Assuntos da ficha (um por linha)', 'area', 'Definidos pelo(a) bibliotecário(a).') +
      campo('palavrasChave', 'Palavras-chave (separadas por ;)', 'area') +
      campo('sinopse', 'Sinopse (quarta capa e lojas)', 'area') +
      campo('termosIndice', 'Termos do índice remissivo (um por linha)', 'area') +
      campo('termosLinguas', 'Palavras em línguas indígenas ou estrangeiras (uma por linha: palavra; código ISO 639-3, como ter para Terena, kgk para Kaiowá). No texto, trechos longos podem ser marcados assim: [[ter: trecho]]', 'area') +
      campo('dedicatoria', 'Dedicatória (se não estiver no manuscrito)', 'area') +
      campo('epigrafe', 'Epígrafe (se não estiver no manuscrito)', 'area', 'Última linha iniciada por — vira a autoria.') +
      campo('notasRevisao', 'Notas da revisão técnica para os autores (uma por linha; saem no relatório)', 'area') +
      campo('direitosTexto', 'Texto de direitos autorais (se preenchido, substitui a licença)', 'area') +
      '<div class="campo"><label>Logomarcas nesta obra (nenhuma marcada = todas)</label><div class="linha" data-logos-obra style="font-size:.76rem"></div></div>' +
      '<div class="campo"><label>Licença</label><select data-f="licenca"><option value="todos">Todos os direitos reservados</option><option value="cc-by">CC BY 4.0</option><option value="cc-by-sa">CC BY-SA 4.0</option><option value="cc-by-nc">CC BY-NC 4.0</option><option value="cc-by-nc-sa">CC BY-NC-SA 4.0</option><option value="cc-by-nc-nd">CC BY-NC-ND 4.0</option></select></div>' +
      '<div class="campo"><label>Vínculo institucional da obra (programa, acordo ou convênio), impresso nos créditos</label><textarea data-f="notaPrograma"></textarea></div>' +
      '<div class="campo"><label><input type="checkbox" data-f="ctDeclaracao"> Incluir declaração sobre conhecimentos tradicionais</label><textarea data-f="ctTexto"></textarea></div>' +
      '<div class="campo"><label>Capa própria (opcional, JPG/PNG 1600×2560)</label><input type="file" accept="image/*" data-capa><div class="linha" style="margin-top:.4rem"><img class="capa-mini" alt="Capa atual" hidden><button class="bt" data-a="sem-capa" type="button">Usar capa gerada</button></div></div>' +
    '</div><div class="acoes"><button class="bt pri" data-a="regerar2">⟳ Aplicar e regerar o e-book</button></div></div>' +
    '<div class="pane" data-p="ed">' +
      '<div class="grade">' + cfgCampo('editora.nome', 'Nome da editora') + cfgCampo('editora.mantenedora', 'Mantenedora') + cfgCampo('editora.cidade', 'Cidade') + cfgCampo('editora.uf', 'UF') + cfgCampo('editora.endereco', 'Endereço') + cfgCampo('editora.email', 'E-mail') + cfgCampo('editora.site', 'Site') +
      cfgCampo('equipe.editor', 'Edição (editor/a responsável)') + cfgCampo('equipe.revisao', 'Revisão') + cfgCampo('equipe.projetoGrafico', 'Projeto gráfico') + cfgCampo('equipe.capa', 'Capa') + cfgCampo('equipe.diagramacao', 'Coordenação Editorial Digital') + cfgCampo('editora.conselhoAto', 'Ato de constituição do Conselho (ex.: aprovado por portaria interna da Diretoria…)') +
      cfgCampo('equipe.bibliotecario', 'Bibliotecário(a) da ficha') + cfgCampo('equipe.crb', 'Registro CRB (ex.: CRB-1/1234)') + '</div>' +
      '<div class="campo" style="margin-top:.8rem"><label>Conselho editorial (um membro por linha: Nome; titulação e vínculo)</label><textarea data-conselho style="min-height:8rem"></textarea></div>' +
      '<div class="campo"><label>Política do selo</label><textarea data-c="editora.politica"></textarea></div>' +
      '<label style="font-size:.78rem;display:flex;gap:.4rem;margin:.6rem 0"><input type="checkbox" data-c="regras.exigeAutorIndigena"> Exigir ao menos um autor indígena (regra do selo)</label>' +
      '<div class="acoes"><button class="bt pri" data-a="salvar-cfg">💾 Salvar na nuvem (todos os ADM)</button></div>' +
    '</div>' +
    '<div class="pane" data-p="lg"><div class="aviso-box">Use somente os arquivos oficiais das marcas, obtidos nos manuais de identidade visual de cada instituição, e registre a autorização de uso. O auditor bloqueia a publicação enquanto faltar uma logomarca e aponta como grave a marca sem autorização registrada.</div><div class="marca-ed"></div><div class="logos-ed"></div>' +
      '<div class="acoes"><button class="bt pri" data-a="salvar-lg">💾 Salvar logomarcas na nuvem</button></div></div>' +
    '<div class="pane" data-p="tr"><div class="aviso-box">Tradução especializada do livro já gerado em português para inglês, francês, espanhol e alemão, com a mesma estrutura e o mesmo projeto gráfico. ' +
      'O motor monta um glossário jurídico, indígena e geográfico pesquisado em fontes oficiais, traduz com a formatação preservada, confere cada trecho (números, citações, notas, termos) e faz uma revisão bilíngue independente. ' +
      'A tradução não tem fé pública: a juramentada só pode ser feita e assinada por tradutor e intérprete público matriculado em Junta Comercial. Antes de publicar, registre o ISBN de cada edição.</div>' +
      '<div class="tr-passos"></div>' +
      '<div class="tr-habilidades"></div>' +
      '<div class="tr-chave linha"></div>' +
      '<div class="acoes"><button class="bt" data-a="tr-preencher">✨ Preencher os campos automaticamente</button></div>' +
      '<div class="tr-idiomas"></div>' +
      '<div class="acoes"><button class="bt" data-a="tr-estimar">Estimar custo</button><button class="bt pri" data-a="tr-traduzir">🌐 Traduzir os idiomas marcados</button></div>' +
      '<div class="acoes"><button class="bt" data-a="tr-assistida">📦 Tradução assistida (sem chave)</button><label class="bt" style="cursor:pointer">📥 Importar tradução assistida<input type="file" accept="application/json,.json" data-a="tr-assistida-imp" hidden></label></div>' +
      '<p style="font-size:.72rem;color:rgba(247,242,232,.75);margin:.2rem 0 0">Sem chave de API: o motor exporta os trechos que faltam, com as instruções da habilidade do idioma; a tradução é feita numa conversa com o Claude na sua assinatura; a resposta volta pelo botão de importar e o motor compõe a edição. Repita até não faltar nenhum trecho.</p>' +
      '<div class="msg tr-msg" role="status" aria-live="polite"></div>' +
      '<div class="tr-resultados"></div></div>' +
    '<div class="pane" data-p="ac"><div class="acervo-raiz"></div></div>';
  alvo.appendChild(raiz);
  var Q = function (s) { return raiz.querySelector(s); }, QA = function (s) { return raiz.querySelectorAll(s); };

  function campo(id, rot, tipo, dica) {
    return '<div class="campo"><label>' + esc(rot) + '<span class="sug" data-sug="' + id + '" hidden>✦ sugerido automaticamente</span></label>' + (tipo === 'area' ? '<textarea data-f="' + id + '"></textarea>' : '<input type="text" data-f="' + id + '">') + (dica ? '<div class="dica">' + esc(dica) + '</div>' : '') + '</div>';
  }
  function cfgCampo(caminho, rot) { return '<div class="campo"><label>' + esc(rot) + '</label><input type="text" data-c="' + caminho + '"></div>'; }
  function getC(c) { return c.split('.').reduce(function (o, k) { return o && o[k]; }, cfg); }
  function setC(c, v) { var p = c.split('.'), o = cfg; for (var i = 0; i < p.length - 1; i++) o = o[p[i]]; o[p[p.length - 1]] = v; }

  // abas
  QA('.tab').forEach(function (b) { b.addEventListener('click', function () { QA('.tab').forEach(function (x) { x.classList.toggle('on', x === b); }); QA('.pane').forEach(function (p) { p.classList.toggle('on', p.getAttribute('data-p') === b.getAttribute('data-p')); }); if (b.getAttribute('data-p') === 'ac') abrirAcervo(); }); });
  var _acervoAberto = false;
  function abrirAcervo() { if (!window.ACERVO_ICET) { ui.msg('O módulo do acervo não carregou; recarregue a página.', 'err'); return; } ACERVO_ICET.montar(Q('.acervo-raiz')); if (!_acervoAberto) { _acervoAberto = true; ACERVO_ICET.abrir(); } }
  ui.irProducao = function () { var t = raiz.querySelector('.tab[data-p="prod"]'); if (t) t.click(); };
  ui.irAcervo = function () { var t = raiz.querySelector('.tab[data-p="ac"]'); if (t) t.click(); };

  // envio do manuscrito
  var drop = Q('.drop'), inp = drop.querySelector('input');
  drop.addEventListener('click', function () { inp.click(); });
  drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } });
  inp.addEventListener('change', function () { var fs = Array.prototype.slice.call(inp.files); inp.value = ''; if (fs.length) juntarArquivos(fs).then(receberArquivo, function (e) { ui.msg(e.message, 'err'); }); });
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('sobre'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('sobre'); }); });
  drop.addEventListener('drop', function (e) { var fs = e.dataTransfer ? Array.prototype.slice.call(e.dataTransfer.files) : []; if (fs.length) juntarArquivos(fs).then(receberArquivo, function (er) { ui.msg(er.message, 'err'); }); });

  // opções e formulário da obra
  QA('[data-o]').forEach(function (x) { x.addEventListener('change', function () { obra[x.getAttribute('data-o')] = x.type === 'checkbox' ? x.checked : x.value; obraGuardar(); }); });
  QA('[data-f]').forEach(function (x) { x.addEventListener('input', function () { var k = x.getAttribute('data-f'); obra[k] = x.type === 'checkbox' ? x.checked : x.value; delete _origemSug[k]; var m = raiz.querySelector('[data-sug="' + k + '"]'); if (m) m.hidden = true; obraGuardar(); }); x.addEventListener('change', function () { x.dispatchEvent(new Event('input')); }); });
  Q('[data-capa]').addEventListener('change', function (e) { var f = e.target.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { obra.capaPropria = r.result; obra.capaGerada = false; obraGuardar(); ui.preencherForm(); }; r.readAsDataURL(f); });
  Q('[data-a="sem-capa"]').addEventListener('click', function () { obra.capaPropria = ''; obra.capaGerada = true; obraGuardar(); ui.preencherForm(); ui.msg('A capa gerada no padrão da Editora será usada. Clique em “Aplicar e regerar”.', 'ok'); });

  // configuração
  QA('[data-c]').forEach(function (x) { x.addEventListener('input', function () { setC(x.getAttribute('data-c'), x.type === 'checkbox' ? x.checked : x.value); cfgGuardarLocal(); }); x.addEventListener('change', function () { x.dispatchEvent(new Event('input')); }); });
  Q('[data-conselho]').addEventListener('input', function (e) { cfg.conselho = e.target.value.split(/\n+/).map(function (l) { l = l.trim(); if (!l) return null; var p = l.split(/\s*;\s*|\s+[—–-]\s+/); return { nome: p[0].trim(), vinculo: p.slice(1).join(', ').trim() }; }).filter(Boolean); cfgGuardarLocal(); });
  function salvarNuvem(btn) { btn.disabled = true; cfgSalvarNuvem().then(function () { ui.msg('Configuração salva na nuvem.', 'ok'); if (window.notif) window.notif('💾 Editora: configuração salva', 'ok'); }, function (e) { ui.msg('Salvo neste navegador. Nuvem: ' + e.message, 'err'); }).then(function () { btn.disabled = false; }); }
  Q('[data-a="salvar-cfg"]').addEventListener('click', function (e) { salvarNuvem(e.target); });
  Q('[data-a="salvar-lg"]').addEventListener('click', function (e) { salvarNuvem(e.target); });

  // ações
  Q('[data-a="regerar"]').addEventListener('click', function () { produzir(); });
  Q('[data-a="sem-auto"]').addEventListener('click', function () { autoParar('interrompida pelo editor'); this.disabled = true; ui.msg('Etapas automáticas interrompidas; o livro segue sendo gerado sem elas…'); });
  /* anúncio das obras em análise no catálogo público (editora/catalogo.json) */
  function catLer() {
    var api = 'https://api.github.com/repos/' + window.GH.repo + '/contents/editora/catalogo.json';
    return fetch(api + '?ref=main&t=' + Date.now(), { headers: { 'Authorization': 'token ' + window.GH.token, 'Accept': 'application/vnd.github.raw' }, cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : { versao: 1, analise: [] }; }).catch(function () { return { versao: 1, analise: [] }; });
  }
  function catGravar(c, msg) { c.atualizado = new Date().toISOString(); return ghPut('editora/catalogo.json', btoa(unescape(encodeURIComponent(JSON.stringify(c, null, 2)))), msg); }
  Q('[data-a="anunciar"]').addEventListener('click', function () {
    if (!ghOk()) { ui.msg('Entre como ADM para anunciar a obra na página.', 'err'); return; }
    if (!obra.titulo) { ui.msg('Preencha o título da obra em “Dados da obra” antes de anunciar.', 'err'); return; }
    var reg = isbnRegistrado(obra.titulo); if (reg) { ui.msg('“' + obra.titulo + '” já tem ISBN ' + reg.isbn + ' (' + reg.agencia + (reg.registro ? ', ' + reg.registro.split('-').reverse().join('/') : '') + ') e está no catálogo como obra publicada; não precisa ser anunciada como obra em análise.', 'ok'); return; }
    var id = slug(obra.titulo), ps = pessoas(obra.autores).concat(pessoas(obra.organizadores));
    var item = { id: id, titulo: obra.titulo, subtitulo: obra.subtitulo || '', autores: ps.map(function (p) { return p.nome + (p.povo ? ' (' + p.povo + ')' : ''); }),
      sinopse: String(obra.sinopse || '').replace(/\s+/g, ' ').trim().slice(0, 420), situacao: 'analise', capa: '' };
    ui.msg('Anunciando “' + obra.titulo + '” na página da Editora…');
    var envio = Promise.resolve();
    var m = /^data:image\/(png|jpe?g|webp);base64,(.+)$/.exec(obra.capaPropria || '');
    if (m) { var ext = m[1] === 'jpeg' ? 'jpg' : m[1]; item.capa = 'em-analise/' + id + '.' + ext; envio = ghPut('editora/' + item.capa, m[2], 'Editora: capa da obra em análise ' + obra.titulo); }
    envio.then(catLer).then(function (c) {
      c.analise = (c.analise || []).filter(function (x) { return x.id !== id; }); c.analise.push(item);
      return catGravar(c, 'Editora: obra em análise anunciada, ' + obra.titulo);
    }).then(function () { ui.msg('“' + obra.titulo + '” aparece no catálogo da página como obra em análise, com ISBN em registro. A página atualiza em cerca de um minuto.', 'ok'); },
      function (er) { ui.msg('Não foi possível anunciar: ' + er.message, 'err'); });
  });
  Q('[data-a="desanunciar"]').addEventListener('click', function () {
    if (!ghOk()) { ui.msg('Entre como ADM para alterar o catálogo da página.', 'err'); return; }
    var id = slug(obra.titulo || '');
    catLer().then(function (c) { var n = (c.analise || []).length; c.analise = (c.analise || []).filter(function (x) { return x.id !== id; }); if (c.analise.length === n) throw new Error('esta obra não estava anunciada'); return catGravar(c, 'Editora: obra retirada do anúncio, ' + obra.titulo); })
      .then(function () { ui.msg('Obra retirada da lista de obras em análise da página.', 'ok'); }, function (er) { ui.msg('Nada alterado: ' + er.message, 'err'); });
  });
  Q('[data-a="proj-salvar"]').addEventListener('click', function () {
    var pj = { tipo: 'projeto-editora-cacique-enir-terena', versao: VERSAO, salvo: new Date().toISOString(), obra: obra };
    baixar(new Blob([JSON.stringify(pj, null, 2)], { type: 'application/json' }), 'projeto-' + slug(obra.titulo || 'livro') + '.json');
  });
  Q('[data-a="proj-abrir"]').addEventListener('click', function () { Q('[data-proj]').click(); });
  Q('[data-a="metadados"]').addEventListener('click', function () { if (window.METADADOS_ICET) window.METADADOS_ICET.abrir(); else ui.msg('Módulo de metadados não carregado; recarregue a página.', 'err'); });
  Q('[data-a="difusao"]').addEventListener('click', function () { if (window.DIFUSAO_ICET) window.DIFUSAO_ICET.abrir(); else ui.msg('Módulo de difusão não carregado; recarregue a página.', 'err'); });
  Q('[data-proj]').addEventListener('change', function (e) {
    var f = e.target.files[0]; if (!f) return; e.target.value = '';
    f.text().then(function (t) {
      var pj = JSON.parse(t); if (!pj || !pj.obra) throw new Error('arquivo de projeto inválido');
      obra = mesclar(clone(OBRA_PADRAO), pj.obra); obra.correcoes = mesclar(correcoesVazias(), obra.correcoes || {}); aplicarIsbnRegistrado();
      obraGuardar(); ui.preencherForm(); ui.pendentes(); if (ui.renderPrep) ui.renderPrep();
      ui.msg('Projeto “' + (obra.titulo || f.name) + '” aberto.' + (estado.entrada ? ' Clique em Regerar.' : ' Envie o manuscrito ' + (obra._arquivo ? '(' + obra._arquivo + ')' : '') + ' para gerar o livro.'), 'ok');
    }).catch(function (er) { ui.msg('Não foi possível abrir o projeto: ' + er.message, 'err'); });
  });
  Q('[data-a="corr-limpar"]').addEventListener('click', function () { if (!confirm('Desfazer todas as correções do editor guardadas neste projeto?')) return; obra.correcoes = correcoesVazias(); obraGuardar(); estado.pendentes = 1; ui.pendentes(); ui.msg('Correções desfeitas. Clique em Regerar.', 'ok'); });
  Q('[data-a="regerar2"]').addEventListener('click', function () { if (!estado.entrada) { ui.msg('Envie o manuscrito na aba Produção.', 'err'); return; } QA('.tab')[0].click(); produzir(); });
  Q('[data-a="epub"]').addEventListener('click', function () { if (estado.epub) baixar(estado.epub, slug(obra.titulo) + '.epub'); });
  Q('[data-a="rel"]').addEventListener('click', function () { if (estado.relatorio) baixar(new Blob([estado.relatorio], { type: 'text/html' }), 'auditoria-' + slug(obra.titulo) + '.html'); });
  Q('[data-a="acervo"]').addEventListener('click', function () { if (!estado.epub || !window.ACERVO_ICET) return; ui.irAcervo(); ACERVO_ICET.registrarMotor(); });
  Q('[data-a="html"]').addEventListener('click', function () {
    if (!estado.livro) return;
    if (window.ACERVO_ICET && ACERVO_ICET.emitirPorTitulo(obra.titulo)) { ui.irAcervo(); return; } // título no acervo: numeração e senha ficam no registro oficial
    var dest = prompt('Exemplar controlado: nome da pessoa ou instituição que receberá esta cópia.\n(Deixe em branco para uma cópia sem numeração nem senha.)', '');
    if (dest === null) return;
    dest = dest.trim(); var senha = '';
    if (dest) { senha = prompt('Senha de leitura para este exemplar (mínimo de 8 caracteres). Envie a senha à pessoa por um canal diferente do arquivo.', '') || ''; if (senha.length < 8) { ui.msg('Senha muito curta: use ao menos 8 caracteres.', 'err'); return; } }
    var lista = obra.exemplares = Array.isArray(obra.exemplares) ? obra.exemplares : [];
    var n = dest ? lista.reduce(function (mx, x) { return Math.max(mx, +x.n || 0); }, 0) + 1 : 0;
    htmlLeitura(estado.livro, estado.logos, obra, dest ? { exemplar: n, destinatario: dest, senha: senha } : {}).then(function (h) {
      if (dest) { lista.push({ n: n, destinatario: dest, data: new Date().toISOString().slice(0, 10) }); obraGuardar(); }
      baixar(new Blob([h], { type: 'text/html' }), slug(obra.titulo) + (n ? '-exemplar-' + String(n).padStart(3, '0') : '') + '.html');
      ui.msg(dest ? 'Exemplar nº ' + String(n).padStart(3, '0') + ' gerado para ' + dest + ' e registrado no projeto.' : 'HTML de leitura gerado.', 'ok');
    }, function (er) { ui.msg('Não foi possível gerar o HTML: ' + er.message, 'err'); });
  });
  /* painel “Projetos em preparação”: o projeto aberto no motor, as obras anunciadas em análise e os títulos do acervo não concluídos */
  var _catPub = null;
  function catPublico() {
    if (_catPub) return Promise.resolve(_catPub);
    var p = ghOk() ? catLer() : fetch((document.querySelector('script[src*="motor_ebook.js"]').getAttribute('src').replace(/motor_ebook\.js.*$/, '')) + 'catalogo.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : { analise: [] }; }).catch(function () { return { analise: [] }; });
    return p.then(function (c) { _catPub = c || { analise: [] }; return _catPub; });
  }
  ui.renderPrep = function () {
    var box = Q('.prep-painel');
    return Promise.all([catPublico(), msLer()]).then(function (r) {
      var cat = r[0], ms = r[1], tit = String(obra.titulo || '').trim(), mesmo = function (t) { return String(t || '').trim().toLowerCase() === tit.toLowerCase(); };
      var msOk = ms && (!obra._arquivo || ms.nome === obra._arquivo || (ms.titulo && ms.titulo === obra.titulo));
      var cards = [];
      if (tit) {
        var semIsbn = !isbnValido(obra.isbn), liv = estado.livro && estado.epub;
        var linhasSt = [
          ['Manuscrito', estado.entrada ? 'carregado (' + esc(estado.arquivo ? estado.arquivo.name : obra._arquivo || '') + ')' : msOk ? 'guardado neste navegador (' + esc(ms.nome) + '), pronto para retomar' : obra._arquivo ? '<span class="alerta">envie de novo o arquivo ' + esc(obra._arquivo) + '</span>' : '<span class="alerta">não enviado</span>'],
          ['Livro', liv ? esc(estado.res ? estado.res.status : 'gerado') : estado.rodando ? 'em produção…' : 'ainda não gerado nesta sessão'],
          ['ISBN', semIsbn ? 'sem ISBN: a versão sai com “ISBN em registro” na ficha' : 'ISBN ' + esc(isbnFormatado(obra.isbn))]
        ];
        var cipP = cipOficial(obra);
        if (cipP) linhasSt.push(['Ficha catalográfica', 'CBL nº ' + esc(cipP.numero) + ', CDD ' + esc(cipP.cdd) + ' · <a href="/' + esc(cipP.arquivo) + '" target="_blank" rel="noopener" style="color:inherit">abrir o documento</a>']);
        cards.push('<div class="pp-card"><small>Projeto aberto no motor' + ((cat.analise || []).some(function (x) { return mesmo(x.titulo); }) ? ' · anunciado na página (em análise)' : '') + '</small><h4>' + esc(tit) + '</h4>' + (obra.subtitulo ? '<p class="pp-sub">' + esc(obra.subtitulo) + '</p>' : '') +
          '<ul>' + linhasSt.map(function (l) { return '<li><b>' + l[0] + ':</b> ' + l[1] + '</li>'; }).join('') + '</ul>' +
          '<div class="acoes">' +
          '<button class="bt pri" data-pp="emitir" type="button">▶ ' + (liv ? 'Regerar' : 'Gerar') + ' ' + (semIsbn ? 'versão sem ISBN' : 'o livro') + ' (EPUB, PDF e HTML)</button>' +
          '<button class="bt" data-pp="pdf" type="button"' + (liv ? '' : ' disabled') + ' title="Abre o livro diagramado para impressão; escolha Salvar como PDF. Este é o PDF que vai para a agência do ISBN">🖨 PDF para o pedido do ISBN</button>' +
          '<button class="bt" data-pp="epub" type="button"' + (liv ? '' : ' disabled') + '>⬇ EPUB</button>' +
          '<button class="bt" data-pp="html" type="button"' + (liv ? '' : ' disabled') + '>⬇ HTML</button>' +
          '<button class="bt" data-pp="pacote" type="button"' + (liv ? '' : ' disabled') + '>📦 Pacote completo</button>' +
          '<button class="bt" data-pp="pend" type="button">📋 Relatório de pendências</button>' +
          '</div></div>');
      }
      (cat.analise || []).filter(function (x) { return !mesmo(x.titulo); }).forEach(function (x) {
        cards.push('<div class="pp-card"><small>Anunciado na página (em análise)</small><h4>' + esc(x.titulo) + '</h4>' + (x.subtitulo ? '<p class="pp-sub">' + esc(x.subtitulo) + '</p>' : '') +
          '<p class="pp-sub">Para continuar, abra o projeto (.json) desta obra e envie o manuscrito.</p><div class="acoes"><button class="bt" data-pp="abrir" type="button">📂 Abrir projeto desta obra</button></div></div>');
      });
      var acv = window.ACERVO_ICET && ACERVO_ICET._st && ACERVO_ICET._st.cat ? ACERVO_ICET._st.cat.obras.filter(function (o) { return o.situacao !== 'publicada' && !mesmo(o.titulo); }) : [];
      if (acv.length) cards.push('<div class="pp-card"><small>Acervo</small><h4>' + acv.length + ' título(s) do acervo em preparação</h4><p class="pp-sub">' + acv.map(function (o) { return esc(o.titulo); }).join('; ') + '</p><div class="acoes"><button class="bt" data-pp="acervo" type="button">🗂 Ver no Acervo</button></div></div>');
      var mc = marcoLer(), aviso = mc && !estado.rodando ? '<div class="pp-card" style="border:1px solid #ffb15c;border-radius:8px;padding:.6rem .8rem"><b class="alerta">A última produção foi interrompida pelo navegador</b><p class="pp-sub">Parou em: <b>' + esc(mc.txt) + '</b><br>' + esc(mc.t) + (mc.mem ? ' · memória: ' + esc(mc.mem) : '') + ' · versão do motor: ' + esc(mc.build) + '</p><p class="pp-sub">Envie esta linha ao suporte. <a href="#" data-pp="marco-limpar">Apagar o aviso</a></p></div>' : '';
      box.innerHTML = '<summary>🗂 Projetos em preparação <small>' + cards.length + '</small></summary>' + aviso +
        (cards.length ? cards.join('') : '<p class="pp-sub">Nenhum projeto em preparação. Envie um manuscrito abaixo ou abra um projeto (.json).</p>') +
        (ghOk() && !acv.length ? '<p class="pp-sub"><a href="#" data-pp="acervo">Abrir o Acervo</a> para ver títulos arquivados.</p>' : '') +
        '<p class="pp-sub" style="opacity:.5;font-size:.7rem">Motor versão ' + BUILD + '</p>';
      if ((tit || aviso) && !box.hasAttribute('data-ini')) { box.setAttribute('data-ini', '1'); box.open = true; }
    });
  };
  Q('.prep-painel').outerHTML = '<details class="prep-painel"></details>';
  Q('.prep-painel').addEventListener('click', function (e) {
    var b = e.target.closest('[data-pp]'); if (!b) return; e.preventDefault();
    var a = b.getAttribute('data-pp');
    if (a === 'emitir') {
      if (estado.rodando) return;
      obra.preparacaoSemIsbn = !isbnValido(obra.isbn); var cb = Q('[data-o="preparacaoSemIsbn"]'); if (cb) cb.checked = obra.preparacaoSemIsbn; obraGuardar();
      if (estado.entrada) { produzir(); ui.renderPrep(); return; }
      msLer().then(function (ms) {
        if (ms && (!obra._arquivo || ms.nome === obra._arquivo || (ms.titulo && ms.titulo === obra.titulo))) { ui.msg('Retomando o manuscrito guardado (' + ms.nome + ')…'); receberArquivo(new File([ms.blob], ms.nome, { type: ms.tipo || '' })); ui.renderPrep(); }
        else { ui.msg('Envie o manuscrito' + (obra._arquivo ? ' (' + obra._arquivo + ')' : '') + ' para gerar a versão sem ISBN.', 'err'); inp.click(); }
      });
    }
    else if (a === 'marco-limpar') { marcoFim(); ui.renderPrep(); }
    else if (a === 'pdf') Q('[data-a="pdf"]').click();
    else if (a === 'epub') Q('[data-a="epub"]').click();
    else if (a === 'html') Q('[data-a="html"]').click();
    else if (a === 'pacote') Q('[data-a="pacote"]').click();
    else if (a === 'pend') Q('[data-a="pendencias"]').click();
    else if (a === 'abrir') Q('[data-a="proj-abrir"]').click();
    else if (a === 'acervo') { ui.irAcervo(); if (window.ACERVO_ICET && ACERVO_ICET.verPreparacao) ACERVO_ICET.verPreparacao(); }
  });
  ui.renderPrep();
  Q('[data-a="prep-lista"]').addEventListener('click', function () {
    ui.renderPrep().then(function () { var pp = Q('.prep-painel'); pp.open = true; pp.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  });
  Q('[data-a="pendencias"]').addEventListener('click', function () {
    var h = relatorioPendencias(window.ACERVO_ICET && ACERVO_ICET.pendenciasPorTitulo ? ACERVO_ICET.pendenciasPorTitulo(obra.titulo) : null);
    baixar(new Blob([h], { type: 'text/html' }), 'pendencias-' + slug(obra.titulo || 'livro') + '.html');
    ui.msg('Relatório de pendências gerado.', 'ok');
  });
  Q('[data-a="pacote"]').addEventListener('click', function () {
    if (!estado.epub || !estado.livro) return;
    ui.msg('Montando o pacote…'); marco('montando o pacote completo');
    var base = slug(obra.titulo || 'livro'), semIsbn = !isbnValido(obra.isbn);
    var z;
    libs().then(function () {
      z = new window.JSZip();
      z.file(base + '.epub', estado.epub, { compression: 'STORE' });
      z.file('impressao-' + base + '.html', new Blob([htmlImpressao(estado.livro, estado.logos, obra)], { type: 'text/html' }));
      return htmlLeitura(estado.livro, estado.logos, obra, {});
    }).then(function (leitura) {
      z.file('leitura-' + base + '.html', new Blob([leitura], { type: 'text/html' })); leitura = null;
      if (estado.relatorio) z.file('auditoria-' + base + '.html', estado.relatorio);
      z.file('pendencias-' + base + '.html', relatorioPendencias(window.ACERVO_ICET && ACERVO_ICET.pendenciasPorTitulo ? ACERVO_ICET.pendenciasPorTitulo(obra.titulo) : null));
      z.file('projeto-' + base + '.json', JSON.stringify({ tipo: 'projeto-editora-cacique-enir-terena', versao: VERSAO, salvo: new Date().toISOString(), obra: obra }, null, 2));
      z.file('LEIA-ME.txt', [
        cfg.editora.nome + ' | ' + (obra.titulo || ''),
        semIsbn ? 'Versão de preparação, sem ISBN. A ficha catalográfica indica "ISBN em registro".' : 'Versão com ISBN ' + isbnFormatado(obra.isbn) + '.',
        '',
        'Conteúdo do pacote:',
        '- ' + base + '.epub: livro digital EPUB 3.',
        '- impressao-' + base + '.html: abra no navegador e use Imprimir > Salvar como PDF para obter o PDF do livro.',
        '- leitura-' + base + '.html: livro em HTML, abre em qualquer navegador.',
        '- auditoria-' + base + '.html: relatório de auditoria editorial.',
        '- pendencias-' + base + '.html: o que falta para concluir a obra.',
        '- projeto-' + base + '.json: projeto do motor, para continuar a produção.',
        '',
        semIsbn ? 'Para o pedido de ISBN: gere o PDF a partir do arquivo de impressão e envie-o à agência do ISBN com os dados da obra. Ao receber o número, informe-o em Dados da obra, desmarque "Versão de preparação, sem ISBN", regere e registre a versão de lançamento no Acervo.' : ''
      ].join('\r\n'));
      return z.generateAsync({ type: 'blob', mimeType: 'application/zip', compression: 'DEFLATE', compressionOptions: { level: 3 }, streamFiles: true });
    }).then(function (blob) { marcoFim(); baixar(blob, 'pacote-' + (semIsbn ? 'preparacao-' : '') + base + '.zip'); ui.msg('Pacote gerado' + (semIsbn ? ' (versão de preparação, sem ISBN)' : '') + '.', 'ok'); },
      function (er) { ui.msg('Não foi possível gerar o pacote: ' + er.message, 'err'); });
  });
  Q('[data-a="pdf"]').addEventListener('click', function () {
    if (!estado.livro) return;
    // a página de impressão abre em processo próprio do navegador (noopener), para não somar sua memória à do motor
    marco('montando o PDF para impressão');
    var u = URL.createObjectURL(new Blob([htmlImpressao(estado.livro, estado.logos, obra)], { type: 'text/html;charset=utf-8' }));
    window.open(u, '_blank', 'noopener'); marcoFim();
    setTimeout(function () { URL.revokeObjectURL(u); }, 300000);
    ui.msg('O livro abriu em outra aba para impressão: escolha “Salvar como PDF”. Se não abriu, permita janelas pop-up para este site.', 'ok');
  });
  var selPg = Q('[data-a="pg"]'), ifr = Q('iframe');
  function mostrarPg(k) {
    ifr.srcdoc = htmlPrevia(estado.livro, k, estado.logos);
    ifr.onload = function () { try { ifr.contentDocument.querySelectorAll('a[data-arq]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); var i = estado.livro.paginas.findIndex(function (p) { return p.s.arquivo === a.getAttribute('data-arq'); }); if (i >= 0) { selPg.value = i; mostrarPg(i); } }); }); } catch (e) {} };
  }
  selPg.addEventListener('change', function () { mostrarPg(+selPg.value); });

  ui.msg = function (m, t) { QA('.msg').forEach(function (e) { e.textContent = m; e.className = 'msg' + (e.classList.contains('tr-msg') ? ' tr-msg' : '') + (t ? ' ' + t : ''); }); };
  ui.travar = function (s) { QA('[data-a="sem-auto"]').forEach(function (b) { b.hidden = !s || !chaveServico(); b.disabled = false; }); QA('.acoes .bt').forEach(function (b) { if (b.getAttribute('data-a') === 'sem-auto') return; if (/regerar/.test(b.getAttribute('data-a'))) b.disabled = s || !estado.entrada; else if (/^(epub|rel|pdf|html|acervo|pacote)$/.test(b.getAttribute('data-a'))) b.disabled = s || !estado.epub; }); drop.style.pointerEvents = s ? 'none' : ''; drop.style.opacity = s ? .6 : 1; };
  ui.limparEtapas = function () { Q('.etapas').innerHTML = ETAPAS.map(function (e) { return '<li data-e="' + e[0] + '"><span class="ic">○</span><span>' + esc(e[1]) + '</span><span class="det"></span></li>'; }).join(''); Q('.res').hidden = true; estado.epub = null; };
  ui.etapa = function (id, st, det) {
    if (st === 'rodando') marco('etapa “' + id + '”' + (det ? ': ' + det : ''));
    var li = raiz.querySelector('.etapas [data-e="' + id + '"]'); if (!li) return;
    li.className = st; li.querySelector('.ic').textContent = { ok: '✓', aviso: '!', erro: '✗', rodando: '◌', pulado: '–' }[st] || '○';
    if (det != null) li.querySelector('.det').textContent = det;
  };
  ui.etapaErro = function (m) { var li = raiz.querySelector('.etapas li:not(.ok):not(.pulado):not(.aviso)'); if (li) { li.className = 'erro'; li.querySelector('.ic').textContent = '✗'; li.querySelector('.det').textContent = m; } };
  ui.preencherForm = function () {
    QA('[data-f]').forEach(function (x) { var k = x.getAttribute('data-f'); if (x.type === 'checkbox') x.checked = !!obra[k]; else if (x.type !== 'file') x.value = obra[k] == null ? '' : obra[k]; });
    QA('[data-o]').forEach(function (x) { var k = x.getAttribute('data-o'); if (x.type === 'checkbox') x.checked = !!obra[k]; else x.value = obra[k]; });
    QA('[data-sug]').forEach(function (m) { m.hidden = !_origemSug[m.getAttribute('data-sug')]; });
    var lo = Q('[data-logos-obra]'); lo.innerHTML = '';
    cfg.logos.forEach(function (l) {
      var lb = document.createElement('label'); lb.style.cssText = 'display:flex;gap:.3rem;align-items:center';
      var cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = (obra.logosObra || []).indexOf(l.id) >= 0;
      cb.addEventListener('change', function () { var a = (obra.logosObra || []).filter(function (x) { return x !== l.id; }); if (cb.checked) a.push(l.id); obra.logosObra = cfg.logos.map(function (x) { return x.id; }).filter(function (id) { return a.indexOf(id) >= 0; }); obraGuardar(); });
      lb.appendChild(cb); lb.appendChild(document.createTextNode(l.sigla + (l.rotulo ? ' (' + l.rotulo + ')' : '')));
      lo.appendChild(lb);
    });
    if (ui.renderMarca) ui.renderMarca();
    if (ui.renderTraducao) ui.renderTraducao();
    var cm = Q('.capa-mini'); if (obra.capaPropria) { cm.src = obra.capaPropria; cm.hidden = false; } else cm.hidden = true;
    if (!obra.ctTexto) {
      var povos = pessoas(obra.autores).concat(pessoas(obra.organizadores)).filter(function (p) { return p.povo; }).map(function (p) { return p.povo; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
      Q('[data-f="ctTexto"]').placeholder = 'Os conhecimentos tradicionais, os grafismos e as expressões culturais do povo ' + (povos.length ? frase(povos) : '[povo]') + ' registrados nesta obra são patrimônio coletivo de seu povo (Constituição Federal, art. 231). Seu uso comercial por terceiros depende do consentimento livre, prévio e informado da comunidade (Convenção nº 169 da OIT; Declaração das Nações Unidas sobre os Direitos dos Povos Indígenas, art. 31).';
    }
  };
  Q('[data-f="ctDeclaracao"]').addEventListener('change', function (e) { var ta = Q('[data-f="ctTexto"]'); if (e.target.checked && !ta.value) { ta.value = ta.placeholder; obra.ctTexto = ta.value; obraGuardar(); } });
  ui.preencherCfg = function () {
    QA('[data-c]').forEach(function (x) { var v = getC(x.getAttribute('data-c')); if (x.type === 'checkbox') x.checked = !!v; else x.value = v == null ? '' : v; });
    Q('[data-conselho]').value = cfg.conselho.map(function (m) { return m.nome + (m.vinculo ? '; ' + m.vinculo : ''); }).join('\n');
    ui.renderLogos(); if (ui.renderMarca) ui.renderMarca();
  };
  /* marca da Editora: versões guardadas no site e escolha, livro a livro, de onde e como aplicá-la */
  var MARCA_VERS = [['cor', 'Colorida', '#ffffff', 'Para fundos claros e coloridos'], ['pb', 'Preta', '#ffffff', 'Para impressão em uma cor e páginas internas'], ['branca', 'Branca', '#3b2418', 'Para fundos escuros e capas']];
  ui.renderMarca = function () {
    var box = Q('.marca-ed'); if (!box) return;
    var mk = cfg.editora.marca || (cfg.editora.marca = {}), om = marcaCfgObra();
    var opc = function (sel) { return [['auto', 'Automática, conforme o fundo'], ['cor', 'Colorida'], ['pb', 'Preta'], ['branca', 'Branca'], ['', 'Não usar']].map(function (o) { return '<option value="' + o[0] + '"' + (sel === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join(''); };
    box.innerHTML = '<h4>Marca da ' + esc(cfg.editora.nome) + '</h4>' +
      '<small>As três versões ficam guardadas no site e valem para todos os livros. Em “Automática”, o motor mede o fundo de cada lugar: usa a branca sobre fundos escuros e, sobre fundos claros, a colorida na folha de rosto e nas capas e a preta nas páginas internas. No EPUB, quando o leitor está no modo noturno, a marca troca sozinha para a versão branca.</small>' +
      '<div class="vers">' + MARCA_VERS.map(function (v) { return '<div class="lg" data-v="' + v[0] + '"><div class="linha"><b style="color:#F2C45A">' + v[1] + '</b><span style="font-size:.68rem;color:rgba(247,242,232,.65)">' + v[3] + '</span></div><div class="vis" style="background:' + v[2] + '"></div><label>Substituir arquivo (PNG com fundo transparente) <input type="file" accept="image/png,image/svg+xml" data-mv="' + v[0] + '" style="font-size:.7rem"></label></div>'; }).join('') + '</div>' +
      '<h4>Onde usar neste livro</h4><div class="lug">' + MARCA_LUGARES.map(function (l) { return '<label>' + l[1] + ' <select data-ml="' + l[0] + '">' + opc(om[l[0]]) + '</select></label>'; }).join('') +
      '<label>Posição do carimbo na capa dos autores <select data-ml="capaPosicao">' + [['auto', 'Área mais livre da capa'], ['topo', 'Faixa de cima (área mais livre)'], ['rodape', 'Faixa de baixo (área mais livre)']].map(function (o) { return '<option value="' + o[0] + '"' + (om.capaPosicao === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label></div>' +
      '<small>O carimbo na capa enviada pelos autores procura a área mais livre, mas só deve ser ligado em capas que tenham espaço para a marca. Confira o resultado na prévia antes de publicar. As mudanças valem ao clicar em Regerar.</small>' +
      '<div class="linha"><label style="display:flex;gap:.4rem;align-items:center">Testar sobre a cor <input type="color" data-mt value="#7a2e1d"></label><div class="vis" data-mtv style="width:180px;height:70px"></div><small data-mtx></small></div>' +
      '<div class="linha"><button class="bt" type="button" data-ma="padrao">Usar estas escolhas como padrão para novos livros</button><button class="bt" type="button" data-ma="restaurar">Restaurar o padrão</button></div>';
    MARCA_VERS.forEach(function (v) {
      var vis = box.querySelector('[data-v="' + v[0] + '"] .vis');
      logoDados({ arquivo: mk[v[0]] }).then(function (x) { vis.innerHTML = x ? '<img alt="Marca ' + v[1].toLowerCase() + '" src="' + x.url + '">' : '<span class="falta">Versão não carregada</span>'; });
    });
    function testar() {
      var cor = box.querySelector('[data-mt]').value, lum = lumHex(cor), v = varMarca('auto', lum, 'cor'), alvo = box.querySelector('[data-mtv]');
      alvo.style.background = cor;
      logoDados({ arquivo: mk[v] }).then(function (x) { alvo.innerHTML = x ? '<img alt="" src="' + x.url + '">' : ''; });
      box.querySelector('[data-mtx]').textContent = 'Na escolha automática, sobre esta cor entra a versão ' + (v === 'branca' ? 'branca' : 'colorida (ou a preta nas páginas internas)') + '.';
    }
    box.querySelector('[data-mt]').addEventListener('input', testar); testar();
    box.querySelectorAll('[data-ml]').forEach(function (s) { s.addEventListener('change', function () { obra.marcaEditora = marcaCfgObra(); obra.marcaEditora[s.getAttribute('data-ml')] = s.value; obraGuardar(); estado.pendentes = (estado.pendentes || 0) + 1; ui.pendentes(); }); });
    box.querySelector('[data-ma="padrao"]').addEventListener('click', function () {
      cfg.editora.marcaPadrao = marcaCfgObra(); cfgGuardarLocal();
      if (ghOk()) cfgSalvarNuvem().then(function () { ui.msg('Padrão da marca salvo na nuvem para todos os ADM.', 'ok'); }, function (er) { ui.msg('Padrão guardado neste navegador. Nuvem: ' + er.message, 'err'); });
      else ui.msg('Padrão guardado neste navegador. Entre como ADM para salvar na nuvem.', 'ok');
    });
    box.querySelector('[data-ma="restaurar"]').addEventListener('click', function () { obra.marcaEditora = mesclar(clone(OBRA_PADRAO.marcaEditora), cfg.editora.marcaPadrao || {}); obraGuardar(); ui.renderMarca(); estado.pendentes = (estado.pendentes || 0) + 1; ui.pendentes(); });
    box.querySelectorAll('[data-mv]').forEach(function (inp) {
      inp.addEventListener('change', function (e) {
        var v = inp.getAttribute('data-mv'), f = e.target.files[0]; if (!f) return;
        f.arrayBuffer().then(async function (ab) {
          var bytes = new Uint8Array(ab), mime = f.type || 'image/png';
          if (mime !== 'image/svg+xml') { var nz = await normalizarImagem(bytes, mime); if (!nz) { ui.msg('Formato de imagem não suportado.', 'err'); return; } if (nz.w && nz.w < 600) ui.msg('Atenção: a marca tem só ' + nz.w + ' px de largura; para impressão, prefira 1200 px ou mais.', 'err'); bytes = nz.bytes; mime = nz.mime; }
          if (mime === 'image/jpeg') ui.msg('O arquivo não tem fundo transparente; a marca aparecerá dentro de um retângulo. Prefira PNG.', 'err');
          var caminho = 'logos/editora-' + v + '.' + (mime === 'image/png' ? 'png' : mime === 'image/svg+xml' ? 'svg' : 'jpg');
          delete _logoCache[mk[v]]; mk[v] = caminho; _logoCache[caminho] = { bytes: bytes, mime: mime, url: bytesParaDataUrl(bytes, mime) };
          cfgGuardarLocal(); ui.renderMarca(); estado.pendentes = (estado.pendentes || 0) + 1; ui.pendentes();
          if (ghOk()) ghPut('editora/' + caminho, bufParaB64(bytes), 'Editora: marca da Editora (' + v + ')').then(function () { return cfgSalvarNuvem(); }).then(function () { ui.msg('Marca ' + v + ' salva no site.', 'ok'); }, function (er) { ui.msg('Marca guardada nesta sessão. Nuvem: ' + er.message, 'err'); });
          else ui.msg('Marca guardada nesta sessão. Entre como ADM para salvar no site.', 'err');
        });
      });
    });
  };
  /* tradução especializada: um cartão por idioma e o resultado de cada edição */
  estado.traducoes = estado.traducoes || {};
  ui.renderTraducao = function () {
    var box = Q('.tr-idiomas'); if (!box) return; box.innerHTML = '';
    Object.keys(IDIOMAS).forEach(function (b) {
      var I = IDIOMAS[b], tc = tradCfg(b), d = document.createElement('div'); d.className = 'tr-card';
      d.innerHTML = '<h4><input type="checkbox" data-tk="sel"' + (tc.sel ? ' checked' : '') + '> ' + esc(I.nomeProprio) + ' <small style="font-weight:400;color:rgba(247,242,232,.6)">(' + esc(I.nome) + ')</small></h4>' +
        '<label>Variante <select data-tk="variante">' + I.variantes.map(function (v) { return '<option value="' + v[0] + '"' + (tc.variante === v[0] ? ' selected' : '') + '>' + v[1] + ' (' + v[0] + ')</option>'; }).join('') + '</select></label>' +
        '<label>Título no idioma (opcional; em branco, o motor traduz) <input type="text" data-tk="titulo"></label>' +
        '<label>Subtítulo no idioma (opcional) <input type="text" data-tk="subtitulo"></label>' +
        '<label>Tradução (nome para os créditos; em branco, a Editora) <input type="text" data-tk="tradutor"></label>' +
        '<label>Auditoria técnica da tradução (opcional, para os créditos) <input type="text" data-tk="revisor" placeholder="Nome e qualificação"></label>' +
        '<label>ISBN desta edição (EPUB) <input type="text" data-tk="isbn"></label>' +
        '<label>ISBN do HTML (opcional) <input type="text" data-tk="isbnHtml"></label>' +
        '<label>Glossário da Editora (um por linha: termo em português = tradução obrigatória) <textarea data-tk="glossario" placeholder="Terra Indígena = Indigenous Land&#10;Kaxena Yunakalu = Kaxena Yunakalu (termo igual dos dois lados: fica sem tradução)"></textarea></label>' +
        '<label>Imagem da capa no idioma (opcional, JPG ou PNG; em branco, a capa é gerada no idioma). Não envie o livro aqui: use o passo 1 acima. <input type="file" accept="image/*" data-tk="capa"></label>' +
        '<div class="linha"><small data-tk="info"></small><button class="bt" type="button" data-tk="refazer">Refazer o glossário</button></div>';
      ['titulo', 'subtitulo', 'tradutor', 'revisor', 'isbn', 'isbnHtml', 'glossario'].forEach(function (k) {
        var x = d.querySelector('[data-tk="' + k + '"]'); x.value = tc[k] || '';
        if (tc.sugeridos.indexOf(k) >= 0 && tc[k]) { var m = document.createElement('small'); m.textContent = '✨ preenchido automaticamente: revise'; m.style.color = '#F2C45A'; x.parentNode.insertBefore(m, x); }
        x.addEventListener('change', function () { var o = {}; o[k] = x.value.trim(); o.sugeridos = tradCfg(b).sugeridos.filter(function (c) { return c !== k; }); tradGuardar(b, o); });
      });
      d.querySelector('[data-tk="revisor"]').placeholder = 'Nome e qualificação (não é preenchido automaticamente)';
      d.querySelector('[data-tk="isbn"]').placeholder = 'Registro próprio na Agência Brasileira do ISBN';
      d.querySelector('[data-tk="sel"]').addEventListener('change', function (e) { tradGuardar(b, { sel: e.target.checked }); ui.renderTraducao(); });
      d.querySelector('[data-tk="variante"]').addEventListener('change', function (e) { tradGuardar(b, { variante: e.target.value, glossarioSug: null }); ui.renderTraducao(); });
      d.querySelector('[data-tk="capa"]').addEventListener('change', function (e) { var f = e.target.files[0]; if (!f) return;
        if (!/^image\//.test(f.type)) { e.target.value = ''; ui.msg('“' + f.name + '” não é uma imagem de capa: parece ser o livro. Ele foi enviado como livro a traduzir (passo 1).', 'ok'); ui.enviarLivroTraducao(f); return; } var r = new FileReader(); r.onload = function () { tradGuardar(b, { capa: r.result }); ui.msg('Capa em ' + I.nome + ' guardada.', 'ok'); }; r.readAsDataURL(f); });
      d.querySelector('[data-tk="refazer"]').addEventListener('click', function () { tradGuardar(b, { glossarioSug: null }); ui.renderTraducao(); ui.msg('O glossário em ' + I.nome + ' será pesquisado de novo na próxima tradução.', 'ok'); });
      d.querySelector('[data-tk="info"]').textContent = (tc.glossarioSug && tc.glossarioSug.length ? 'Glossário pronto: ' + tc.glossarioSug.length + ' termos.' : 'Glossário ainda não pesquisado.') + (tc.capa ? ' Capa própria carregada.' : '');
      box.appendChild(d);
    });
    ui.renderResultadosTrad();
  };
  ui.renderResultadosTrad = function () {
    var box = Q('.tr-resultados'); if (!box) return; box.innerHTML = '';
    Object.keys(estado.traducoes).forEach(function (b) {
      var ed = estado.traducoes[b], d = document.createElement('div'); d.className = 'tr-res';
      d.innerHTML = '<b>' + esc(IDIOMAS[b].nomeProprio) + '</b> · ' + esc(ed.o.titulo) + '<br><small>' + esc(ed.res.status) + ' · ' + ed.res.pontos + '/100 · ' + ed.segs.length + ' segmentos · ' + ed.correcoes.length + ' correções da revisão · ' + ed.segs.filter(function (s) { return s.prob && s.prob.length; }).length + ' com apontamento</small>' +
        '<div class="acoes"><button class="bt" data-tr="epub">⬇ EPUB</button><button class="bt" data-tr="pdf">🖨 PDF</button><button class="bt" data-tr="html">⬇ HTML de leitura</button><button class="bt" data-tr="rel">📋 Relatório da tradução</button><button class="bt" data-tr="aud">📋 Auditoria</button><button class="bt" data-tr="mem">⬇ Memória de tradução</button><label class="bt" style="cursor:pointer">⬆ Importar correções<input type="file" accept="application/json" data-tr="imp" hidden></label></div>';
      var nome = slug(ed.o.titulo || obra.titulo) + '-' + ed.lng;
      d.querySelector('[data-tr="epub"]').addEventListener('click', function () { baixar(ed.epub, nome + '.epub'); });
      d.querySelector('[data-tr="rel"]').addEventListener('click', function () { baixar(new Blob([ed.relatorio], { type: 'text/html' }), 'traducao-' + nome + '.html'); });
      d.querySelector('[data-tr="aud"]').addEventListener('click', function () { var h; LINGUA = ed.lng; try { h = relatorioHtml(ed.livro, ed.o, ed.res, null); } finally { LINGUA = 'pt-BR'; } baixar(new Blob([h], { type: 'text/html' }), 'auditoria-' + nome + '.html'); });
      d.querySelector('[data-tr="pdf"]').addEventListener('click', function () {
        var w = window.open('', '_blank'); if (!w) { ui.msg('Permita janelas pop-up para gerar o PDF.', 'err'); return; }
        LINGUA = ed.lng; try { w.document.open(); w.document.write(htmlImpressao(ed.livro, ed.logos, ed.o)); w.document.close(); } finally { LINGUA = 'pt-BR'; }
      });
      d.querySelector('[data-tr="html"]').addEventListener('click', function () {
        var dest = prompt('Exemplar controlado: nome da pessoa ou instituição que receberá esta cópia.\n(Deixe em branco para uma cópia sem numeração nem senha.)', ''); if (dest === null) return;
        dest = dest.trim(); var senha = '';
        if (dest) { senha = prompt('Senha de leitura para este exemplar (mínimo de 8 caracteres).', '') || ''; if (senha.length < 8) { ui.msg('Senha muito curta: use ao menos 8 caracteres.', 'err'); return; } }
        var tc = tradCfg(b), lista = Array.isArray(tc.exemplares) ? tc.exemplares : [];
        var n = dest ? lista.reduce(function (mx, x) { return Math.max(mx, +x.n || 0); }, 0) + 1 : 0;
        LINGUA = ed.lng;
        var pr = htmlLeitura(ed.livro, ed.logos, ed.o, dest ? { exemplar: n, destinatario: dest, senha: senha } : {});
        pr.then(function () { LINGUA = 'pt-BR'; }, function () { LINGUA = 'pt-BR'; });
        pr.then(function (h) {
          if (dest) { lista.push({ n: n, destinatario: dest, data: new Date().toISOString().slice(0, 10) }); tradGuardar(b, { exemplares: lista }); }
          baixar(new Blob([h], { type: 'text/html' }), nome + (n ? '-exemplar-' + String(n).padStart(3, '0') : '') + '.html');
        }, function (er) { ui.msg('Não foi possível gerar o HTML: ' + er.message, 'err'); });
      });
      d.querySelector('[data-tr="mem"]').addEventListener('click', function () { exportarMemoria(b).then(function (l) { baixar(new Blob([JSON.stringify({ idioma: ed.lng, obra: obra.titulo, instrucoes: 'Corrija apenas o campo traducao. Mantenha as marcas <gN>…</gN> e <xN/>. Depois importe este arquivo no painel e traduza de novo: os trechos corrigidos são usados sem nova chamada.', segmentos: l }, null, 1)], { type: 'application/json' }), 'memoria-traducao-' + nome + '.json'); }); });
      d.querySelector('[data-tr="imp"]').addEventListener('change', function (e) { var f = e.target.files[0]; if (!f) return; f.text().then(function (t) { var j = JSON.parse(t); return importarMemoria(j.segmentos || []); }).then(function (n) { ui.msg(n + ' segmento(s) corrigidos importados. Traduza de novo para aplicar.', 'ok'); }, function (er) { ui.msg('Arquivo inválido: ' + er.message, 'err'); }); });
      box.appendChild(d);
    });
  };
  function renderChave() {
    var box = Q('.tr-chave'); if (!box) return;
    var tem = !!chaveServico();
    var noSite = !!cfg.chaveCifrada;
    box.innerHTML = '<span style="font-size:.78rem">' + (tem ? '✓ Chave de acesso do serviço configurada' + (noSite ? ' e guardada no site (entra sozinha a cada login do ADM).' : ' neste navegador.') : noSite ? '⚠ A chave está guardada no site: entre como ADM com a senha para liberá-la.' : '⚠ Falta a chave da API do serviço (guarde uma vez; ela fica no site).') + '</span>' +
      '<input type="password" data-tc="chave" placeholder="' + (tem ? 'Trocar a chave' : 'Cole aqui a chave da API') + '" style="font-size:.75rem;min-width:16rem" autocomplete="off"><button class="bt" type="button" data-tc="salvar">Guardar chave</button>';
    box.querySelector('[data-tc="salvar"]').addEventListener('click', function () {
      var v = box.querySelector('[data-tc="chave"]').value.trim(); if (!new RegExp('^'+atob('c2stYW50LQ==')).test(v)) { ui.msg('A chave de acesso informada não tem o formato esperado.', 'err'); return; }
      try { localStorage.setItem('trad_svc_key', v); } catch (e) {}
      ui.msg('Guardando a chave no site, cifrada com a senha do ADM…');
      guardarChaveNoSite(v).then(function (ok) {
        ui.renderTraducao();
        ui.msg(ok ? 'Chave guardada no site, cifrada com a senha do ADM. Ela entra sozinha sempre que o ADM fizer login, em qualquer computador.' : 'Chave guardada neste navegador. Para guardá-la no site e não precisar digitar de novo em outro computador, saia e entre de novo como ADM e guarde a chave mais uma vez.', 'ok');
      }, function (er) { ui.renderTraducao(); ui.msg('Chave guardada neste navegador; não foi possível gravar no site: ' + er.message, 'err'); });
    });
  }
  /* passo a passo visível: o que já está pronto e o que falta para traduzir */
  function renderPassos() {
    var box = Q('.tr-passos'); if (!box) return;
    var livroOk = !!(estado.entrada && estado.livro && estado.epub), lendo = estado.rodando && !estado.livro;
    var chaveOk = !!chaveServico(), sel = Object.keys(IDIOMAS).filter(function (b) { return tradCfg(b).sel; });
    box.innerHTML =
      '<div class="passo"><b>1.</b> Livro a traduzir: ' + (livroOk ? '<span class="ok">✓ ' + esc((estado.arquivo && estado.arquivo.name) || obra.titulo || 'carregado') + ' (' + esc(obra.titulo || '') + ')</span>' : lendo ? '<span>lendo e preparando o livro…</span>' : '<span class="falta">falta enviar o livro</span>') +
        ' <label class="bt" style="cursor:pointer">📄 ' + (livroOk ? 'Trocar o livro' : 'Enviar o livro (qualquer formato)') + '<input type="file" data-tp="livro" hidden></label></div>' +
      '<div class="passo"><b>2.</b> Chave de acesso do serviço: ' + (chaveOk ? '<span class="ok">✓ configurada</span>' : '<span class="falta">falta guardar a chave (campo logo abaixo), ou use a tradução assistida, sem chave, no fim da aba</span>') + '</div>' +
      '<div class="passo"><b>3.</b> Idiomas: ' + (sel.length ? '<span class="ok">✓ ' + sel.map(function (b) { return IDIOMAS[b].nomeProprio; }).join(', ') + '</span>' : '<span class="falta">marque ao menos um idioma</span>') + '</div>' +
      '<div class="passo"><b>4.</b> ' + (livroOk && chaveOk && sel.length ? '<span class="ok">Tudo pronto: clique em “🌐 Traduzir os idiomas marcados”, no fim da aba.</span>' : '<span>Depois dos passos acima, clique em “🌐 Traduzir os idiomas marcados”, no fim da aba.</span>') + '</div>';
    box.querySelector('[data-tp="livro"]').addEventListener('change', function (e) { enviarLivro(e.target.files[0]); });
  }
  function enviarLivro(f) {
    if (!f) return;
    if (estado.rodando) { ui.msg('Aguarde: há uma produção em andamento.', 'err'); return; }
    ui.msg('Lendo ' + f.name + ' e gerando a edição em português, base da tradução…');
    receberArquivo(f).then(function () { ui.renderTraducao(); });
    setTimeout(renderPassos, 50);
  }
  ui.enviarLivroTraducao = enviarLivro;
  var _rt = ui.renderTraducao; ui.renderTraducao = function () { renderPassos(); renderChave(); _rt(); if (window.HAB_TRAD) window.HAB_TRAD.renderPainel(Q('.tr-habilidades'), ui); };
  window.__habPainel = function () { if (window.HAB_TRAD) window.HAB_TRAD.renderPainel(Q('.tr-habilidades'), ui); };
  async function preencher(forcar) {
    if (!estado.livro) { ui.msg('Envie o manuscrito na aba Produção: os campos são preenchidos a partir do livro gerado.', 'err'); return; }
    if (!chaveServico()) { ui.msg('Guarde a chave da API do serviço acima para o preenchimento automático.', 'err'); return; }
    ui.msg('Preenchendo os campos da tradução a partir do livro…');
    try { var n = await sugerirTraducao(forcar); ui.renderTraducao(); if (forcar || n) ui.msg(n ? 'Campos preenchidos automaticamente nos quatro idiomas. Revise-os; o revisor e o ISBN dependem de você.' : 'Os campos já estavam preenchidos.', 'ok'); }
    catch (e) { if (forcar) ui.msg('Não foi possível preencher: ' + e.message, 'err'); else console.warn('Preenchimento automático da tradução: ' + e.message); }
  }
  ui.preencherTraducao = preencher;
  Q('[data-a="tr-preencher"]').addEventListener('click', function () { preencher(true); });
  Q('[data-a="tr-estimar"]').addEventListener('click', function () {
    if (!estado.livro) { ui.msg('Gere primeiro a edição em português.', 'err'); return; }
    var est = estimarTraducao(), sel = Object.keys(IDIOMAS).filter(function (b) { return tradCfg(b).sel; });
    ui.msg('Texto com cerca de ' + Math.round(est.chars / 1000) + ' mil caracteres. Custo estimado da API: US$ ' + est.usd.toFixed(0) + ' por idioma' + (sel.length > 1 ? ', US$ ' + (est.usd * sel.length).toFixed(0) + ' para os ' + sel.length + ' idiomas marcados' : '') + ' (glossário, tradução e revisão). Novas execuções reaproveitam a memória de tradução.', 'ok');
  });
  Q('[data-a="tr-traduzir"]').addEventListener('click', async function () {
    if (estado.rodando) { ui.msg('Aguarde: há uma produção em andamento.', 'err'); return; }
    if (!estado.entrada) { ui.msg('Envie o manuscrito (.docx) na aba Produção. Se abriu um projeto salvo, envie também o manuscrito dele.', 'err'); return; }
    if (!chaveServico()) { ui.msg('Guarde a chave da API do serviço no campo acima desta aba.', 'err'); var c = Q('[data-tc="chave"]'); if (c) c.focus(); return; }
    var sel = Object.keys(IDIOMAS).filter(function (b) { return tradCfg(b).sel; });
    if (!sel.length) { ui.msg('Marque ao menos um idioma.', 'err'); return; }
    if (!estado.livro || !estado.epub) { ui.msg('Gerando primeiro a edição em português…'); await produzir(); if (!estado.epub) { ui.msg('A edição em português não foi gerada; veja a aba Produção.', 'err'); return; } }
    var est = estimarTraducao();
    if (!confirm('Traduzir para ' + sel.map(function (b) { return IDIOMAS[b].nome; }).join(', ') + '?\nCusto estimado da API: cerca de US$ ' + (est.usd * sel.length).toFixed(0) + '. O processo pode levar de alguns minutos a mais de uma hora por idioma; mantenha esta página aberta.')) return;
    estado.rodando = true; autoReset(); ui.travar(true);
    try {
      for (var i = 0; i < sel.length; i++) {
        var b = sel[i];
        var ed = await traduzirEdicao(b, function (m) { ui.msg(IDIOMAS[b].nomeProprio + ': ' + m + '…', ''); });
        estado.traducoes[b] = ed; ui.renderTraducao();
      }
      ui.msg('Tradução concluída: ' + sel.map(function (b) { return IDIOMAS[b].nomeProprio + ' (' + estado.traducoes[b].res.status + ')'; }).join('; ') + '. Baixe as edições abaixo.', 'ok');
    } catch (e) { console.error(e); ui.msg('Tradução interrompida: ' + e.message + '. O que já foi traduzido ficou na memória e será reaproveitado.', 'err'); }
    finally { estado.rodando = false; ui.travar(false); }
  });
  Q('[data-a="tr-assistida"]').addEventListener('click', async function () {
    if (estado.rodando) { ui.msg('Aguarde: há uma produção em andamento.', 'err'); return; }
    if (!estado.entrada) { ui.msg('Envie primeiro o livro (passo 1 desta aba).', 'err'); return; }
    var sel = Object.keys(IDIOMAS).filter(function (b) { return tradCfg(b).sel; });
    if (!sel.length) { ui.msg('Marque ao menos um idioma.', 'err'); return; }
    if (!estado.livro || !estado.epub) { ui.msg('Gerando primeiro a edição em português…'); await produzir(); if (!estado.epub) { ui.msg('A edição em português não foi gerada; veja a aba Produção.', 'err'); return; } }
    estado.rodando = true; ui.travar(true); var res = [];
    try {
      for (var i = 0; i < sel.length; i++) {
        var b = sel[i];
        try {
          var ed = await traduzirEdicao(b, function (m) { ui.msg(IDIOMAS[b].nomeProprio + ': ' + m + '…', ''); }, { assistida: true });
          estado.traducoes[b] = ed; res.push(IDIOMAS[b].nomeProprio + ': edição composta (' + ed.res.status + ')');
        } catch (e) {
          if (!e.assistida) throw e;
          var pk = e.pacote, nome = 'traducao-assistida-' + b + '-' + slug(obra.titulo || 'obra') + '-' + pk.trechosNestePacote + '-trechos.json';
          baixar(new Blob([JSON.stringify(pk, null, 1)], { type: 'application/json' }), nome);
          res.push(IDIOMAS[b].nomeProprio + ': faltam ' + pk.trechosNestePacote + ' de ' + pk.trechosNoLivro + ' trechos, em ' + pk.lotes.length + ' lotes (arquivo ' + nome + ' baixado)');
        }
      }
      ui.renderTraducao(); ui.msg(res.join('. ') + '.', 'ok');
    } catch (e) { console.error(e); ui.msg('Tradução assistida interrompida: ' + e.message, 'err'); }
    finally { estado.rodando = false; ui.travar(false); TRAD_ASSIST = false; }
  });
  Q('[data-a="tr-assistida-imp"]').addEventListener('change', function (ev) {
    var f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    f.text().then(function (t) { return importarAssistida(JSON.parse(t)); }).then(function (r) {
      ui.msg(r.aceitos + ' trecho(s) gravados na memória de tradução (' + (IDIOMAS[r.idioma] ? IDIOMAS[r.idioma].nomeProprio : r.idioma) + ')' + (r.recusados.length ? '; ' + r.recusados.length + ' recusado(s), que voltam no próximo pacote: ' + r.recusados.slice(0, 3).map(function (x) { return x.motivo; }).join('; ') : '') + (r.avisos.length ? '; ' + r.avisos.length + ' com apontamento, que vai para o relatório' : '') + '. Clique em "📦 Tradução assistida" para compor a edição ou gerar o próximo pacote.', r.aceitos ? 'ok' : 'err');
    }, function (e) { ui.msg('Importação recusada: ' + e.message, 'err'); });
  });
  ui.renderLogos = function () {
    var box = Q('.logos-ed'); box.innerHTML = '';
    cfg.logos.forEach(function (l, i) {
      var d = document.createElement('div'); d.className = 'lg';
      d.innerHTML = '<div class="linha"><b style="color:#F2C45A">' + esc(l.sigla) + '</b><span style="font-size:.7rem;color:rgba(247,242,232,.7)">' + esc(l.nome) + '</span></div>' +
        '<div class="vis" style="background:' + esc(l.fundo || '#fff') + '"></div>' +
        '<div class="linha"><label style="font-size:.72rem">Papel <select data-k="papel"><option>Realização</option><option>Coedição</option><option>Apoio institucional</option><option>Apoio</option><option>Parceria</option><option>Patrocínio</option><option>Fomento</option></select></label>' +
        '<label style="font-size:.72rem">Fundo <input type="color" data-k="fundo" value="' + esc(/^#[0-9a-f]{6}$/i.test(l.fundo) ? l.fundo : '#ffffff') + '"></label></div>' +
        '<label style="font-size:.72rem;display:flex;gap:.35rem"><input type="checkbox" data-k="autorizado"' + (l.autorizado ? ' checked' : '') + '> Uso da marca autorizado pela instituição</label>' +
        '<div class="linha"><input type="file" accept="image/png,image/jpeg,image/svg+xml" data-k="arq" style="font-size:.7rem"><button class="bt" type="button" data-k="cima">↑</button><button class="bt" type="button" data-k="fora" title="Remover da publicação">✕</button></div>';
      d.querySelector('[data-k="papel"]').value = l.papel;
      var vis = d.querySelector('.vis');
      logoDados(l).then(function (x) { vis.innerHTML = x ? '<img alt="Logomarca ' + esc(l.sigla) + '" src="' + x.url + '">' : '<span class="falta">Logomarca oficial não carregada</span>'; });
      d.querySelector('[data-k="papel"]').addEventListener('change', function (e) { l.papel = e.target.value; cfgGuardarLocal(); });
      d.querySelector('[data-k="fundo"]').addEventListener('input', function (e) { l.fundo = e.target.value; vis.style.background = l.fundo; cfgGuardarLocal(); });
      d.querySelector('[data-k="autorizado"]').addEventListener('change', function (e) { l.autorizado = e.target.checked; cfgGuardarLocal(); });
      d.querySelector('[data-k="cima"]').addEventListener('click', function () { if (i) { cfg.logos.splice(i - 1, 0, cfg.logos.splice(i, 1)[0]); cfgGuardarLocal(); ui.renderLogos(); } });
      d.querySelector('[data-k="fora"]').addEventListener('click', function () { if (confirm('Retirar a logomarca ' + l.sigla + ' das publicações?')) { cfg.logos.splice(i, 1); cfgGuardarLocal(); ui.renderLogos(); } });
      d.querySelector('[data-k="arq"]').addEventListener('change', function (e) {
        var f = e.target.files[0]; if (!f) return;
        f.arrayBuffer().then(async function (ab) {
          var bytes = new Uint8Array(ab), mime = f.type || 'image/png';
          if (mime !== 'image/svg+xml') { var nz = await normalizarImagem(bytes, mime); if (!nz) { ui.msg('Formato de imagem não suportado.', 'err'); return; } if (nz.w && nz.w < 300 && nz.h < 300) ui.msg('Atenção: a imagem de ' + l.sigla + ' tem resolução baixa (' + nz.w + '×' + nz.h + ').', 'err'); bytes = nz.bytes; mime = nz.mime; }
          var ext = mime === 'image/png' ? 'png' : mime === 'image/svg+xml' ? 'svg' : 'jpg';
          l._dataUrl = bytesParaDataUrl(bytes, mime);
          var caminho = 'logos/' + l.id + '.' + ext;
          delete _logoCache[l.arquivo]; l.arquivo = caminho; _logoCache[caminho] = { bytes: bytes, mime: mime, url: l._dataUrl };
          cfgGuardarLocal(); ui.renderLogos();
          if (ghOk()) ghPut('editora/' + caminho, bufParaB64(bytes), 'Editora: logomarca ' + l.sigla).then(function () { return cfgSalvarNuvem(); }).then(function () { ui.msg('Logomarca ' + l.sigla + ' salva na nuvem.', 'ok'); }, function (er) { ui.msg('Logomarca guardada neste navegador. Nuvem: ' + er.message, 'err'); });
          else ui.msg('Logomarca guardada nesta sessão. Entre como ADM para salvar na nuvem.', 'err');
        });
      });
      box.appendChild(d);
    });
  };
  var ROT_CAMPO = { sinopse: 'Sinopse', termosIndice: 'Termos do índice', isbn: 'ISBN', cdd: 'CDD/CDU', assuntos: 'Assuntos', cutter: 'Cutter', palavrasChave: 'Palavras-chave', titulo: 'Título', autores: 'Autores' };
  function abrirAba(aba) { var b = raiz.querySelector('.tab[data-p="' + aba + '"]'); if (b) { b.click(); b.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }
  function abrirCampo(c) { abrirAba('obra'); var f = raiz.querySelector('[data-f="' + c + '"]'); if (f) setTimeout(function () { f.focus(); f.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 200); }
  function botao(rot, fn, pri) { var b = document.createElement('button'); b.type = 'button'; b.className = 'bt' + (pri ? ' pri' : ''); b.textContent = rot; b.addEventListener('click', fn); return b; }
  function controleAcao(i) {
    var a = i.acao; if (!a) return null;
    var d = document.createElement('div'); d.className = 'acao';
    function feito(msg) { obraGuardar(); estado.pendentes = (estado.pendentes || 0) + 1; d.innerHTML = '<span class="feito">✓ ' + esc(msg) + '. Será aplicado ao regerar.</span>'; ui.pendentes(); }
    function campoTexto(valor, multi, ph) { var x = document.createElement(multi ? 'textarea' : 'input'); if (!multi) x.type = 'text'; x.value = valor || ''; if (ph) x.placeholder = ph; return x; }
    if (a.tipo === 'aba') d.appendChild(botao(a.rotulo || 'Abrir', function () { abrirAba(a.aba); }));
    else if (a.tipo === 'campo') d.appendChild(botao('Editar “' + (ROT_CAMPO[a.campo] || a.campo) + '”', function () { abrirCampo(a.campo); }));
    else if (a.tipo === 'texto') {
      var tx = campoTexto(a.para);
      d.appendChild(tx);
      d.appendChild(botao('Aplicar correção', function () { corrAtual().textos.push({ de: a.de, para: tx.value }); feito('Correção aceita'); }, true));
    } else if (a.tipo === 'remover-texto') d.appendChild(botao('Remover esta correção', function () { obra.correcoes.textos = corrAtual().textos.filter(function (c) { return c.de !== a.de; }); feito('Correção removida'); }));
    else if (a.tipo === 'tabela-titulo') {
      var tt = campoTexto(a.proposta, false, 'Título da tabela');
      d.appendChild(tt);
      d.appendChild(botao('Usar este título', function () { if (!tt.value.trim()) return; corrAtual().tabelas[a.fp] = tt.value.trim(); feito('Título definido'); }, true));
    } else if (a.tipo === 'ref-editar') {
      var tr = campoTexto(a.texto, true); tr.style.minHeight = '3.4rem';
      d.appendChild(tr);
      d.appendChild(el(document, 'small', null, ['Use **negrito** ou *itálico* para o destaque do título.']));
      (a.anosCit || []).forEach(function (y) { d.appendChild(botao('Inserir o ano ' + y + ' (como citado no texto)', function () { var v = tr.value; tr.value = /\.\s*Dispon[ií]vel em/i.test(v) ? v.replace(/\.\s*(Dispon[ií]vel em)/i, ', ' + y + '. $1') : v.replace(/\.?\s*$/, ', ' + y + '.'); })); });
      d.appendChild(botao('Salvar referência corrigida', function () { corrAtual().refsEdit[a.fp] = tr.value.trim(); feito('Referência corrigida'); }, true));
    } else if (a.tipo === 'citacao') {
      var linha = document.createElement('div'); linha.className = 'linha';
      (a.anosRef || []).slice(0, 4).forEach(function (y) {
        linha.appendChild(botao('Corrigir a citação para ' + y, function () {
          if (a.forma === 'parentetica') corrAtual().textos.push({ de: a.autor + ', ' + a.ano, para: a.autor + ', ' + y });
          else corrAtual().textos.push({ de: a.autor + ' (' + a.ano, para: a.autor + ' (' + y });
          feito('Ano da citação corrigido para ' + y);
        }));
      });
      if (a.parecido) linha.appendChild(botao('Corrigir autoria para ' + a.parecido, function () {
        var nome = a.autor === a.autor.toUpperCase() ? a.parecido : tituloCaso(a.parecido);
        corrAtual().textos.push({ de: a.autor + (a.forma === 'parentetica' ? ', ' : ' (') + a.ano, para: nome + (a.forma === 'parentetica' ? ', ' : ' (') + a.ano });
        feito('Autoria corrigida para ' + nome);
      }, true));
      linha.appendChild(botao('Não é citação (ignorar)', function () { corrAtual().citIgnorar[N(a.autor) + '|' + a.ano] = true; feito('Ocorrência ignorada'); }));
      d.appendChild(linha);
      var nr = campoTexto('', true, 'Nova referência: SOBRENOME, Nome. **Título**: subtítulo. Local: Editora, ' + a.ano + '.'); nr.style.minHeight = '3.2rem';
      d.appendChild(nr);
      var l2 = document.createElement('div'); l2.className = 'linha';
      l2.appendChild(botao('Incluir nas referências', function () { if (!nr.value.trim()) return; corrAtual().refsNovas.push(nr.value.trim()); feito('Referência incluída'); }, true));
      if (chaveServico()) l2.appendChild(botao('Formatar em ABNT', function (e) {
        if (!nr.value.trim()) { ui.msg('Escreva ou cole os dados da obra no campo primeiro.', 'err'); return; }
        e.target.disabled = true;
        autoFormatarReferencia(nr.value).then(function (r) { nr.value = r; }, function (er) { ui.msg('Falha na formatação: ' + er.message, 'err'); }).then(function () { e.target.disabled = false; });
      }));
      d.appendChild(l2);
    }
    return d;
  }
  ui.pendentes = function () {
    var n = estado.pendentes || 0, b = Q('[data-a="regerar"]');
    b.textContent = n ? '⟳ Regerar com ' + n + ' correção(ões)' : '⟳ Regerar com os dados atuais';
    var C = obra.correcoes || {}, tot = (C.textos || []).length + Object.keys(C.tabelas || {}).length + (C.refsNovas || []).length + Object.keys(C.refsEdit || {}).length + Object.keys(C.citIgnorar || {}).length;
    Q('.corr-total').textContent = tot ? tot + ' correção(ões) do editor guardada(s) neste projeto' : '';
  };
  ui.resultado = function (livro, res) {
    var r = Q('.res'); r.hidden = false;
    Q('.placar').innerHTML = '<img class="capa-mini" alt="Capa gerada" src="' + URL.createObjectURL(new Blob([livro.capaBytes], { type: 'image/jpeg' })) + '"><div><div class="st ' + res.classe + '">' + res.status + '</div><div class="ct">' + res.b + ' bloqueante(s) · ' + res.g + ' grave(s) · ' + res.a + ' aviso(s) · ' + Object.keys(livro.A.correcoes).length + ' tipos de correção automática</div></div><div class="pt">' + res.pontos + '<span style="font-size:.8rem">/100</span></div>';
    var sevs = ['com-acao', 'bloqueante', 'grave', 'aviso', 'info', 'correções'];
    var nAcao = livro.A.itens.filter(function (i) { return i.acao && i.sev !== 'info'; }).length;
    Q('.filtros').innerHTML = sevs.map(function (s) { var n = s === 'correções' ? Object.keys(livro.A.correcoes).length : s === 'com-acao' ? nAcao : livro.A.conta(s); return '<button class="bt" data-sv="' + s + '">' + (s === 'com-acao' ? '🛠 a corrigir' : s) + ' (' + n + ')</button>'; }).join('');
    function lista(sv) {
      var oc = Q('.ocorr');
      if (sv === 'correções') { oc.innerHTML = Object.keys(livro.A.correcoes).map(function (k) { return '<div><span class="sv info">✓ ' + livro.A.correcoes[k] + '</span>' + esc(k) + '</div>'; }).join('') || '<div>Nenhuma.</div>'; return; }
      var it = livro.A.itens.filter(function (i) { return sv === 'com-acao' ? !!i.acao && i.sev !== 'info' : (!sv || i.sev === sv); });
      oc.innerHTML = it.length ? '' : '<div>Nenhuma ocorrência.</div>';
      it.forEach(function (i) {
        var d = document.createElement('div');
        d.innerHTML = '<span class="sv ' + i.sev + '">' + i.sev + '</span><b>' + esc(i.cat) + ':</b> ' + esc(i.msg) + (i.onde ? ' <i>(' + esc(i.onde) + ')</i>' : '') + (i.sug || i.norma ? '<small>' + (i.norma ? esc(i.norma) + (i.sug ? ' · ' : '') : '') + esc(i.sug) + '</small>' : '');
        var c = controleAcao(i); if (c) d.appendChild(c);
        oc.appendChild(d);
      });
    }
    QA('.filtros button').forEach(function (b) { b.addEventListener('click', function () { lista(b.getAttribute('data-sv')); }); });
    lista(nAcao ? 'com-acao' : res.b ? 'bloqueante' : res.g ? 'grave' : 'aviso');
    estado.pendentes = 0; ui.pendentes();
    selPg.innerHTML = livro.paginas.map(function (p, i) { return '<option value="' + i + '">' + esc(rotuloNav(p.s)) + '</option>'; }).join('');
    selPg.value = 0; mostrarPg(0);
  };
  ui.preencherForm(); ui.preencherCfg(); ui.travar(false);
}

/* ───────────────────────── inicialização ───────────────────────── */
var _montado = false;
function iniciar(alvo) {
  if (_montado || !alvo) return;
  _montado = true;
  obraCarregar();
  cfgCarregar().then(function () { montarUI(alvo); });
}
window.EBOOK_ICET = {
  registradas: ISBN_REGISTRADOS, separarEditores: separarEditores,
  versao: VERSAO, iniciar: iniciar, admEntrou: admEntrou,
  // API para testes e automação
  _interno: { lerBytes: lerBytes, juntarArquivos: juntarArquivos, importarAssistida: importarAssistida, relatorioPendencias: relatorioPendencias, irProducao: function () { if (ui.irProducao) ui.irProducao(); }, htmlLeitura: htmlLeitura, paginarEpub: paginarEpub, htmlImpressao: htmlImpressao, silabarPt: silabarPt, ajusteHifensJs: AJUSTE_HIFENS_JS, lerArquivo: lerArquivo, processar: processar, processarIlustracoes: processarIlustracoes, montarEditoriais: montarEditoriais, empacotar: empacotar, auditarObra: auditarObra, resumoAuditoria: resumoAuditoria, relatorioHtml: relatorioHtml, isbnValido: isbnValido, extrairCitacoes: extrairCitacoes, libs: libs, cfg: function () { return cfg; }, cfgSalvarNuvem: cfgSalvarNuvem, obra: function () { return obra; }, setObra: function (o) { obra = mesclar(clone(OBRA_PADRAO), o); aplicarIsbnRegistrado(); obraGuardar(); if (ui.preencherForm) ui.preencherForm(); }, estado: estado, receberArquivo: receberArquivo, produzir: produzir, logosDaObra: logosDaObra, gerarCapa: gerarCapa, carimbarMarca: carimbarMarca, traduzirEdicao: traduzirEdicao, exportarMemoriaCompleta: exportarMemoriaCompleta, importarMemoria: importarMemoria, cifrarSegredo: cifrarSegredo, decifrarSegredo: decifrarSegredo, senhaAdm: function () { return _senhaAdm; }, bufParaB64: bufParaB64, baixar: baixar, slug: slug, setLingua: function (l) { LINGUA = l; }, setTermosInd: function (l) { TRAD_TERMOS_IND = l; }, deMarcacao: deMarcacao, verificarSeg: verificarSeg, auto: AUTO, autoParar: autoParar }
};
function auto() {
  var alvo = document.getElementById('editora-ebook-motor');
  if (!alvo) return;
  var tentar = function () { if (document.body.classList.contains('adm-on')) iniciar(alvo); };
  tentar();
  new MutationObserver(tentar).observe(document.body, { attributes: true, attributeFilter: ['class'] });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
