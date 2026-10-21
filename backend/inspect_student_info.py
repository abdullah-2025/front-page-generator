"""Inspect the details of paragraph runs and tab stops in the student info section of Sample-Cover-Page.docx"""
from docx import Document

doc = Document('/Users/macpro/Documents/front-page-generator/Sample-Cover-Page.docx')

for idx in range(19, 30):
    p = doc.paragraphs[idx]
    print(f"Para {idx}: text='{p.text}'")
    print(f"  Alignment: {p.alignment}")
    print(f"  Space before: {p.paragraph_format.space_before}, Space after: {p.paragraph_format.space_after}")
    print(f"  Line spacing: {p.paragraph_format.line_spacing}")
    for r_idx, run in enumerate(p.runs):
        print(f"    Run {r_idx}: text='{run.text}', bold={run.bold}, font={run.font.name}, size={run.font.size}")
