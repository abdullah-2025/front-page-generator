"""Inspect header and footer tables, paragraphs and shapes in detail"""
from docx import Document

doc = Document('/Users/macpro/Documents/front-page-generator/Sample-Front-Page.docx')
section = doc.sections[0]

print("--- HEADER TABLES ---")
header = section.header
print(f"Number of tables in header: {len(header.tables)}")
for i, table in enumerate(header.tables):
    print(f"Table {i} in header: {len(table.rows)} rows x {len(table.columns)} columns")
    for r_idx, row in enumerate(table.rows):
        for c_idx, cell in enumerate(row.cells):
            print(f"  Row {r_idx}, Col {c_idx} text: '{cell.text.strip()}'")
            # Check for drawings in cells
            for p in cell.paragraphs:
                for run in p.runs:
                    drawings = run._element.findall('.//{http://schemas.openxmlformats.org/wordprocessingml/2006/main}drawing')
                    if drawings:
                        print(f"    [Cell contains drawing/image]")

print("\n--- FOOTER TABLES ---")
footer = section.footer
print(f"Number of tables in footer: {len(footer.tables)}")
for i, table in enumerate(footer.tables):
    print(f"Table {i} in footer: {len(table.rows)} rows x {len(table.columns)} columns")

print("\n--- BODY TABLES ---")
print(f"Number of tables in body: {len(doc.tables)}")
for i, table in enumerate(doc.tables):
    print(f"Table {i} in body: {len(table.rows)} rows x {len(table.columns)} columns")
    for r_idx, row in enumerate(table.rows):
        for c_idx, cell in enumerate(row.cells):
            print(f"  Row {r_idx}, Col {c_idx} text: '{cell.text.strip()}'")

print("\n--- HEADER PARAGRAPHS DETAIL ---")
for idx, p in enumerate(header.paragraphs):
    print(f"Para {idx}: alignment={p.alignment}, text='{p.text}'")
    for r_idx, run in enumerate(p.runs):
        drawings = run._element.findall('.//{http://schemas.openxmlformats.org/wordprocessingml/2006/main}drawing')
        print(f"  Run {r_idx}: text='{run.text}', has_drawing={bool(drawings)}")
