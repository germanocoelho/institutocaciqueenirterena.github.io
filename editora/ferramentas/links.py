#!/usr/bin/env python3
"""Confere os endereços (http/https) citados nas obras publicadas (leitura.html de cada obra).

Aponta só o que é certamente um problema: página inexistente (404 ou 410), domínio que não existe mais ou
conexão recusada. Sites que bloqueiam acesso automático (401, 403, 429) ou demoram não entram como erro.
Escreve um relatório em Markdown (no GitHub Actions, aparece no resumo da execução).

Uso: python3 links.py [pasta-raiz-do-site]
"""
import concurrent.futures, glob, html, os, re, socket, ssl, sys, urllib.error, urllib.parse, urllib.request

RAIZ = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
AGENTE = 'Mozilla/5.0 (compatible; conferencia-de-links; Editora Cacique Enir Terena)'


def testar(url):
    for metodo in ('HEAD', 'GET'):
        try:
            req = urllib.request.Request(url, method=metodo, headers={'User-Agent': AGENTE, 'Accept': '*/*'})
            with urllib.request.urlopen(req, timeout=25, context=ssl.create_default_context()) as r:
                return 'ok', r.status
        except urllib.error.HTTPError as e:
            if e.code in (404, 410):
                if metodo == 'HEAD':
                    continue
                return 'quebrado', e.code
            if e.code in (405, 501) and metodo == 'HEAD':
                continue
            return 'incerto', e.code
        except urllib.error.URLError as e:
            motivo = getattr(e, 'reason', e)
            if isinstance(motivo, socket.gaierror):
                return 'quebrado', 'domínio inexistente'
            if isinstance(motivo, ConnectionRefusedError):
                return 'quebrado', 'conexão recusada'
            return 'incerto', str(motivo)[:60]
        except Exception as e:  # tempo esgotado, certificado etc.
            return 'incerto', type(e).__name__
    return 'incerto', '?'


def main():
    obras = sorted(glob.glob(os.path.join(RAIZ, 'editora', '*', 'leitura.html')))
    urls = {}
    for f in obras:
        txt = open(f, encoding='utf-8').read()
        corpo = txt.split('<main>', 1)[-1]
        for u in re.findall(r'https?://[^\s"<>()]+', html.unescape(re.sub(r'<[^>]+>', ' ', corpo))):
            u = u.rstrip('.,;:)]»”’')
            urls.setdefault(u, set()).add(os.path.basename(os.path.dirname(f)))
    with concurrent.futures.ThreadPoolExecutor(8) as ex:
        res = dict(zip(urls, ex.map(testar, urls)))
    ruins = {u: r for u, r in res.items() if r[0] == 'quebrado'}
    incertos = {u: r for u, r in res.items() if r[0] == 'incerto'}
    linhas = ['## Links das obras publicadas', '', '%d endereços conferidos em %d obra(s): %d quebrados, %d sem resposta conclusiva.' % (len(res), len(obras), len(ruins), len(incertos)), '']
    if ruins:
        linhas += ['### Quebrados (corrigir no manuscrito)', '', '| Endereço | Problema | Obra |', '|---|---|---|']
        linhas += ['| %s | %s | %s |' % (u, r[1], ', '.join(sorted(urls[u]))) for u, r in sorted(ruins.items())]
    if incertos:
        linhas += ['', '<details><summary>Sem resposta conclusiva (conferir à mão, se quiser)</summary>', '']
        linhas += ['- %s (%s)' % (u, r[1]) for u, r in sorted(incertos.items())]
        linhas += ['', '</details>']
    rel = '\n'.join(linhas) + '\n'
    print(rel)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        open(os.environ['GITHUB_STEP_SUMMARY'], 'a').write(rel)


if __name__ == '__main__':
    main()
