"""Inspect the generated footer paragraph XML and text in detail"""
from docx import Document
from lxml import etree

doc = Document('/Users/macpro/Documents/front-page-generator/backend/templates/template.docx')
section = doc.sections[0]
footer = section.footer
p = footer.paragraphs[0]

print("=== FOOTER TEXT ===")
print(repr(p.text))

print("\n=== FOOTER RUNS ===")
for i, run in enumerate(p.runs):
    print(f"Run {i}: {repr(run.text)}")

print("\n=== FOOTER XML ===")
p_xml = p._p.xml
print(p_xml)

# Print paragraph format tab stops
print("\n=== TAB STOPS ===")
for idx, ts in enumerate(p.paragraph_format.tab_stops):
    print(f"Tab stop {idx}: position={ts.position} (inches={ts.position/914400:.2f}), alignment={ts.alignment}")
