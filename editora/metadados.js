/* Metadados e registros da obra (motor editorial da Editora Cacique Enir Terena).
   A partir dos dados da obra no motor, gera: "como citar" (ABNT NBR 6023:2018, APA 7 e Chicago 17, sempre com
   todos os autores, nunca "et al."), arquivos de citação (RIS, BibTeX, CSL-JSON), registro ONIX 3.0 por ISBN
   (cadastro em livrarias, distribuidoras e plataformas), depósito de DOI na Crossref (schema 5.3.1, livro e
   capítulos) e marcações para indexação (Google Acadêmico/Highwire e schema.org Book em JSON-LD). */
(function () {
'use strict';
if (window.METADADOS_ICET) return;
var LS = 'icet_metadados_cfg';
function I() { return window.EBOOK_ICET && window.EBOOK_ICET._interno; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function x(s) { return String(s == null ? '' : s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
function lerCfg() { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch (e) { return {}; } }
function gravarCfg(c) { try { localStorage.setItem(LS, JSON.stringify(c)); } catch (e) {} }
var PART = /^(da|de|do|das|dos|e|di|du|del|della|van|von|der|la|le)$/i, SUF = /^(J[UÚ]NIOR|JR\.?|FILHO|FILHA|NETO|NETA|SOBRINHO|SOBRINHA)$/i;
function partes(nome) {
  var w = String(nome || '').trim().split(/\s+/); if (w.length < 2) return { sob: w[0] || '', pre: '' };
  var sob = w.pop(); if (SUF.test(sob) && w.length >= 2) sob = w.pop() + ' ' + sob;
  return { sob: sob, pre: w.join(' ') };
}
function iniciais(pre) { return pre.split(/\s+/).filter(function (p) { return p && !PART.test(p); }).map(function (p) { return p.split('-').map(function (q) { return q.charAt(0).toUpperCase() + '.'; }).join('-'); }).join(' '); }
function isbn13(s) { var d = String(s || '').replace(/[^0-9X]/gi, ''); if (d.length !== 13) return false; var t = 0; for (var i = 0; i < 12; i++) t += (+d[i]) * (i % 2 ? 3 : 1); return (10 - t % 10) % 10 === +d[12]; }
function isbnHif(s) { return String(s || '').trim(); }
function frase(l, e) { return l.length <= 1 ? (l[0] || '') : l.slice(0, -1).join(', ') + (l.length > 2 ? ',' : '') + ' ' + e + ' ' + l[l.length - 1]; }
var MESES = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];

/* ───────── dados da obra ───────── */
function dados(c) {
  var it = I(), o = it.obra(), cf = (typeof it.cfg === 'function' ? it.cfg() : it.cfg || {}).editora || {}, est = it.estado || {}, livro = est.livro;
  var pess = function (s) { return String(s || '').split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) { var p = l.split(/\s*;\s*/); return { nome: p[0], povo: (p[1] || '').trim() }; }); };
  var autores = pess(o.autores), org = pess(o.organizadores);
  var caps = livro && livro.secoes ? livro.secoes.filter(function (s) { return s.tipo === 'capitulo' && s.titulo; }).map(function (s, i) { return { n: i + 1, rotulo: s.rotulo || '', titulo: String(s.titulo).replace(/\s+/g, ' ').trim() }; }) : [];
  var cidade = String(o.local || cf.cidade || '').split(',')[0].trim();
  var slugObra = it.slug(o.titulo || 'obra');
  var base = String(c.urlBase || (cf.site || '').replace(/\/$/, '') + '/editora/' + slugObra + '/');
  return { o: o, ed: cf, autores: autores, org: org, caps: caps, cidade: cidade, uf: cf.uf || '', slug: slugObra, url: base, ano: String(o.ano || new Date().getFullYear()),
    titulo: String(o.titulo || '').trim(), sub: String(o.subtitulo || '').trim(), edicao: String(o.edicao || '1'), paginas: c.paginas || '', doi: c.doiCompleto ? String(c.doiCompleto).replace(/^https?:\/\/(dx\.)?doi\.org\//, '').trim() : c.prefixoDoi && c.sufixoDoi ? c.prefixoDoi.replace(/\/$/, '') + '/' + c.sufixoDoi : '',
    isbns: [{ tipo: 'EPUB', isbn: o.isbn, forma: 'ED', det: 'E101' }, { tipo: 'PDF', isbn: o.isbnHtml, forma: 'ED', det: 'E107' }, { tipo: 'Impresso', isbn: o.isbnImpresso, forma: 'BC', det: '' }].filter(function (z) { return z.isbn; }),
    chaves: String(o.palavrasChave || '').split(/;|\n/).map(function (k) { return k.trim(); }).filter(Boolean), sinopse: String(o.sinopse || '').trim(), cdd: o.cdd || '', cdu: o.cdu || '', serie: o.serie || '', serieVolume: String(o.serieVolume || '').trim(), serieIssn: String(o.serieIssn || '').trim(), traducoes: o.traducoes || {} };
}
function tituloCompleto(d) { return d.titulo + (d.sub ? ': ' + d.sub.charAt(0).toLowerCase() + d.sub.slice(1) : ''); }

/* ───────── como citar ───────── */
function abnt(d, online) {
  var a = (d.autores.length ? d.autores : d.org).map(function (p) { var q = partes(p.nome); return q.sob.toUpperCase() + (q.pre ? ', ' + q.pre : ''); });
  var resp = d.autores.length ? a.join('; ') + '.' : a.join('; ') + ' (org.).';
  var hoje = new Date(), ac = hoje.getDate() + ' ' + MESES[hoje.getMonth()] + ' ' + hoje.getFullYear();
  var ed = d.edicao && d.edicao !== '1' ? ' ' + d.edicao + '. ed.' : '';
  var s = resp + ' <b>' + esc(d.titulo) + '</b>' + (d.sub ? ': ' + esc(d.sub.charAt(0).toLowerCase() + d.sub.slice(1)) : '') + '.' + ed + ' ' + esc(d.cidade) + ': ' + esc(d.ed.nome) + ', ' + d.ano + '.';
  if (d.paginas) s += ' ' + d.paginas + ' p.';
  if (online) { s += ' E-book.'; if (d.isbns[0]) s += ' ISBN ' + esc(d.isbns[0].isbn) + '.'; if (d.doi) s += ' DOI: https://doi.org/' + esc(d.doi) + '.'; s += ' Disponível em: ' + esc(d.url) + '. Acesso em: ' + ac + '.'; }
  else if (d.isbns[0]) s += ' ISBN ' + esc(d.isbns[0].isbn) + '.';
  return s;
}
function apa(d) {
  var l = (d.autores.length ? d.autores : d.org).map(function (p) { var q = partes(p.nome); return q.sob + (q.pre ? ', ' + iniciais(q.pre) : ''); });
  var aut = l.length <= 1 ? l[0] || '' : l.length <= 20 ? l.slice(0, -1).join(', ') + ', & ' + l[l.length - 1] : l.slice(0, 19).join(', ') + ', . . . ' + l[l.length - 1];
  return esc(aut) + (d.autores.length ? '' : ' (Orgs.)') + ' (' + d.ano + '). <i>' + esc(d.titulo) + (d.sub ? ': ' + esc(d.sub) : '') + '</i>' + (d.edicao !== '1' ? ' (' + esc(d.edicao) + 'ª ed.)' : '') + '. ' + esc(d.ed.nome) + '.' + (d.doi ? ' https://doi.org/' + esc(d.doi) : ' ' + esc(d.url));
}
function chicago(d) {
  var p = d.autores.length ? d.autores : d.org;
  var l = p.map(function (z, i) { var q = partes(z.nome); return i === 0 ? q.sob + (q.pre ? ', ' + q.pre : '') : z.nome; });
  return esc(frase(l, 'and')) + '. ' + d.ano + '. <i>' + esc(d.titulo) + (d.sub ? ': ' + esc(d.sub) : '') + '</i>. ' + esc(d.cidade) + ': ' + esc(d.ed.nome) + '.' + (d.doi ? ' https://doi.org/' + esc(d.doi) + '.' : ' ' + esc(d.url) + '.');
}

/* ───────── arquivos de citação ───────── */
function ris(d) {
  var r = ['TY  - BOOK'];
  (d.autores.length ? d.autores : d.org).forEach(function (p) { var q = partes(p.nome); r.push((d.autores.length ? 'AU' : 'A2') + '  - ' + q.sob + (q.pre ? ', ' + q.pre : '')); });
  r.push('TI  - ' + d.titulo + (d.sub ? ': ' + d.sub : ''), 'PY  - ' + d.ano, 'CY  - ' + d.cidade, 'PB  - ' + d.ed.nome, 'LA  - pt-BR');
  if (d.edicao) r.push('ET  - ' + d.edicao);
  d.isbns.forEach(function (z) { r.push('SN  - ' + z.isbn); });
  if (d.doi) r.push('DO  - ' + d.doi);
  r.push('UR  - ' + d.url); if (d.paginas) r.push('SP  - ' + d.paginas);
  d.chaves.forEach(function (k) { r.push('KW  - ' + k); });
  if (d.sinopse) r.push('AB  - ' + d.sinopse);
  r.push('ER  - ', ''); return r.join('\r\n');
}
function bib(d) {
  var b = function (s) { return String(s).replace(/[{}]/g, ''); };
  var p = d.autores.length ? d.autores : d.org, chave = (partes(p[0] ? p[0].nome : 'obra').sob || 'obra').normalize('NFD').replace(/[^A-Za-z]/g, '') + d.ano;
  var c = ['@book{' + chave, '  ' + (d.autores.length ? 'author' : 'editor') + ' = {' + p.map(function (z) { var q = partes(z.nome); return '{' + b(q.sob) + '}, ' + b(q.pre); }).join(' and ') + '}', '  title = {{' + b(d.titulo) + '}}'];
  if (d.sub) c.push('  subtitle = {' + b(d.sub) + '}');
  c.push('  year = {' + d.ano + '}', '  address = {' + b(d.cidade) + '}', '  publisher = {' + b(d.ed.nome) + '}', '  edition = {' + b(d.edicao) + '}', '  language = {portuguese}');
  if (d.isbns[0]) c.push('  isbn = {' + d.isbns[0].isbn + '}'); if (d.doi) c.push('  doi = {' + d.doi + '}');
  c.push('  url = {' + d.url + '}'); if (d.paginas) c.push('  pagetotal = {' + d.paginas + '}');
  if (d.chaves.length) c.push('  keywords = {' + b(d.chaves.join(', ')) + '}');
  return c.join(',\n') + '\n}\n';
}
function csl(d) {
  var p = (d.autores.length ? d.autores : d.org).map(function (z) { var q = partes(z.nome); return { family: q.sob, given: q.pre }; });
  var o = { id: d.slug, type: 'book', title: d.titulo + (d.sub ? ': ' + d.sub : ''), issued: { 'date-parts': [[+d.ano]] }, publisher: d.ed.nome, 'publisher-place': d.cidade, language: 'pt-BR', edition: d.edicao, URL: d.url };
  o[d.autores.length ? 'author' : 'editor'] = p;
  if (d.isbns[0]) o.ISBN = d.isbns.map(function (z) { return z.isbn; }).join(' ');
  if (d.doi) o.DOI = d.doi; if (d.paginas) o['number-of-pages'] = String(d.paginas);
  if (d.sinopse) o.abstract = d.sinopse; if (d.chaves.length) o.keyword = d.chaves.join(', ');
  return JSON.stringify([o], null, 2);
}

/* ───────── ONIX 3.0 (referência) ───────── */
function onix(d, c) {
  var agora = new Date(), dt = agora.toISOString().replace(/[-:]/g, '').slice(0, 13);
  var pub = String(((I().obra().registro || {}).dataPublicacao) || d.ano).replace(/[^0-9]/g, '');
  var contrib = (d.autores.length ? d.autores : d.org).map(function (p, i) { var q = partes(p.nome); return '      <Contributor>\n        <SequenceNumber>' + (i + 1) + '</SequenceNumber>\n        <ContributorRole>' + (d.autores.length ? 'A01' : 'B01') + '</ContributorRole>\n        <PersonName>' + x(p.nome) + '</PersonName>\n        <PersonNameInverted>' + x(q.sob + (q.pre ? ', ' + q.pre : '')) + '</PersonNameInverted>\n        <NamesBeforeKey>' + x(q.pre) + '</NamesBeforeKey>\n        <KeyNames>' + x(q.sob) + '</KeyNames>' + (p.povo ? '\n        <BiographicalNote language="por">' + x(p.nome + ', autor indígena do povo ' + p.povo + '.') + '</BiographicalNote>' : '') + '\n      </Contributor>'; }).join('\n');
  var assuntos = (d.cdd ? '      <Subject>\n        <SubjectSchemeIdentifier>01</SubjectSchemeIdentifier>\n        <SubjectSchemeVersion>23</SubjectSchemeVersion>\n        <SubjectCode>' + x(d.cdd) + '</SubjectCode>\n      </Subject>\n' : '') +
    (c.thema ? c.thema.split(/[;,\s]+/).filter(Boolean).map(function (t, i) { return '      <Subject>\n' + (i === 0 ? '        <MainSubject/>\n' : '') + '        <SubjectSchemeIdentifier>93</SubjectSchemeIdentifier>\n        <SubjectCode>' + x(t) + '</SubjectCode>\n      </Subject>\n'; }).join('') : '') +
    (d.chaves.length ? '      <Subject>\n        <SubjectSchemeIdentifier>20</SubjectSchemeIdentifier>\n        <SubjectHeadingText>' + x(d.chaves.join('; ')) + '</SubjectHeadingText>\n      </Subject>\n' : '');
  var produtos = (d.isbns.length ? d.isbns : [{ tipo: 'EPUB', isbn: '', forma: 'ED', det: 'E101' }]).map(function (z, i) {
    var id = String(z.isbn || '').replace(/[^0-9X]/gi, '');
    return '  <Product>\n    <RecordReference>' + x((d.ed.site || 'icet').replace(/^https?:\/\//, '').replace(/\/.*$/, '') + '.' + d.slug + '.' + z.tipo.toLowerCase()) + '</RecordReference>\n    <NotificationType>' + (c.situacao === '02' ? '02' : '03') + '</NotificationType>\n' +
      '    <RecordSourceType>01</RecordSourceType>\n    <RecordSourceName>' + x(d.ed.nome) + '</RecordSourceName>\n' +
      '    <ProductIdentifier>\n      <ProductIDType>15</ProductIDType>\n      <IDValue>' + (id || 'ISBN-PENDENTE') + '</IDValue>\n    </ProductIdentifier>\n' +
      (d.doi ? '    <ProductIdentifier>\n      <ProductIDType>06</ProductIDType>\n      <IDValue>' + x(d.doi) + '</IDValue>\n    </ProductIdentifier>\n' : '') +
      '    <DescriptiveDetail>\n      <ProductComposition>00</ProductComposition>\n      <ProductForm>' + z.forma + '</ProductForm>\n' + (z.det ? '      <ProductFormDetail>' + z.det + '</ProductFormDetail>\n' : '') +
      (z.forma === 'ED' ? '      <EpubTechnicalProtection>00</EpubTechnicalProtection>\n' : '') +
      (d.serie ? '      <Collection>\n        <CollectionType>10</CollectionType>\n' + (d.serieIssn ? '        <CollectionIdentifier>\n          <CollectionIDType>02</CollectionIDType>\n          <IDValue>' + x(d.serieIssn.replace('-', '')) + '</IDValue>\n        </CollectionIdentifier>\n' : '') + (d.serieVolume ? '        <CollectionSequence>\n          <CollectionSequenceType>02</CollectionSequenceType>\n          <CollectionSequenceNumber>' + x(d.serieVolume) + '</CollectionSequenceNumber>\n        </CollectionSequence>\n' : '') + '        <TitleDetail>\n          <TitleType>01</TitleType>\n          <TitleElement>\n            <TitleElementLevel>02</TitleElementLevel>\n            <TitleText>' + x(d.serie) + '</TitleText>\n          </TitleElement>\n        </TitleDetail>\n      </Collection>\n' : '') +
      '      <TitleDetail>\n        <TitleType>01</TitleType>\n        <TitleElement>\n          <TitleElementLevel>01</TitleElementLevel>\n          <TitleText>' + x(d.titulo) + '</TitleText>\n' + (d.sub ? '          <Subtitle>' + x(d.sub) + '</Subtitle>\n' : '') + '        </TitleElement>\n      </TitleDetail>\n' +
      contrib + '\n' + (+d.edicao > 1 ? '      <EditionNumber>' + x(d.edicao) + '</EditionNumber>\n' : '') +
      '      <Language>\n        <LanguageRole>01</LanguageRole>\n        <LanguageCode>por</LanguageCode>\n      </Language>\n' +
      (d.paginas ? '      <Extent>\n        <ExtentType>00</ExtentType>\n        <ExtentValue>' + d.paginas + '</ExtentValue>\n        <ExtentUnit>03</ExtentUnit>\n      </Extent>\n' : '') +
      assuntos + '      <Audience>\n        <AudienceCodeType>01</AudienceCodeType>\n        <AudienceCodeValue>06</AudienceCodeValue>\n      </Audience>\n    </DescriptiveDetail>\n' +
      '    <CollateralDetail>\n' + (d.sinopse ? '      <TextContent>\n        <TextType>03</TextType>\n        <ContentAudience>00</ContentAudience>\n        <Text language="por">' + x(d.sinopse) + '</Text>\n      </TextContent>\n' : '') +
      '      <SupportingResource>\n        <ResourceContentType>01</ResourceContentType>\n        <ContentAudience>00</ContentAudience>\n        <ResourceMode>03</ResourceMode>\n        <ResourceVersion>\n          <ResourceForm>02</ResourceForm>\n          <ResourceLink>' + x(d.url + 'capa.webp') + '</ResourceLink>\n        </ResourceVersion>\n      </SupportingResource>\n    </CollateralDetail>\n' +
      '    <PublishingDetail>\n      <Imprint>\n        <ImprintName>' + x(d.ed.nome) + '</ImprintName>\n      </Imprint>\n      <Publisher>\n        <PublishingRole>01</PublishingRole>\n        <PublisherName>' + x(d.ed.mantenedora || d.ed.nome) + '</PublisherName>\n' + (d.ed.site ? '        <Website>\n          <WebsiteRole>01</WebsiteRole>\n          <WebsiteLink>' + x(d.ed.site) + '</WebsiteLink>\n        </Website>\n' : '') + '      </Publisher>\n' +
      '      <CityOfPublication>' + x(d.cidade) + '</CityOfPublication>\n      <CountryOfPublication>BR</CountryOfPublication>\n      <PublishingStatus>' + (c.situacao || '04') + '</PublishingStatus>\n' +
      '      <PublishingDate>\n        <PublishingDateRole>01</PublishingDateRole>\n        <Date' + (pub.length === 4 ? ' dateformat="05"' : '') + '>' + pub + '</Date>\n      </PublishingDate>\n    </PublishingDetail>\n' +
      (d.isbns.length > 1 ? '    <RelatedMaterial>\n' + d.isbns.filter(function (_, j) { return j !== i; }).map(function (w) { return '      <RelatedProduct>\n        <ProductRelationCode>06</ProductRelationCode>\n        <ProductIdentifier>\n          <ProductIDType>15</ProductIDType>\n          <IDValue>' + String(w.isbn).replace(/[^0-9X]/gi, '') + '</IDValue>\n        </ProductIdentifier>\n      </RelatedProduct>\n'; }).join('') + '    </RelatedMaterial>\n' : '') +
      '  </Product>';
  }).join('\n');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<ONIXMessage release="3.0" xmlns="http://ns.editeur.org/onix/3.0/reference">\n  <Header>\n    <Sender>\n      <SenderName>' + x(d.ed.nome) + '</SenderName>\n' + (c.email ? '      <EmailAddress>' + x(c.email) + '</EmailAddress>\n' : '') + '    </Sender>\n    <SentDateTime>' + dt + '</SentDateTime>\n    <DefaultLanguageOfText>por</DefaultLanguageOfText>\n  </Header>\n' + produtos + '\n</ONIXMessage>\n';
}

/* ───────── Crossref 5.3.1 (livro e capítulos) ───────── */
function crossref(d, c) {
  var ts = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14);
  var pessoasX = function (l, papel) { return '<contributors>\n' + l.map(function (p, i) { var q = partes(p.nome); return '          <person_name sequence="' + (i ? 'additional' : 'first') + '" contributor_role="' + papel + '">\n            <given_name>' + x(q.pre || q.sob) + '</given_name>\n            <surname>' + x(q.sob) + '</surname>' + (p.orcid ? '\n            <ORCID>' + x(p.orcid) + '</ORCID>' : '') + '\n          </person_name>'; }).join('\n') + '\n        </contributors>'; };
  var tipo = d.autores.length ? 'monograph' : 'edited_book', lista = d.autores.length ? d.autores : d.org, papel = d.autores.length ? 'author' : 'editor';
  (c.orcids || '').split('\n').forEach(function (l) { var m = /^\s*(.+?)\s*[=:]\s*(https?:\/\/orcid\.org\/[\d-]{19}X?|[\d-]{19}X?)\s*$/.exec(l); if (m) lista.forEach(function (p) { if (p.nome.toLowerCase() === m[1].toLowerCase()) p.orcid = /^http/.test(m[2]) ? m[2] : 'https://orcid.org/' + m[2]; }); });
  var isbns = d.isbns.map(function (z) { return '        <isbn media_type="' + (z.forma === 'BC' ? 'print' : 'electronic') + '">' + x(z.isbn) + '</isbn>'; }).join('\n') || '        <noisbn reason="monograph"/>';
  var capitulos = d.caps.map(function (k) { return '      <content_item component_type="chapter" language="pt">\n        <titles>\n          <title>' + x(k.titulo) + '</title>\n        </titles>\n        <component_number>' + k.n + '</component_number>\n        <publication_date media_type="online">\n          <year>' + d.ano + '</year>\n        </publication_date>\n        <doi_data>\n          <doi>' + x(d.doi + '.c' + String(k.n).padStart(2, '0')) + '</doi>\n          <resource>' + x(d.url + '#cap' + k.n) + '</resource>\n        </doi_data>\n      </content_item>'; }).join('\n');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<doi_batch version="5.3.1" xmlns="http://www.crossref.org/schema/5.3.1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:jats="http://www.ncbi.nlm.nih.gov/JATS1" xsi:schemaLocation="http://www.crossref.org/schema/5.3.1 https://www.crossref.org/schemas/crossref5.3.1.xsd">\n  <head>\n    <doi_batch_id>' + x(d.slug + '-' + ts) + '</doi_batch_id>\n    <timestamp>' + ts + '</timestamp>\n    <depositor>\n      <depositor_name>' + x(c.depositante || d.ed.mantenedora || d.ed.nome) + '</depositor_name>\n      <email_address>' + x(c.email || '') + '</email_address>\n    </depositor>\n    <registrant>' + x(d.ed.mantenedora || d.ed.nome) + '</registrant>\n  </head>\n  <body>\n    <book book_type="' + tipo + '">\n      <book_metadata language="pt">\n        ' + pessoasX(lista, papel) + '\n        <titles>\n          <title>' + x(d.titulo) + '</title>\n' + (d.sub ? '          <subtitle>' + x(d.sub) + '</subtitle>\n' : '') + '        </titles>\n' +
    (d.sinopse ? '        <jats:abstract xml:lang="pt">\n          <jats:p>' + x(d.sinopse) + '</jats:p>\n        </jats:abstract>\n' : '') +
    '        <edition_number>' + x(d.edicao) + '</edition_number>\n        <publication_date media_type="online">\n          <year>' + d.ano + '</year>\n        </publication_date>\n' + isbns + '\n        <publisher>\n          <publisher_name>' + x(d.ed.nome) + '</publisher_name>\n          <publisher_place>' + x(d.cidade + (d.uf ? ', ' + d.uf : '')) + ', Brasil</publisher_place>\n        </publisher>\n        <doi_data>\n          <doi>' + x(d.doi) + '</doi>\n          <resource>' + x(d.url) + '</resource>\n        </doi_data>\n      </book_metadata>\n' + capitulos + '\n    </book>\n  </body>\n</doi_batch>\n';
}

/* ───────── indexação: Google Acadêmico (Highwire) e schema.org ───────── */
function indexacao(d) {
  var m = ['<meta name="citation_title" content="' + esc(d.titulo + (d.sub ? ': ' + d.sub : '')) + '">'];
  (d.autores.length ? d.autores : d.org).forEach(function (p) { var q = partes(p.nome); m.push('<meta name="citation_author" content="' + esc(q.sob + ', ' + q.pre) + '">'); });
  m.push('<meta name="citation_publication_date" content="' + d.ano + '">', '<meta name="citation_publisher" content="' + esc(d.ed.nome) + '">', '<meta name="citation_language" content="pt">');
  d.isbns.forEach(function (z) { m.push('<meta name="citation_isbn" content="' + esc(z.isbn) + '">'); });
  if (d.doi) m.push('<meta name="citation_doi" content="' + esc(d.doi) + '">');
  d.chaves.forEach(function (k) { m.push('<meta name="citation_keywords" content="' + esc(k) + '">'); });
  var ld = { '@context': 'https://schema.org', '@type': 'Book', name: d.titulo, alternativeHeadline: d.sub || undefined, inLanguage: 'pt-BR', bookEdition: d.edicao + 'ª edição', datePublished: d.ano,
    author: (d.autores.length ? d.autores : d.org).map(function (p) { var o = { '@type': 'Person', name: p.nome }; if (p.povo) o.description = 'Povo ' + p.povo; return o; }),
    publisher: { '@type': 'Organization', name: d.ed.nome, parentOrganization: d.ed.mantenedora ? { '@type': 'Organization', name: d.ed.mantenedora } : undefined, url: d.ed.site || undefined },
    isbn: d.isbns[0] ? d.isbns[0].isbn : undefined, numberOfPages: d.paginas ? +d.paginas : undefined, keywords: d.chaves.join(', ') || undefined, abstract: d.sinopse || undefined, url: d.url, image: d.url + 'capa.webp',
    bookFormat: 'https://schema.org/EBook', isAccessibleForFree: true, sameAs: d.doi ? 'https://doi.org/' + d.doi : undefined,
    workTranslation: Object.keys(d.traducoes).filter(function (b) { return d.traducoes[b] && d.traducoes[b].titulo; }).map(function (b) { var t = d.traducoes[b]; return { '@type': 'Book', name: t.titulo, inLanguage: t.variante || b, isbn: t.isbn || undefined, url: d.url + b + '/' }; }) };
  if (!ld.workTranslation.length) delete ld.workTranslation;
  return m.join('\n') + '\n<script type="application/ld+json">\n' + JSON.stringify(ld, null, 1) + '\n</script>';
}

/* ───────── conferência de prontidão ───────── */
function conferir(d, c) {
  var r = [];
  if (!d.isbns.length) r.push(['alta', 'Sem ISBN na obra: ONIX e Crossref saem como rascunho. Cada formato (EPUB, PDF, impresso) e cada idioma precisa do seu ISBN.']);
  d.isbns.forEach(function (z) { if (!isbn13(z.isbn)) r.push(['alta', 'ISBN do ' + z.tipo + ' inválido (dígito verificador): ' + z.isbn]); });
  var vistos = {}; d.isbns.forEach(function (z) { var k = String(z.isbn).replace(/\D/g, ''); if (vistos[k]) r.push(['alta', 'O mesmo ISBN aparece em dois formatos (' + vistos[k] + ' e ' + z.tipo + ').']); vistos[k] = z.tipo; });
  Object.keys(d.traducoes).forEach(function (b) { var t = d.traducoes[b]; if (t && t.isbn && d.isbns.some(function (z) { return String(z.isbn).replace(/\D/g, '') === String(t.isbn).replace(/\D/g, ''); })) r.push(['alta', 'A edição em ' + b + ' usa um ISBN da edição em português.']); });
  if (!d.doi) r.push(['media', 'Sem DOI. Caminho gratuito: depositar o PDF no Zenodo (seção "Preservação e DOI gratuito") e informar aqui o DOI recebido. Caminho pago: prefixo próprio da Crossref.']);
  if (d.doi && !/^10\.\d{4,9}\/\S+$/.test(d.doi)) r.push(['alta', 'DOI fora do formato 10.prefixo/sufixo: ' + d.doi]);
  if (/^10\.5281\//.test(d.doi)) r.push(['baixa', 'DOI do Zenodo (DataCite): já está registrado; o arquivo de depósito da Crossref não se aplica a ele.']);
  if (!c.email) r.push(['media', 'Sem e-mail do depositante (exigido pela Crossref e recomendado no ONIX).']);
  if (!d.paginas) r.push(['baixa', 'Número de páginas não informado (ONIX, ABNT e schema.org).']);
  if (!d.cdd) r.push(['baixa', 'Sem CDD (ficha catalográfica e ONIX).']);
  if (!c.thema) r.push(['baixa', 'Sem código Thema (assunto internacional usado por livrarias): sugestões para esta área: JBSL1 (povos indígenas), LNR (propriedade intelectual), JHMC (antropologia social e cultural), 1KLSB (Brasil).']);
  if (!d.caps.length) r.push(['baixa', 'Sem capítulos carregados: gere a edição no motor para incluir os DOI de capítulos no depósito.']);
  if (d.autores.length + d.org.length > 0 && !d.autores.concat(d.org).some(function (p) { return p.povo; })) r.push(['media', 'Nenhum autor indígena identificado (regra do selo editorial).']);
  return r;
}


/* ───────── registro editorial (guardado na obra) e depósito legal ───────── */
function registro() { var o = I().obra(); return JSON.parse(JSON.stringify(o.registro || {})); }
function gravarRegistro(r) { var it = I(), o = JSON.parse(JSON.stringify(it.obra())); o.registro = r; it.setObra(o); }
function conferirDeposito(d, c, r) {
  var l = [], sin = d.sinopse.length;
  if (sin < 500) l.push(['alta', 'Resumo com ' + sin + ' caracteres; a IN FBN 001/2026 (Anexo I, 1.1) pede no mínimo 500. Amplie a sinopse da obra.']);
  if (d.chaves.length < 3 || d.chaves.length > 10) l.push(['alta', d.chaves.length + ' palavra(s)-chave; a IN FBN 001/2026 pede de 3 a 10.']);
  if (!/=\s*\S/.test(c.orcids || '')) l.push(['baixa', 'Nenhum ORCID informado (pedido "quando aplicável").']);
  if (!r.acessoFbn) l.push(['media', 'Escolha a condição de acesso na Biblioteca Nacional (Art. 16).']);
  if (r.dataPublicacao && !r.depositoData) {
    var lim = new Date(r.dataPublicacao + 'T12:00:00'); lim.setDate(lim.getDate() + 30);
    var dias = Math.ceil((lim - new Date()) / 864e5);
    l.push([dias < 0 ? 'alta' : dias <= 7 ? 'media' : 'baixa', 'Prazo do depósito: ' + lim.toLocaleDateString('pt-BR') + (dias < 0 ? ' (vencido há ' + (-dias) + ' dia(s); a entrega tardia não afasta a multa do Art. 5º)' : ' (faltam ' + dias + ' dia(s))') + '.']);
  }
  if (!r.dataPublicacao) l.push(['baixa', 'Informe a data de publicação para o motor contar o prazo de 30 dias.']);
  return l;
}
function fichaDeposito(d, c, r) {
  var e = esc, pess = (d.autores.length ? d.autores : d.org);
  var orc = {}; (c.orcids || '').split('\n').forEach(function (l) { var m = /^\s*(.+?)\s*[=:]\s*(\S+)\s*$/.exec(l); if (m) orc[m[1].toLowerCase()] = m[2]; });
  var acesso = { 'aberto-leitura': 'Acesso aberto somente para leitura', 'aberto-reproducao': 'Acesso aberto para leitura e reprodução', 'embargo': 'Embargo' + (r.embargoAte ? ' até ' + r.embargoAte : '') }[r.acessoFbn] || '(a definir)';
  var lin = function (k, v) { return '<tr><th>' + k + '</th><td>' + (v || '<i>(preencher)</i>') + '</td></tr>'; };
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Depósito legal: ' + e(d.titulo) + '</title><style>body{font:14px/1.55 Georgia,serif;max-width:820px;margin:2rem auto;padding:0 1rem;color:#1b1b1b}h1{font-size:1.3rem}h2{font-size:1.05rem;border-bottom:2px solid #8a5a00;margin-top:1.5rem}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:.35rem .5rem;text-align:left;vertical-align:top}th{width:32%;background:#f6efe3}li{margin:.25rem 0}@media print{body{margin:0}}</style></head><body>' +
    '<h1>Depósito legal na Fundação Biblioteca Nacional</h1><p>' + e(d.ed.nome) + ' · Lei nº 10.994/2004 e Instrução Normativa FBN nº 001, de 18 de junho de 2026</p>' +
    '<h2>Metadados da publicação (Art. 13; Anexo I, item 1.1)</h2><table>' +
    lin('Título', e(d.titulo)) + lin('Subtítulo', e(d.sub)) +
    lin('Autoria', pess.map(function (p) { return e(p.nome) + (orc[p.nome.toLowerCase()] ? ' (ORCID ' + e(orc[p.nome.toLowerCase()].replace(/^https?:\/\/orcid\.org\//, '')) + ')' : ''); }).join('<br>')) +
    lin('Tipo de recurso', 'Livro digital (e-book)') + lin('Editora', e(d.ed.nome) + (d.ed.mantenedora ? ', ' + e(d.ed.mantenedora) : '')) +
    lin('Local', e(d.cidade + (d.uf ? ', ' + d.uf : ''))) + lin('Data de publicação', e(r.dataPublicacao ? new Date(r.dataPublicacao + 'T12:00:00').toLocaleDateString('pt-BR') : d.ano)) +
    lin('Edição', e(d.edicao) + 'ª edição') + lin('Identificadores', d.isbns.map(function (z) { return 'ISBN ' + e(z.isbn) + ' (' + z.tipo + ')'; }).concat(d.doi ? ['DOI ' + e(d.doi)] : []).join('<br>')) +
    lin('URL original', e(d.url)) + lin('Extensão', d.paginas ? d.paginas + ' p.' : '') + lin('Formato e tamanho do arquivo', 'PDF/A-2 ou PDF/A-3 (ISO 19005)' + (r.tamanhoArquivo ? ', ' + e(r.tamanhoArquivo) : '')) +
    lin('Idioma(s)', 'Português') + lin('Resumo', e(d.sinopse) + ' <small>(' + d.sinopse.length + ' caracteres)</small>') +
    lin('Palavras-chave', e(d.chaves.join('; '))) + lin('Titular dos direitos', e(r.titularDireitos || pess.map(function (p) { return p.nome; }).join('; '))) + lin('Condição de acesso (Art. 16)', e(acesso)) + '</table>' +
    '<h2>Dados do depositante (Art. 14, II)</h2><table>' + lin('Pessoa jurídica', e(d.ed.mantenedora || d.ed.nome)) + lin('E-mail para o recibo', e(c.email)) + lin('Quantidade total de publicações', '1') + lin('Exemplares', d.isbns.some(function (z) { return z.forma === 'BC'; }) ? 'Edição impressa e digital: 2 exemplares impressos e 1 digital (Art. 11, III)' : 'Só digital: 1 exemplar em formato eletrônico de preservação (Art. 11, II)') + '</table>' +
    '<h2>Como entregar</h2><ol><li>Gere o PDF do livro no motor e converta-o para PDF/A-2 ou PDF/A-3. O Anexo I, item 3.2, aceita só os formatos listados, e o EPUB não está na lista. A conversão pode ser feita no LibreOffice (Exportar como PDF, opção PDF/A) ou em outro programa de preservação.</li><li>Grave o arquivo em CD ou DVD (Anexo I, item 4.1) e confira se ele abre (a integridade é condição para o recibo, item 4.3).</li><li>Preencha o formulário do site da FBN com os dados acima e anexe esta ficha.</li><li>Entregue ou envie pelos Correios ao Protocolo da FBN, aos cuidados da Divisão de Depósito Legal (Art. 14), em até 30 dias corridos da publicação (Art. 3º, § 1º).</li><li>Guarde o recibo eletrônico, que só é emitido após a conferência (Art. 15), e registre o número no motor.</li></ol>' +
    '<p><small>Conferir no site da Biblioteca Nacional se o formulário ou o canal de envio mudaram (o Art. 8º permite à FBN adotar uma plataforma on-line).</small></p></body></html>';
}


/* ───────── Zenodo (CERN): preservação de longo prazo e DOI gratuito (DataCite) ───────── */
var LIC_ZENODO = { 'cc-by': 'cc-by-4.0', 'cc-by-sa': 'cc-by-sa-4.0', 'cc-by-nc': 'cc-by-nc-4.0', 'cc-by-nc-sa': 'cc-by-nc-sa-4.0', 'cc-by-nc-nd': 'cc-by-nc-nd-4.0' };
function zenodo(d, c, r) {
  var orc = {}; (c.orcids || '').split('\n').forEach(function (l) { var m = /^\s*(.+?)\s*[=:]\s*(?:https?:\/\/orcid\.org\/)?([\d-]{15,19}X?)\s*$/.exec(l); if (m) orc[m[1].toLowerCase()] = m[2]; });
  var lic = LIC_ZENODO[d.o.licenca], vers = (r.versoes || []).filter(function (v) { return v.versao; });
  var m = {
    upload_type: 'publication', publication_type: 'book',
    title: d.titulo + (d.sub ? ': ' + d.sub : ''),
    creators: (d.autores.length ? d.autores : d.org).map(function (p) { var q = partes(p.nome), o = { name: q.sob + (q.pre ? ', ' + q.pre : '') }; if (orc[p.nome.toLowerCase()]) o.orcid = orc[p.nome.toLowerCase()]; return o; }),
    description: '<p>' + x(d.sinopse) + '</p>',
    access_right: lic ? 'open' : 'restricted',
    keywords: d.chaves, language: 'por',
    imprint_publisher: d.ed.nome, imprint_place: d.cidade + ', Brasil',
    publication_date: r.dataPublicacao || (d.ano + '-01-01')
  };
  if (lic) m.license = lic;
  if (d.isbns[0]) m.imprint_isbn = d.isbns[0].isbn;
  if (vers.length) m.version = vers[vers.length - 1].versao;
  if (c.doiCompleto && !/^10\.5281\//.test(c.doiCompleto)) m.doi = String(c.doiCompleto).replace(/^https?:\/\/(dx\.)?doi\.org\//, '');
  return JSON.stringify({ metadata: m }, null, 2);
}

/* ───────── interface ───────── */
var CSS = '#md-modal{position:fixed;inset:0;z-index:99990;background:rgba(5,10,18,.82);display:none;align-items:stretch;justify-content:center;padding:2vh 2vw}#md-modal.on{display:flex}#md-caixa{background:#FAF5EC;color:#1F1712;width:100%;max-width:1150px;border-radius:14px;display:flex;flex-direction:column;overflow:hidden;font:15px/1.55 Lora,Georgia,serif}#md-caixa header{display:flex;gap:1rem;align-items:center;justify-content:space-between;padding:1rem 1.4rem;background:#0E1A2B;color:#F4EEE3}#md-caixa header h3{margin:0;font:600 1.1rem Cinzel,serif;color:#E2A93B}#md-caixa button{cursor:pointer}#md-caixa header button{background:none;border:1px solid rgba(244,238,227,.3);color:#F4EEE3;border-radius:8px;padding:.35rem .7rem;font:inherit}#md-corpo{overflow:auto;padding:1.1rem 1.4rem 2rem;flex:1}#md-corpo h4{font:600 1rem Cinzel,serif;color:#7A2E1C;margin:1.3rem 0 .45rem}#md-corpo .cit{background:#fff;border:1px solid rgba(31,23,18,.12);border-radius:8px;padding:.6rem .8rem;margin:.3rem 0}#md-corpo .grade{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:.5rem .9rem}#md-corpo label{font:500 .8rem Inter,sans-serif;display:grid;gap:.2rem}#md-corpo input,#md-corpo textarea,#md-corpo select{font:400 .85rem Inter,sans-serif;padding:.35rem .45rem;border:1px solid rgba(31,23,18,.25);border-radius:6px;background:#fff}#md-corpo .b{font:500 .8rem Inter,sans-serif;background:#0E1A2B;color:#F4EEE3;border:0;border-radius:7px;padding:.42rem .75rem;margin:.2rem .3rem .2rem 0}#md-corpo .alta{color:#9b1c1c}#md-corpo .media{color:#8a4b08}#md-corpo .baixa{color:#4b5563}#md-corpo small{color:#5b4a3e}';
function estilo() { if (document.getElementById('md-css')) return; var s = document.createElement('style'); s.id = 'md-css'; s.textContent = CSS; document.head.appendChild(s); }
function baixar(texto, nome, tipo) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: tipo || 'text/plain' })); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
function plano(h) { var d = document.createElement('div'); d.innerHTML = h; return d.textContent; }
function abrir() {
  if (!I()) return; estilo();
  var m = document.getElementById('md-modal');
  if (!m) { m = document.createElement('div'); m.id = 'md-modal'; m.innerHTML = '<div id="md-caixa"><header><h3>Metadados e registros da obra</h3><button type="button" data-m="x">Fechar ✕</button></header><div id="md-corpo"></div></div>'; document.body.appendChild(m); m.querySelector('[data-m="x"]').addEventListener('click', function () { m.classList.remove('on'); }); }
  render(); m.classList.add('on');
}
function render() {
  var c = lerCfg(), o = I().obra(); c.email = c.email || (((typeof I().cfg === 'function' ? I().cfg() : I().cfg) || {}).editora || {}).email || '';
  var d = dados(c), corpo = document.getElementById('md-corpo'), conf = conferir(d, c), r = registro(), depo = conferirDeposito(d, c, r);
  corpo.innerHTML = '<p><small>Gerados a partir dos dados da obra no motor. Corrija título, autores, ISBN, CDD e sinopse na aba da obra; aqui ficam só os dados de registro.</small></p>' +
    '<div class="grade">' +
    '<label>DOI já atribuído (Zenodo ou outro)<input data-c="doiCompleto" placeholder="10.5281/zenodo.1234567" value="' + esc(c.doiCompleto || '') + '"></label>' +
    '<label>Prefixo DOI da Crossref<input data-c="prefixoDoi" placeholder="10.12345" value="' + esc(c.prefixoDoi || '') + '"></label>' +
    '<label>Sufixo DOI da obra<input data-c="sufixoDoi" placeholder="ecet.2026.0002" value="' + esc(c.sufixoDoi || '') + '"></label>' +
    '<label>E-mail do depositante<input data-c="email" value="' + esc(c.email || '') + '"></label>' +
    '<label>Depositante (nome)<input data-c="depositante" placeholder="' + esc(d.ed.mantenedora || '') + '" value="' + esc(c.depositante || '') + '"></label>' +
    '<label>Número de páginas<input data-c="paginas" inputmode="numeric" value="' + esc(c.paginas || '') + '"></label>' +
    '<label>Códigos Thema (separados por vírgula)<input data-c="thema" placeholder="JBSL1, LNR, JHMC, 1KLSB" value="' + esc(c.thema || '') + '"></label>' +
    '<label>Situação no ONIX<select data-c="situacao"><option value="02"' + (c.situacao === '02' ? ' selected' : '') + '>02 Anunciado (em preparação)</option><option value="04"' + (c.situacao !== '02' ? ' selected' : '') + '>04 Ativo (publicado)</option></select></label>' +
    '<label>Endereço público da obra<input data-c="urlBase" value="' + esc(c.urlBase || d.url) + '"></label>' +
    '<label style="grid-column:1/-1">ORCID dos autores (um por linha: Nome completo = 0000-0000-0000-0000)<textarea data-c="orcids" rows="3">' + esc(c.orcids || '') + '</textarea></label></div>' +
    '<h4>Avaliação da obra (aparece nos créditos do livro)</h4><div class="grade">' +
    '<label>Modalidade<select data-r="avaliacao.modalidade">' + [['', '(não registrada)'], ['duplo-cego', 'Por pares, duplo-cego'], ['simples-cego', 'Por pares, simples-cego'], ['aberta', 'Por pares, aberta'], ['conselho', 'Pelo Conselho Editorial']].map(function (o) { return '<option value="' + o[0] + '"' + ((r.avaliacao || {}).modalidade === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
    '<label>Número de pareceres<input data-r="avaliacao.pareceristas" inputmode="numeric" value="' + esc((r.avaliacao || {}).pareceristas || '') + '"></label>' +
    '<label>Decisão<select data-r="avaliacao.decisao">' + [['', '(pendente)'], ['aprovada', 'Aprovada'], ['aprovada-ajustes', 'Aprovada com ajustes'], ['nao-aprovada', 'Não aprovada']].map(function (o) { return '<option value="' + o[0] + '"' + ((r.avaliacao || {}).decisao === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
    '<label>Data da aprovação<input type="date" data-r="avaliacao.dataAprovacao" value="' + esc((r.avaliacao || {}).dataAprovacao || '') + '"></label>' +
    '<label style="grid-column:1/-1">Ato (ata ou portaria)<input data-r="avaliacao.ato" placeholder="Ata da reunião do Conselho Editorial de 10/12/2026" value="' + esc((r.avaliacao || {}).ato || '') + '"></label></div>' +
    '<p><small>Os nomes dos pareceristas não são publicados; guarde os pareceres no Acervo da obra.</small></p>' +
    '<h4>Histórico de versões (aparece nos créditos)</h4><table style="width:100%;font:400 .85rem Inter,sans-serif"><tr><th style="width:12%">Versão</th><th style="width:18%">Data</th><th>O que mudou</th><th></th></tr>' +
    (r.versoes || []).map(function (v, i) { return '<tr><td><input data-v="' + i + '.versao" value="' + esc(v.versao || '') + '" style="width:100%"></td><td><input type="date" data-v="' + i + '.data" value="' + esc(v.data || '') + '" style="width:100%"></td><td><input data-v="' + i + '.descricao" value="' + esc(v.descricao || '') + '" style="width:100%"></td><td><button class="b" data-vx="' + i + '" type="button">Retirar</button></td></tr>'; }).join('') +
    '</table><button class="b" data-d="vmais" type="button">Acrescentar versão</button>' +
    '<label class="b" style="display:inline-block;cursor:pointer">Comparar com o EPUB da versão anterior<input type="file" accept=".epub,application/epub+zip" data-d="cmp" hidden></label>' +
    '<p id="md-cmp" aria-live="polite"><small>Mostra o que mudou entre a versão anterior e a edição gerada agora, monta o rascunho da errata ("onde se lê / leia-se") e preenche o resumo da versão.</small></p>' +
    '<h4>Publicação e depósito legal</h4><div class="grade">' +
    '<label>Data de publicação<input type="date" data-r="dataPublicacao" value="' + esc(r.dataPublicacao || '') + '"></label>' +
    '<label>Acesso na Biblioteca Nacional (Art. 16)<select data-r="acessoFbn">' + [['', '(escolher)'], ['aberto-leitura', 'Aberto, só leitura'], ['aberto-reproducao', 'Aberto, leitura e reprodução'], ['embargo', 'Embargo']].map(function (o) { return '<option value="' + o[0] + '"' + (r.acessoFbn === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
    '<label>Titular dos direitos<input data-r="titularDireitos" placeholder="(os autores)" value="' + esc(r.titularDireitos || '') + '"></label>' +
    '<label>Data do envio à FBN<input type="date" data-r="depositoData" value="' + esc(r.depositoData || '') + '"></label>' +
    '<label>Número do recibo da FBN<input data-r="depositoRecibo" value="' + esc(r.depositoRecibo || '') + '"></label></div>' +
    (r.depositoData ? '<p>Depósito enviado em ' + esc(new Date(r.depositoData + 'T12:00:00').toLocaleDateString('pt-BR')) + (r.depositoRecibo ? ', recibo ' + esc(r.depositoRecibo) : ', aguardando o recibo') + '.</p>' : (depo.length ? '<ul>' + depo.map(function (z) { return '<li class="' + z[0] + '">' + esc(z[1]) + '</li>'; }).join('') + '</ul>' : '<p>Metadados prontos para o depósito.</p>')) +
    '<button class="b" data-d="fbn">Ficha para o depósito legal (FBN)</button>' +
    '<h4>Preservação e DOI gratuito</h4><p><small>O Zenodo, repositório do CERN, guarda o arquivo a longo prazo e atribui um DOI sem custo. Gere os metadados abaixo, crie uma conta em zenodo.org, faça um novo depósito com o PDF do livro, preencha os campos com os dados do arquivo e publique. Depois, informe aqui o DOI recebido: ele passa a valer nas citações, no ONIX e nas marcações de indexação.' + (LIC_ZENODO[d.o.licenca] ? '' : ' <b>Atenção:</b> a obra está com "todos os direitos reservados"; o Zenodo só publica em acesso aberto com uma licença. Sem licença, o depósito fica com acesso restrito (o DOI é atribuído do mesmo jeito, mas o arquivo só é liberado a pedido).') + '</small></p>' +
    '<button class="b" data-d="zen">Metadados para o Zenodo (JSON)</button><a class="b" style="display:inline-block;text-decoration:none" target="_blank" rel="noopener" href="https://web.archive.org/save/' + esc(d.url) + '">Arquivar o leitor no Internet Archive</a>' +
    '<h4>Conferência para o registro</h4>' + (conf.length ? '<ul>' + conf.map(function (z) { return '<li class="' + z[0] + '">' + esc(z[1]) + '</li>'; }).join('') + '</ul>' : '<p>Tudo pronto para ISBN, ONIX e DOI.</p>') +
    '<h4>Como citar</h4><p><small>Sempre com todos os autores, como manda a política da Editora (ABNT NBR 6023:2018 admite listar todos).</small></p>' +
    '<div class="cit"><b>ABNT, livro impresso</b><br><span data-t="abnt">' + abnt(d, false) + '</span></div>' +
    '<div class="cit"><b>ABNT, livro digital</b><br><span data-t="abnt2">' + abnt(d, true) + '</span></div>' +
    '<div class="cit"><b>APA, 7ª edição</b><br><span data-t="apa">' + apa(d) + '</span></div>' +
    '<div class="cit"><b>Chicago, 17ª edição (autor-data)</b><br><span data-t="chi">' + chicago(d) + '</span></div>' +
    '<button class="b" data-d="cit">Copiar as citações</button>' +
    '<h4>Arquivos</h4>' +
    '<button class="b" data-d="ris">RIS (Zotero, Mendeley, EndNote)</button><button class="b" data-d="bib">BibTeX</button><button class="b" data-d="csl">CSL-JSON</button>' +
    '<button class="b" data-d="onix">ONIX 3.0 (livrarias e distribuidoras)</button><button class="b" data-d="cr">Depósito de DOI na Crossref (XML 5.3.1)</button><button class="b" data-d="idx">Marcações para o Google Acadêmico e schema.org</button>' +
    '<p><small>ONIX: um produto por ISBN, com os demais formatos ligados como "outra forma do mesmo livro". Crossref: o livro e ' + d.caps.length + ' capítulos, cada um com seu DOI; o depósito é enviado no painel da Crossref pelo membro (o ICET, conforme o ACT 051/2026). As marcações de indexação vão no cabeçalho do leitor online da obra.</small></p>';
  corpo.querySelectorAll('[data-c]').forEach(function (e) { e.addEventListener('change', function () { var k = e.getAttribute('data-c'); c[k] = e.value.trim(); gravarCfg(c); render(); }); });
  var nome = d.slug;
  var pega = function (obj, cam) { var k = cam.split('.'); return k.length > 1 ? (obj[k[0]] = obj[k[0]] || {}) : obj; };
  corpo.querySelectorAll('[data-r]').forEach(function (e) { e.addEventListener('change', function () { var cam = e.getAttribute('data-r'), alvo = pega(r, cam); alvo[cam.split('.').pop()] = e.value.trim(); gravarRegistro(r); render(); }); });
  corpo.querySelectorAll('[data-v]').forEach(function (e) { e.addEventListener('change', function () { var p = e.getAttribute('data-v').split('.'); r.versoes[+p[0]][p[1]] = e.value.trim(); gravarRegistro(r); }); });
  corpo.querySelectorAll('[data-vx]').forEach(function (e) { e.addEventListener('click', function () { r.versoes.splice(+e.getAttribute('data-vx'), 1); gravarRegistro(r); render(); }); });
  corpo.querySelector('[data-d="vmais"]').addEventListener('click', function () { (r.versoes = r.versoes || []).push({ versao: '', data: new Date().toISOString().slice(0, 10), descricao: '' }); gravarRegistro(r); render(); });
  corpo.querySelector('[data-d="cmp"]').addEventListener('change', async function () {
    var f = this.files[0], info = corpo.querySelector('#md-cmp'); this.value = ''; if (!f) return;
    var atual = I().estado && I().estado.epub;
    if (!atual) { info.innerHTML = '<span class="alta">Gere a edição atual no motor antes de comparar.</span>'; return; }
    if (!window.COMPARAR_ICET || !window.JSZip) { info.innerHTML = '<span class="alta">Módulo de comparação não carregado; recarregue a página.</span>'; return; }
    info.textContent = 'Comparando…';
    try {
      var res = await window.COMPARAR_ICET.comparar(f, atual, { titulo: d.titulo, anterior: f.name });
      baixar(res.html, nome + '-comparacao-de-versoes.html', 'text/html');
      info.innerHTML = '<b>' + esc(res.resumo) + '.</b> ' + (res.errata.length ? res.errata.length + ' trecho(s) no rascunho da errata. ' : '') + 'O relatório foi baixado. <button class="b" type="button" data-d="cmpusar">Usar este resumo na última versão</button>';
      info.querySelector('[data-d="cmpusar"]').addEventListener('click', function () {
        r.versoes = r.versoes || [];
        if (!r.versoes.length) r.versoes.push({ versao: '', data: new Date().toISOString().slice(0, 10), descricao: '' });
        r.versoes[r.versoes.length - 1].descricao = res.resumo; gravarRegistro(r); render();
      });
    } catch (e) { info.innerHTML = '<span class="alta">Não foi possível comparar: ' + esc(e.message) + '</span>'; }
  });
  corpo.querySelector('[data-d="zen"]').addEventListener('click', function () { baixar(zenodo(d, c, r), nome + '-zenodo.json', 'application/json'); });
  corpo.querySelector('[data-d="fbn"]').addEventListener('click', function () { baixar(fichaDeposito(d, c, r), nome + '-deposito-legal-fbn.html', 'text/html'); });
  corpo.querySelector('[data-d="cit"]').addEventListener('click', function () { var t = ['abnt', 'abnt2', 'apa', 'chi'].map(function (k) { return plano(corpo.querySelector('[data-t="' + k + '"]').innerHTML); }).join('\n\n'); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).catch(function () { baixar(t, nome + '-citacoes.txt'); }); });
  corpo.querySelector('[data-d="ris"]').addEventListener('click', function () { baixar(ris(d), nome + '.ris', 'application/x-research-info-systems'); });
  corpo.querySelector('[data-d="bib"]').addEventListener('click', function () { baixar(bib(d), nome + '.bib', 'application/x-bibtex'); });
  corpo.querySelector('[data-d="csl"]').addEventListener('click', function () { baixar(csl(d), nome + '.csl.json', 'application/json'); });
  corpo.querySelector('[data-d="onix"]').addEventListener('click', function () { var t = onix(d, c); if (conf.some(function (z) { return z[0] === 'alta'; })) t = t.replace('\n<ONIXMessage', '\n<!-- RASCUNHO: há pendências na conferência para o registro. -->\n<ONIXMessage'); baixar(t, nome + '-onix-3.0.xml', 'application/xml'); });
  corpo.querySelector('[data-d="cr"]').addEventListener('click', function () { var t = crossref(d, c); if (!d.doi || conf.some(function (z) { return z[0] === 'alta'; })) t = t.replace('\n<doi_batch', '\n<!-- RASCUNHO: há pendências na conferência para o registro. -->\n<doi_batch'); baixar(t, nome + '-crossref-5.3.1.xml', 'application/xml'); });
  corpo.querySelector('[data-d="idx"]').addEventListener('click', function () { baixar(indexacao(d), nome + '-indexacao.html', 'text/html'); });
}
window.METADADOS_ICET = { abrir: abrir, dados: dados, abnt: abnt, apa: apa, chicago: chicago, ris: ris, bib: bib, csl: csl, onix: onix, crossref: crossref, indexacao: indexacao, conferir: conferir, isbn13: isbn13 };
})();
