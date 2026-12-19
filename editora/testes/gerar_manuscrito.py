#!/usr/bin/env python3
"""Gera o manuscrito de teste do motor (conteúdo fictício e genérico, sem dados de nenhuma obra real).
Cada trecho exercita uma regra do motor: hierarquia de títulos, listas simuladas, citações em MAIÚSCULAS,
referências fora da NBR 6023:2018, tabela com título e fonte, tabela bilíngue, imagem com texto
alternativo e marcação de língua. O trecho marcado como Terena é só um marcador de teste, em português."""
import os, io
from docx import Document
from docx.shared import Cm
from PIL import Image, ImageDraw

d = Document()
d.add_heading('Introdução', 1)
d.add_paragraph('Este manuscrito serve apenas para testar o motor editorial. Segundo a literatura (SILVA, 2020, p. 15), '
                'os processos editoriais precisam de conferência; Lima (2019) chega a conclusão parecida (COSTA, 2018).')
d.add_paragraph('A palavra-teste aparece aqui para conferir a marcação automática de língua, e o trecho '
                '[[ter: marcador de teste em outra língua]] confere a marcação feita no manuscrito.')
d.add_paragraph('Para conferir a consistência, o texto cita o povo Exemplar-Fictício e, mais adiante, o povo Exemplar Fictício; repete a palavra palavra; e registra a data 31/02/2020.')
d.add_paragraph('• primeiro item da lista simulada')
d.add_paragraph('• segundo item da lista simulada')
d.add_heading('Seção que pula um nível', 3)
d.add_paragraph('Texto da seção, com referência à Tabela 1 e à Figura 1.')
d.add_paragraph('Tabela 1 – Dados fictícios de exemplo')
t = d.add_table(rows=3, cols=2)
for i, (a, b) in enumerate([('Item', 'Quantidade'), ('Exemplo A', '10'), ('Exemplo B', '20')]):
    t.cell(i, 0).text = a; t.cell(i, 1).text = b
    if i == 0:
        for c in (0, 1):
            for r in t.cell(0, c).paragraphs[0].runs: r.bold = True
d.add_paragraph('Fonte: dados fictícios, 2026.')
d.add_paragraph('Quadro 1 – Texto paralelo de teste')
t2 = d.add_table(rows=2, cols=2)
t2.cell(0, 0).text = 'Terena'; t2.cell(0, 1).text = 'Português'
t2.cell(1, 0).text = 'marcador de teste da coluna em outra língua'; t2.cell(1, 1).text = 'texto em português'
d.add_paragraph('Fonte: elaborado para teste, 2026.')
d.add_paragraph('Figura 1 – Desenho geométrico de exemplo')
img = Image.new('RGB', (600, 300), 'white'); dr = ImageDraw.Draw(img)
dr.rectangle([40, 40, 560, 260], outline=(140, 47, 28), width=8); dr.line([40, 40, 560, 260], fill=(162, 103, 43), width=6)
buf = io.BytesIO(); img.save(buf, 'PNG'); buf.seek(0)
d.add_picture(buf, width=Cm(10))
docpr = d.inline_shapes[0]._inline.docPr; docpr.set('descr', 'Retângulo com uma diagonal, desenhado como exemplo de figura')
d.add_paragraph('Fonte: elaborado para teste, 2026.')
d.add_heading('Considerações finais', 1)
d.add_paragraph('Conclusão fictícia, retomando Silva (2020) e a obra organizada por Lima (2019).')
d.add_heading('Referências', 1)
for r in ['BRASIL. Supremo Tribunal Federal. Recurso Extraordinário 000.000/MS. Relator: Ministro Exemplo. DJe 1 jan. 2015.',
          'COSTA, Bruno et al. Outro estudo de exemplo. Campo Grande: Editora Exemplo, 2018.',
          'LIMA, Ana (Org.). Obra coletiva de exemplo. São Paulo: Editora Exemplo, 2019. Disponível em: <https://exemplo.org/obra>. Acesso em: 5 de março de 2024.',
          'SILVA, João. Livro de exemplo. 2ª ed. [S.l.]: [s.n.], 2020. pp. 10-20.']:
    d.add_paragraph(r)
d.core_properties.author = 'Editora Cacique Enir Terena'; d.core_properties.title = 'Manuscrito de teste'
d.core_properties.last_modified_by = 'Editora Cacique Enir Terena'; d.core_properties.comments = ''
saida = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'manuscrito-teste.docx')
d.save(saida); print(saida)
