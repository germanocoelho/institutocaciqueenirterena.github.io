#!/usr/bin/env python3
"""Catálogo OPDS da Editora Cacique Enir Terena, gerado de editora/catalogo.json.

Grava editora/opds.xml (OPDS 1.2, lido por KOReader, Moon+ Reader, Thorium, Aldiko e outros) e
editora/opds.json (OPDS 2.0). Cada obra publicada entra com capa, autores (todos), sinopse, ISBN, idioma,
link de leitura online e, quando houver arquivo público (pdf ou epub no catálogo), link de download livre.
Rode de novo sempre que o catálogo mudar:  python3 editora/ferramentas/opds.py
"""
import datetime, json, os, re
from xml.sax.saxutils import escape as x

AQUI = os.path.dirname(os.path.abspath(__file__))
ED = os.path.abspath(os.path.join(AQUI, '..'))
SITE = 'https://institutocaciqueenirterena.com.br/editora/'
NOME = 'Editora Cacique Enir Terena'


def url(rel):
    if not rel:
        return ''
    if re.match(r'^https?://', rel):
        return rel
    from urllib.parse import urljoin
    return urljoin(SITE, rel)


def pessoa(s):
    return re.sub(r'\s*\([^)]*\)\s*$', '', s).strip()


def main():
    cat = json.load(open(os.path.join(ED, 'catalogo.json'), encoding='utf-8'))
    obras = [o for o in cat.get('publicadas', []) if o.get('situacao', 'publicada') == 'publicada']
    agora = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    atualizado = cat.get('atualizado', agora).replace('.000Z', 'Z')
    # OPDS 1.2 (Atom)
    e = ['<?xml version="1.0" encoding="UTF-8"?>',
         '<feed xmlns="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/terms/" xmlns:opds="http://opds-spec.org/2010/catalog">',
         '  <id>urn:uuid:icet-editora-catalogo</id>', '  <title>%s</title>' % x(NOME),
         '  <subtitle>Selo editorial de autoria indígena do Instituto Cacique Enir Terena (ICET). Leitura aberta e gratuita.</subtitle>',
         '  <updated>%s</updated>' % atualizado, '  <author><name>%s</name><uri>%s</uri></author>' % (x(NOME), SITE),
         '  <link rel="self" href="%sopds.xml" type="application/atom+xml;profile=opds-catalog;kind=acquisition"/>' % SITE,
         '  <link rel="start" href="%sopds.xml" type="application/atom+xml;profile=opds-catalog;kind=acquisition"/>' % SITE]
    pubs = []
    for o in obras:
        tit = o['titulo'] + (': ' + o['subtitulo'] if o.get('subtitulo') else '')
        autores = [pessoa(a) for a in o.get('autores', [])] or [pessoa(a) for a in o.get('editores', [])]
        ident = 'urn:isbn:' + re.sub(r'\D', '', o['isbn']) if o.get('isbn') else 'urn:icet:' + o['id']
        e.append('  <entry>')
        e += ['    <id>%s</id>' % ident, '    <title>%s</title>' % x(tit), '    <updated>%s</updated>' % atualizado]
        e += ['    <author><name>%s</name></author>' % x(a) for a in autores]
        e += ['    <dc:language>pt</dc:language>', '    <dc:publisher>%s</dc:publisher>' % x(NOME)]
        if o.get('isbn'):
            e.append('    <dc:identifier>urn:isbn:%s</dc:identifier>' % re.sub(r'\D', '', o['isbn']))
        if o.get('sinopse'):
            e.append('    <summary>%s</summary>' % x(o['sinopse']))
        if o.get('capa'):
            tipo = 'image/webp' if o['capa'].endswith('.webp') else 'image/jpeg'
            e += ['    <link rel="http://opds-spec.org/image" href="%s" type="%s"/>' % (x(url(o['capa'])), tipo),
                  '    <link rel="http://opds-spec.org/image/thumbnail" href="%s" type="%s"/>' % (x(url(o['capa'])), tipo)]
        if o.get('epub'):
            e.append('    <link rel="http://opds-spec.org/acquisition/open-access" href="%s" type="application/epub+zip"/>' % x(url(o['epub'])))
        if o.get('pdf'):
            e.append('    <link rel="http://opds-spec.org/acquisition/open-access" href="%s" type="application/pdf"/>' % x(url(o['pdf'])))
        if o.get('leitura'):
            e.append('    <link rel="alternate" href="%s" type="text/html" title="Ler online"/>' % x(url(o['leitura'])))
        e.append('  </entry>')
        links = [{'rel': 'http://opds-spec.org/acquisition/open-access', 'href': url(o[k]), 'type': t} for k, t in (('epub', 'application/epub+zip'), ('pdf', 'application/pdf')) if o.get(k)]
        if o.get('leitura'):
            links.append({'rel': 'alternate', 'href': url(o['leitura']), 'type': 'text/html', 'title': 'Ler online'})
        meta = {'@type': 'http://schema.org/Book', 'identifier': ident, 'title': tit, 'author': [{'name': a} for a in autores],
                'publisher': NOME, 'language': 'pt', 'modified': atualizado}
        if o.get('sinopse'):
            meta['description'] = o['sinopse']
        if o.get('paginas'):
            meta['numberOfPages'] = o['paginas']
        pubs.append({'metadata': meta, 'links': links,
                     'images': [{'href': url(o['capa']), 'type': 'image/webp' if o['capa'].endswith('.webp') else 'image/jpeg'}] if o.get('capa') else []})
    e.append('</feed>')
    open(os.path.join(ED, 'opds.xml'), 'w', encoding='utf-8').write('\n'.join(e) + '\n')
    json.dump({'metadata': {'title': NOME, 'modified': atualizado},
               'links': [{'rel': 'self', 'href': SITE + 'opds.json', 'type': 'application/opds+json'}],
               'publications': pubs}, open(os.path.join(ED, 'opds.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('Catálogo OPDS: %d obra(s) em opds.xml e opds.json' % len(obras))


if __name__ == '__main__':
    main()
