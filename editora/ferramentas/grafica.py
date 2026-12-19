#!/usr/bin/env python3
"""Arquivos para gráfica (impressão sob demanda ou offset).

miolo: acrescenta sangria ao PDF do miolo e grava as caixas de corte (TrimBox) e de sangria (BleedBox).
    python3 grafica.py miolo livro.pdf miolo-grafica.pdf [--sangria 3]

capa: calcula a lombada e gera a capa aberta (contracapa, lombada e frente) em dois arquivos:
    arte (com sangria e marcas de corte) e gabarito (com as linhas de corte, dobra, sangria e margem de segurança).
    python3 grafica.py capa --paginas 415 --papel offset90 --imagem capa.jpg --titulo "..." --autores "A; B" \
        [--sinopse "..."] [--isbn 978...] [--largura 148 --altura 210] [--espessura 0.11] --saida capa

A espessura do papel é aproximada por tipo; confirme com a gráfica, que informa a medida exata da lombada.
Lombada conforme a ABNT NBR 12225: título no sentido longitudinal, de cima para baixo.
"""
import argparse, math, os, re, sys

MM = 72 / 25.4
# espessura aproximada por folha (duas páginas), em mm; a gráfica confirma o valor do papel que usa
PAPEIS = {'offset75': 0.095, 'offset90': 0.115, 'offset120': 0.15, 'polen80': 0.115, 'polen90': 0.13, 'couche115': 0.10}


def miolo(entrada, saida, sangria):
    import pikepdf
    b = sangria * MM
    with pikepdf.open(entrada) as pdf:
        for pg in pdf.pages:
            x0, y0, x1, y1 = [float(v) for v in pg.mediabox]
            w, h = x1 - x0, y1 - y0
            pg.contents_add(pikepdf.Stream(pdf, b'q 1 0 0 1 %.4f %.4f cm' % (b - x0, b - y0)), prepend=True)
            pg.contents_add(pikepdf.Stream(pdf, b'Q'))
            pg.mediabox = [0, 0, w + 2 * b, h + 2 * b]
            pg.obj['/BleedBox'] = pikepdf.Array([0, 0, w + 2 * b, h + 2 * b])
            pg.obj['/TrimBox'] = pikepdf.Array([b, b, w + b, h + b])
            if '/CropBox' in pg.obj:
                del pg.obj['/CropBox']
        pdf.save(saida)
    return w / MM, h / MM


def ean13_ok(isbn):
    d = re.sub(r'\D', '', isbn or '')
    if len(d) != 13:
        return None
    s = sum(int(c) * (3 if i % 2 else 1) for i, c in enumerate(d[:12]))
    return d if (10 - s % 10) % 10 == int(d[12]) else None


def cor_borda(img):
    from PIL import Image
    im = img.convert('RGB').resize((40, 40))
    px = [im.getpixel((x, y)) for y in range(40) for x in (0, 1, 38, 39)]
    return tuple(sum(c[i] for c in px) / len(px) / 255 for i in range(3))


def quebrar(c, texto, fonte, tam, largura):
    """Quebra em linhas com hifenização em português (pyphen, se instalado), sem cortar nomes próprios,
    números nem palavras já hifenizadas."""
    try:
        import pyphen
        hif = pyphen.Pyphen(lang='pt_BR')
    except Exception:
        hif = None
    larg = lambda s: c.stringWidth(s, fonte, tam)
    linhas, atual = [], []
    for w in texto.split():
        prova = ' '.join(atual + [w])
        if larg(prova) <= largura or not atual:
            atual.append(w); continue
        partido = False
        if hif and w[:1].islower() and '-' not in w and len(w) >= 6:
            for pos in reversed(hif.positions(w)):
                if pos < 2 or len(w) - pos < 3:
                    continue
                if larg(' '.join(atual + [w[:pos] + '-'])) <= largura:
                    linhas.append(atual + [w[:pos] + '-']); atual = [w[pos:]]; partido = True
                    break
        if not partido:
            linhas.append(atual); atual = [w]
    if atual:
        linhas.append(atual)
    return linhas


def justificado(c, texto, fonte, tam, x, y, largura, entrelinha):
    """Texto justificado: espaço distribuído entre as palavras; a última linha de cada parágrafo fica alinhada à esquerda."""
    c.setFont(fonte, tam)
    for par in [p for p in texto.split('\n') if p.strip()]:
        linhas = quebrar(c, par.strip(), fonte, tam, largura)
        for i, pal in enumerate(linhas):
            if i == len(linhas) - 1 or len(pal) < 2:
                c.drawString(x, y, ' '.join(pal))
            else:
                livre = largura - sum(c.stringWidth(w, fonte, tam) for w in pal)
                vao, xx = livre / (len(pal) - 1), x
                for w in pal:
                    c.drawString(xx, y, w); xx += c.stringWidth(w, fonte, tam) + vao
            y -= entrelinha
    return y


def capa(a):
    from reportlab.pdfgen import canvas
    from reportlab.lib.utils import ImageReader, simpleSplit
    from reportlab.graphics.barcode import eanbc
    from reportlab.graphics.shapes import Drawing
    from reportlab.graphics import renderPDF
    from PIL import Image

    esp = a.espessura or PAPEIS[a.papel]
    folhas = math.ceil(a.paginas / 2)
    lomb = round(folhas * esp, 1)
    L, H, S, R = a.largura, a.altura, a.sangria, 10.0  # R: área externa para marcas e legendas
    larg_tot, alt_tot = 2 * L + lomb + 2 * S, H + 2 * S
    W, Hp = (larg_tot + 2 * R) * MM, (alt_tot + 2 * R) * MM
    ox, oy = (R + S) * MM, (R + S) * MM  # origem: canto inferior esquerdo da área de corte
    xl0, xl1 = ox + L * MM, ox + (L + lomb) * MM  # dobras da lombada
    autores = [x.strip() for x in a.autores.split(';') if x.strip()]
    img = Image.open(a.imagem)
    avisos = []
    prop_img, prop_capa = img.size[0] / img.size[1], L / H
    if abs(prop_img - prop_capa) > 0.01:
        avisos.append('A imagem da capa tem proporção %.3f, e a frente do livro, %.3f: a arte foi encaixada pela altura, '
                      'com faixas laterais na cor da borda. Peça ao capista a imagem na proporção de impressão.' % (prop_img, prop_capa))
    if lomb < 6:
        avisos.append('Lombada de %.1f mm: estreita demais para texto legível; a lombada fica sem texto.' % lomb)
    isbn = ean13_ok(a.isbn)

    def desenhar(c, guias):
        # fundo da frente: cor da borda da imagem, depois a imagem encaixada pela altura (com sangria)
        fx0, fx1, fy0, fy1 = xl1, ox + (2 * L + lomb + S) * MM, oy - S * MM, oy + (H + S) * MM
        c.setFillColorRGB(*cor_borda(img)); c.rect(fx0, fy0, fx1 - fx0, fy1 - fy0, stroke=0, fill=1)
        ih = fy1 - fy0; iw = ih * prop_img
        cx = xl1 + (L * MM) / 2
        c.saveState(); pth = c.beginPath(); pth.rect(fx0, fy0, fx1 - fx0, fy1 - fy0); c.clipPath(pth, stroke=0, fill=0)
        c.drawImage(ImageReader(img), cx - iw / 2, fy0, iw, ih); c.restoreState()
        # lombada e contracapa: cor de fundo da obra
        c.setFillColorRGB(*(cor_borda(img) if a.cor is None else [v / 255 for v in a.cor])); c.rect(ox - S * MM, fy0, xl1 - (ox - S * MM), fy1 - fy0, stroke=0, fill=1)
        c.setFillColorRGB(1, 1, 1)
        # lombada (NBR 12225): de cima para baixo
        if lomb >= 6:
            c.saveState(); c.translate((xl0 + xl1) / 2, oy + H * MM - 12 * MM); c.rotate(-90)
            tam = min(11, lomb * MM * 0.42)
            c.setFont('Times-Bold', tam); c.drawString(0, -tam * 0.35, a.titulo_lombada or a.titulo.split(':')[0])
            c.setFont('Helvetica', tam * 0.75); c.drawRightString(H * MM - 24 * MM, -tam * 0.3, a.editora)
            c.restoreState()
        # contracapa: sinopse, autores e ISBN
        mx, larg_txt, y = ox + 15 * MM, (L - 30) * MM, oy + (H - 25) * MM
        if a.sinopse:
            y = justificado(c, a.sinopse, 'Times-Roman', 11, mx, y, larg_txt, 14.5)
        y -= 10
        y = justificado(c, 'Autoria: ' + '; '.join(autores) + '.', 'Helvetica', 8.5, mx, y, larg_txt, 11)
        c.setFont('Helvetica-Bold', 9); c.drawString(mx, oy + 18 * MM, a.editora)
        if isbn:
            bc = eanbc.Ean13BarcodeWidget(isbn[:12]); bc.barHeight = 18 * MM; bc.barWidth = 0.33 * MM
            x0, y0b, x1b, y1b = bc.getBounds(); d = Drawing(x1b - x0 + 6, y1b - y0b + 14)
            d.add(bc); c.setFillColorRGB(1, 1, 1)
            bx, by = ox + (L - 15) * MM - (x1b - x0) - 6, oy + 12 * MM
            c.rect(bx - 3, by - 3, x1b - x0 + 12, y1b - y0b + 22, stroke=0, fill=1)
            renderPDF.draw(d, c, bx, by)
            c.setFillColorRGB(0, 0, 0); c.setFont('Helvetica', 7); c.drawString(bx + 2, by + y1b - y0b + 6, 'ISBN ' + '-'.join([isbn[:3], isbn[3:5], isbn[5:10], isbn[10:12], isbn[12]]))
        else:
            c.setStrokeColorRGB(1, 1, 1); c.setDash(2, 2); c.rect(ox + (L - 60) * MM, oy + 12 * MM, 45 * MM, 25 * MM); c.setDash()
            c.setFont('Helvetica', 7); c.drawString(ox + (L - 57) * MM, oy + 24 * MM, 'Espaço do código de barras (ISBN)')
        # marcas de corte (fora da sangria)
        c.setStrokeColorRGB(0, 0, 0); c.setLineWidth(0.25)
        xs, ys = [ox, ox + larg_tot * MM - 2 * S * MM], [oy, oy + H * MM]
        for x in xs:
            for yy in ys:
                dx = -1 if x == xs[0] else 1; dy = -1 if yy == ys[0] else 1
                c.line(x, yy + dy * (S + 2) * MM, x, yy + dy * (S + 8) * MM)
                c.line(x + dx * (S + 2) * MM, yy, x + dx * (S + 8) * MM, yy)
        for x in (xl0, xl1):  # marcas de dobra da lombada
            c.line(x, oy - (S + 2) * MM, x, oy - (S + 6) * MM); c.line(x, oy + (H + S + 2) * MM, x, oy + (H + S + 6) * MM)
        if guias:
            c.setLineWidth(0.4)
            c.setStrokeColorRGB(0.85, 0, 0.6); c.setDash(4, 2); c.rect(ox, oy, (2 * L + lomb) * MM, H * MM)  # corte
            c.setStrokeColorRGB(0.1, 0.5, 0.9); c.setDash(1, 2); c.rect(ox - S * MM, oy - S * MM, larg_tot * MM, alt_tot * MM)  # sangria
            c.setStrokeColorRGB(0.1, 0.7, 0.3); c.setDash(2, 3)
            for x0, x1 in ((ox, xl0), (xl1, ox + (2 * L + lomb) * MM)):
                c.rect(x0 + 5 * MM, oy + 5 * MM, x1 - x0 - 10 * MM, (H - 10) * MM)  # margem de segurança
            c.setStrokeColorRGB(0.85, 0, 0.6); c.setDash(4, 2)
            for x in (xl0, xl1):
                c.line(x, oy, x, oy + H * MM)
            c.setDash(); c.setFillColorRGB(0, 0, 0); c.setFont('Helvetica', 6.5)
            leg = 'Capa aberta: %.1f × %.1f mm com sangria de %.0f mm · frente e contracapa %.0f × %.0f mm · lombada %.1f mm (%d páginas, %d folhas, %.3f mm por folha)' % (larg_tot, alt_tot, S, L, H, lomb, a.paginas, folhas, esp)
            c.drawString((R + S + 10) * MM, Hp - 5 * MM, leg)
            c.drawString((R + S + 10) * MM, 3 * MM, 'Rosa tracejado: corte e dobras · azul pontilhado: sangria · verde: margem de segurança (5 mm) · contracapa | lombada | frente')

    base = a.saida
    for nome, guias in ((base + '-arte.pdf', False), (base + '-gabarito.pdf', True)):
        c = canvas.Canvas(nome, pagesize=(W, Hp))
        c.setTitle(a.titulo + (' (gabarito da capa)' if guias else ' (capa)')); c.setAuthor('; '.join(autores)); c.setCreator(a.editora); c.setProducer(a.editora)
        desenhar(c, guias); c.showPage(); c.save()
        try:  # regrava sem os comentários internos do gerador
            import pikepdf
            with pikepdf.open(nome, allow_overwriting_input=True) as pdf:
                pdf.save(nome)
        except ImportError:
            pass
    print('Lombada: %.1f mm (%d páginas, papel %s, %.3f mm por folha, valor aproximado)' % (lomb, a.paginas, a.papel if not a.espessura else 'informado', esp))
    print('Capa aberta: %.1f × %.1f mm com sangria de %.0f mm. Arquivos: %s-arte.pdf e %s-gabarito.pdf' % (larg_tot, alt_tot, S, base, base))
    for x in avisos:
        print('Atenção: ' + x)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    m = sub.add_parser('miolo'); m.add_argument('entrada'); m.add_argument('saida'); m.add_argument('--sangria', type=float, default=3)
    c = sub.add_parser('capa')
    c.add_argument('--paginas', type=int, required=True); c.add_argument('--papel', choices=sorted(PAPEIS), default='offset90')
    c.add_argument('--espessura', type=float, help='mm por folha, informado pela gráfica')
    c.add_argument('--largura', type=float, default=148); c.add_argument('--altura', type=float, default=210); c.add_argument('--sangria', type=float, default=3)
    c.add_argument('--imagem', required=True); c.add_argument('--titulo', required=True); c.add_argument('--titulo-lombada', dest='titulo_lombada')
    c.add_argument('--autores', required=True); c.add_argument('--sinopse', default=''); c.add_argument('--isbn', default='')
    c.add_argument('--editora', default='Editora Cacique Enir Terena')
    c.add_argument('--cor', default=None, help='cor de fundo da contracapa e da lombada (hexadecimal); padrão: cor da borda da capa')
    c.add_argument('--saida', default='capa')
    a = ap.parse_args()
    if a.cmd == 'miolo':
        w, h = miolo(a.entrada, a.saida, a.sangria)
        print('Miolo com sangria de %.0f mm: página final %.1f × %.1f mm (corte em %.1f × %.1f mm). Arquivo: %s' % (a.sangria, w + 2 * a.sangria, h + 2 * a.sangria, w, h, a.saida))
    else:
        a.cor = tuple(int(a.cor.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)) if a.cor else None
        capa(a)


if __name__ == '__main__':
    main()
