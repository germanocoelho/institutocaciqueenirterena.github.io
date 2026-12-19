#!/usr/bin/env python3
"""PDF/A-2b para o depósito legal (IN FBN 001/2026, Anexo I, item 3.2).

Converte o PDF do livro com o Ghostscript, grava os metadados da obra (título, todos os autores,
editora, assunto e palavras-chave) nas informações do documento e no XMP, sem nome de programa,
e faz uma conferência básica: identificação PDF/A no XMP, perfil de cor e fontes incorporadas.
A validação completa é feita pelo veraPDF (no GitHub Actions ou em qualquer computador).

Uso:
  python3 pdfa.py entrada.pdf saida.pdf --titulo "..." --autores "Nome 1; Nome 2" \
      [--editora "..."] [--assunto "..."] [--chaves "a; b; c"] [--idioma pt-BR]
Requer: Ghostscript (gs) e pikepdf (pip install pikepdf).
"""
import argparse, os, shutil, subprocess, sys, tempfile

PERFIS = ['/usr/share/color/icc/ghostscript/srgb.icc', '/usr/share/ghostscript/iccprofiles/srgb.icc']


def achar(nome, caminhos):
    for c in caminhos:
        if os.path.exists(c):
            return c
    for raiz in ('/usr/share/ghostscript', '/usr/share/color'):
        for d, _, fs in os.walk(raiz):
            if nome in fs:
                return os.path.join(d, nome)
    return None


def converter(entrada, saida):
    gs = shutil.which('gs')
    if not gs:
        sys.exit('Ghostscript (gs) não encontrado.')
    perfil = achar('srgb.icc', PERFIS)
    defn = achar('PDFA_def.ps', [])
    if not perfil or not defn:
        sys.exit('Perfil sRGB ou PDFA_def.ps do Ghostscript não encontrado.')
    tmp = tempfile.mkdtemp()
    shutil.copy(perfil, os.path.join(tmp, 'srgb.icc'))
    txt = open(defn).read()
    txt = txt.replace('[ /Title (Title)       % Customise\n  /DOCINFO pdfmark\n', '')
    import re
    txt = re.sub(r'^/ICCProfile \(.*?\)', '/ICCProfile (' + os.path.join(tmp, 'srgb.icc') + ')', txt, flags=re.M)
    open(os.path.join(tmp, 'PDFA_def.ps'), 'w').write(txt)
    r = subprocess.run([gs, '-dNOSAFER', '-dPDFA=2', '-dBATCH', '-dNOPAUSE', '-dQUIET',
                        '-sColorConversionStrategy=RGB', '-sDEVICE=pdfwrite', '-dPDFACompatibilityPolicy=1',
                        '-sOutputFile=' + saida, os.path.join(tmp, 'PDFA_def.ps'), entrada],
                       capture_output=True, text=True)
    msg = (r.stdout + r.stderr)
    if r.returncode or 'PDF/A processing aborted' in msg:
        sys.exit('Falha na conversão para PDF/A:\n' + msg[-2000:])


def metadados(caminho, a):
    import pikepdf
    autores = [x.strip() for x in a.autores.split(';') if x.strip()]
    chaves = [x.strip() for x in (a.chaves or '').split(';') if x.strip()]
    with pikepdf.open(caminho, allow_overwriting_input=True) as pdf:
        with pdf.open_metadata(set_pikepdf_as_editor=False) as m:
            m['dc:title'] = a.titulo
            m['dc:creator'] = autores
            if a.assunto:
                m['dc:description'] = a.assunto
            if chaves:
                m['dc:subject'] = chaves
                m['pdf:Keywords'] = '; '.join(chaves)
            m['dc:language'] = [a.idioma]
            m['dc:publisher'] = [a.editora]
            m['xmp:CreatorTool'] = a.editora
            m['pdf:Producer'] = a.editora
            m['pdfaid:part'] = '2'
            m['pdfaid:conformance'] = 'B'
        pdf.docinfo['/Title'] = a.titulo
        pdf.docinfo['/Author'] = '; '.join(autores)
        pdf.docinfo['/Creator'] = a.editora
        pdf.docinfo['/Producer'] = a.editora
        if a.assunto:
            pdf.docinfo['/Subject'] = a.assunto
        if chaves:
            pdf.docinfo['/Keywords'] = '; '.join(chaves)
        pdf.Root.Lang = pikepdf.String(a.idioma)
        pdf.save(caminho)


def conferir(caminho):
    import pikepdf
    erros = []
    with pikepdf.open(caminho) as pdf:
        meta = pdf.open_metadata()
        if str(meta.get('pdfaid:part', '')) != '2':
            erros.append('XMP sem identificação PDF/A-2 (pdfaid:part).')
        oi = pdf.Root.get('/OutputIntents')
        if not oi or not any(o.get('/S') == '/GTS_PDFA1' and o.get('/DestOutputProfile') is not None for o in oi):
            erros.append('Sem perfil de cor de saída (OutputIntent GTS_PDFA1).')
        nao = set()
        for pg in pdf.pages:
            fontes = pg.get('/Resources', {}).get('/Font', {})
            for _, f in fontes.items():
                desc = f.get('/FontDescriptor')
                if desc is None and f.get('/DescendantFonts') is not None:
                    desc = f.DescendantFonts[0].get('/FontDescriptor')
                if f.get('/Subtype') == '/Type3':
                    continue
                if desc is None or not any(k in desc for k in ('/FontFile', '/FontFile2', '/FontFile3')):
                    nao.add(str(f.get('/BaseFont')))
        if nao:
            erros.append('Fontes não incorporadas: ' + ', '.join(sorted(nao)))
        for k in ('/Creator', '/Producer'):
            v = str(pdf.docinfo.get(k, ''))
            if any(t in v for t in ('Ghostscript', 'Chrome', 'Skia', 'pikepdf', 'Mozilla')):
                erros.append('Metadado ' + k + ' com nome de programa: ' + v)
    return erros


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('entrada'); ap.add_argument('saida')
    ap.add_argument('--titulo', required=True); ap.add_argument('--autores', required=True)
    ap.add_argument('--editora', default='Editora Cacique Enir Terena')
    ap.add_argument('--assunto', default=''); ap.add_argument('--chaves', default='')
    ap.add_argument('--idioma', default='pt-BR')
    a = ap.parse_args()
    converter(a.entrada, a.saida)
    metadados(a.saida, a)
    erros = conferir(a.saida)
    if erros:
        print('Conferência com problemas:\n- ' + '\n- '.join(erros)); sys.exit(1)
    print('PDF/A-2b gerado: ' + a.saida + ' (' + str(os.path.getsize(a.saida) // 1024) + ' KB). Confira também no veraPDF.')


if __name__ == '__main__':
    main()
