"""Print the exact sequence of body elements (paragraphs and tables) in Sample-Front-Page.docx"""
from docx import Document
from docx.oxml.ns import qn

doc = Document('/Users/macpro/Documents/front-page-generator/Sample-Front-Page.docx')

body_elements = []
for child in doc._body._body:
    if child.tag.endswith('p'):
        from docx.text.paragraph import Paragraph
        p = Paragraph(child, doc)
        body_elements.append(("para", p.text, p.alignment))
    elif child.tag.endswith('tbl'):
        from docx.table import Table
        t = Table(child, doc)
        body_elements.append(("table", f"{len(t.rows)}x{len(t.columns)}", t.alignment))

for idx, item in enumerate(body_elements):
    print(f"Element {idx}: {item[0].upper()} - Info: {item[1]} - Align: {item[2]}")
