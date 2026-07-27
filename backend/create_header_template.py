"""
Create template.docx by modifying Sample-Front-Page.docx.
This leaves the header section completely untouched so that the logo remains floating in the header on the left,
and the university text remains centered in the header.
It updates the footer section with placeholders and updates the body with placeholders.
"""
import os
from docx import Document
from docx.shared import Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(BASE_DIR)
SAMPLE_PATH = os.path.join(PROJECT_ROOT, 'Sample-Front-Page.docx')
OUTPUT_PATH = os.path.join(BASE_DIR, 'templates', 'template.docx')

# Load sample
doc = Document(SAMPLE_PATH)

# 1. Update the Footer section with placeholders
section = doc.sections[0]

# Normalize header text spacing so the university title stays on one line.
header = section.header
for para in header.paragraphs:
    if "Shaheed Zulfikar Ali Bhutto Institute of Science & Technology" in para.text:
        para.paragraph_format.left_indent = Pt(0)
        para.paragraph_format.first_line_indent = Pt(0)
        para.paragraph_format.space_after = Pt(12)

footer = section.footer
if len(footer.paragraphs) > 0:
    foot_para = footer.paragraphs[0]
    # Clear paragraph text and set new tab-based text without hardcoded spacing to prevent wrapping
    foot_para.text = "{{ subject_name }}\tBSCS – {{ semester }}{{ section }}\tSZABIST-ISB"
    # Re-apply styling to the created run
    for run in foot_para.runs:
        run.bold = True
        run.font.name = 'Times New Roman'
        run.font.size = Pt(10)
        
    # Remove the 6.00 inch (pos 8640) tab stop so the second tab goes directly to the 6.50 inch margin
    pPr = foot_para._p.get_or_add_pPr()
    tabs = pPr.find(qn('w:tabs'))
    if tabs is not None:
        for tab in tabs.findall(qn('w:tab')):
            if tab.get(qn('w:pos')) == '8640':
                tabs.remove(tab)

# 2. Update the Body paragraphs with placeholders
for p in doc.paragraphs:
    # Skip any paragraphs inside tables (our marks table is in the body, but it doesn't contain placeholders in text)
    parent = p._p.getparent()
    if parent is not None and parent.tag.endswith('tc'):
        continue
        
    text = p.text
    if "Artificial Intelligence" in text:
        for run in p.runs:
            if "Artificial Intelligence" in run.text:
                run.text = run.text.replace("Artificial Intelligence", "{{ subject_name }}")
    elif "Assignment #" in text:
        # Find the run containing '4' and replace it with '{{ assignment_number }}'
        # Or just replace the paragraph runs text safely
        for run in p.runs:
            if '4' in run.text:
                run.text = run.text.replace('4', '{{ assignment_number }}')
    elif "Last date of Submission:" in text:
        # Find the run containing the date and replace it
        for run in p.runs:
            if '25 May, 2026' in run.text:
                run.text = run.text.replace('25 May, 2026', '{{ date }}')
    elif "Submitted To:" in text:
        for run in p.runs:
            if 'Mr. Awais Nawaz' in run.text:
                run.text = run.text.replace('Mr. Awais Nawaz', '{{ teacher_name }}')
    elif "Student Name:" in text:
        # The original text was 'Student Name:  \t\t\t\t\t\t\t          '
        # We replace the text of the first run with 'Student Name:\t{{ student_name }}'
        if len(p.runs) > 0:
            p.runs[0].text = 'Student Name:\t{{ student_name }}'
            # Clear other runs in this paragraph if any
            for r in p.runs[1:]:
                r.text = ''
    elif "Reg Number:" in text:
        # The original text was 'Reg Number:\t\t\t\t\t\t\t '
        # We replace it with 'Reg Number:\t{{ reg_number }}'
        if len(p.runs) > 0:
            p.runs[0].text = 'Reg Number:\t{{ reg_number }}'
            p.paragraph_format.space_after = Pt(0)
            for r in p.runs[1:]:
                r.text = ''

# 3. Normalize marks labels to always remain right-aligned.
for table in doc.tables:
    table_text = "\n".join(cell.text for row in table.rows for cell in row.cells)
    if 'Total Marks:' in table_text or 'Obtained Marks:' in table_text:
        table.alignment = WD_TABLE_ALIGNMENT.RIGHT

    for row in table.rows:
        for cell in row.cells:
            cell_text = cell.text or ''
            if 'Total Marks:' in cell_text or 'Obtained Marks:' in cell_text:
                label = 'Total Marks:' if 'Total Marks:' in cell_text else 'Obtained Marks:'
                cell.text = ''
                para = cell.paragraphs[0]
                para.alignment = WD_ALIGN_PARAGRAPH.RIGHT
                para.paragraph_format.left_indent = Pt(0)
                para.paragraph_format.first_line_indent = Pt(0)
                para.paragraph_format.space_after = Pt(0)
                run = para.add_run(label)
                run.bold = True
                run.font.name = 'Times New Roman'
                run.font.size = Pt(16)

# Save the updated template
doc.save(OUTPUT_PATH)
print(f"✅ Template recreated successfully at {OUTPUT_PATH} with logo in header!")

