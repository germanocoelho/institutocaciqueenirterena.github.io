/* Difusão internacional da obra (motor editorial da Editora Cacique Enir Terena).
   Mapeia os destinos acadêmicos que mais pesam para um livro científico em acesso aberto, em todo o mundo,
   organizados em fases (uma fase prepara a seguinte), e acompanha o envio de cada edição: português, inglês,
   espanhol e francês. Para cada destino e cada idioma, confere os requisitos com os dados da obra, monta o
   pacote de envio (carta de apresentação no idioma do destino, ONIX 3.0, MARC 21, DataCite 4.6, metadados do
   Zenodo, RIS e CSL-JSON) e guarda a situação do envio dentro da própria obra (vai junto no projeto e no Acervo).
   Requisitos e custos conferidos nas páginas oficiais em dezembro de 2026; cada destino traz a fonte para
   nova conferência antes do envio. Metadados DataCite na versão 4.6, a primeira com as relações de tradução. */
(function () {
'use strict';
if (window.DIFUSAO_ICET) return;
function I() { return window.EBOOK_ICET && window.EBOOK_ICET._interno; }
function M() { return window.METADADOS_ICET; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function x(s) { return String(s == null ? '' : s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
function mdCfg() { try { return JSON.parse(localStorage.getItem('icet_metadados_cfg') || '{}'); } catch (e) { return {}; } }
function clone(o) { return JSON.parse(JSON.stringify(o || {})); }
function hoje() { return new Date().toISOString().slice(0, 10); }
function dataBr(s) { return s ? new Date(s + 'T12:00:00').toLocaleDateString('pt-BR') : ''; }

/* ───────── idiomas das edições ───────── */
var LINGUAS = {
  pt: { nome: 'Português', iso3: 'por', iso1: 'pt', bcp: 'pt-BR' },
  en: { nome: 'Inglês', iso3: 'eng', iso1: 'en', bcp: 'en-US' },
  es: { nome: 'Espanhol', iso3: 'spa', iso1: 'es', bcp: 'es-419' },
  fr: { nome: 'Francês', iso3: 'fre', iso1: 'fr', bcp: 'fr-FR' }
};
var ORDEM = ['pt', 'en', 'es', 'fr'];
var SITUACOES = [['publicada', 'Publicada'], ['criacao', 'Em criação'], ['nao', 'Não prevista']];
var ENVIO = [['', 'A fazer'], ['preparado', 'Pacote pronto'], ['enviado', 'Enviado'], ['avaliacao', 'Em avaliação'], ['aceito', 'Aceito'], ['publicado', 'Publicado ou indexado'], ['recusado', 'Recusado'], ['na', 'Não se aplica']];
var LIC_NOME = { 'cc-by': 'CC BY 4.0', 'cc-by-sa': 'CC BY-SA 4.0', 'cc-by-nc': 'CC BY-NC 4.0', 'cc-by-nc-sa': 'CC BY-NC-SA 4.0', 'cc-by-nc-nd': 'CC BY-NC-ND 4.0' };
var LIC_URL = { 'cc-by': 'https://creativecommons.org/licenses/by/4.0/', 'cc-by-sa': 'https://creativecommons.org/licenses/by-sa/4.0/', 'cc-by-nc': 'https://creativecommons.org/licenses/by-nc/4.0/', 'cc-by-nc-sa': 'https://creativecommons.org/licenses/by-nc-sa/4.0/', 'cc-by-nc-nd': 'https://creativecommons.org/licenses/by-nc-nd/4.0/' };
var LIC_ZENODO = { 'cc-by': 'cc-by-4.0', 'cc-by-sa': 'cc-by-sa-4.0', 'cc-by-nc': 'cc-by-nc-4.0', 'cc-by-nc-sa': 'cc-by-nc-sa-4.0', 'cc-by-nc-nd': 'cc-by-nc-nd-4.0' };

/* ───────── destinos ─────────
   idiomas: '*' (qualquer edição) ou lista. req: requisitos conferidos por edição (ver REQ).
   marco: destino que se cumpre sozinho quando os requisitos são atendidos (fundamentos).
   auto: chega sem envio, por colheita automática; o motor só lembra de conferir. */
var FASES = [
  ['f1', 'Fase 1. Fundamentos', 'Sem estes itens, os diretórios e repositórios seletivos recusam o livro. Resolva antes de qualquer envio.'],
  ['f2', 'Fase 2. Identificador permanente e preservação', 'O DOI e a cópia de preservação alimentam quase todos os índices automáticos. Cada edição (idioma) recebe o seu.'],
  ['f3', 'Fase 3. Livros científicos em acesso aberto, alcance mundial', 'Os dois serviços de referência para livros acadêmicos abertos e a vitrine do Google.'],
  ['f4', 'Fase 4. Bibliotecas e catálogos', 'Leva o livro aos catálogos das bibliotecas universitárias.'],
  ['f5', 'Fase 5. Indexação automática (sem envio)', 'Estes serviços colhem os metadados sozinhos a partir do DOI e do repositório. Basta conferir depois de algumas semanas.'],
  ['f6', 'Fase 6. Circuitos regionais e por idioma', 'Onde cada edição tem mais leitores: Brasil e América Latina, mundo hispânico, mundo francófono.'],
  ['f7', 'Fase 7. Coleção e indexadores de séries (médio prazo)', 'Alguns índices só aceitam publicações seriadas. A Coleção Saberes Originários reúne os livros da Editora sob um título único, com ISSN, e abre esses destinos. Cada passo depende do anterior.'],
  ['f8', 'Fase 8. Divulgação a organismos do tema', 'Não são índices: são instituições que trabalham com povos indígenas e propriedade intelectual. O envio é uma carta de apresentação; confirme o canal de contato antes.']
];
var DEST = [
  { id: 'isbn', fase: 'f1', nome: 'ISBN de cada edição', marco: true, idiomas: '*', req: ['isbn'], custo: 'Pago por ISBN, na tabela da CBL.', carta: '',
    porque: 'Cada idioma e cada formato (EPUB, PDF, impresso) é um produto diferente e precisa do seu ISBN. A CAPES só considera livro a produção com ISBN.',
    como: 'Cadastro da editora como pessoa jurídica no site da Agência Brasileira do ISBN, mantida pela Câmara Brasileira do Livro desde 2020; a confirmação do cadastro sai em um dia útil.',
    url: 'https://www.cblservicos.org.br/isbn/', fonte: 'https://www.cblservicos.org.br/isbn/manual/manual-ISBN.pdf' },
  { id: 'licenca', fase: 'f1', nome: 'Licença aberta (Creative Commons)', marco: true, idiomas: '*', req: ['licenca'], custo: 'Sem custo.', carta: '',
    porque: 'O DOAB e o OAPEN só aceitam livros com licença aberta, e o Zenodo só publica em acesso aberto com uma licença. Hoje a escolha está na aba da obra.',
    como: 'Escolha a licença na aba da obra com a concordância escrita dos autores (a decisão é deles e da Editora). CC BY é a mais aceita pelos financiadores; CC BY-NC-ND é a mais restritiva entre as abertas.',
    url: 'https://creativecommons.org/licenses/?lang=pt-BR', fonte: 'https://doabooks.org/en/publishers/join-doab' },
  { id: 'politicas', fase: 'f1', nome: 'Política editorial pública e registro da avaliação', marco: true, idiomas: '*', req: ['pares', 'politicas'], custo: 'Sem custo.', carta: '',
    porque: 'O DOAB exige avaliação por pares independente e externa antes da publicação e confere no site da editora as políticas de avaliação e de licença; o OAPEN pede a descrição do processo de avaliação, que fica pública no site dele.',
    como: 'Registre a avaliação em "Metadados e registros" (modalidade, decisão e data) e publique no site da Editora uma página com o processo de avaliação por pares, o Conselho Editorial e a política de licenças. Informe o endereço dessa página nos ajustes abaixo.',
    url: '', fonte: 'https://doabooks.org/en/null/certification-service' },
  { id: 'orcid', fase: 'f1', nome: 'ORCID dos autores', marco: true, idiomas: '*', req: ['orcid'], custo: 'Sem custo.', carta: '',
    porque: 'O ORCID liga o livro ao currículo de cada autor nos índices (OpenAlex, Crossref, DataCite) e evita confusão de nomes.',
    como: 'Cada autor cria o seu identificador em orcid.org e o informa à Editora; o número entra em "Metadados e registros" (Nome completo = 0000-0000-0000-0000).',
    url: 'https://orcid.org/register', fonte: 'https://orcid.org/' },
  { id: 'fbn', fase: 'f1', nome: 'Depósito legal na Biblioteca Nacional', idiomas: '*', req: ['isbn', 'publicada'], custo: 'Sem custo (envio por correio).', carta: '',
    porque: 'Obrigatório para toda publicação feita no Brasil, em até 30 dias da publicação, inclusive as edições em outros idiomas.',
    como: 'Use a ficha e a conferência de "Metadados e registros" (IN FBN 001/2026: PDF/A-2 ou PDF/A-3 em CD ou DVD).',
    url: 'https://www.gov.br/bn/pt-br', fonte: 'https://www.gov.br/bn/pt-br' },

  { id: 'zenodo', fase: 'f2', nome: 'Zenodo (CERN): DOI gratuito e preservação', idiomas: '*', req: ['publicada', 'url'], recomenda: ['licenca', 'isbn'], custo: 'Sem custo.', carta: '',
    porque: 'Atribui DOI da DataCite sem custo, guarda o arquivo a longo prazo e é o repositório do OpenAIRE; a partir dele o livro chega ao OpenAlex, ao BASE e a outros índices.',
    como: 'Crie a comunidade "Editora Cacique Enir Terena" no Zenodo e faça um depósito por idioma, com o PDF e o EPUB da edição. O pacote traz os metadados de cada edição e a ligação de cada tradução com a original (relação "é tradução de", do padrão DataCite 4.6). Depois, informe o DOI recebido na tabela de edições.',
    url: 'https://zenodo.org/uploads/new', fonte: 'https://developers.zenodo.org/' },
  { id: 'crossref', fase: 'f2', nome: 'Crossref: DOI com prefixo próprio (opcional)', idiomas: '*', req: ['isbn', 'publicada'], custo: 'US$ 200 por ano para quem tem receita ou despesa editorial de até US$ 1.000 por ano, mais a taxa de cada registro (livro e capítulo). A Crossref anunciou redução das taxas de registro a partir de janeiro de 2027.', carta: 'en',
    porque: 'Dá DOI próprio à Editora (livro e capítulos) e aparece nas ferramentas de citação. É alternativa ao DOI do Zenodo, não um passo a mais: uma edição tem um só DOI.',
    como: 'O ICET se torna membro da Crossref (conforme o ACT 051/2026) e envia o XML gerado em "Metadados e registros".',
    url: 'https://www.crossref.org/membership/', fonte: 'https://www.crossref.org/fees/' },
  { id: 'ia', fase: 'f2', nome: 'Internet Archive (cópia do leitor online)', idiomas: '*', req: ['publicada', 'url'], custo: 'Sem custo.', carta: '',
    porque: 'Guarda uma cópia pública datada da página da obra; serve de prova de publicação e de anterioridade.',
    como: 'Abra o link de arquivamento de cada edição e confirme a captura.',
    url: 'https://web.archive.org/save/', fonte: 'https://web.archive.org/' },

  { id: 'doab', fase: 'f3', nome: 'DOAB, Directory of Open Access Books', idiomas: '*', req: ['licenca', 'pares', 'politicas', 'publicada', 'url'], recomenda: ['isbn', 'doi'], custo: 'Sem custo.', carta: 'en',
    porque: 'É o diretório mundial de livros acadêmicos abertos com avaliação por pares, em qualquer idioma. Bibliotecas e serviços de descoberta usam os dados dele.',
    como: 'A Editora preenche uma vez o formulário de candidatura (com as políticas de avaliação e de licença). Aprovada, recebe acesso ao painel do DOAB e cadastra cada edição. A certificação de avaliação por pares (PRISM) pode ser pedida no mesmo painel.',
    url: 'https://doabooks.org/en/publishers/join-doab', fonte: 'https://doabooks.org/en/publishers/join-doab' },
  { id: 'oapen', fase: 'f3', nome: 'OAPEN Library (texto integral)', idiomas: '*', req: ['licenca', 'pares', 'politicas', 'publicada'], recomenda: ['isbn', 'doi'], custo: '€ 10 por livro publicado no ano corrente (taxa única); € 2 por ano para livros de anos anteriores; mínimo anual de € 175. Sem taxa se a Editora estiver ligada a uma instituição que apoia o OAPEN.', carta: 'en',
    porque: 'Hospeda o texto integral de livros acadêmicos abertos, com preservação e estatísticas de uso; é a biblioteca de referência na Europa.',
    como: 'Formulário de adesão da editora, com a descrição do processo de avaliação por pares. Depois, envio de cada edição (arquivo e metadados).',
    url: 'https://oapen.org/join/2501042-join-publishers', fonte: 'https://oapen.org/join/2501042-join-publishers' },
  { id: 'gbooks', fase: 'f3', nome: 'Google Livros (Programa de Parceiros)', idiomas: '*', req: ['publicada'], recomenda: ['isbn'], custo: 'Sem custo.', carta: '',
    porque: 'Torna o texto pesquisável no Google Livros e no Google; aceita livros em qualquer idioma, com ou sem ISBN.',
    como: 'Conta da Editora na Central de Parceiros do Google Play Livros; cadastro de cada edição com o PDF ou EPUB e a porcentagem de páginas visíveis.',
    url: 'https://play.google.com/books/publish/', fonte: 'https://support.google.com/books/partner/answer/18625' },

  { id: 'worldcat', fase: 'f4', nome: 'WorldCat (OCLC), catálogo mundial de bibliotecas', idiomas: '*', req: ['publicada', 'doi'], custo: 'Sem custo (Digital Collection Gateway).', carta: 'en',
    porque: 'É o maior catálogo coletivo de bibliotecas do mundo; o registro faz o livro aparecer nas buscas das bibliotecas universitárias.',
    como: 'O Digital Collection Gateway colhe, por OAI-PMH, os metadados de coleções digitais abertas. A coleção da Editora no Zenodo tem OAI-PMH; confirme com o suporte da OCLC se ela pode ser usada como fonte. O pacote traz o registro MARC 21 de cada edição.',
    url: 'https://www.oclc.org/en/digital-gateway.html', fonte: 'https://www.oclc.org/en/digital-gateway.html' },
  { id: 'bibliotecas', fase: 'f4', nome: 'Bibliotecas universitárias parceiras', idiomas: '*', req: ['isbn', 'publicada'], custo: 'Sem custo.', carta: '*',
    porque: 'Bibliotecas da UFMS, do IFMS e de outras instituições ligadas aos autores catalogam o livro e o ligam ao repositório institucional.',
    como: 'Envie a carta e o registro MARC 21 às bibliotecas; cada uma decide pela catalogação e pelo depósito no repositório, conforme a sua política.',
    url: '', fonte: '' },

  { id: 'scholar', fase: 'f5', auto: true, nome: 'Google Acadêmico', idiomas: '*', req: ['publicada', 'url'], custo: 'Sem custo.', carta: '',
    porque: 'Indexa a página do livro a partir das marcações de citação (já presentes no leitor online da Editora).',
    como: 'Confira se o livro aparece buscando o título entre aspas. Se não aparecer depois de algumas semanas, confira as diretrizes de inclusão.',
    url: 'https://scholar.google.com/intl/pt-BR/scholar/inclusion.html', fonte: 'https://scholar.google.com/intl/pt-BR/scholar/inclusion.html' },
  { id: 'openalex', fase: 'f5', auto: true, nome: 'OpenAlex e OpenAIRE', idiomas: '*', req: ['publicada', 'doi'], custo: 'Sem custo.', carta: '',
    porque: 'Bases abertas usadas em avaliações de pesquisa e em painéis de produção científica; recebem os registros do DOI e do Zenodo.',
    como: 'Busque o DOI em openalex.org e em explore.openaire.eu algumas semanas depois do depósito.',
    url: 'https://openalex.org/', fonte: 'https://openalex.org/' },
  { id: 'base', fase: 'f5', auto: true, nome: 'BASE (Bielefeld) e outros buscadores acadêmicos', idiomas: '*', req: ['publicada', 'doi'], custo: 'Sem custo.', carta: '',
    porque: 'Buscadores de documentos acadêmicos abertos que colhem repositórios como o Zenodo.',
    como: 'Busque o título no BASE algumas semanas depois do depósito no Zenodo.',
    url: 'https://www.base-search.net/', fonte: 'https://www.base-search.net/' },

  { id: 'scielo', fase: 'f6', nome: 'SciELO Livros', idiomas: ['pt', 'es'], req: ['isbn', 'pares', 'publicada', 'capa'], recomenda: ['doi'], custo: 'A indexação é paga; o valor e a forma de pagamento são acertados com o SciELO Livros.', carta: 'pt',
    porque: 'Coleção de livros acadêmicos do Programa SciELO, referência no Brasil e na América Latina.',
    como: 'Pedido de avaliação com carta da editora, PDF final do livro, capa em alta resolução (mínimo de 2.000 pixels) e os pareceres. O Comitê Consultivo avalia a editora e o livro; aprovado, o ingresso se formaliza com o termo de adesão à Rede SciELO.',
    url: 'https://books.scielo.org/', fonte: 'https://documentacao.scielo.org/books/avaliacao-e-indexacao' },
  { id: 'lattes', fase: 'f6', nome: 'Currículo Lattes de cada autor', idiomas: '*', req: ['isbn', 'publicada'], custo: 'Sem custo.', carta: '',
    porque: 'É onde a CAPES e os programas de pós-graduação colhem a produção. Cada edição com ISBN próprio entra como livro publicado.',
    como: 'Cada autor registra o livro (e as traduções, com o ISBN de cada uma) em Produção bibliográfica > Livros publicados, com DOI quando houver.',
    url: 'https://lattes.cnpq.br/', fonte: 'https://www.gov.br/capes/pt-br/centrais-de-conteudo/diretrizes-para-a-qualificacao-de-livros-pdf' },
  { id: 'dialnet', fase: 'f6', nome: 'Dialnet (Espanha e mundo hispânico)', idiomas: ['es', 'pt'], req: ['isbn', 'publicada'], custo: 'Sem custo para a editora.', carta: 'es',
    porque: 'Portal de literatura científica hispânica e portuguesa, com cerca de 700 mil livros registrados; muito usado nas universidades de língua espanhola.',
    como: 'Os livros entram no Dialnet pelas instituições colaboradoras, que os cadastram a partir do ISBN. Escreva à Fundación Dialnet e a uma biblioteca colaboradora pedindo a inclusão.',
    url: 'https://soporte.dialnet.unirioja.es/', fonte: 'https://fundaciondialnet.unirioja.es/' },
  { id: 'clacso', fase: 'f6', nome: 'Biblioteca Virtual da CLACSO', idiomas: ['es', 'pt'], req: ['publicada', 'licenca', 'membro'], custo: 'Depende da filiação como centro membro.', carta: 'es',
    porque: 'Repositório de ciências sociais da América Latina e do Caribe, com mais de 200 mil textos completos; é onde se lê sobre povos indígenas na região.',
    como: 'O repositório reúne a produção dos centros membros da CLACSO. O caminho é a filiação do ICET como centro membro, ou a parceria com um centro já filiado que deposite a obra.',
    url: 'https://biblioteca-repositorio.clacso.edu.ar/', fonte: 'https://www.clacso.org/' },
  { id: 'hal', fase: 'f6', nome: 'HAL (arquivo aberto francês)', idiomas: ['fr'], req: ['publicada', 'licenca'], custo: 'Sem custo.', carta: '',
    porque: 'Principal arquivo aberto da pesquisa francesa; aceita depósito de livros inteiros (ouvrages) e é muito consultado fora da França.',
    como: 'Um autor com conta no HAL deposita a edição em francês como "Ouvrage", com o acordo dos demais autores e da Editora. Confirme as condições de depósito para autores sem vínculo com instituição francesa.',
    url: 'https://hal.science/', fonte: 'https://hal.science/' },
  { id: 'openedition', fase: 'f6', nome: 'OpenEdition Books (ciências humanas, francófono)', idiomas: ['fr', 'en', 'es', 'pt'], req: ['pares', 'politicas', 'publicada'], custo: 'Candidatura sem custo; as condições de adesão são enviadas pela OpenEdition.', carta: 'fr',
    porque: 'Plataforma europeia de livros de ciências humanas e sociais; a entrada é seletiva, decidida pelo Conselho Científico da OpenEdition.',
    como: 'Candidatura da Coleção Saberes Originários pelo link "Candidater à OpenEdition Books", quando ela tiver mais de um volume publicado.',
    url: 'https://www.openedition.org/', fonte: 'https://books.openedition.org/' },

  { id: 'colecao', fase: 'f7', nome: 'Coleção: título e volume impressos em cada livro', marco: true, idiomas: '*', req: ['colecao'], custo: 'Sem custo.', carta: '',
    porque: 'O ISSN identifica o título da coleção. Para o pedido ser aceito, esse título precisa aparecer de forma explícita em cada volume, sempre igual.',
    como: 'Preencha, em "Dados da obra", os campos Série / coleção, Volume na coleção e Coordenação da coleção. O motor imprime a menção na falsa folha de rosto, nos créditos e na ficha catalográfica, e grava a coleção no EPUB, no ONIX e no MARC. O título da coleção não é traduzido: fica igual nas edições em português, inglês, espanhol e francês, para que um só ISSN valha para todas.',
    url: 'https://institutocaciqueenirterena.com.br/editora/colecao/saberes-originarios/', fonte: 'https://portal.issn.org/faq1' },
  { id: 'issn', fase: 'f7', nome: 'ISSN da coleção (Centro Brasileiro do ISSN, Ibict)', idiomas: ['pt'], req: ['colecao', 'publicada', 'url'], custo: 'Sem custo.', carta: 'pt',
    porque: 'Sem ISSN a coleção não pode ser sugerida ao Scopus nem entra nos diretórios de publicações seriadas. Cada volume continua com o seu ISBN; o ISSN é da coleção.',
    como: 'Pedido gratuito ao Centro Brasileiro do ISSN, pelo serviço de solicitação do site do Centro. Informe o título Coleção Saberes Originários, a Editora, a coordenação, o endereço da página da coleção e os volumes publicados. Peça o ISSN da versão online (cada suporte tem o seu). Pergunte ao Centro se a coleção já recebe o número com um volume publicado ou só a partir do segundo. Quando o número chegar, preencha "ISSN da coleção" em cada obra e gere de novo os livros.',
    url: 'https://cbissn.ibict.br/', fonte: 'https://www.gov.br/pt-br/servicos/centro-brasileiro-do-issn' },
  { id: 'road', fase: 'f7', nome: 'ROAD (diretório de publicações seriadas em acesso aberto, Rede ISSN)', idiomas: ['pt'], req: ['serie', 'licenca'], custo: 'Sem custo.', carta: '',
    porque: 'Diretório da Rede ISSN para publicações seriadas acadêmicas em acesso aberto, que inclui séries monográficas. O Scopus usa o ROAD para marcar títulos de acesso aberto.',
    como: 'Só vale se a coleção sair com licença aberta. Com o ISSN atribuído, confira no portal do ISSN se o registro da coleção aparece no ROAD; se não aparecer, peça a inclusão ao Centro Brasileiro do ISSN.',
    url: 'https://road.issn.org/', fonte: 'https://road.issn.org/' },
  { id: 'scopus', fase: 'f7', nome: 'Scopus (Elsevier): sugestão da coleção', idiomas: ['pt'], req: ['serie', 'pares', 'politicas'], custo: 'Sem custo de avaliação.', carta: 'en',
    porque: 'Indexador de citações usado em rankings. Só títulos seriados podem ser sugeridos para avaliação: revistas, séries de livros e séries de eventos. Uma série de livros é aceita como tal quando tem título de série, ISSN e um ISBN em cada volume.',
    como: 'Depois do ISSN. Critérios mínimos: avaliação por pares, título e resumo em inglês em cada volume, publicação regular, referências em alfabeto latino e declaração pública de ética e de boas práticas editoriais. Os guias de indexação pedem pelo menos dois anos de publicação. A sugestão é feita pela Editora ou pela coordenação da coleção, no formulário de sugestão de títulos, com a página da coleção em inglês. Prepare antes: política editorial e declaração de ética publicadas no site, conselho com membros de fora do Instituto e pelo menos três volumes.',
    url: 'https://www.elsevier.com/products/scopus/content/content-policy-and-selection', fonte: 'https://www.elsevier.com/products/scopus/content/content-policy-and-selection' },

  { id: 'ompi', fase: 'f8', nome: 'OMPI: Divisão de Conhecimentos Tradicionais', idiomas: ['en', 'es', 'fr'], req: ['publicada', 'url'], custo: 'Sem custo.', carta: '*',
    porque: 'O livro trata de propriedade intelectual coletiva, indicação geográfica e protocolos comunitários, temas do Comitê Intergovernamental da OMPI.',
    como: 'Carta de apresentação com o link de acesso aberto. Confirme o canal de contato na página da divisão.',
    url: 'https://www.wipo.int/tk/en/', fonte: 'https://www.wipo.int/tk/en/' },
  { id: 'onu', fase: 'f8', nome: 'ONU: Fórum Permanente sobre Questões Indígenas', idiomas: ['en', 'es', 'fr'], req: ['publicada', 'url'], custo: 'Sem custo.', carta: '*',
    porque: 'Espaço das Nações Unidas dedicado aos povos indígenas; a obra dialoga com a Declaração da ONU sobre os Direitos dos Povos Indígenas.',
    como: 'Carta de apresentação com o link de acesso aberto. Confirme o canal de contato na página do Fórum.',
    url: 'https://social.desa.un.org/issues/indigenous-peoples', fonte: 'https://social.desa.un.org/issues/indigenous-peoples' },
  { id: 'filac', fase: 'f8', nome: 'FILAC (Fundo para o Desenvolvimento dos Povos Indígenas da América Latina e do Caribe)', idiomas: ['es', 'pt'], req: ['publicada', 'url'], custo: 'Sem custo.', carta: '*',
    porque: 'Organismo internacional dos povos indígenas da região, com biblioteca e rede de universidades indígenas.',
    como: 'Carta de apresentação com o link de acesso aberto. Confirme o canal de contato no site.',
    url: 'https://www.filac.org/', fonte: 'https://www.filac.org/' },
  { id: 'iwgia', fase: 'f8', nome: 'IWGIA (International Work Group for Indigenous Affairs)', idiomas: ['en', 'es'], req: ['publicada', 'url'], custo: 'Sem custo.', carta: '*',
    porque: 'Organização internacional de documentação e defesa dos direitos indígenas, editora do anuário "The Indigenous World".',
    como: 'Carta de apresentação com o link de acesso aberto. Confirme o canal de contato no site.',
    url: 'https://www.iwgia.org/', fonte: 'https://www.iwgia.org/' }
];

/* nome do destino nas cartas e tipo de pedido: inclusão (índice ou repositório), catalogação (bibliotecas) ou divulgação (organismos) */
var NA_CARTA = { doab: 'DOAB (Directory of Open Access Books)', oapen: 'OAPEN Library', worldcat: 'WorldCat', scielo: 'SciELO Livros', dialnet: 'Dialnet', clacso: 'Biblioteca Virtual de CLACSO', openedition: 'OpenEdition Books', scopus: 'Scopus' };
var MODO = { bibliotecas: 'catalogo', ompi: 'divulgacao', onu: 'divulgacao', filac: 'divulgacao', iwgia: 'divulgacao' };
DEST.forEach(function (d) { d.naCarta = NA_CARTA[d.id] || ''; d.modo = MODO[d.id] || 'inclusao'; });
/* verbo dos próximos passos e destinos já cumpridos pelos dados da edição */
var VERBO = { lattes: 'registrar', fbn: 'depositar', ia: 'arquivar', gbooks: 'cadastrar', zenodo: 'depositar', bibliotecas: 'enviar às bibliotecas' };
var FEITO = { zenodo: function (e) { return /^10\.5281\//.test(e.doi); }, crossref: function (e) { return /^10\.\d{4,9}\//.test(e.doi); } };
var OPCIONAL = { crossref: true };
['crossref'].forEach(function (id) { DEST.find(function (d) { return d.id === id; }).carta = ''; });

/* ───────── estado guardado na obra ───────── */
function dif() { var o = I().obra(); var d = clone(o.difusao); d.edicoes = d.edicoes || {}; d.envios = d.envios || {}; d.ajustes = d.ajustes || {}; return d; }
function gravar(d) { var it = I(), o = clone(it.obra()); o.difusao = d; it.setObra(o); }

/* dados de cada edição: a original vem do módulo de metadados; as traduções, da configuração de tradução do motor */
function edicoes(D) {
  var o = I().obra(), c = mdCfg(), base = M().dados(c), tr = o.traducoes || {}, r = {};
  ORDEM.forEach(function (b) {
    var g = D.edicoes[b] || {}, t = tr[b] || {}, orig = b === 'pt';
    var sit = g.situacao || (orig ? 'publicada' : (t.titulo ? 'publicada' : 'criacao'));
    var e = {
      b: b, lg: LINGUAS[b], situacao: sit, original: orig,
      titulo: orig ? base.titulo : String(g.titulo || t.titulo || '').trim(),
      sub: orig ? base.sub : String(g.subtitulo || t.subtitulo || '').trim(),
      isbn: orig ? (o.isbn || '') : String(g.isbn || t.isbn || '').trim(),
      isbnPdf: orig ? (o.isbnHtml || '') : String(g.isbnPdf || t.isbnHtml || '').trim(),
      doi: String(orig ? (g.doi || base.doi || '') : (g.doi || '')).replace(/^https?:\/\/(dx\.)?doi\.org\//, '').trim(),
      url: String(g.url || (orig ? base.url : base.url + b + '/')).trim(),
      resumo: String(orig ? (g.resumo || base.sinopse) : (g.resumo || '')).trim(),
      chaves: (orig ? base.chaves : String(g.chaves || '').split(/;|\n/).map(function (k) { return k.trim(); }).filter(Boolean)),
      variante: orig ? 'pt-BR' : (t.variante || LINGUAS[b].bcp),
      tradutor: t.tradutor || '', revisor: t.revisor || ''
    };
    r[b] = e;
  });
  return { base: base, ed: r, cfg: c };
}

/* ───────── requisitos ───────── */
var REQ = {
  isbn: { nome: 'ISBN válido', teste: function (e) { return M().isbn13(e.isbn) ? '' : (e.isbn ? 'ISBN inválido' : 'sem ISBN'); } },
  licenca: { nome: 'licença aberta', teste: function (e, X) { return LIC_NOME[X.base.o.licenca] ? '' : 'obra com todos os direitos reservados'; } },
  pares: { nome: 'avaliação por pares registrada', teste: function (e, X) { var a = (X.base.o.registro || {}).avaliacao || {}; return /^aprovada/.test(a.decisao || '') && /cego|aberta/.test(a.modalidade || '') ? '' : 'avaliação por pares não registrada'; } },
  politicas: { nome: 'política editorial no site', teste: function (e, X) { return X.D.ajustes.urlPoliticas ? '' : 'endereço da política editorial não informado'; } },
  orcid: { nome: 'ORCID', teste: function (e, X) { return /=\s*\S/.test(X.cfg.orcids || '') ? '' : 'nenhum ORCID informado'; } },
  publicada: { nome: 'edição publicada', teste: function (e) { return e.situacao === 'publicada' ? '' : (e.situacao === 'criacao' ? 'edição em criação' : 'edição não prevista'); } },
  url: { nome: 'endereço público', teste: function (e) { return /^https?:\/\//.test(e.url) ? '' : 'sem endereço público'; } },
  doi: { nome: 'DOI', teste: function (e) { return /^10\.\d{4,9}\/\S+$/.test(e.doi) ? '' : 'sem DOI'; } },
  capa: { nome: 'capa em alta resolução', teste: function (e, X) { return X.D.ajustes.capaAlta ? '' : 'capa com 2.000 pixels ou mais não confirmada'; } },
  membro: { nome: 'filiação à CLACSO', teste: function (e, X) { return X.D.ajustes.membroClacso ? '' : 'ICET ainda não é centro membro'; } },
  serie: { nome: 'coleção com ISSN', teste: function (e, X) { return (X.D.ajustes.issnSerie || String(X.base.o.serieIssn || '').trim()) ? '' : 'coleção ainda sem ISSN'; } },
  colecao: { nome: 'coleção e volume informados na obra', teste: function (e, X) { return String(X.base.o.serie || '').trim() && String(X.base.o.serieVolume || '').trim() ? '' : 'obra sem coleção ou sem número de volume'; } }
};
function aplica(dest, b) { return dest.idiomas === '*' || dest.idiomas.indexOf(b) >= 0; }
function avaliar(dest, e, X) {
  if (!aplica(dest, e.b)) return { tipo: 'na', faltas: [], avisos: [] };
  var faltas = dest.req.map(function (k) { return REQ[k].teste(e, X); }).filter(Boolean);
  var avisos = (dest.recomenda || []).map(function (k) { return REQ[k].teste(e, X); }).filter(Boolean);
  if (dest.marco) return { tipo: faltas.length ? 'falta' : 'ok', faltas: faltas, avisos: avisos };
  if (FEITO[dest.id] && FEITO[dest.id](e)) return { tipo: 'ok', faltas: [], avisos: [] };
  return { tipo: faltas.length ? 'falta' : (dest.auto ? 'auto' : 'pronto'), faltas: faltas, avisos: avisos };
}

/* ───────── metadados por edição ───────── */
function dadosEd(X, e) {
  var d = clone(X.base); d.o = X.base.o; d.ed = X.base.ed; d.traducoes = X.base.traducoes;
  if (!e.original) {
    d.titulo = e.titulo || d.titulo; d.sub = e.sub; d.sinopse = e.resumo || ''; d.chaves = e.chaves.length ? e.chaves : d.chaves;
    d.isbns = [{ tipo: 'EPUB', isbn: e.isbn, forma: 'ED', det: 'E101' }, { tipo: 'PDF', isbn: e.isbnPdf, forma: 'ED', det: 'E107' }].filter(function (z) { return z.isbn; });
  }
  d.doi = e.doi; d.url = e.url;
  return d;
}
function onixEd(X, e) {
  var t = M().onix(dadosEd(X, e), X.cfg);
  if (e.original) return t;
  var orig = X.ed.pt;
  t = t.split('<LanguageCode>por</LanguageCode>').join('<LanguageCode>' + e.lg.iso3 + '</LanguageCode>')
    .replace('<DefaultLanguageOfText>por</DefaultLanguageOfText>', '<DefaultLanguageOfText>' + e.lg.iso3 + '</DefaultLanguageOfText>')
    .split('<Text language="por">').join('<Text language="' + e.lg.iso3 + '">');
  /* a língua original entra como língua da qual a edição foi traduzida (LanguageRole 02) */
  t = t.split('      </Language>\n').join('      </Language>\n      <Language>\n        <LanguageRole>02</LanguageRole>\n        <LanguageCode>por</LanguageCode>\n      </Language>\n');
  if (e.tradutor) t = t.replace(/<\/Contributor>(?!\n\s*<Contributor>)/g, '</Contributor>\n      <Contributor>\n        <SequenceNumber>99</SequenceNumber>\n        <ContributorRole>B06</ContributorRole>\n        <PersonName>' + x(e.tradutor) + '</PersonName>\n      </Contributor>');
  if (M().isbn13(orig.isbn)) {
    /* obra original (WorkRelationCode 02, derivada de) identificada pelo ISBN da edição em português */
    var obraOrig = '      <RelatedWork>\n        <WorkRelationCode>02</WorkRelationCode>\n        <WorkIdentifier>\n          <WorkIDType>15</WorkIDType>\n          <IDValue>' + String(orig.isbn).replace(/[^0-9X]/gi, '') + '</IDValue>\n        </WorkIdentifier>\n      </RelatedWork>\n';
    t = t.split('  </Product>').map(function (pr) {
      if (pr.indexOf('<Product>') < 0) return pr;
      if (pr.indexOf('<RelatedMaterial>') >= 0) return pr.replace('<RelatedMaterial>\n', '<RelatedMaterial>\n' + obraOrig);
      return pr.replace('    </PublishingDetail>\n', '    </PublishingDetail>\n    <RelatedMaterial>\n' + obraOrig + '    </RelatedMaterial>\n');
    }).join('  </Product>');
  }
  return t;
}
function nomeInv(n) { var w = String(n).trim().split(/\s+/); if (w.length < 2) return n; var s = w.pop(); if (/^(J[UÚ]NIOR|FILHO|NETO|SOBRINHO)$/i.test(s) && w.length > 1) s = w.pop() + ' ' + s; return s + ', ' + w.join(' '); }
function marc(X, e) {
  var d = dadosEd(X, e), p = d.autores.length ? d.autores : d.org, cf = function (t, v) { return '    <controlfield tag="' + t + '">' + x(v) + '</controlfield>\n'; };
  var df = function (t, i1, i2, subs) { return '    <datafield tag="' + t + '" ind1="' + i1 + '" ind2="' + i2 + '">\n' + subs.filter(function (s) { return s[1]; }).map(function (s) { return '      <subfield code="' + s[0] + '">' + x(s[1]) + '</subfield>\n'; }).join('') + '    </datafield>\n'; };
  var ano = d.ano, ymd = hoje().replace(/-/g, '').slice(2);
  /* 008 de livro: data de entrada, data única, Brasil, item online (23 = o), não ficção, idioma, catalogação não oficial */
  var f008 = ymd + 's' + ano + '    ' + 'bl ' + '    ' + ' ' + 'o' + '    ' + ' ' + '000' + ' ' + '0' + ' ' + e.lg.iso3 + ' ' + 'd';
  var lic = X.base.o.licenca, r = '<?xml version="1.0" encoding="UTF-8"?>\n<collection xmlns="http://www.loc.gov/MARC21/slim">\n  <record>\n    <leader>00000nam a2200000 i 4500</leader>\n' + cf('006', 'm     o  d        ') + cf('007', 'cr |||||||||||') + cf('008', f008);
  d.isbns.forEach(function (z) { r += df('020', ' ', ' ', [['a', String(z.isbn).replace(/[^0-9X]/gi, '')], ['q', z.tipo]]); });
  if (e.doi) r += df('024', '7', ' ', [['a', e.doi], ['2', 'doi']]);
  r += df('040', ' ', ' ', [['a', 'BR'], ['b', 'por'], ['e', 'rda']]);
  r += df('041', e.original ? '0' : '1', ' ', [['a', e.lg.iso3]].concat(e.original ? [] : [['h', 'por']]));
  if (d.cdd) r += df('082', '0', '4', [['a', d.cdd], ['2', '23']]);
  if (p[0]) r += df('100', '1', ' ', [['a', nomeInv(p[0].nome) + ','], ['e', d.autores.length ? 'autor.' : 'organizador.']]);
  r += df('245', p[0] ? '1' : '0', '0', [['a', d.titulo + (d.sub ? ' :' : ' /')], ['b', d.sub ? d.sub + ' /' : ''], ['c', p.map(function (z) { return z.nome; }).join(', ') + '.']]);
  if (+d.edicao > 1) r += df('250', ' ', ' ', [['a', d.edicao + '. ed.']]);
  r += df('264', ' ', '1', [['a', d.cidade + ', ' + (d.uf || 'MS') + ' :'], ['b', d.ed.nome + ','], ['c', ano + '.']]);
  r += df('300', ' ', ' ', [['a', '1 recurso online' + (d.paginas ? ' (' + d.paginas + ' páginas)' : '') + '.']]);
  r += df('336', ' ', ' ', [['a', 'texto'], ['b', 'txt'], ['2', 'rdacontent']]) + df('337', ' ', ' ', [['a', 'computador'], ['b', 'c'], ['2', 'rdamedia']]) + df('338', ' ', ' ', [['a', 'recurso online'], ['b', 'cr'], ['2', 'rdacarrier']]);
  if (d.serie) r += df('490', '0', ' ', [['a', d.serie]].concat(d.serieIssn ? [['x', d.serieIssn]] : [], d.serieVolume ? [['v', 'v. ' + d.serieVolume]] : []));
  if (d.sinopse) r += df('520', '3', ' ', [['a', d.sinopse]]);
  if (LIC_NOME[lic]) { r += df('506', '0', ' ', [['a', 'Acesso aberto'], ['f', 'Unrestricted online access'], ['2', 'star']]); r += df('540', ' ', ' ', [['a', 'Creative Commons ' + LIC_NOME[lic]], ['u', LIC_URL[lic]]]); }
  r += df('546', ' ', ' ', [['a', { pt: 'Texto em português.', en: 'Texto em inglês.', es: 'Texto em espanhol.', fr: 'Texto em francês.' }[e.b]]]);
  d.chaves.forEach(function (k) { r += df('653', ' ', ' ', [['a', k]]); });
  p.slice(1).forEach(function (z) { r += df('700', '1', ' ', [['a', nomeInv(z.nome) + ','], ['e', d.autores.length ? 'autor.' : 'organizador.']]); });
  if (e.tradutor) r += df('700', '1', ' ', [['a', nomeInv(e.tradutor) + ','], ['e', 'tradutor.']]);
  if (!e.original && X.ed.pt.titulo) r += df('765', '0', ' ', [['t', X.ed.pt.titulo], ['z', String(X.ed.pt.isbn || '').replace(/[^0-9X]/gi, '')]]);
  if (e.original) ORDEM.slice(1).forEach(function (b) { var t = X.ed[b]; if (t.situacao === 'publicada' && t.titulo) r += df('767', '0', ' ', [['t', t.titulo], ['z', String(t.isbn || '').replace(/[^0-9X]/gi, '')]]); });
  r += df('856', '4', '0', [['u', e.url], ['z', 'Acesso aberto']]);
  if (e.doi) r += df('856', '4', '0', [['u', 'https://doi.org/' + e.doi]]);
  return r + '  </record>\n</collection>\n';
}
function datacite(X, e) {
  var d = dadosEd(X, e), p = d.autores.length ? d.autores : d.org, lic = X.base.o.licenca;
  var orc = {}; (X.cfg.orcids || '').split('\n').forEach(function (l) { var m = /^\s*(.+?)\s*[=:]\s*(?:https?:\/\/orcid\.org\/)?([\d-]{15,19}X?)\s*$/.exec(l); if (m) orc[m[1].toLowerCase()] = m[2]; });
  var rel = [];
  if (!e.original) { var o = X.ed.pt; if (o.doi) rel.push(['DOI', 'IsTranslationOf', o.doi]); else if (M().isbn13(o.isbn)) rel.push(['ISBN', 'IsTranslationOf', String(o.isbn).replace(/[^0-9X]/gi, '')]); }
  else ORDEM.slice(1).forEach(function (b) { var t = X.ed[b]; if (t.situacao !== 'publicada') return; if (t.doi) rel.push(['DOI', 'HasTranslation', t.doi]); else if (M().isbn13(t.isbn)) rel.push(['ISBN', 'HasTranslation', String(t.isbn).replace(/[^0-9X]/gi, '')]); });
  d.isbns.forEach(function (z) { rel.push(['ISBN', 'IsIdenticalTo', String(z.isbn).replace(/[^0-9X]/gi, '')]); });
  return '<?xml version="1.0" encoding="UTF-8"?>\n<resource xmlns="http://datacite.org/schema/kernel-4" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://datacite.org/schema/kernel-4 https://schema.datacite.org/meta/kernel-4.6/metadata.xsd">\n' +
    '  <identifier identifierType="DOI">' + x(e.doi || '10.0000/A-DEFINIR') + '</identifier>\n  <creators>\n' + p.map(function (z) { var n = nomeInv(z.nome).split(', '); return '    <creator>\n      <creatorName nameType="Personal">' + x(nomeInv(z.nome)) + '</creatorName>\n      <givenName>' + x(n[1] || '') + '</givenName>\n      <familyName>' + x(n[0]) + '</familyName>\n' + (orc[z.nome.toLowerCase()] ? '      <nameIdentifier nameIdentifierScheme="ORCID" schemeURI="https://orcid.org">' + x(orc[z.nome.toLowerCase()]) + '</nameIdentifier>\n' : '') + '    </creator>\n'; }).join('') + '  </creators>\n' +
    '  <titles>\n    <title xml:lang="' + e.lg.iso1 + '">' + x(d.titulo) + '</title>\n' + (d.sub ? '    <title xml:lang="' + e.lg.iso1 + '" titleType="Subtitle">' + x(d.sub) + '</title>\n' : '') + (e.original ? '' : '    <title xml:lang="pt" titleType="TranslatedTitle">' + x(X.ed.pt.titulo) + '</title>\n') + '  </titles>\n' +
    '  <publisher>' + x(d.ed.nome) + '</publisher>\n  <publicationYear>' + x(d.ano) + '</publicationYear>\n  <resourceType resourceTypeGeneral="Book">Livro</resourceType>\n' +
    (d.chaves.length ? '  <subjects>\n' + d.chaves.map(function (k) { return '    <subject xml:lang="' + e.lg.iso1 + '">' + x(k) + '</subject>\n'; }).join('') + '  </subjects>\n' : '') +
    (e.tradutor ? '  <contributors>\n    <contributor contributorType="Translator">\n      <contributorName>' + x(nomeInv(e.tradutor)) + '</contributorName>\n    </contributor>\n  </contributors>\n' : '') +
    '  <language>' + e.lg.iso1 + '</language>\n' +
    (rel.length ? '  <relatedIdentifiers>\n' + rel.map(function (z) { return '    <relatedIdentifier relatedIdentifierType="' + z[0] + '" relationType="' + z[1] + '">' + x(z[2]) + '</relatedIdentifier>\n'; }).join('') + '  </relatedIdentifiers>\n' : '') +
    (LIC_NOME[lic] ? '  <rightsList>\n    <rights rightsURI="' + LIC_URL[lic] + '" rightsIdentifier="' + LIC_ZENODO[lic] + '" rightsIdentifierScheme="SPDX">Creative Commons ' + LIC_NOME[lic] + '</rights>\n  </rightsList>\n' : '') +
    (d.sinopse ? '  <descriptions>\n    <description xml:lang="' + e.lg.iso1 + '" descriptionType="Abstract">' + x(d.sinopse) + '</description>\n  </descriptions>\n' : '') +
    '</resource>\n';
}
function zenodo(X, e) {
  var d = dadosEd(X, e), p = d.autores.length ? d.autores : d.org, lic = LIC_ZENODO[X.base.o.licenca], reg = X.base.o.registro || {};
  var orc = {}; (X.cfg.orcids || '').split('\n').forEach(function (l) { var m = /^\s*(.+?)\s*[=:]\s*(?:https?:\/\/orcid\.org\/)?([\d-]{15,19}X?)\s*$/.exec(l); if (m) orc[m[1].toLowerCase()] = m[2]; });
  var m = { upload_type: 'publication', publication_type: 'book', title: d.titulo + (d.sub ? ': ' + d.sub : ''),
    creators: p.map(function (z) { var o = { name: nomeInv(z.nome) }; if (orc[z.nome.toLowerCase()]) o.orcid = orc[z.nome.toLowerCase()]; return o; }),
    description: '<p>' + x(d.sinopse) + '</p>', access_right: lic ? 'open' : 'restricted', keywords: d.chaves, language: e.lg.iso3 === 'fre' ? 'fra' : e.lg.iso3,
    imprint_publisher: d.ed.nome, imprint_place: d.cidade + ', Brasil', publication_date: reg.dataPublicacao || (d.ano + '-01-01') };
  if (lic) m.license = lic;
  if (d.isbns[0]) m.imprint_isbn = d.isbns[0].isbn;
  if (X.D.ajustes.comunidadeZenodo) m.communities = [{ identifier: X.D.ajustes.comunidadeZenodo }];
  var rel = [];
  if (!e.original) { var o = X.ed.pt; if (o.doi) rel.push({ identifier: o.doi, relation: 'isTranslationOf', scheme: 'doi', resource_type: 'publication-book' }); else if (M().isbn13(o.isbn)) rel.push({ identifier: String(o.isbn).replace(/[^0-9X]/gi, ''), relation: 'isTranslationOf', scheme: 'isbn', resource_type: 'publication-book' }); }
  rel.push({ identifier: e.url, relation: 'isIdenticalTo', scheme: 'url' });
  m.related_identifiers = rel;
  if (e.tradutor) m.contributors = [{ name: nomeInv(e.tradutor), type: 'Other' }];
  return JSON.stringify({ metadata: m }, null, 2);
}

/* ───────── cartas de apresentação ───────── */
var MODAL = {
  pt: { 'duplo-cego': 'avaliação por pares duplo-cego', 'simples-cego': 'avaliação por pares simples-cego', aberta: 'avaliação por pares aberta' },
  en: { 'duplo-cego': 'double-blind peer review', 'simples-cego': 'single-blind peer review', aberta: 'open peer review' },
  es: { 'duplo-cego': 'evaluación por pares doble ciego', 'simples-cego': 'evaluación por pares simple ciego', aberta: 'evaluación por pares abierta' },
  fr: { 'duplo-cego': 'évaluation par les pairs en double aveugle', 'simples-cego': 'évaluation par les pairs en simple aveugle', aberta: 'évaluation ouverte par les pairs' }
};
var LINGUA_EM = {
  pt: { pt: 'português', en: 'inglês', es: 'espanhol', fr: 'francês' },
  en: { pt: 'Portuguese', en: 'English', es: 'Spanish', fr: 'French' },
  es: { pt: 'portugués', en: 'inglés', es: 'español', fr: 'francés' },
  fr: { pt: 'portugais', en: 'anglais', es: 'espagnol', fr: 'français' }
};
function lista(l, e) { return l.length <= 1 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' ' + e + ' ' + l[l.length - 1]; }
function carta(X, e, dest, lc) {
  var d = dadosEd(X, e), p = (d.autores.length ? d.autores : d.org).map(function (z) { return z.nome; });
  var a = (X.base.o.registro || {}).avaliacao || {}, aj = X.D.ajustes, lic = X.base.o.licenca, ed = X.base.ed;
  var mant = ed.mantenedora || 'Instituto Cacique Enir Terena', cid = (d.cidade || 'Campo Grande') + ', Mato Grosso do Sul';
  var alvo = dest ? dest.naCarta : '', modo = dest ? dest.modo : 'inclusao';
  var ids = [], dt = a.dataAprovacao ? new Date(a.dataAprovacao + 'T12:00:00') : null;
  d.isbns.forEach(function (z) { ids.push('ISBN ' + z.isbn + ' (' + z.tipo + ')'); });
  if (e.doi) ids.push('DOI https://doi.org/' + e.doi);
  var orig = X.ed.pt, trad = !e.original;
  var resumo = e.resumo || '';
  var NOTA_ED = { pt: 'Esta edição está em ', en: 'This edition is in ', es: 'Esta edición está en ', fr: 'Cette édition est en ' };
  var notaEd = lc !== e.b ? NOTA_ED[lc] + LINGUA_EM[lc][e.b] + (lc === 'en' ? '; the abstract below is in the language of the edition.' : lc === 'es' ? '; el resumen a continuación está en el idioma de la edición.' : lc === 'fr' ? ' ; le résumé ci-dessous est dans la langue de l’édition.' : '; o resumo abaixo está no idioma da edição.') : '';
  var assina = [aj.assinante || '', aj.cargo || '', ed.nome, mant, aj.email || ed.email || X.cfg.email || ''].filter(Boolean);
  var T = {
    pt: function () {
      var pedido = modo === 'catalogo' ? 'e solicito a sua catalogação no acervo da biblioteca' : modo === 'divulgacao' ? 'e o coloco à disposição da sua equipe, pela relação com o trabalho da instituição' : 'e solicito a sua inclusão' + (alvo ? (/^(Biblioteca|OAPEN Library)/.test(alvo) ? ' na ' : ' no ') + alvo : '');
      var t = ['Prezada equipe,', 'Em nome da ' + ed.nome + ', selo editorial do ' + mant + ', de ' + cid + ', Brasil, apresento o livro "' + d.titulo + (d.sub ? ': ' + d.sub : '') + '" ' + pedido + '.'];
      t.push('A obra é de autoria de ' + lista(p, 'e') + '.' + (trad ? ' Esta edição é a tradução para o ' + LINGUA_EM.pt[e.b] + ' do original em português' + (orig.isbn ? ' (ISBN ' + orig.isbn + ')' : '') + '.' : ''));
      if (notaEd) t.push(notaEd);
      if (resumo) t.push(resumo);
      var q = ['', ''];
      if (MODAL.pt[a.modalidade] && /^aprovada/.test(a.decisao || '')) q[0] = ('passou por ' + MODAL.pt[a.modalidade] + (a.pareceristas ? ', com ' + a.pareceristas + ' pareceres,' : '') + ' e foi aprovada' + (dt ? ' em ' + dt.toLocaleDateString('pt-BR') : ''));
      if (LIC_NOME[lic]) q[1] = ('está publicada em acesso aberto sob a licença Creative Commons ' + LIC_NOME[lic]);
      if (q[0]) t.push('O livro ' + q[0] + '.'); if (q[1]) t.push('A obra ' + q[1] + '.');
      t.push('Identificação: ' + ids.concat(['acesso em ' + e.url]).join('; ') + '.');
      t.push('Seguem em anexo o arquivo do livro e os metadados (ONIX 3.0, MARC 21 e DataCite).' + (aj.urlPoliticas ? ' A política editorial, com o processo de avaliação, está em ' + aj.urlPoliticas + '.' : '') + ' Fico à disposição para enviar os pareceres ou qualquer outro documento necessário.');
      t.push('Atenciosamente,'); return t.concat(assina);
    },
    en: function () {
      var pedido = modo === 'catalogo' ? 'and ask you to consider it for your library collection' : modo === 'divulgacao' ? 'and make it available to your team, given its relevance to your work' : 'and request its inclusion' + (alvo ? ' in ' + alvo : '');
      var t = [modo === 'inclusao' ? 'Dear Editorial Team,' : 'Dear colleagues,', 'On behalf of ' + ed.nome + ', the publishing imprint of the ' + mant + ', based in ' + cid + ', Brazil, I would like to present the book "' + d.titulo + (d.sub ? ': ' + d.sub : '') + '" ' + pedido + '.'];
      t.push('The book is written by ' + lista(p, 'and') + '.' + (trad ? ' This edition is the ' + LINGUA_EM.en[e.b] + ' translation of the original Brazilian Portuguese edition' + (orig.isbn ? ' (ISBN ' + orig.isbn + ')' : '') + '.' : ''));
      if (notaEd) t.push(notaEd);
      if (resumo) t.push(resumo);
      var q = ['', ''];
      if (MODAL.en[a.modalidade] && /^aprovada/.test(a.decisao || '')) q[0] = ('went through ' + MODAL.en[a.modalidade] + (a.pareceristas ? ' with ' + a.pareceristas + ' reports' : '') + ' and was approved' + (dt ? ' on ' + dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : ''));
      if (LIC_NOME[lic]) q[1] = ('is published in open access under the Creative Commons ' + LIC_NOME[lic] + ' licence');
      if (q[0]) t.push('The book ' + q[0] + '.'); if (q[1]) t.push((q[0] ? 'It ' : 'The book ') + q[1] + '.');
      t.push('Identifiers: ' + ids.concat(['available at ' + e.url]).join('; ') + '.');
      t.push('The book file and its metadata (ONIX 3.0, MARC 21 and DataCite) are attached.' + (aj.urlPoliticas ? ' Our editorial policy, including the review process, is available at ' + aj.urlPoliticas + '.' : '') + ' I will gladly send the review reports or any other document you may need.');
      t.push('Kind regards,'); return t.concat(assina);
    },
    es: function () {
      var pedido = modo === 'catalogo' ? 'y solicito su catalogación en el acervo de la biblioteca' : modo === 'divulgacao' ? 'y lo pongo a disposición de su equipo, por su relación con el trabajo de la institución' : 'y solicito su inclusión' + (alvo ? ' en ' + alvo : '');
      var t = ['Estimado equipo:', 'En nombre de la ' + ed.nome + ', sello editorial del ' + mant + ', con sede en ' + cid + ', Brasil, les presento el libro "' + d.titulo + (d.sub ? ': ' + d.sub : '') + '" ' + pedido + '.'];
      t.push('La obra es de autoría de ' + lista(p, 'y') + '.' + (trad ? ' Esta edición es la traducción al ' + LINGUA_EM.es[e.b] + ' del original en portugués' + (orig.isbn ? ' (ISBN ' + orig.isbn + ')' : '') + '.' : ''));
      if (notaEd) t.push(notaEd);
      if (resumo) t.push(resumo);
      var q = ['', ''];
      if (MODAL.es[a.modalidade] && /^aprovada/.test(a.decisao || '')) q[0] = ('pasó por ' + MODAL.es[a.modalidade] + (a.pareceristas ? ', con ' + a.pareceristas + ' dictámenes,' : '') + ' y fue aprobado' + (dt ? ' el ' + dt.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) : ''));
      if (LIC_NOME[lic]) q[1] = ('está publicado en acceso abierto bajo la licencia Creative Commons ' + LIC_NOME[lic]);
      if (q[0]) t.push('El libro ' + q[0] + '.'); if (q[1]) t.push((q[0] ? 'Además, ' : 'El libro ') + q[1] + '.');
      t.push('Identificación: ' + ids.concat(['acceso en ' + e.url]).join('; ') + '.');
      t.push('Adjunto el archivo del libro y sus metadatos (ONIX 3.0, MARC 21 y DataCite).' + (aj.urlPoliticas ? ' La política editorial, con el proceso de evaluación, está disponible en ' + aj.urlPoliticas + '.' : '') + ' Quedo a su disposición para enviar los dictámenes o cualquier otro documento que necesiten.');
      t.push('Atentamente,'); return t.concat(assina);
    },
    fr: function () {
      var pedido = modo === 'catalogo' ? 'et vous propose de l’intégrer aux collections de votre bibliothèque' : modo === 'divulgacao' ? 'et le mets à la disposition de votre équipe, en raison de son lien avec vos travaux' : 'et sollicite son inclusion' + (alvo ? ' dans ' + alvo : '');
      var t = ['Madame, Monsieur,', 'Au nom de la maison d’édition ' + ed.nome + ', label éditorial de l’' + mant + ', basé à ' + cid + ', Brésil, je vous présente l’ouvrage « ' + d.titulo + (d.sub ? ' : ' + d.sub : '') + ' » ' + pedido + '.'];
      t.push('L’ouvrage est signé par ' + lista(p, 'et') + '.' + (trad ? ' Cette édition est la traduction en ' + LINGUA_EM.fr[e.b] + ' de l’original en portugais' + (orig.isbn ? ' (ISBN ' + orig.isbn + ')' : '') + '.' : ''));
      if (notaEd) t.push(notaEd);
      if (resumo) t.push(resumo);
      var q = ['', ''];
      if (MODAL.fr[a.modalidade] && /^aprovada/.test(a.decisao || '')) q[0] = ('a fait l’objet d’une ' + MODAL.fr[a.modalidade] + (a.pareceristas ? ' (' + a.pareceristas + ' rapports)' : '') + ' et a été approuvé' + (dt ? ' le ' + dt.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''));
      if (LIC_NOME[lic]) q[1] = ('est publié en libre accès sous licence Creative Commons ' + LIC_NOME[lic]);
      if (q[0]) t.push('L’ouvrage ' + q[0] + '.'); if (q[1]) t.push((q[0] ? 'Il ' : 'L’ouvrage ') + q[1] + '.');
      t.push('Identifiants : ' + ids.concat(['accessible à l’adresse ' + e.url]).join(' ; ') + '.');
      t.push('Vous trouverez ci-joint le fichier de l’ouvrage et ses métadonnées (ONIX 3.0, MARC 21 et DataCite).' + (aj.urlPoliticas ? ' Notre politique éditoriale, y compris le processus d’évaluation, est consultable à l’adresse ' + aj.urlPoliticas + '.' : '') + ' Je reste à votre disposition pour transmettre les rapports d’évaluation ou tout autre document utile.');
      t.push('Veuillez agréer, Madame, Monsieur, mes salutations distinguées.'); return t.concat(assina);
    }
  };
  return (T[lc] || T.pt)();
}
var FECHO = /^(Atenciosamente|Kind regards|Atentamente|Veuillez)/;
function cartaHtml(par, lc, titulo) {
  var k = par.findIndex(function (l) { return FECHO.test(l); }); if (k < 0) k = par.length;
  return '<!doctype html><html lang="' + lc + '"><head><meta charset="utf-8"><title>' + esc(titulo) + '</title><style>@page{size:A4;margin:25mm 22mm}body{font:12pt/1.55 Georgia,serif;max-width:170mm;margin:2rem auto;color:#111}p{margin:0 0 .8em;text-align:justify;hyphens:auto}.ass{margin-top:1.4em}.ass p{margin:0;text-align:left}</style></head><body>' +
    par.slice(0, k).map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + '<div class="ass">' + par.slice(k).map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + '</div></body></html>';
}
function linguaCarta(dest, e) { if (!dest.carta) return ''; return dest.carta === '*' ? e.b : dest.carta; }

/* ───────── pacote de envio ───────── */
async function pacote(X, dest, e) {
  await I().libs(); var Z = new window.JSZip(), lc = linguaCarta(dest, e), nome = X.base.slug + '-' + e.b;
  if (lc) { var par = carta(X, e, dest, lc); Z.file('01-carta-' + lc + '.html', cartaHtml(par, lc, dest.nome)); var k = par.findIndex(function (l) { return FECHO.test(l); }); if (k < 0) k = par.length; Z.file('01-carta-' + lc + '.txt', par.slice(0, k).join('\n\n') + '\n\n' + par.slice(k).join('\n') + '\n'); }
  Z.file('metadados/onix-3.0.xml', onixEd(X, e));
  Z.file('metadados/marc21.xml', marc(X, e));
  Z.file('metadados/datacite-4.6.xml', datacite(X, e));
  Z.file('metadados/zenodo.json', zenodo(X, e));
  var d = dadosEd(X, e); Z.file('metadados/citacao.ris', M().ris(d)); Z.file('metadados/citacao.csl.json', M().csl(d));
  var st = I().estado || {}, epub = e.original ? st.epub : (st.traducoes && st.traducoes[e.b] && st.traducoes[e.b].epub);
  if (epub) Z.file('livro/' + nome + '.epub', epub);
  var av = avaliar(dest, e, X);
  Z.file('00-LEIA-ME.txt', [dest.nome + ' | edição em ' + e.lg.nome.toLowerCase(), '', 'Por que este destino: ' + dest.porque, '', 'Como enviar: ' + dest.como, '', 'Custo: ' + dest.custo, dest.url ? 'Endereço: ' + dest.url : '', dest.fonte ? 'Fonte (conferir antes do envio): ' + dest.fonte : '', '',
    av.faltas.length ? 'Pendências: ' + av.faltas.join('; ') + '.' : 'Requisitos conferidos pelo motor.', av.avisos.length ? 'Recomendado: ' + av.avisos.join('; ') + '.' : '', '',
    dest.id === 'zenodo' ? 'No formulário do Zenodo, ligue as traduções à edição original pela relação de tradução (o arquivo zenodo.json usa isTranslationOf, do padrão DataCite 4.6); se o formulário não oferecer essa relação, registre a ligação na descrição.' : '', '',
    epub ? 'O EPUB da edição está na pasta livro.' : 'Junte o PDF e o EPUB da edição (gere a edição no motor ou baixe do acervo).', '', 'Pacote gerado em ' + new Date().toLocaleString('pt-BR') + '.'].filter(function (l, i, a) { return l !== '' || a[i - 1] !== ''; }).join('\n') + '\n');
  return Z.generateAsync({ type: 'blob' }).then(function (b) { return { blob: b, nome: nome + '-' + dest.id + '.zip' }; });
}

/* ───────── próximos passos e plano ───────── */
function proximos(X) {
  /* agrupa por destino e motivo, juntando os idiomas: "ISBN de cada edição: sem ISBN (português e inglês)" */
  var grupos = {}, ordem = [];
  DEST.forEach(function (dest, di) {
    ORDEM.forEach(function (b) {
      var e = X.ed[b], av = avaliar(dest, e, X), env = ((X.D.envios[dest.id] || {})[b] || {}).estado || '';
      if (av.tipo === 'na' || env === 'na' || /^(enviado|avaliacao|aceito|publicado)$/.test(env) || e.situacao !== 'publicada') return;
      var chave, p;
      if (dest.marco && av.tipo === 'falta') { chave = dest.id + '|' + av.faltas.join('; '); p = 0; }
      else if (av.tipo === 'pronto' && !OPCIONAL[dest.id]) { chave = dest.id + '|enviar'; p = 1 + FASES.findIndex(function (f) { return f[0] === dest.fase; }); }
      else return;
      if (!grupos[chave]) { grupos[chave] = { p: p, di: di, dest: dest, falta: chave.split('|')[1], l: [] }; ordem.push(chave); }
      grupos[chave].l.push(LINGUA_EM.pt[b]);
    });
  });
  return ordem.map(function (k) { return grupos[k]; }).sort(function (a, b) { return a.p - b.p || a.di - b.di; }).map(function (g) {
    return { p: g.p, t: g.falta === 'enviar' ? g.dest.nome + ': ' + (VERBO[g.dest.id] || 'enviar') + ' ' + (g.l.length > 1 ? 'as edições em ' : 'a edição em ') + lista(g.l, 'e') : g.dest.nome + ': ' + g.falta + ' (' + lista(g.l, 'e') + ')' };
  });
}
function contagem(X) {
  var c = {}; ORDEM.forEach(function (b) { c[b] = { pronto: 0, enviado: 0, aceito: 0, falta: 0 }; });
  DEST.forEach(function (dest) { if (dest.marco || dest.auto || OPCIONAL[dest.id]) return; ORDEM.forEach(function (b) { var e = X.ed[b], av = avaliar(dest, e, X), env = ((X.D.envios[dest.id] || {})[b] || {}).estado || ''; if (av.tipo === 'na' || env === 'na') return; if (/^(aceito|publicado)$/.test(env)) c[b].aceito++; else if (/^(enviado|avaliacao)$/.test(env)) c[b].enviado++; else if (av.tipo === 'pronto') c[b].pronto++; else c[b].falta++; }); });
  return c;
}
function plano(X) {
  var lin = function (dest) {
    return '<tr><td><b>' + esc(dest.nome) + '</b><br><small>' + esc(dest.porque) + '</small><br><small><i>Custo:</i> ' + esc(dest.custo) + '</small>' + (dest.fonte ? '<br><small><i>Fonte:</i> ' + esc(dest.fonte) + '</small>' : '') + '</td>' +
      ORDEM.map(function (b) { var e = X.ed[b], av = avaliar(dest, e, X), env = ((X.D.envios[dest.id] || {})[b] || {}); var rot = env.estado ? (ENVIO.find(function (z) { return z[0] === env.estado; }) || ['', ''])[1] + (env.data ? ' em ' + dataBr(env.data) : '') : av.tipo === 'na' ? '' : av.tipo === 'ok' ? 'Atendido' : av.tipo === 'auto' ? 'Automático' : av.tipo === 'pronto' ? 'Pronto para enviar' : 'Falta: ' + av.faltas.join('; '); return '<td>' + esc(rot) + '</td>'; }).join('') + '</tr>';
  };
  var prox = proximos(X);
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Plano de difusão: ' + esc(X.base.titulo) + '</title><style>@page{size:A4;margin:15mm}body{font:10.5pt/1.45 Georgia,serif;color:#1b1b1b;max-width:1000px;margin:1.5rem auto;padding:0 1rem}h1{font-size:1.35rem;margin:0}h2{font-size:1.05rem;color:#7A2E1C;border-bottom:2px solid #c9a35a;margin-top:1.4rem}table{width:100%;border-collapse:collapse;margin-top:.4rem}th,td{border:1px solid #ccc;padding:.3rem .4rem;text-align:left;vertical-align:top}th{background:#f6efe3}td:not(:first-child){width:13%;font-size:.88em}table.ed td,table.ed th{width:auto!important}table.ed td:first-child{width:14%}small{color:#4b3d33}</style></head><body>' +
    '<h1>Plano de difusão internacional</h1><p>' + esc(X.base.titulo) + (X.base.sub ? ': ' + esc(X.base.sub) : '') + '<br>' + esc(X.base.ed.nome) + ' · situação em ' + new Date().toLocaleDateString('pt-BR') + '</p>' +
    '<h2>Edições</h2><table class="ed"><tr><th>Idioma</th><th>Situação</th><th>Título</th><th>ISBN</th><th>DOI</th></tr>' + ORDEM.map(function (b) { var e = X.ed[b]; return '<tr><td>' + e.lg.nome + '</td><td>' + (SITUACOES.find(function (s) { return s[0] === e.situacao; }) || ['', ''])[1] + '</td><td>' + esc(e.titulo || '') + '</td><td>' + esc(e.isbn || '') + '</td><td>' + esc(e.doi || '') + '</td></tr>'; }).join('') + '</table>' +
    '<h2>Próximos passos</h2>' + (prox.length ? '<ol>' + prox.slice(0, 25).map(function (z) { return '<li>' + esc(z.t) + '</li>'; }).join('') + '</ol>' : '<p>Nada pendente.</p>') +
    FASES.map(function (f) { return '<h2>' + esc(f[1]) + '</h2><p><small>' + esc(f[2]) + '</small></p><table><tr><th>Destino</th>' + ORDEM.map(function (b) { return '<th>' + LINGUAS[b].nome + '</th>'; }).join('') + '</tr>' + DEST.filter(function (d) { return d.fase === f[0]; }).map(lin).join('') + '</table>'; }).join('') +
    '<p><small>Requisitos e custos conferidos nas páginas oficiais em dezembro de 2026. Confira a fonte de cada destino antes do envio, porque as regras mudam.</small></p></body></html>';
}

/* ───────── interface ───────── */
var CSS = '#df-modal{position:fixed;inset:0;z-index:99990;background:rgba(5,10,18,.82);display:none;align-items:stretch;justify-content:center;padding:2vh 2vw}#df-modal.on{display:flex}#df-caixa{background:#FAF5EC;color:#1F1712;width:100%;max-width:1200px;border-radius:14px;display:flex;flex-direction:column;overflow:hidden;font:15px/1.55 Lora,Georgia,serif}#df-caixa header{display:flex;gap:1rem;align-items:center;justify-content:space-between;padding:1rem 1.4rem;background:#0E1A2B;color:#F4EEE3}#df-caixa header h3{margin:0;font:600 1.1rem Cinzel,serif;color:#E2A93B}#df-caixa button{cursor:pointer}#df-caixa header button{background:none;border:1px solid rgba(244,238,227,.3);color:#F4EEE3;border-radius:8px;padding:.35rem .7rem;font:inherit}#df-corpo{overflow:auto;padding:1.1rem 1.4rem 2rem;flex:1}#df-corpo h4{font:600 1rem Cinzel,serif;color:#7A2E1C;margin:1.4rem 0 .3rem}#df-corpo .grade{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:.5rem .9rem}#df-corpo label{font:500 .8rem Inter,sans-serif;display:grid;gap:.2rem}#df-corpo label.ck{display:flex;gap:.4rem;align-items:center}#df-corpo input,#df-corpo textarea,#df-corpo select{font:400 .82rem Inter,sans-serif;padding:.3rem .4rem;border:1px solid rgba(31,23,18,.25);border-radius:6px;background:#fff;min-width:0}#df-corpo .b{font:500 .78rem Inter,sans-serif;background:#0E1A2B;color:#F4EEE3;border:0;border-radius:7px;padding:.38rem .7rem;margin:.15rem .3rem .15rem 0;text-decoration:none;display:inline-block}#df-corpo .b.leve{background:#fff;color:#0E1A2B;border:1px solid rgba(14,26,43,.35)}#df-corpo table{width:100%;border-collapse:collapse;font:400 .8rem Inter,sans-serif}#df-corpo th,#df-corpo td{border-bottom:1px solid rgba(31,23,18,.12);padding:.35rem .3rem;text-align:left;vertical-align:top}#df-corpo .dest{background:#fff;border:1px solid rgba(31,23,18,.12);border-radius:10px;padding:.7rem .9rem;margin:.55rem 0}#df-corpo .dest h5{margin:0 0 .2rem;font:600 .95rem Inter,sans-serif}#df-corpo .dest p{margin:.15rem 0;font-size:.86rem}#df-corpo .sel{display:inline-block;font:600 .7rem Inter,sans-serif;border-radius:999px;padding:.1rem .5rem}#df-corpo .s-ok,#df-corpo .s-pronto{background:#e3f1e4;color:#1d5b26}#df-corpo .s-falta{background:#fbe9e0;color:#8a2c0b}#df-corpo .s-auto{background:#e6eef9;color:#1b3f78}#df-corpo .s-na{background:#eee;color:#666}#df-corpo .s-env{background:#fff3cd;color:#6b4e00}#df-corpo .s-aceito{background:#d7f0dc;color:#0f4d1d}#df-corpo .cont{display:flex;gap:.6rem;flex-wrap:wrap}#df-corpo .cont div{background:#fff;border:1px solid rgba(31,23,18,.12);border-radius:10px;padding:.5rem .8rem;font:400 .8rem Inter,sans-serif}#df-corpo small{color:#5b4a3e}';
function estilo() { if (document.getElementById('df-css')) return; var s = document.createElement('style'); s.id = 'df-css'; s.textContent = CSS; document.head.appendChild(s); }
function baixar(conteudo, nome, tipo) { var a = document.createElement('a'); a.href = URL.createObjectURL(conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo || 'text/plain' })); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
function abrir() {
  if (!I() || !M()) return; estilo();
  var m = document.getElementById('df-modal');
  if (!m) { m = document.createElement('div'); m.id = 'df-modal'; m.innerHTML = '<div id="df-caixa" role="dialog" aria-modal="true" aria-labelledby="df-tit"><header><h3 id="df-tit">Difusão internacional da obra</h3><button type="button" data-m="x">Fechar ✕</button></header><div id="df-corpo"></div></div>'; document.body.appendChild(m); m.querySelector('[data-m="x"]').addEventListener('click', function () { m.classList.remove('on'); }); }
  render(); m.classList.add('on');
}
function selo(av, env) {
  if (env && env.estado) { var k = /^(aceito|publicado)$/.test(env.estado) ? 'aceito' : env.estado === 'na' ? 'na' : 'env'; return '<span class="sel s-' + k + '">' + esc((ENVIO.find(function (z) { return z[0] === env.estado; }) || ['', ''])[1]) + (env.data ? ' ' + dataBr(env.data) : '') + '</span>'; }
  var rot = { ok: 'Atendido', pronto: 'Pronto para enviar', auto: 'Automático', falta: 'Pendente', na: 'Não se aplica' }[av.tipo];
  return '<span class="sel s-' + av.tipo + '"' + (av.faltas.length ? ' title="' + esc(av.faltas.join('; ')) + '"' : '') + '>' + rot + '</span>' + (av.faltas.length ? '<br><small>' + esc(av.faltas.join('; ')) + '</small>' : av.avisos.length ? '<br><small>Recomendado: ' + esc(av.avisos.join('; ')) + '</small>' : '');
}
function render() {
  var D = dif(), E = edicoes(D), X = { D: D, base: E.base, ed: E.ed, cfg: E.cfg }, corpo = document.getElementById('df-corpo'), aj = D.ajustes;
  var cnt = contagem(X), prox = proximos(X);
  var h = '<p><small>Mapa dos destinos que mais pesam para um livro científico em acesso aberto, em fases, com a conferência de cada edição. A situação dos envios fica guardada na obra (projeto e Acervo). Os dados de título, autores, ISBN e sinopse do original vêm da aba da obra e de "Metadados e registros"; os das traduções, da configuração de tradução ou da tabela abaixo.</small></p>' +
    '<div class="cont">' + ORDEM.map(function (b) { var c = cnt[b], e = X.ed[b]; return '<div><b>' + e.lg.nome + '</b> · ' + (SITUACOES.find(function (s) { return s[0] === e.situacao; }) || ['', ''])[1] + '<br>' + c.pronto + ' pronto(s) · ' + c.enviado + ' enviado(s) · ' + c.aceito + ' aceito(s) · ' + c.falta + ' com pendência</div>'; }).join('') + '</div>' +
    '<h4>Próximos passos</h4>' + (prox.length ? '<ol>' + prox.slice(0, 12).map(function (z) { return '<li>' + esc(z.t) + '</li>'; }).join('') + '</ol>' + (prox.length > 12 ? '<p><small>E mais ' + (prox.length - 12) + ' no plano completo.</small></p>' : '') : '<p>Nada pendente para as edições publicadas.</p>') +
    '<button class="b" data-d="plano">Plano de difusão completo (para imprimir)</button>' +
    '<h4>Edições</h4><table><tr><th>Idioma</th><th>Situação</th><th>Título</th><th>Subtítulo</th><th>ISBN (EPUB)</th><th>ISBN (PDF)</th><th>DOI</th><th>Endereço público</th></tr>' +
    ORDEM.map(function (b) {
      var e = X.ed[b], ro = e.original ? ' readonly title="Edite na aba da obra"' : '';
      return '<tr><td><b>' + e.lg.nome + '</b>' + (e.original ? '<br><small>original</small>' : '') + '</td><td><select data-e="' + b + '.situacao">' + SITUACOES.map(function (s) { return '<option value="' + s[0] + '"' + (e.situacao === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></td>' +
        '<td><input data-e="' + b + '.titulo" value="' + esc(e.titulo) + '"' + ro + '></td><td><input data-e="' + b + '.subtitulo" value="' + esc(e.sub) + '"' + ro + '></td>' +
        '<td><input data-e="' + b + '.isbn" value="' + esc(e.isbn) + '"' + ro + ' size="15"></td><td><input data-e="' + b + '.isbnPdf" value="' + esc(e.isbnPdf) + '"' + ro + ' size="15"></td>' +
        '<td><input data-e="' + b + '.doi" value="' + esc(e.doi) + '" placeholder="10.5281/zenodo..." size="18"></td><td><input data-e="' + b + '.url" value="' + esc(e.url) + '" size="22"></td></tr>' +
        (e.original ? '' : '<tr><td></td><td colspan="7"><div class="grade"><label>Resumo em ' + e.lg.nome.toLowerCase() + ' (' + (e.resumo || '').length + ' caracteres)<textarea data-e="' + b + '.resumo" rows="3">' + esc(e.resumo) + '</textarea></label><label>Palavras-chave em ' + e.lg.nome.toLowerCase() + ' (separadas por ;)<textarea data-e="' + b + '.chaves" rows="3">' + esc(e.chaves.join('; ')) + '</textarea></label></div></td></tr>');
    }).join('') + '</table>' +
    '<h4>Ajustes da Editora</h4><div class="grade">' +
    '<label>Endereço da política editorial (avaliação por pares e licenças)<input data-a="urlPoliticas" value="' + esc(aj.urlPoliticas || '') + '" placeholder="https://.../editora/#politica"></label>' +
    '<label>Quem assina as cartas<input data-a="assinante" value="' + esc(aj.assinante || '') + '"></label>' +
    '<label>Cargo<input data-a="cargo" value="' + esc(aj.cargo || '') + '"></label>' +
    '<label>E-mail de contato nas cartas<input data-a="email" type="email" value="' + esc(aj.email || X.base.ed.email || X.cfg.email || '') + '"></label>' +
    '<label>Comunidade da Editora no Zenodo (identificador)<input data-a="comunidadeZenodo" value="' + esc(aj.comunidadeZenodo || '') + '" placeholder="editora-cacique-enir-terena"></label>' +
    '<label>ISSN da coleção (se ainda não estiver nos dados da obra)<input data-a="issnSerie" value="' + esc(aj.issnSerie || '') + '"></label>' +
    '<label class="ck"><input type="checkbox" data-a="capaAlta"' + (aj.capaAlta ? ' checked' : '') + '> Capa com 2.000 pixels ou mais (SciELO Livros)</label>' +
    '<label class="ck"><input type="checkbox" data-a="membroClacso"' + (aj.membroClacso ? ' checked' : '') + '> ICET é centro membro da CLACSO</label>' +
    '</div>';
  FASES.forEach(function (f) {
    h += '<h4>' + esc(f[1]) + '</h4><p><small>' + esc(f[2]) + '</small></p>';
    DEST.filter(function (d) { return d.fase === f[0]; }).forEach(function (dest) {
      var envs = D.envios[dest.id] || {};
      h += '<div class="dest"><h5>' + esc(dest.nome) + '</h5><p>' + esc(dest.porque) + '</p><p><b>Como:</b> ' + esc(dest.como) + '</p><p><b>Custo:</b> ' + esc(dest.custo) + '</p><p>' +
        (dest.url ? '<a class="b leve" target="_blank" rel="noopener" href="' + esc(dest.id === 'ia' ? dest.url + X.ed.pt.url : dest.url) + '">Abrir o destino</a>' : '') + (dest.fonte ? '<a class="b leve" target="_blank" rel="noopener" href="' + esc(dest.fonte) + '">Fonte</a>' : '') + '</p>' +
        '<table><tr><th style="width:12%">Edição</th><th style="width:26%">Conferência</th>' + (dest.marco || dest.auto ? '' : '<th>Envio</th><th>Data</th><th>Link ou protocolo</th><th></th>') + '</tr>' +
        ORDEM.map(function (b) {
          var e = X.ed[b], av = avaliar(dest, e, X), env = envs[b] || {};
          if (av.tipo === 'na') return '';
          return '<tr><td>' + e.lg.nome + '</td><td>' + selo(av, dest.marco || dest.auto ? null : env) + '</td>' + (dest.marco || dest.auto ? '' :
            '<td><select data-s="' + dest.id + '.' + b + '.estado">' + ENVIO.map(function (z) { return '<option value="' + z[0] + '"' + ((env.estado || '') === z[0] ? ' selected' : '') + '>' + z[1] + '</option>'; }).join('') + '</select></td>' +
            '<td><input type="date" data-s="' + dest.id + '.' + b + '.data" value="' + esc(env.data || '') + '"></td>' +
            '<td><input data-s="' + dest.id + '.' + b + '.link" value="' + esc(env.link || '') + '"></td>' +
            '<td><button class="b" data-p="' + dest.id + '.' + b + '"' + (e.situacao === 'nao' ? ' disabled' : '') + '>Pacote de envio</button></td>') + '</tr>';
        }).join('') + '</table></div>';
    });
  });
  h += '<p><small>Requisitos e custos conferidos nas páginas oficiais em dezembro de 2026; a fonte de cada destino está no botão "Fonte". As regras mudam: confira antes de cada envio.</small></p>';
  corpo.innerHTML = h;
  /* rótulos acessíveis dos campos das tabelas */
  var CAMPO = { situacao: 'Situação', titulo: 'Título', subtitulo: 'Subtítulo', isbn: 'ISBN do EPUB', isbnPdf: 'ISBN do PDF', doi: 'DOI', url: 'Endereço público', resumo: 'Resumo', chaves: 'Palavras-chave', estado: 'Situação do envio', data: 'Data', link: 'Link ou protocolo' };
  corpo.querySelectorAll('[data-e],[data-s],[data-p]').forEach(function (el) {
    if (el.closest('label')) return;
    var k = (el.getAttribute('data-e') || el.getAttribute('data-s') || el.getAttribute('data-p')).split('.'), dest = el.hasAttribute('data-e') ? null : DEST.find(function (d) { return d.id === k[0]; });
    var b = el.hasAttribute('data-e') ? k[0] : k[1], campo = el.hasAttribute('data-e') ? k[1] : el.hasAttribute('data-s') ? k[2] : '';
    el.setAttribute('aria-label', (campo ? CAMPO[campo] : 'Pacote de envio') + (dest ? ', ' + dest.nome : '') + ', ' + LINGUAS[b].nome);
  });
  corpo.querySelectorAll('[data-e]').forEach(function (el) { if (el.readOnly) return; el.addEventListener('change', function () { var k = el.getAttribute('data-e').split('.'); D.edicoes[k[0]] = D.edicoes[k[0]] || {}; D.edicoes[k[0]][k[1]] = el.value.trim(); gravar(D); render(); }); });
  corpo.querySelectorAll('[data-a]').forEach(function (el) { el.addEventListener('change', function () { D.ajustes[el.getAttribute('data-a')] = el.type === 'checkbox' ? el.checked : el.value.trim(); gravar(D); render(); }); });
  corpo.querySelectorAll('[data-s]').forEach(function (el) { el.addEventListener('change', function () { var k = el.getAttribute('data-s').split('.'); D.envios[k[0]] = D.envios[k[0]] || {}; var z = D.envios[k[0]][k[1]] = D.envios[k[0]][k[1]] || {}; z[k[2]] = el.value.trim(); if (k[2] === 'estado' && z.estado && !z.data && z.estado !== 'na') z.data = hoje(); gravar(D); render(); }); });
  corpo.querySelectorAll('[data-p]').forEach(function (el) { el.addEventListener('click', async function () {
    var k = el.getAttribute('data-p').split('.'), dest = DEST.find(function (d) { return d.id === k[0]; }), e = X.ed[k[1]];
    el.disabled = true; var t = el.textContent; el.textContent = 'Montando…';
    try { var r = await pacote(X, dest, e); baixar(r.blob, r.nome); D.envios[dest.id] = D.envios[dest.id] || {}; var z = D.envios[dest.id][e.b] = D.envios[dest.id][e.b] || {}; if (!z.estado && avaliar(dest, e, X).tipo === 'pronto') { z.estado = 'preparado'; gravar(D); render(); return; } }
    catch (er) { alert('Não foi possível montar o pacote: ' + er.message); }
    el.disabled = false; el.textContent = t;
  }); });
  corpo.querySelector('[data-d="plano"]').addEventListener('click', function () { baixar(plano(X), X.base.slug + '-plano-de-difusao.html', 'text/html'); });
}
window.DIFUSAO_ICET = { abrir: abrir, destinos: DEST, fases: FASES, edicoes: function () { return edicoes(dif()); }, avaliar: function (id, b) { var D = dif(), E = edicoes(D); return avaliar(DEST.find(function (d) { return d.id === id; }), E.ed[b], { D: D, base: E.base, ed: E.ed, cfg: E.cfg }); },
  carta: function (id, b, lc) { var D = dif(), E = edicoes(D), X = { D: D, base: E.base, ed: E.ed, cfg: E.cfg }; return carta(X, E.ed[b], DEST.find(function (d) { return d.id === id; }), lc); },
  marc: function (b) { var D = dif(), E = edicoes(D); return marc({ D: D, base: E.base, ed: E.ed, cfg: E.cfg }, E.ed[b]); },
  datacite: function (b) { var D = dif(), E = edicoes(D); return datacite({ D: D, base: E.base, ed: E.ed, cfg: E.cfg }, E.ed[b]); },
  onix: function (b) { var D = dif(), E = edicoes(D); return onixEd({ D: D, base: E.base, ed: E.ed, cfg: E.cfg }, E.ed[b]); },
  zenodo: function (b) { var D = dif(), E = edicoes(D); return zenodo({ D: D, base: E.base, ed: E.ed, cfg: E.cfg }, E.ed[b]); },
  plano: function () { var D = dif(), E = edicoes(D); return plano({ D: D, base: E.base, ed: E.ed, cfg: E.cfg }); },
  pacote: function (id, b) { var D = dif(), E = edicoes(D); return pacote({ D: D, base: E.base, ed: E.ed, cfg: E.cfg }, DEST.find(function (d) { return d.id === id; }), E.ed[b]); } };
})();
