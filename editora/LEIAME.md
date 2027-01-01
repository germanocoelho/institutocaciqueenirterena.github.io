# Motor editorial digital da Editora Cacique Enir Terena

Painel no ADM do site do ICET (seção “Editora Cacique Enir Terena”, visível após a senha do ADM).

## Como usar
1. **Editora e conselho**: cadastre uma vez o conselho editorial, a equipe e o(a) bibliotecário(a) com CRB. Clique em “Salvar na nuvem”.
2. **Logomarcas**: envie os arquivos oficiais do IFMS e do MPMS, confira ICET, CMDDI e FOCAMS e marque “uso autorizado” em cada marca.
3. **Produção**: arraste o manuscrito (.docx, .odt, .md, .txt ou .html). O motor faz tudo sozinho e mostra cada etapa.
4. **Dados da obra**: complete ISBN do e-book, CDD/CDU, assuntos e o que faltar. Depois clique em “Aplicar e regerar”.
5. Baixe o **EPUB**, o **relatório de auditoria** e, se quiser, o **PDF para impressão**.

## O que o motor faz
- Lê Word, LibreOffice, Markdown, texto e HTML, com notas de rodapé, imagens e tabelas.
- Monta capa, falsa folha de rosto, folha de rosto, créditos com conselho editorial, ficha catalográfica (CIP), listas, sumário, colofão e índice remissivo.
- Aplica a NBR 6029 (estrutura), a 6027 (sumário), a 6024 (numeração progressiva), a 10520 (citações e notas), a 6023 (referências) e a 6034 (índice).
- Normaliza a tipografia: aspas, travessões, reticências, intervalos e espaços.
- Gera EPUB 3 acessível (metadados EPUB Accessibility 1.1), com as fontes livres Literata e Cinzel embutidas.
- Faz a auditoria: política do selo (autoria indígena), ISBN (Lei 10.753/2003), ficha, marcas, citações × referências, acessibilidade e integridade técnica.
- Com a chave de acesso configurada no site, sugere metadados (título, sinopse, palavras-chave, termos do índice) e faz a revisão linguística. As sugestões vão para o relatório e nada é alterado no texto sem decisão humana.

## Painel de correções e projeto
- Depois de cada geração, o filtro **🛠 a corrigir** mostra só as ocorrências que têm conserto pelo próprio painel: dar título a uma tabela, corrigir ou incluir uma referência (com formatação ABNT), corrigir o ano ou a grafia de uma citação, marcar falsos alarmes como “não é citação” e aplicar sugestões da revisão linguística. Os itens de configuração levam direto ao campo ou à aba certa.
- As decisões ficam guardadas no projeto e são reaplicadas a cada geração. O manuscrito original nunca é alterado.
- **💾 Salvar projeto** baixa um arquivo `.json` com os dados da obra e todas as correções. **📂 Abrir projeto** retoma o trabalho em qualquer computador: abra o projeto e envie o mesmo manuscrito.
- O motor também faz sozinho:
  - dá destaque ao título das referências (NBR 6023) e padroniza a grafia da autoria nas citações (opção “Citações”);
  - propõe título para tabelas sem título, ou pelo cabeçalho;
  - extrai a sinopse da apresentação e as palavras-chave dos assuntos da ficha;
  - seleciona os termos do índice a partir do glossário, das siglas e dos nomes recorrentes.
  Tudo isso é sinalizado para revisão.

## Dicas para o manuscrito
- Use os estilos “Título 1/2/3” para capítulos e seções, “Citação” para citações longas e “Legenda” para títulos de figuras.
- Escreva “Figura 1 – Título” acima da imagem e “Fonte: …” abaixo; para tabelas, “Tabela 1 – Título” acima.
- Em coletâneas, logo abaixo do título de cada capítulo escreva `Autoria: Nome e Nome`.
- Para o índice, informe os termos (um por linha) em “Dados da obra”.

Bibliotecas incluídas: JSZip (MIT) e mammoth.js (BSD-2). Fontes: Literata e Cinzel (SIL OFL 1.1).

## Etapas automáticas (metadados, revisão e tradução)

Quando a chave da API do serviço está guardada, a produção usa o serviço para sugerir metadados, títulos de tabelas e a revisão linguística. Cada chamada tem prazo: se o serviço não responde, a chamada é repetida uma vez e, se continuar sem resposta, as etapas automáticas são desligadas e o livro é gerado sem elas. O mesmo acontece, já na primeira resposta, com chave inválida ou conta sem crédito, e o motivo aparece na lista de etapas. Durante a produção, o botão **Continuar sem esta etapa** interrompe as etapas automáticas a qualquer momento.

## Formatos de manuscrito aceitos

O motor reconhece o formato pelo conteúdo do arquivo. Uma extensão errada (um .docx salvo como .doc, por exemplo) não atrapalha.

| Formato | Como é lido |
|---|---|
| Word .docx, .docm, .dotx | Estilos de título, itálicos, notas, tabelas e imagens (resultado exato) |
| Word 97-2003 .doc | Estilos de título reais do Word, itálico, negrito, sobrescrito, tabelas e notas de rodapé; imagens não |
| LibreOffice .odt, .ott e ODT plano .fodt | Igual ao .odt; no .fodt, imagens embutidas não |
| RTF | Estilos de título, itálico, negrito, tabelas, notas e imagens PNG/JPEG |
| EPUB | Texto de cada capítulo, com imagens |
| PDF com texto | Títulos pelo corpo de letra, negrito e numeração; itálicos pelo nome da fonte; notas de rodapé ligadas às chamadas; cabeçalhos, rodapés e números de página retirados; hifenização de fim de linha desfeita; fotografias e figuras extraídas na posição em que aparecem (transparências sobre fundo branco). Tabelas chegam como texto |
| PDF digitalizado e fotos das páginas (.jpg, .png, .webp, .gif, .bmp, .tif) | Transcrição fiel pelo serviço (visão), com títulos, itálicos, tabelas e notas; exige a chave da API |
| Apple Pages | Lido pela prévia em PDF embutida no arquivo |
| LaTeX .tex | Capítulos e seções, itálico, negrito, notas, citações, listas e tabelas |
| Markdown, texto e HTML | Títulos de Markdown e HTML; no texto puro, títulos inferidos (CAPÍTULO N, seções conhecidas, numeração 1, 1.1) |

Não há limite prático de tamanho: livros de centenas de páginas e com muitas imagens são lidos normalmente (testado com .docx de 127 MB e PDF de 65 MB); as imagens são reduzidas ao padrão EPUB (até 2000 px). Só arquivos acima de cerca de 2 GB, que o navegador não consegue abrir, são recusados.

Nos formatos sem estilos (PDF, texto, .doc sem estilos), nada antes do primeiro título forte (Prefácio, Introdução, Capítulo 1…) vira título. Assim a folha de rosto e a ficha não viram capítulos, e as linhas do sumário do próprio manuscrito são ignoradas. O resultado mais exato continua sendo o .docx com os estilos Título 1, 2 e 3.

O leitor de PDF usa o PDF.js 4.10 (licença Apache 2.0, em `lib/`), com execução de código das fontes desativada.

## Paginação (PDF e EPUB)

- **PDF:** o fólio (número da página) sai no rodapé, contado desde a capa, para coincidir com o número de página do leitor de PDF. Capa, falsa folha de rosto, folha de rosto, créditos, dedicatória e epígrafe não exibem fólio.
- **Sumário e listas com número de página (NBR 6027 e 6029):** o navegador não calcula a página de destino (`target-counter`), por isso a produção do PDF final é feita em dois passes:
  1. `htmlImpressao(livro, logos, obra, { reservar: true })` compõe o livro com o espaço do número já reservado. Mede-se em que página cai cada destino do sumário e das listas.
  2. `htmlImpressao(livro, logos, obra, { paginas: { alvo: página } })` compõe a versão final, com a mesma paginação.

  O botão "Gerar PDF" do painel imprime direto pelo navegador: sai com fólio, mas sem os números no sumário.
- **EPUB com paginação equivalente (EPUB 3 `page-list`, EPUB Accessibility 1.1):** cada bloco do livro tem um identificador provisório (`data-b`). A partir da página medida no PDF, `paginarEpub(epub, { bloco: página }, fonte, âncoras)` faz quatro coisas:
  - insere marcadores `doc-pagebreak` no EPUB;
  - gera a lista de páginas no `nav`;
  - declara `pageBreakMarkers` e `pageNavigation` nos metadados;
  - retira os identificadores provisórios.

  Com isso, o leitor pode ir à página N e citar o e-book pela mesma numeração do PDF.

## Marca da Editora

As três versões oficiais da marca ficam no site, em `editora/logos/`: `editora-cor.png` (colorida), `editora-pb.png` (preta) e `editora-branca.png` (branca), todas em PNG com fundo transparente. Para trocar uma versão, use a aba **Logomarcas** do painel: o arquivo novo é gravado no site e passa a valer para todos os livros.

Na mesma aba, escolha **livro a livro** onde a marca entra e qual versão usar em cada lugar. Os lugares são a folha de rosto, a falsa folha de rosto, o verso da folha de rosto (créditos), o colofão, a capa gerada pela Editora, a capa enviada pelos autores (como carimbo) e a tela de senha do HTML de leitura. Para cada lugar há cinco opções: Automática, Colorida, Preta, Branca ou Não usar.

- **Automática:** o motor mede o brilho do fundo. Sobre fundo escuro usa a branca. Sobre fundo claro usa a colorida na folha de rosto e nas capas, e a preta nas páginas internas.
- **Modo noturno do EPUB:** nos leitores em modo noturno, a marca troca sozinha para a versão branca.
- **PDF e HTML de leitura:** a página é sempre clara, então sai sempre a versão escolhida para fundo claro.
- **Carimbo na capa dos autores:** fica desligado por padrão. Quando ligado, o motor procura a área mais calma da capa (no topo, no rodapé ou em qualquer dos dois) para não cobrir título, nomes ou ilustração. Confira o resultado na prévia antes de publicar.
- **Padrão para novos livros:** o botão **Usar estas escolhas como padrão para novos livros** guarda a combinação atual. Cada livro novo começa com ela.
- **Testar sobre a cor:** mostra qual versão a escolha automática usaria sobre qualquer cor.

## HTML de leitura e cópias controladas

O botão **"HTML de leitura (cópia controlada)"** gera um arquivo único que abre em qualquer navegador, sem instalar nada e sem internet: fontes, imagens e ornamentos vêm embutidos.

- **Sem destinatário:** cópia de leitura simples, identificada pelo ISBN.
- **Com destinatário:** exemplar numerado e nominal. O número e o nome aparecem em todas as telas, e o conteúdo vai cifrado (AES-GCM 256, chave derivada da senha por PBKDF2-SHA-256 com 310 mil iterações). Sem a senha o texto não pode ser lido nem copiado do arquivo.
- **Registro:** cada exemplar entra no projeto (`obra.exemplares`) e no relatório de auditoria.
- **Senha:** envie-a à pessoa por um canal diferente do arquivo.
- **ISBN:** cada formato distribuído separadamente tem ISBN próprio (ISO 2108). Enquanto a versão HTML não tiver número registrado na Agência Brasileira do ISBN, o arquivo se identifica como cópia de leitura da edição em EPUB. Ao registrar, informe o número em "ISBN da versão HTML", na aba "Dados da obra".

## Tradução especializada (inglês, francês, espanhol e alemão)

A aba **Tradução** gera, a partir do livro já produzido em português, edições completas nos quatro idiomas, com a mesma estrutura e o mesmo projeto gráfico: capítulos, notas, tabelas, ilustrações, siglas, índice remissivo, sumário, páginas editoriais, EPUB, PDF e HTML de leitura (inclusive exemplares controlados com senha).

**Como usar**

1. Gere a edição em português na aba Produção. A tradução parte do texto já corrigido pelo editor.
2. Na aba Tradução, marque os idiomas e escolha a variante: en-US ou en-GB, fr-FR ou fr-CA, es-419 ou es-ES, de-DE.
3. Para cada idioma, preencha:
   - **Tradução:** nome que vai aos créditos.
   - **Revisor nativo:** quem revisou a tradução.
   - **ISBN próprio:** cada idioma e cada formato têm o seu.
   - **Título e subtítulo no idioma:** opcionais; em branco, o motor traduz.
   - **Glossário da Editora:** termos obrigatórios, um por linha (`Terra Indígena = Indigenous Land`).
4. Clique em **Estimar custo** e depois em **Traduzir os idiomas marcados**. Mantenha a página aberta durante o processo.

**O que o motor faz**

- **Glossário pesquisado.** O motor reúne candidatos no livro: siglas, termos do índice, títulos, legislação, nomes de órgãos e palavras em itálico. O serviço, com pesquisa na web, define o equivalente de cada um e registra a fonte. A prioridade são as denominações oficiais de instrumentos e órgãos internacionais (ONU, OIT, OEA, Corte Interamericana, UNESCO, OMPI). Para leis e órgãos brasileiros sem equivalente, usa a tradução descritiva consagrada. Etnônimos e palavras em línguas indígenas ficam como no original. O glossário fica guardado no projeto; use **Refazer o glossário** para pesquisá-lo de novo.
- **Tradução por segmentos.** A formatação vai em marcas numeradas: itálico, negrito, links, chamadas de nota, âncoras do índice e rótulos de tabela. O texto volta para o mesmo lugar do livro. Rótulos ("Table 2.1", "Chapter 3"), páginas editoriais e conectivos das referências ("Available at:", "Accessed on:") são traduzidos de forma fixa pelo motor. As referências bibliográficas ficam como no original (ABNT NBR 6023).
- **Verificação automática de cada segmento:**
  - todas as marcas presentes;
  - números preservados (com os separadores do idioma);
  - chamadas autor-data intactas;
  - nenhum português remanescente;
  - extensão compatível com o original;
  - nenhum travessão como pontuação.
  Segmento reprovado é refeito com o problema apontado.
- **Revisão bilíngue independente.** Um segundo passe, com papel de revisor nativo especialista, compara original e tradução e corrige sentido, terminologia, gramática e tipografia. Correção que quebre a formatação é recusada.
- **Tipografia do idioma.** Inglês usa “ ”. Francês usa « » e espaços inseparáveis antes de ; : ! ?. Espanhol usa « ». Alemão usa „ “. O hífen é o do próprio idioma, definido pelo atributo `lang`.
- **Nota da tradução.** Página automática que descreve as convenções adotadas, com a lista de termos-chave jurídicos e institucionais (português e idioma da edição).

**Resultados e controle de qualidade**

- **Relatório da tradução**, com:
  - o registro do processo;
  - os segmentos com apontamento;
  - as correções da revisão (antes e depois, com o motivo);
  - o glossário com as fontes;
  - a planilha bilíngue completa para a revisão humana;
  - o consumo e o custo estimado da API.
- **Auditoria da edição.** Aponta, além do que já se verifica em português:
  - revisor humano não registrado;
  - ISBN igual ao da edição em português;
  - trechos que ficaram sem tradução.
- **Memória de tradução.** Fica no navegador (IndexedDB). Use **Memória de tradução** para baixá-la e enviá-la ao revisor, que corrige o campo `traducao` mantendo as marcas. Depois use **Importar correções** e traduza de novo: os trechos corrigidos entram sem nova chamada à API.

**Limites**

- A tradução não tem fé pública. A tradução juramentada só pode ser feita e assinada por tradutor e intérprete público matriculado em Junta Comercial (Lei nº 14.195/2021).
- A ficha catalográfica (CIP) continua em português, com o título da edição traduzida. A ficha de cada edição deve ser elaborada pelo bibliotecário.

## Habilidades de tradução (inglês, espanhol e francês)

Todo o processo de tradução da Editora ficou registrado como habilidade do motor, em `editora/habilidades/`. O processo comum (`traducao-base.json`) foi consolidado na tradução de *Autodeterminação Cultural* para o inglês americano e reúne as etapas, as regras decididas pelo responsável técnico, as instruções dadas ao tradutor, ao revisor e ao auditor, as verificações automáticas, as ferramentas e o histórico de versões. Cada idioma tem a sua habilidade, que herda o processo comum e acrescenta as normas da língua, as verificações próprias e um glossário base com fonte em cada termo: `traducao-en.json` (inglês americano), `traducao-es.json` (espanhol, variante recomendada es-419) e `traducao-fr.json` (francês). O arquivo `manifesto.json` diz qual versão de cada uma está em vigor.

Ao traduzir, o motor aplica a habilidade do idioma em todas as etapas: o glossário base prevalece sobre a pesquisa automática (as decisões da Editora no cartão do idioma prevalecem sobre tudo); as regras e instruções entram nos pedidos de tradução, revisão e glossário; as verificações do idioma recusam o trecho com defeito (grafia britânica, "indigenous" com minúscula, falta de ¿ ou ¡, resíduo de português, "indigènes" fora do título da Convenção nº 169, desvio do glossário); depois da revisão bilíngue vem uma auditoria independente, feita por um auditor que não participou da tradução; e, se marcado no painel, uma verificação em fonte primária na web dos trechos com leis, datas e números, que só informa e não altera o texto. O relatório da tradução mostra a versão da habilidade aplicada e a situação de cada etapa, inclusive as que ficam a cargo do responsável técnico (bibliografia, correções do original, auditoria técnica final e registro no acervo).

A habilidade evolui pelo próprio motor, na aba Tradução, em "Habilidades de tradução do motor": **Ver processo** mostra e imprime tudo; **Registrar regra** cria uma nova versão com a regra; **Levar o glossário da Editora** incorpora ao glossário base os termos definidos no cartão do idioma; **Importar habilidade** aceita uma versão nova em .json; **Publicar para todos os ADM** grava no site a nova versão e o manifesto; **Verificar atualizações** recarrega do site. O motor consulta o manifesto a cada abertura e usa sempre a versão mais nova. Os parâmetros da habilidade permitem trocar, sem mexer no código, o modelo de linguagem (`modelo`), a ferramenta de pesquisa na web (`ferramentaWeb`), o número de rodadas de revisão (`rodadasRevisao`) e o tamanho dos lotes da auditoria (`loteAuditoria`).

### Tradução assistida, sem chave de API

Quem não tem chave de API traduz pela própria assinatura do Claude. Na aba Tradução, **📦 Tradução assistida (sem chave)** gera a edição em português, separa os trechos e baixa um pacote em JSON com os trechos que ainda faltam, divididos em lotes, junto com as instruções completas da habilidade do idioma (tradutor, revisor e auditor) e o glossário. O pacote vai para uma conversa com o Claude, que traduz, revisa e audita lote por lote e devolve um arquivo de resposta. **📥 Importar tradução assistida** confere cada trecho (identificador, original intacto e marcas de formatação) e grava na memória de tradução; números, chamadas autor-data e resíduos de português não recusam o trecho, viram apontamento no relatório. Ao clicar de novo em Tradução assistida, o motor baixa um novo pacote só com o que ainda falta ou compõe a edição, quando todos os trechos já estão na memória. Nenhuma chamada à API é feita nesse modo.

## Acervo da Editora (aba 📚 Acervo)

Controle dos livros publicados, como numa editora de e-books: títulos, edições, versões, ISBN, exemplares numerados e os arquivos de cada versão.

- **Sigilo**: o repositório do site é público. Por isso o catálogo (`editora/acervo/catalogo.cifrado.json`) e os arquivos (`editora/acervo/arquivos/*.bin`) são gravados cifrados (AES-GCM 256). Só abrem com a senha do ADM. Se a senha do ADM for trocada, use **🔑 Reproteger com a senha anterior** uma vez.
- **Títulos**: cada título recebe um código sequencial (ECET-0001, ECET-0002…), situação (em produção, em avaliação, aprovada, publicada, suspensa, esgotada, retirada) e lista de pendências: ISBN, aprovação do conselho, data de publicação, depósito legal na Biblioteca Nacional (Lei 10.994/2004, prazo de 30 dias) e arquivos.
- **Edições**: nova edição é conteúdo alterado (revista, ampliada) e exige novo ISBN para cada formato e nova aprovação. Cada edição guarda aprovação, depósito legal, registro de direitos autorais, ISBN por formato (EPUB, PDF, HTML, impresso), tiragem e preço.
- **Preparação**: antes do ISBN, o trabalho completo (livro, análises e fonte editorial) fica arquivado como versão de preparação (1.0-p1, 1.0-p2…). O cartão do título avisa que falta o lançamento.
- **Versões**: dentro da edição, 1.0 é o lançamento; 1.1, 1.2… são correções, reimpressões ou atualizações de arquivo, com o mesmo ISBN. Cada versão guarda os arquivos com a impressão digital SHA-256, conferida a cada download. Uma versão é a vigente.
- **ISBN**: lote de números recebidos da Agência Brasileira do ISBN, com validação do dígito verificador. Um ISBN nunca é atribuído a dois formatos ou edições, e um ISBN cancelado não volta a ser usado.
- **Exemplares numerados**: numeração sequencial por edição, com destinatário, contato, finalidade, formato e versão. Com o livro aberto no motor, **🎫 Emitir exemplar** gera o HTML de leitura numerado e protegido por senha e guarda uma cópia no acervo. Exemplar cancelado mantém o número, que não é reutilizado.
- **Senhas dos exemplares**: a senha de leitura de cada exemplar em HTML fica guardada no registro do exemplar, dentro do catálogo cifrado (botão 🔑; cada consulta vai para o histórico). Exemplares antigos sem senha registrada têm o botão “registrar senha”.
- **Emissão a partir do livro arquivado**: se a versão tem o projeto (.json) e o manuscrito arquivados, **🎫 Emitir exemplar** carrega o livro sozinho no motor (sem nova revisão automaticamente), gera o HTML com o próximo número e uma senha forte, guarda a cópia e a senha e baixa o arquivo. O botão **⚙ Carregar no motor** faz só o carregamento. No motor, o botão do HTML de leitura usa o acervo quando o título está cadastrado, para que a numeração seja uma só.
- **Do motor para o acervo**: depois de gerar o livro, **📚 Registrar no acervo** (aba Produção) guarda EPUB, relatório e projeto como nova versão. O projeto pode ser reaberto no motor pelo botão “abrir no motor”.
- **📄 Documentos**: arquivo cifrado dos documentos oficiais da Editora (resolução de criação, atos do conselho) e de cada obra (aprovação do conselho, declaração de ISBN da CBL, depósito legal, direitos autorais, contratos, autorizações de marca). Ao arquivar, as informações são aplicadas: o ISBN declarado entra no lote e na edição; a aprovação preenche a aprovação da edição; o depósito legal e os direitos vão para a edição; a resolução ou o ato do conselho pode atualizar o texto “Constituído e …” que sai nos créditos de todos os livros gerados pelo motor.
- **Ficha catalográfica da CBL**: a ficha oficial de cada obra fica em `ISBN_REGISTRADOS` (`cip`), no `motor_ebook.js`, e o PDF, em `docs/`. O motor reproduz o texto da CBL sem alteração na 1ª edição em português, e o Acervo arquiva o PDF em Documentos na primeira abertura pelo ADM.
- **DOI e correções de fato**: o DOI da 1ª edição em português fica em `ISBN_REGISTRADOS` (`doi`). Ao abrir ou gerar a obra, o motor preenche o campo “DOI já atribuído” quando ele está vazio, imprime o DOI nos créditos e o grava nos metadados do EPUB. As correções de fato já feitas na edição do site ficam em `correcoes` e são reaplicadas aos projetos arquivados, sem alterar o manuscrito. As traduções não recebem o DOI do original: cada uma tem o seu. Desde 01/01/2027 a obra registrada pode trazer também `refsEdit` (referências corrigidas) e `refsNovas` (referências incluídas), aplicadas do mesmo modo. As páginas de leitura do site usam `livro-web.css`, cópia de `livro.css` com os caminhos do site; ao mudar uma, mudar a outra.
- **📜 Portaria de aprovação**: ao marcar o título como “aprovada” (ou ao importar um título aprovado), o Acervo emite sozinho a portaria de aprovação do Conselho Editorial no modelo da Portaria nº 01/2025, com o próximo número do ano (01/2026, 02/2026…), arquiva o PDF como documento “aguardando assinatura” e baixa o arquivo. Assine no gov.br (assinador.iti.br) e use “✍ anexar versão assinada”: o Acervo confere a assinatura digital embutida, mostra o titular e a data, e só então registra a aprovação da edição. PDF sem assinatura é recusado. O botão “📜 Emitir portaria de aprovação” na edição emite manualmente. O texto da portaria fica em `editora/portaria.js` (fundamentos legais, nome da Editora Cacique Enir Terena, signatário e cargo).
- **Importar e exportar**: pacote `.zip` com `acervo.json` e os arquivos; catálogo, exemplares e ISBN em CSV; catálogo completo em JSON.
- **Histórico**: toda ação fica registrada com data e hora.

## Registro de auditorias

O botão **🗂 Registro de auditorias**, no topo do painel da Editora (ADM), abre o registro integral das auditorias de cada obra: resumo em números, rodadas (data, registro de versão, objetivo, método, resultado e ferramentas), ferramentas e modo de uso, pendências, arquivos integrais (relatórios, scripts, resultados das verificações e relatórios automáticos do motor, cada um com hash SHA-256), integridade dos arquivos finais e o relatório circunstanciado em PDF, datado e assinado pelo responsável técnico. Os arquivos ficam cifrados (AES-GCM 256, com a chave do acervo) em `editora/auditorias/<obra>/` e só são decifrados no painel, com a senha do ADM. O relatório circunstanciado também fica arquivado em Documentos, no Acervo.

## Metadados e registros da obra

O botão "🏷 Metadados e registros", na barra de ações do projeto, abre o módulo `metadados.js`. Ele lê os dados da obra (título, autores com o povo, ISBN de cada formato, CDD, palavras-chave, sinopse) e gera, sem depender de chave de API:

- **Como citar**, nas normas ABNT NBR 6023:2018 (livro impresso e livro digital), APA 7 e Chicago 17 autor-data, sempre com todos os autores, conforme a política da Editora;
- **RIS, BibTeX e CSL-JSON**, para Zotero, Mendeley, EndNote e LaTeX;
- **ONIX 3.0**, o padrão usado por livrarias, distribuidoras e plataformas de e-book: um produto por ISBN (EPUB, PDF, impresso), ligados entre si como formatos da mesma obra, com CDD, códigos Thema, palavras-chave, sinopse, capa e situação comercial;
- **Depósito de DOI na Crossref (schema 5.3.1)**: o livro e cada capítulo com o seu DOI (sufixo `.c01`, `.c02`…), ORCID dos autores e resumo. Requer o prefixo DOI do membro Crossref e o e-mail do depositante;
- **Marcações de indexação** (Google Acadêmico/Highwire e schema.org Book em JSON-LD), para o cabeçalho do leitor online.

Antes de gerar, o módulo confere a prontidão para o registro: ISBN com dígito verificador válido, ISBN distinto por formato e por idioma, formato do DOI, e-mail do depositante, número de páginas, CDD, Thema e a presença de autor indígena. Enquanto houver pendência grave, os arquivos ONIX e Crossref saem marcados como rascunho. Os dados de registro (prefixo DOI, e-mail, páginas, Thema, ORCID) ficam guardados no navegador.

Os leitores da obra *Autodeterminação Cultural* (português e inglês) já trazem as marcações de indexação, com a ligação entre a edição original e a tradução. Quando o ISBN e o DOI forem atribuídos, basta gerar as marcações de novo no módulo e substituir o bloco "Indexação acadêmica" no cabeçalho de cada leitor.

## Acessibilidade e normas ABNT na produção

Além do texto alternativo e das tabelas, a auditoria confere a hierarquia de títulos (sem saltar níveis), textos alternativos que são só o nome do arquivo, longos demais ou repetidos, links do tipo "clique aqui" e tabelas usadas só para diagramação (WCAG 2.1, EPUB Accessibility 1.1, LBI art. 68). Parágrafos que imitam lista com marcadores viram listas reais, que os leitores de tela anunciam como lista, e títulos vazios saem da navegação.

Nas referências, o motor aplica as correções de forma da NBR 6023:2018: retira os sinais < > dos endereços, grafa (org.), (coord.) e (ed.) em minúscula, [S. l.] e [s. n.] com espaço, "p." em vez de "pp.", edição como "2. ed.", mês abreviado na data de acesso e itálico em *In*, *et al.*, [*S. l.*] e [*s. n.*]. Também aponta referências com "et al." (a norma recomenda todos os autores, e a política da Editora é listar todos) e jurisprudência sem "julgado em", exigido pela atualização de 2025.

Nas citações, o padrão passou a ser "Conforme a NBR 10520:2023": a autoria entre parênteses fica em maiúsculas e minúsculas, como (Silva, 2020). Siglas de instituições continuam em maiúsculas, e o motor distingue sigla de sobrenome curto pela lista de referências. As opções antigas (pela maioria, AUTOR em maiúsculas, manter) continuam disponíveis.

## Avaliação, versões e depósito legal

No módulo "Metadados e registros" ficam, gravados no projeto da obra:

- **Avaliação da obra**: modalidade (por pares duplo-cego, simples-cego, aberta, ou pelo Conselho Editorial), número de pareceres, decisão, data e ato de aprovação. Quando aprovada, os créditos do livro trazem a frase "Obra avaliada por pares... e aprovada pelo Conselho Editorial em...". Os nomes dos pareceristas não são publicados.
- **Histórico de versões**: cada versão com data e o que mudou, impresso nos créditos.
- **Depósito legal**: data de publicação, condição de acesso, titular dos direitos, data do envio e número do recibo. O motor confere as exigências da Instrução Normativa FBN nº 001/2026 (resumo de no mínimo 500 caracteres, de 3 a 10 palavras-chave, ORCID quando houver), conta o prazo de 30 dias corridos e gera a ficha para o depósito, com os metadados do Anexo I e o passo a passo: livro só digital, um exemplar em PDF/A-2 ou PDF/A-3, gravado em CD ou DVD e entregue ao Protocolo da FBN. O EPUB não está entre os formatos aceitos.

A falta da avaliação e o prazo do depósito aparecem também no relatório de pendências.

## Línguas indígenas no texto

Palavras e trechos em Terena, Kaiowá, Kadiwéu, Ofayé, Guarani ou em línguas estrangeiras recebem o código de língua (ISO 639-3) no livro. Com isso, o leitor de tela troca a pronúncia, a hifenização do português não corta essas palavras e a tradução automática não as traduz. Há três formas de marcar:

- **Lista da obra**: no campo "Palavras em línguas indígenas ou estrangeiras", uma por linha, no formato `palavra; código` (por exemplo, `ter` para Terena, `kgk` para Kaiowá, `kbc` para Kadiwéu, `opy` para Ofayé). Todas as ocorrências no texto são marcadas, menos nas referências.
- **No manuscrito**: trechos longos escritos assim no Word, `[[ter: trecho em Terena]]`. A marcação some no livro e o trecho fica identificado. Marcação malformada aparece como pendência grave, para não ficar visível no livro.
- **Tabela bilíngue**: uma tabela cuja primeira linha traz os nomes das línguas (por exemplo, "Terena" e "Português") vira texto paralelo, com cada coluna marcada na sua língua.

As línguas usadas entram também nos metadados do EPUB (`dc:language`).

## Leitor online: citar e ler sem internet

Os leitores da obra (português e inglês) carregam `leitor-extras.js`, comum a todos os livros:

- **Citar**: mostra a referência da obra em ABNT NBR 6023:2018, APA 7 e Chicago autor-data, com todos os autores, e baixa os arquivos RIS e BibTeX. Os dados vêm das marcações de indexação do cabeçalho da página, então mudam sozinhos quando o ISBN ou o DOI forem acrescentados.
- **Sem internet**: guarda o livro inteiro no aparelho (páginas, miniaturas e texto para busca) e registra o `sw.js` da pasta `editora/`. Depois disso, a página abre e a busca funciona sem conexão. O leitor só usa o que foi guardado de propósito e oferece o botão para retirar o livro do aparelho. A edição em português ocupa cerca de 80 MB.

## Preservação e DOI gratuito

No módulo "Metadados e registros", a seção "Preservação e DOI gratuito" gera os metadados para o Zenodo, repositório do CERN que guarda o arquivo a longo prazo e atribui DOI sem custo. O DOI recebido é informado no campo "DOI já atribuído" e passa a valer nas citações, no ONIX e nas marcações de indexação. Para acesso aberto no Zenodo a obra precisa de uma licença Creative Commons; com "todos os direitos reservados", o depósito fica restrito. Há também um atalho para arquivar a página do leitor no Internet Archive.

Na tradução assistida, sem chave de API, o alinhamento do índice remissivo agora é feito no próprio navegador: o motor procura, nos trechos traduzidos onde o termo original aparece, a forma mais parecida com o termo proposto e usa a forma do texto.

## Conferência automática do motor (GitHub Actions)

A cada alteração no motor, o fluxo `.github/workflows/motor-editorial.yml` produz o livro de teste (`editora/testes/manuscrito-teste.docx`, conteúdo fictício que exercita cada regra) e confere:

1. **Regressão**: o resultado (situação, ocorrências da auditoria, correções automáticas, seções, línguas marcadas e marcas no EPUB) é comparado com `editora/testes/esperado.json`. Se algo mudou sem querer, o fluxo falha e mostra a diferença. Quando a mudança é intencional, rode `python3 editora/testes/testar_motor.py --atualizar` e inclua o novo esperado no commit.
2. **EPUBCheck 5.3** (W3C), o validador oficial do EPUB.
3. **Ace** (DAISY), que testa a acessibilidade do EPUB (contraste, estrutura, links, metadados).
4. **PDF/A-2b**: o PDF do livro é convertido por `editora/ferramentas/pdfa.py` (Ghostscript) e validado no **veraPDF**.

Os arquivos gerados ficam disponíveis por 14 dias na página da execução, em "Artifacts". Os livros reais do Acervo continuam criptografados e não passam por esse fluxo.

### PDF/A de um livro real

Em qualquer computador com Ghostscript e Python (`pip install pikepdf`):

    python3 editora/ferramentas/pdfa.py livro.pdf livro-pdfa.pdf --titulo "Título: subtítulo" --autores "Nome 1; Nome 2" --assunto "sinopse" --chaves "a; b; c"

O script grava título, todos os autores, editora, sinopse e palavras-chave nos metadados, sem nome de programa, e confere a identificação PDF/A, o perfil de cor e as fontes incorporadas. O PDF/A-2b não guarda as etiquetas de acessibilidade do PDF original; para leitura acessível, o EPUB continua sendo o formato indicado.

## Modo texto do leitor

Cada obra publicada tem, além do leitor de páginas, uma página de leitura em texto corrido (`leitura.html`), gerada do EPUB por `editora/ferramentas/leitura_texto.py`:

    python3 editora/ferramentas/leitura_texto.py livro.epub editora/<obra>             # português
    python3 editora/ferramentas/leitura_texto.py livro-en.epub editora/<obra>/en --idioma en --css ../../livro.css

A página traz títulos, listas, tabelas, notas e marcações de língua do EPUB, letra ajustável, temas claro, sépia e escuro, e marcadores de página localizados pelo texto de cada página do PDF (`texto.json`). O botão "Texto" do leitor abre o modo texto na mesma página, e "Ver como livro impresso" volta ao leitor na página que estava na tela. A página passou no axe (WCAG 2.1 AA) nos três temas, é incluída na leitura sem internet e é indicada aos buscadores (`citation_fulltext_html_url`, `sitemap.xml`). Regenere a página sempre que sair uma nova versão do livro.

## Consistência do texto

A auditoria aponta, sem corrigir sozinha (a forma certa depende do autor e, para nomes de povos e pessoas, da comunidade):

- **nomes próprios escritos de formas diferentes** por acento, hífen ou espaço (por exemplo, "Guarani-Kaiowá", "Guarani Kaiowá" e "Guarani-Kaiowa"), ignorando títulos de obras em itálico, citações, notas bibliográficas, a lista de siglas e trechos em outra língua;
- **palavras repetidas em sequência** ("palavra palavra");
- **datas impossíveis** ("31/02/2020", "30 de fevereiro").

Toda segunda-feira, o fluxo `.github/workflows/links-obras.yml` confere os endereços citados nas obras publicadas e lista no resumo da execução os quebrados (página inexistente, domínio que não existe mais).

## Comparação entre versões e errata

No módulo "Metadados e registros", em "Histórico de versões", o botão "Comparar com o EPUB da versão anterior" compara o EPUB escolhido com a edição gerada agora no motor (`comparar.js`). O motor alinha os parágrafos das duas versões, marca palavra a palavra o que saiu e o que entrou e baixa um relatório com:

- o resumo ("3 parágrafos corrigidos, 1 incluído"), que pode ser usado na descrição da última versão do histórico;
- o rascunho da errata, com a seção, "onde se lê" e "leia-se";
- todas as mudanças, seção por seção.

A comparação do livro inteiro leva cerca de um segundo. A página exata de cada correção deve ser conferida no PDF antes de publicar a errata.

## Ouvir no modo texto

O modo texto tem o botão "Ouvir" (`leitura-ouvir.js`, comum a todas as obras): lê em voz alta com a voz do aparelho, frase a frase, destacando a frase lida e rolando o texto. Começa no parágrafo que está na tela; durante a leitura, tocar num parágrafo recomeça dali; há pausa, parada (também com Esc) e velocidade de 0,8× a 1,5×. Trechos marcados com outra língua usam a voz dessa língua, quando o aparelho tem uma. As línguas indígenas não têm voz sintética, e esses trechos são lidos com a voz do texto principal; a leitura fiel em Terena depende de gravações feitas por falantes.

## Catálogo OPDS

`editora/opds.xml` (OPDS 1.2) e `editora/opds.json` (OPDS 2.0) são gerados de `catalogo.json` por `editora/ferramentas/opds.py`. Em aplicativos de leitura como KOReader, Moon+ Reader, Thorium e Aldiko, basta adicionar o endereço `https://institutocaciqueenirterena.com.br/editora/opds.xml` como catálogo para ver as obras da Editora, com capa, autores, sinopse e ISBN. O download direto aparece quando a obra tem arquivo público (campos `pdf` ou `epub` no catálogo); as demais abrem na leitura online. Rode o gerador de novo sempre que o catálogo mudar.

## Cópia de segurança automática do projeto

Com o ADM aberto, o Acervo grava a cada 10 minutos, quando há mudança, uma cópia cifrada do projeto aberto no motor em `editora/acervo/copias/` (um arquivo por obra, com nome derivado do título por SHA-256, sem revelar o título). A capa, que é grande e quase nunca muda, vai num arquivo à parte, gravado só quando muda; cada cópia do projeto ocupa poucos KB. Cada gravação substitui a anterior, e o histórico do repositório guarda as versões antigas. Na aba "Importar e exportar" do Acervo ficam a data da última cópia, o botão "Fazer cópia agora" e a lista de cópias guardadas, com "Restaurar no motor".

## Arquivos para gráfica

`editora/ferramentas/grafica.py` prepara a impressão:

- **Miolo**: `python3 grafica.py miolo livro.pdf miolo-grafica.pdf` acrescenta 3 mm de sangria em volta de cada página e grava as caixas de corte (TrimBox) e de sangria (BleedBox), que as gráficas usam para cortar.
- **Capa aberta**: `python3 grafica.py capa --paginas 415 --papel offset90 --imagem capa.jpg --titulo "..." --autores "A; B" --sinopse "..." [--isbn ...] --saida capa` calcula a lombada pelo número de folhas e pela espessura aproximada do papel (offset 75, 90 e 120 g, pólen 80 e 90 g, couchê 115 g; com `--espessura` vale o valor informado pela gráfica) e gera dois arquivos: a arte (contracapa com sinopse, todos os autores e código de barras do ISBN; lombada com o título de cima para baixo, conforme a ABNT NBR 12225; frente com a imagem da capa; sangria e marcas de corte e de dobra) e o gabarito, com as linhas de corte, dobra, sangria e margem de segurança. Sem ISBN, fica reservado o espaço do código de barras. Se a imagem da capa não tiver a proporção da frente do livro, a ferramenta avisa e encaixa a imagem pela altura.

A espessura do papel varia por fabricante: confirme a lombada com a gráfica antes de fechar a capa.

## Estatísticas de leitura sem rastrear pessoas

`editora/contagem.js` conta as aberturas das obras e o uso dos recursos (modo texto, ouvir, citar, sem internet, baixar RIS e BibTeX) por um pixel do GoatCounter, sem cookies, sem identificador do leitor e sem dados pessoais. Navegadores com "Não rastrear" ou Global Privacy Control não enviam nada. **Está desligado**: para ativar, crie a conta gratuita em goatcounter.com (uso sem fins lucrativos) e escreva em `ENDERECO`, no início do arquivo, o endereço de contagem (por exemplo, `https://icet.goatcounter.com/count`). Os números aparecem no painel do GoatCounter e servem aos relatórios ao IFMS e à CAPES.

## Módulos do motor

As regras de revisão (normalização das referências pela NBR 6023, marcação de línguas, conferência de consistência e auditoria de acessibilidade complementar) ficam em `editora/motor-regras.js`, carregado antes de `motor_ebook.js`. O motor entrega a elas só as funções auxiliares de que precisam. A conferência automática do GitHub prova, a cada alteração, que a separação não muda o resultado do livro de teste.

## Formatos de manuscrito

O motor reconhece o tipo pelo conteúdo do arquivo, não só pela extensão, e aceita:

- **documentos**: Word (.docx, .docm, .dotx, .doc), LibreOffice (.odt, .ott, .fodt), RTF, PDF com texto, EPUB, Pages, LaTeX, Markdown, AsciiDoc, Org, reStructuredText, texto puro e HTML;
- **digitalizados**: PDF digitalizado e fotos das páginas (.jpg, .png, .webp, .gif, .bmp, .tif, .heic), lidos pelo serviço quando há chave e, sem chave, pelo reconhecimento de texto do próprio navegador (Tesseract, em português). Letra à mão só é reconhecida com fidelidade pelo serviço;
- **apresentações** (.pptx, .odp): cada slide vira uma seção, com o título do slide;
- **planilhas** (.xlsx, .ods, .csv, .tsv): cada folha vira uma tabela;
- **e-mail e página salva** (.eml, .mht, .mhtml), com as imagens embutidas.

Para formatos que o navegador não consegue ler (WordPerfect, Works, Publisher, Keynote, Numbers, DjVu, XPS, InDesign, atalhos do Google Docs), o motor explica como exportar para Word ou PDF.

**Vários arquivos**: é possível escolher ou arrastar vários arquivos de uma vez (por exemplo, um capítulo de cada autor) ou enviar um .zip. Os arquivos são lidos na ordem dos nomes, em ordem natural (1, 2, 10), juntados num manuscrito só e guardados juntos; as notas de cada arquivo continuam no seu capítulo. Para mudar a ordem, numere os nomes (01, 02, 03…). Fotos de páginas enviadas juntas formam um único texto, na ordem dos nomes.
