#!/usr/bin/env python3
"""Modo texto do leitor online: gera leitura.html (texto corrido, acessível e indexável) a partir do EPUB da obra.

O texto, os títulos, as listas, as tabelas, as notas e as marcações de língua vêm do EPUB. Os marcadores de
página (id="pg-N") são localizados comparando o início de cada página do texto.json do leitor (extraído do PDF)
com o texto corrido, para o leitor de páginas abrir o modo texto no mesmo ponto e para citar por página.

Uso: python3 leitura_texto.py livro.epub pasta-da-obra [--idioma pt-BR] [--css ../livro.css]
     (a pasta da obra é a do leitor: contém index.html e texto.json; grava leitura.html e leitura-img/)
"""
import argparse, json, os, posixpath, re, shutil, sys, unicodedata, zipfile
from bs4 import BeautifulSoup

SALTO = 2500  # palavras: cerca de seis páginas à frente da última localizada
BLOCOS = ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'td', 'th', 'figcaption', 'caption', 'dt', 'dd', 'blockquote']
PULAR = {'cover', 'halftitlepage'}

TX = {
    'pt': {'pular': 'Ir para o texto', 'sumario': 'Sumário', 'paginas': 'Ver como livro impresso', 'letra': 'Tamanho da letra',
           'menor': 'Diminuir a letra', 'maior': 'Aumentar a letra', 'tema': 'Cores', 'claro': 'Claro', 'sepia': 'Sépia', 'escuro': 'Escuro',
           'pag': 'Página', 'topo': 'Voltar ao início', 'modo': 'Leitura em texto corrido', 'desc': 'Texto integral para leitura no celular, com leitor de tela e letra ajustável.'},
    'en': {'pular': 'Skip to text', 'sumario': 'Contents', 'paginas': 'View as printed book', 'letra': 'Text size',
           'menor': 'Smaller text', 'maior': 'Larger text', 'tema': 'Colours', 'claro': 'Light', 'sepia': 'Sepia', 'escuro': 'Dark',
           'pag': 'Page', 'topo': 'Back to top', 'modo': 'Plain text reading', 'desc': 'Full text for reading on phones, with screen readers and adjustable text size.'},
}


def norm(s):
    s = s.replace('\u00ad', '')
    s = re.sub(r'[\u2010\u2011-]\s*\n\s*', '', s)  # hifenização de fim de linha no PDF
    s = unicodedata.normalize('NFD', s.lower())
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.findall(r'[a-z0-9]+', s)


def ler_epub(caminho):
    z = zipfile.ZipFile(caminho)
    cont = BeautifulSoup(z.read('META-INF/container.xml'), 'xml')
    opf_path = cont.find('rootfile')['full-path']
    base = posixpath.dirname(opf_path)
    opf = BeautifulSoup(z.read(opf_path), 'xml')
    itens = {i['id']: i for i in opf.find_all('item')}
    spine = [itens[r['idref']]['href'] for r in opf.find('spine').find_all('itemref')]
    return z, base, spine


def montar(epub, pasta, idioma, css):
    z, base, spine = ler_epub(epub)
    lng = 'en' if idioma.startswith('en') else 'pt'
    corpo = BeautifulSoup('<div id="texto"></div>', 'html.parser')
    raiz = corpo.find(id='texto')
    imgs_dir = os.path.join(pasta, 'leitura-img')
    if os.path.exists(imgs_dir):
        shutil.rmtree(imgs_dir)
    os.makedirs(imgs_dir)
    vistos_ids, copiados = set(), {}
    for href in spine:
        arq = posixpath.join(base, href)
        doc = BeautifulSoup(z.read(arq), 'html.parser')
        body = doc.find('body')
        if body is None or (body.get('epub:type', '') in PULAR):
            continue
        sid = 'sec-' + re.sub(r'[^a-z0-9-]', '', posixpath.splitext(posixpath.basename(href))[0].lower())
        sec = corpo.new_tag('section', id=sid)
        if body.get('epub:type'):
            sec['data-tipo'] = body['epub:type']
        for filho in list(body.children):
            sec.append(filho)
        # links internos: arquivo.xhtml#id -> #id ; arquivo.xhtml -> #sec-arquivo
        for a in sec.find_all('a', href=True):
            h = a['href']
            if re.match(r'^[a-z]+:', h):
                continue
            m = re.match(r'^(?:[^#]*/)?([^#/]+\.xhtml)?(#.*)?$', h)
            if m:
                a['href'] = m.group(2) or ('#sec-' + re.sub(r'[^a-z0-9-]', '', posixpath.splitext(m.group(1) or '')[0].lower()))
        # imagens copiadas para leitura-img/
        for im in sec.find_all('img', src=True):
            src = posixpath.normpath(posixpath.join(posixpath.dirname(arq), im['src']))
            if src not in copiados:
                nome = posixpath.basename(src)
                try:
                    open(os.path.join(imgs_dir, nome), 'wb').write(z.read(src))
                except KeyError:
                    continue
                copiados[src] = 'leitura-img/' + nome
            im['src'] = copiados[src]
            im['loading'] = 'lazy'
        for e in sec.find_all(id=True):
            if e['id'] in vistos_ids:
                e['id'] = sid + '-' + e['id']
            vistos_ids.add(e['id'])
        for e in sec.find_all(attrs={'xml:lang': True}):
            del e['xml:lang']
        raiz.append(sec)
    return corpo, raiz, len(copiados), lng


def marcar_paginas(corpo, raiz, texto_json):
    paginas = json.load(open(texto_json))
    blocos, palavras, inicio = [], [], []
    for b in raiz.find_all(BLOCOS):
        if b.find(BLOCOS):
            continue  # só os blocos mais internos
        w = norm(b.get_text(' '))
        if not w:
            continue
        blocos.append(b); inicio.append(len(palavras)); palavras.extend(w)
    fluxo = ' ' + ' '.join(palavras) + ' '
    # posição de cada palavra no texto do fluxo, para converter índice de caractere em índice de palavra
    offs, p = [], 1
    for w in palavras:
        offs.append(p); p += len(w) + 1
    import bisect
    pos_ant, achadas = 0, 0
    for n, txt in enumerate(paginas, start=1):
        w = norm(txt)
        if len(w) < 8:
            continue
        achou = None
        for ini in range(0, min(40, len(w) - 6)):
            jan = ' ' + ' '.join(w[ini:ini + 7]) + ' '
            ini_c = offs[pos_ant] - 1 if pos_ant < len(offs) else len(fluxo)
            fim_c = offs[min(len(offs) - 1, pos_ant + SALTO)] if offs else len(fluxo)
            c = fluxo.find(jan, ini_c, fim_c + len(jan))  # salto limitado: sumário e índice não puxam a busca para longe
            if c >= 0:
                wi = bisect.bisect_left(offs, c + 1)
                # a página começa ini palavras antes da janela encontrada (cabeçalho e fólio já excluídos)
                achou = max(pos_ant, wi - ini) if ini < 6 else wi
                break
        if achou is None:
            continue
        bi = max(0, bisect.bisect_right(inicio, achou) - 1)
        alvo = blocos[bi]
        if alvo.find_previous_sibling('span', attrs={'data-pg': True}) is not None and alvo.find_previous_sibling('span', attrs={'data-pg': True}).get('data-pg') == str(n):
            continue
        sp = corpo.new_tag('span', id='pg-%d' % n, role='doc-pagebreak')
        sp['aria-label'] = str(n); sp['data-pg'] = str(n); sp['class'] = 'pg'
        if alvo.parent is not None and alvo.parent.name in ('ul', 'ol', 'dl', 'tr', 'tbody', 'thead', 'table'):
            alvo.insert(0, sp)  # dentro do item: listas e tabelas só aceitam itens como filhos diretos
        else:
            alvo.insert_before(sp)
        pos_ant = achou; achadas += 1
    return achadas, len(paginas)


PAGINA = """<!DOCTYPE html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{titulo} · {modo}</title>
<meta name="description" content="{desc}">
<link rel="alternate" href="./" title="{paginas}">
{meta}
<link rel="stylesheet" href="{css}">
<style>
:root{{--fundo:#fffdf8;--tinta:#1c140c;--marca:#8C2F1C;--suave:#6b5a4c}}
html[data-tema="sepia"]{{--fundo:#f4ead6;--tinta:#2a1d10;--suave:#6b5537}}
html[data-tema="escuro"]{{--fundo:#15110d;--tinta:#ece3d6;--marca:#e7a27d;--suave:#b8a998}}
html{{background:var(--fundo);color:var(--tinta);font-size:calc(100% * var(--esc,1))}}
body{{margin:0;background:var(--fundo);color:var(--tinta)}}
#texto{{max-width:38em;margin:0 auto;padding:1.2em 1.1em 4em}}
#texto section{{margin-bottom:3em}}
#texto img{{max-width:100%;height:auto}}
html[data-tema="escuro"] #texto a{{color:var(--marca)}}
html[data-tema="escuro"] #texto img:not([role="presentation"]){{background:#fff}}
.barra{{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;gap:.4em;align-items:center;justify-content:center;padding:.5em;background:var(--fundo);border-bottom:1px solid rgba(127,127,127,.3);font:14px/1.3 system-ui,sans-serif}}
.barra a,.barra button{{font:inherit;color:var(--tinta);background:transparent;border:1px solid rgba(127,127,127,.45);border-radius:6px;padding:.35em .7em;text-decoration:none;cursor:pointer}}
.barra button[aria-pressed="true"]{{border-color:var(--marca);color:var(--marca)}}
.pular{{position:absolute;left:-999px}}.pular:focus{{left:1em;top:1em;z-index:9;background:var(--fundo);padding:.5em}}
.pg{{display:block;text-align:right;font:12px system-ui,sans-serif;color:var(--suave);border-top:1px dotted rgba(127,127,127,.5);margin:1.2em 0 .4em;padding-top:.2em}}
.pg::before{{content:"{pag} " attr(aria-label)}}
:focus-visible{{outline:2px solid var(--marca);outline-offset:2px}}
[id]{{scroll-margin-top:6.5em}}
#texto nav.sumario li,#texto nav.sumario a{{text-align:left;text-align-last:left}}
@media (max-width:600px){{#texto p,#texto li,#texto h1,#texto h2,#texto h3,#texto h4{{text-align:left;text-align-last:left}}}}
html[data-tema="escuro"] #texto h1,html[data-tema="escuro"] #texto h2,html[data-tema="escuro"] #texto h3,html[data-tema="escuro"] #texto h4,html[data-tema="escuro"] #texto h5,html[data-tema="escuro"] #texto h6,html[data-tema="escuro"] #texto p,html[data-tema="escuro"] #texto li,html[data-tema="escuro"] #texto td,html[data-tema="escuro"] #texto th,html[data-tema="escuro"] #texto caption,html[data-tema="escuro"] #texto figcaption,html[data-tema="escuro"] #texto dt,html[data-tema="escuro"] #texto dd{{color:var(--tinta)}}
html[data-tema="escuro"] #texto .indicativo,html[data-tema="escuro"] #texto .s-num,html[data-tema="escuro"] #texto .rotulo-cap,html[data-tema="escuro"] #texto a.noteref,html[data-tema="escuro"] #texto .chamadas,html[data-tema="escuro"] #texto .chamada{{color:var(--marca)}}
html[data-tema="sepia"] #texto .indicativo,html[data-tema="sepia"] #texto .s-num,html[data-tema="sepia"] #texto .rotulo-cap,html[data-tema="sepia"] #texto a.noteref,html[data-tema="sepia"] #texto .chamadas,html[data-tema="sepia"] #texto .chamada{{color:#885622}}
html[data-tema="escuro"] #texto table,html[data-tema="escuro"] #texto td,html[data-tema="escuro"] #texto th{{border-color:#5a4d40;background:transparent}}
</style>
</head>
<body>
<a class="pular" href="#texto">{pular}</a>
<nav class="barra" aria-label="{modo}">
<a href="#sec-sumario">{sumario}</a>
<a href="./" id="ir-paginas">{paginas}</a>
<span role="group" aria-label="{letra}"><button type="button" data-esc="-1" aria-label="{menor}">A&minus;</button> <button type="button" data-esc="1" aria-label="{maior}">A+</button></span>
<span role="group" aria-label="{tema}"><button type="button" data-tema="claro">{claro}</button> <button type="button" data-tema="sepia">{sepia}</button> <button type="button" data-tema="escuro">{escuro}</button></span>
</nav>
<main>
{corpo}
</main>
<script src="{ouvir}" defer></script>
<script src="{contagem}" defer></script>
<script>
(function(){{
var h=document.documentElement;function ls(k,v){{try{{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}}catch(e){{return null}}}}
var esc=+(ls('icet_txt_esc')||1),tema=ls('icet_txt_tema')||'claro';
function aplicar(){{h.style.setProperty('--esc',esc);h.setAttribute('data-tema',tema);document.querySelectorAll('[data-tema]').forEach(function(b){{if(b.tagName==='BUTTON')b.setAttribute('aria-pressed',b.getAttribute('data-tema')===tema)}})}}
aplicar();
document.querySelectorAll('[data-esc]').forEach(function(b){{b.addEventListener('click',function(){{esc=Math.min(2,Math.max(.8,Math.round((esc+.1*b.getAttribute('data-esc'))*10)/10));ls('icet_txt_esc',esc);aplicar()}})}});
document.querySelectorAll('button[data-tema]').forEach(function(b){{b.addEventListener('click',function(){{tema=b.getAttribute('data-tema');ls('icet_txt_tema',tema);aplicar()}})}});
/* página pedida pelo leitor: se não houver marcador exato, vai ao anterior mais próximo */
function irPagina(){{var m=/^#pg-(\\d+)$/.exec(location.hash);if(!m||document.getElementById('pg-'+m[1]))return;for(var n=+m[1]-1;n>0;n--){{var e=document.getElementById('pg-'+n);if(e){{e.scrollIntoView();return}}}}}}
irPagina();window.addEventListener('hashchange',irPagina);
/* "ver como livro impresso" abre o leitor de páginas na página que está na tela */
document.getElementById('ir-paginas').addEventListener('click',function(ev){{var ps=document.querySelectorAll('.pg'),n=0;for(var i=0;i<ps.length;i++){{if(ps[i].getBoundingClientRect().top>innerHeight*.4)break;n=ps[i].getAttribute('data-pg')}}if(n){{try{{localStorage.setItem('icet_ir_pagina',n)}}catch(e){{}}}}}});
}})();
</script>
</body>
</html>
"""


def cabecalho(index_html):
    """Copia as marcações de indexação (citation_* e JSON-LD) do leitor de páginas."""
    s = open(index_html, encoding='utf-8').read()
    m = re.search(r'<!-- Indexação acadêmica.*?</script>', s, re.S)
    titulo = re.search(r'<title>(.*?)(?: · .*)?</title>', s).group(1)
    return (m.group(0) if m else ''), titulo


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('epub'); ap.add_argument('pasta')
    ap.add_argument('--idioma', default='pt-BR'); ap.add_argument('--css', default='../livro.css')
    a = ap.parse_args()
    corpo, raiz, nimg, lng = montar(a.epub, a.pasta, a.idioma, a.css)
    achadas, total = marcar_paginas(corpo, raiz, os.path.join(a.pasta, 'texto.json'))
    meta, titulo = cabecalho(os.path.join(a.pasta, 'index.html'))
    t = TX[lng]
    pasta_js = a.css.rsplit('/', 1)[0] + '/' if '/' in a.css else ''
    ouvir, contagem = pasta_js + 'leitura-ouvir.js?v=20261219c', pasta_js + 'contagem.js?v=20261219a'
    html = PAGINA.format(lang=a.idioma, titulo=titulo, meta=meta, css=a.css, ouvir=ouvir, contagem=contagem, corpo=str(raiz), **t)
    open(os.path.join(a.pasta, 'leitura.html'), 'w', encoding='utf-8').write(html)
    print('leitura.html: %d KB, %d imagens, marcadores em %d de %d páginas' % (len(html.encode()) // 1024, nimg, achadas, total))


if __name__ == '__main__':
    main()
