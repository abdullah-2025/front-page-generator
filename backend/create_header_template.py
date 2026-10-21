"""
Create template.docx by modifying Sample-Cover-Page.docx.
This leaves the header section completely untouched so that the logo remains floating in the header on the left,
and the university text remains centered in the header.
It updates the footer section with placeholders and updates the body with placeholders.
"""
from docx import Document
from docx.shared import Pt
from docx.oxml.ns import qn

# Load sample
doc = Document('/Users/macpro/Documents/front-page-generator/Sample-Cover-Page.docx')

# 1. Update the Footer section with placeholders
section = doc.sections[0]
header = section.header
for header_para in header.paragraphs:
    for run in header_para.runs:
        if "COMPUTER SCIENCE DEPARTMENT" in run.text:
            run.text = run.text.replace(
                "COMPUTER SCIENCE DEPARTMENT", "{{ department_name }}"
            )

footer = section.footer
if len(footer.paragraphs) > 0:
    foot_para = footer.paragraphs[0]
    # Clear paragraph text and set new tab-based text without hardcoded spacing to prevent wrapping
    foot_para.text = "{{ subject_name }}\t{{ program_code }} – {{ semester }}{{ section }}\tSZABIST-ISB"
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
            for r in p.runs[1:]:
                r.text = ''

# Save the updated template
output_path = '/Users/macpro/Documents/front-page-generator/backend/templates/template.docx'
doc.save(output_path)
print(f"✅ Template recreated successfully at {output_path} with logo in header!")
