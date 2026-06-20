"""Inspect tab stops in the footer paragraph of Sample-Front-Page.docx"""
from docx import Document

doc = Document('/Users/macpro/Documents/front-page-generator/Sample-Front-Page.docx')
section = doc.sections[0]
footer = section.footer
p = footer.paragraphs[0]

print("=== FOOTER PARA TAB STOPS ===")
print(f"Number of tab stops: {len(p.paragraph_format.tab_stops)}")
for idx, ts in enumerate(p.paragraph_format.tab_stops):
    print(f"Tab stop {idx}: position={ts.position} (inches={ts.position/914400:.2f}), alignment={ts.alignment}, leader={ts.leader}")

print("\n=== FOOTER PARA TEXT AND RUNS ===")
for r_idx, run in enumerate(p.runs):
    print(f"Run {r_idx}: text='{run.text}'")
