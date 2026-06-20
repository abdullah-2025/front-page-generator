"""Script to inspect the structure of Sample-Front-Page.docx"""
from docx import Document
from docx.shared import Inches, Pt, Cm, Emu
from docx.enum.text import WD_ALIGN_PARAGRAPH
import json

doc = Document('/Users/macpro/Documents/front-page-generator/Sample-Front-Page.docx')

# Page setup
section = doc.sections[0]
print(f"=== PAGE SETUP ===")
print(f"Page width: {section.page_width} EMU = {section.page_width / 914400:.2f} inches")
print(f"Page height: {section.page_height} EMU = {section.page_height / 914400:.2f} inches")
print(f"Top margin: {section.top_margin} EMU = {section.top_margin / 914400:.2f} inches")
print(f"Bottom margin: {section.bottom_margin} EMU = {section.bottom_margin / 914400:.2f} inches")
print(f"Left margin: {section.left_margin} EMU = {section.left_margin / 914400:.2f} inches")
print(f"Right margin: {section.right_margin} EMU = {section.right_margin / 914400:.2f} inches")

# Check for images
print(f"\n=== IMAGES ===")
for rel_id, rel in doc.part.rels.items():
    if "image" in rel.reltype:
        print(f"  Rel ID: {rel_id}, Type: {rel.reltype}, Target: {rel.target_ref}")

# Check for tables
print(f"\n=== TABLES ({len(doc.tables)}) ===")
for i, table in enumerate(doc.tables):
    print(f"\nTable {i}: {len(table.rows)} rows x {len(table.columns)} columns")
    for row_idx, row in enumerate(table.rows):
        for cell_idx, cell in enumerate(row.cells):
            text = cell.text.strip()
            if text:
                print(f"  Row {row_idx}, Col {cell_idx}: '{text}'")
            # Check for images in cells
            for para in cell.paragraphs:
                for run in para.runs:
                    if run._element.findall('.//{http://schemas.openxmlformats.org/wordprocessingml/2006/main}drawing'):
                        print(f"  Row {row_idx}, Col {cell_idx}: [CONTAINS IMAGE]")

# Paragraphs
print(f"\n=== PARAGRAPHS ({len(doc.paragraphs)}) ===")
for i, para in enumerate(doc.paragraphs):
    alignment = str(para.alignment) if para.alignment else "None"
    style = para.style.name if para.style else "None"
    text = para.text
    
    # Check runs for formatting
    runs_info = []
    for run in para.runs:
        run_info = {
            'text': run.text,
            'bold': run.bold,
            'italic': run.italic,
            'underline': run.underline,
            'font_name': run.font.name,
            'font_size': str(run.font.size) if run.font.size else None,
            'font_color': str(run.font.color.rgb) if run.font.color and run.font.color.rgb else None,
        }
        runs_info.append(run_info)
    
    # Check for images in paragraph
    has_image = False
    for run in para.runs:
        drawings = run._element.findall('.//{http://schemas.openxmlformats.org/wordprocessingml/2006/main}drawing')
        if not drawings:
            drawings = run._element.findall('.//{http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing}inline')
        if drawings:
            has_image = True

    # Check spacing
    pf = para.paragraph_format
    space_before = str(pf.space_before) if pf.space_before else None
    space_after = str(pf.space_after) if pf.space_after else None
    line_spacing = str(pf.line_spacing) if pf.line_spacing else None
    
    print(f"\nPara {i}: style='{style}', align={alignment}")
    print(f"  Text: '{text}'")
    if has_image:
        print(f"  [HAS IMAGE]")
    print(f"  Spacing: before={space_before}, after={space_after}, line={line_spacing}")
    for j, ri in enumerate(runs_info):
        print(f"  Run {j}: {ri}")

# Check for header/footer
print(f"\n=== HEADERS/FOOTERS ===")
for i, section in enumerate(doc.sections):
    header = section.header
    footer = section.footer
    if header and not header.is_linked_to_previous:
        print(f"Section {i} header: {[p.text for p in header.paragraphs]}")
    if footer and not footer.is_linked_to_previous:
        print(f"Section {i} footer: {[p.text for p in footer.paragraphs]}")
