"""Test removing the 6.00 inch tab stop from the footer paragraph XML"""
from docx import Document
from docx.oxml.ns import qn

import os
base_dir = os.path.dirname(os.path.abspath(__file__))
template_path = os.path.join(base_dir, 'templates', 'template.docx')
doc = Document(template_path)
section = doc.sections[0]
footer = section.footer
p = footer.paragraphs[0]

pPr = p._p.get_or_add_pPr()
tabs = pPr.find(qn('w:tabs'))
if tabs is not None:
    for tab in tabs.findall(qn('w:tab')):
        pos = tab.get(qn('w:pos'))
        print(f"Found tab stop at pos: {pos}")
        if pos == '8640': # 6.00 inches
            tabs.remove(tab)
            print("  Removed 6.00 inch tab stop!")

# Verify
print("\n=== UPDATED TAB STOPS ===")
for idx, ts in enumerate(p.paragraph_format.tab_stops):
    print(f"Tab stop {idx}: position={ts.position} (inches={ts.position/914400:.2f}), alignment={ts.alignment}")
