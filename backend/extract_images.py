"""Extract images from the sample document header"""
from docx import Document
from docx.opc.constants import RELATIONSHIP_TYPE as RT
import os

doc = Document('/Users/macpro/Documents/front-page-generator/Sample-Cover-Page.docx')

# Check all relationships for images (including header)
print("=== ALL RELS IN DOCUMENT PART ===")
for rel_id, rel in doc.part.rels.items():
    print(f"  {rel_id}: {rel.reltype} -> {rel.target_ref}")

# Check header rels
for i, section in enumerate(doc.sections):
    header = section.header
    if header:
        print(f"\n=== HEADER SECTION {i} RELS ===")
        for rel_id, rel in header.part.rels.items():
            print(f"  {rel_id}: {rel.reltype} -> {rel.target_ref}")
        
        # Extract images from header
        for rel_id, rel in header.part.rels.items():
            if "image" in rel.reltype:
                image_data = rel.target_part.blob
                ext = os.path.splitext(rel.target_ref)[1]
                output_path = f'/Users/macpro/Documents/front-page-generator/backend/templates/logo{ext}'
                with open(output_path, 'wb') as f:
                    f.write(image_data)
                print(f"  -> Saved image to {output_path} ({len(image_data)} bytes)")

        # Check header paragraph details
        print(f"\n=== HEADER PARAGRAPHS ===")
        for j, para in enumerate(header.paragraphs):
            alignment = str(para.alignment) if para.alignment else "None"
            print(f"  Para {j}: align={alignment}, text='{para.text}'")
            for k, run in enumerate(para.runs):
                has_drawing = bool(run._element.findall('.//{http://schemas.openxmlformats.org/wordprocessingml/2006/main}drawing') or 
                               run._element.findall('.//{http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing}inline'))
                # Also check for w:drawing directly
                from lxml import etree
                drawings = run._element.findall('.//{http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing}inline')
                if not drawings:
                    drawings = run._element.findall('.//{http://schemas.openxmlformats.org/wordprocessingml/2006/main}drawing')
                if not drawings:
                    # Try namespace-agnostic search
                    drawings = [e for e in run._element.iter() if 'drawing' in e.tag.lower() or 'inline' in e.tag.lower()]
                
                print(f"    Run {k}: text='{run.text}', bold={run.bold}, font={run.font.name}, size={run.font.size}, has_drawing={bool(drawings)}")

    footer = section.footer
    if footer:
        print(f"\n=== FOOTER SECTION {i} RELS ===")
        for rel_id, rel in footer.part.rels.items():
            print(f"  {rel_id}: {rel.reltype} -> {rel.target_ref}")

        print(f"\n=== FOOTER PARAGRAPHS ===")
        for j, para in enumerate(footer.paragraphs):
            alignment = str(para.alignment) if para.alignment else "None"
            print(f"  Para {j}: align={alignment}, text='{para.text}'")
            for k, run in enumerate(para.runs):
                print(f"    Run {k}: text='{run.text}', bold={run.bold}, font={run.font.name}, size={run.font.size}")
