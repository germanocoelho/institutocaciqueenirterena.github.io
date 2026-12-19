#!/usr/bin/env python3
"""Teste automático do motor editorial.

Produz o livro do manuscrito de teste no navegador (Chrome sem interface), grava o EPUB e o PDF em
editora/testes/saida/ e compara um retrato do resultado (situação, ocorrências da auditoria por nível e
área, correções automáticas, seções, línguas marcadas e marcas no EPUB) com editora/testes/esperado.json.

  python3 testar_motor.py              compara com o esperado (sai com erro se mudou)
  python3 testar_motor.py --atualizar  grava o resultado atual como esperado (depois de conferir a mudança)
Requer: playwright (pip install playwright) e Google Chrome ou Chromium.
"""
import asyncio, base64, functools, http.server, json, os, re, shutil, socketserver, sys, threading, time, zipfile

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..'))
SAIDA = os.path.join(AQUI, 'saida')


def servidor():
    class Quieto(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Quieto, directory=RAIZ)
    s = socketserver.TCPServer(('127.0.0.1', 0), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def chrome():
    for c in (os.environ.get('CHROME'), '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'):
        if c and os.path.exists(c):
            return c
    return None


async def produzir(porta):
    from playwright.async_api import async_playwright
    obra = json.load(open(os.path.join(AQUI, 'obra-teste.json')))
    docx = base64.b64encode(open(os.path.join(AQUI, 'manuscrito-teste.docx'), 'rb').read()).decode()
    async with async_playwright() as p:
        ex = chrome()
        br = await p.chromium.launch(executable_path=ex, args=['--no-sandbox']) if ex else await p.chromium.launch()
        pg = await br.new_page(viewport={'width': 1300, 'height': 900})
        erros = []
        pg.on('pageerror', lambda e: erros.append(str(e)))
        await pg.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())  # sem rede externa: resultado reproduzível
        await pg.goto('http://127.0.0.1:%d/index.html' % porta, wait_until='load')
        await pg.wait_for_function('window.EBOOK_ICET && window.EBOOK_ICET._interno', timeout=60000)
        await pg.evaluate("document.body.classList.add('adm-on')")
        await pg.wait_for_timeout(2000)
        await pg.evaluate('(o) => window.EBOOK_ICET._interno.setObra(o)', obra)
        await pg.evaluate("""async ([b64, nome]) => { const I = window.EBOOK_ICET._interno; const s = atob(b64), u = new Uint8Array(s.length);
            for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); window.__p = I.receberArquivo(new File([u], nome)); }""", [docx, obra['_arquivo']])
        t0 = time.time()
        while not await pg.evaluate('() => !!window.EBOOK_ICET._interno.estado.res'):
            if time.time() - t0 > 600:
                raise SystemExit('Tempo esgotado na produção do livro.')
            await pg.wait_for_timeout(1000)
        retrato = await pg.evaluate("""() => { const I = window.EBOOK_ICET._interno, e = I.estado, L = e.livro, A = L.A;
            const cont = {}; A.itens.forEach(x => { const k = x.sev + ' | ' + x.cat; cont[k] = (cont[k] || 0) + 1; });
            return { situacao: e.res.status, ocorrencias: cont, mensagens: A.itens.map(x => x.sev + ' | ' + x.cat + ' | ' + x.msg.replace(/\\d{2}\\/\\d{2}\\/\\d{4}/g, 'DATA').slice(0, 160)).sort(),
                     correcoes: Object.keys(A.correcoes).sort().reduce((o, k) => (o[k] = A.correcoes[k], o), {}),
                     secoes: L.secoes.map(s => s.tipo), linguas: L.linguas || [], a11y: L.a11y || {} }; }""")
        epub = await pg.evaluate("""async () => { const b = window.EBOOK_ICET._interno.estado.epub; const a = new Uint8Array(await b.arrayBuffer()); let s = '';
            for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); }""")
        html = await pg.evaluate("() => { const I = window.EBOOK_ICET._interno, e = I.estado; return I.htmlImpressao(e.livro, e.logos, I.obra(), {}); }")
        # módulo de difusão: conferência por destino e metadados de bibliotecas (MARC 21, DataCite 4.6, ONIX)
        await pg.wait_for_function('window.DIFUSAO_ICET', timeout=30000)
        dif = await pg.evaluate("""() => { const D = window.DIFUSAO_ICET; const conf = {};
            D.destinos.forEach(d => { conf[d.id] = ['pt', 'en', 'es', 'fr'].map(b => b + ':' + D.avaliar(d.id, b).tipo).join(' '); });
            return { conf, xml: { marc: D.marc('pt'), datacite: D.datacite('pt'), onix: D.onix('pt') }, zenodo: D.zenodo('pt'), plano: D.plano().length > 1000,
                     carta: D.carta('doab', 'pt', 'en').join(' ').length }; }""")
        import xml.dom.minidom
        for k, v in dif['xml'].items():
            xml.dom.minidom.parseString(v.encode('utf-8'))  # erro aqui se o XML estiver malformado
        json.loads(dif['zenodo'])
        retrato['difusao'] = {'conferencia': dif['conf'], 'xmlValido': sorted(dif['xml'].keys()), 'plano': dif['plano'], 'cartaComTexto': dif['carta'] > 300}
        os.makedirs(SAIDA, exist_ok=True)
        open(os.path.join(SAIDA, 'livro-teste.epub'), 'wb').write(base64.b64decode(epub))
        open(os.path.join(SAIDA, 'livro-teste.html'), 'w').write(html)
        p2 = await br.new_page()
        await p2.add_init_script('window.print = function () {};')  # a página de impressão chama print() sozinha
        await p2.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        await p2.goto('http://127.0.0.1:%d/editora/' % porta)
        await p2.set_content(html, wait_until='load')
        await p2.wait_for_timeout(1500)
        await p2.pdf(path=os.path.join(SAIDA, 'livro-teste.pdf'), prefer_css_page_size=True, print_background=True, tagged=True)
        await br.close()
        retrato['errosDaPagina'] = erros
        return retrato


def marcas_epub(caminho):
    z = zipfile.ZipFile(caminho)
    txt = ''.join(z.read(n).decode('utf-8', 'ignore') for n in z.namelist() if n.endswith(('.xhtml', '.opf')))
    return {
        'arquivos': len(z.namelist()),
        'lang ter': txt.count('lang="ter"'),
        'lista real': txt.count('<ul') > 0 and 'primeiro item da lista simulada' in txt,
        'tabela rolavel acessivel': txt.count('tabindex="0"'),
        'dc:language ter': '<dc:language>ter</dc:language>' in txt,
        'avaliacao nos creditos': 'aprovada pelo Conselho Editorial' in txt,
        'historico de versoes': 'Histórico de versões' in txt,
        'travessao no texto': len(re.findall(r'[\u2014]', re.sub(r'<[^>]+>', ' ', txt))),
    }


def main():
    s = servidor()
    try:
        r = asyncio.run(produzir(s.server_address[1]))
    finally:
        s.shutdown()
    r['epub'] = marcas_epub(os.path.join(SAIDA, 'livro-teste.epub'))
    json.dump(r, open(os.path.join(SAIDA, 'resultado.json'), 'w'), ensure_ascii=False, indent=1, sort_keys=True)
    esp = os.path.join(AQUI, 'esperado.json')
    if '--atualizar' in sys.argv or not os.path.exists(esp):
        shutil.copy(os.path.join(SAIDA, 'resultado.json'), esp)
        print('Resultado gravado como esperado: ' + esp); return
    e = json.load(open(esp))
    dif = []
    for k in sorted(set(e) | set(r)):
        if json.dumps(e.get(k), sort_keys=True, ensure_ascii=False) != json.dumps(r.get(k), sort_keys=True, ensure_ascii=False):
            dif.append('%s\n  esperado: %s\n  obtido:   %s' % (k, json.dumps(e.get(k), ensure_ascii=False, sort_keys=True)[:1500], json.dumps(r.get(k), ensure_ascii=False, sort_keys=True)[:1500]))
    if r.get('errosDaPagina'):
        dif.append('Erros de JavaScript na página: ' + '; '.join(r['errosDaPagina'][:5]))
    if dif:
        print('O resultado do motor mudou em relação ao esperado:\n\n' + '\n\n'.join(dif))
        print('\nSe a mudança for intencional, rode com --atualizar e inclua o esperado.json no commit.')
        sys.exit(1)
    print('Motor conferido: o resultado é igual ao esperado.')


if __name__ == '__main__':
    main()
