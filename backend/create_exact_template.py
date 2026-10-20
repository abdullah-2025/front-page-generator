"""
Create template.docx by modifying Sample-Cover-Page.docx.
This preserves all styling, spacing, table borders and fonts.
It removes Word's header/footer bands and puts the header logo/text and footer text into the body paragraphs.
"""
import os
from docx import Document
from docx.shared import Inches, Pt, Emu
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

# Load sample
doc = Document('/Users/macpro/Documents/front-page-generator/Sample-Cover-Page.docx')

# Clear header and footer sections (remove Word header/footer bands)
for section in doc.sections:
    section.header.is_linked_to_previous = False
    for p in section.header.paragraphs:
        p.text = ""
    section.footer.is_linked_to_previous = False
    for p in section.footer.paragraphs:
        p.text = ""

# Add table for logo and university name at the very top of body
p0 = doc.paragraphs[0]
tbl = doc.add_table(rows=1, cols=3)
tbl.alignment = WD_TABLE_ALIGNMENT.CENTER

# Set cell widths
widths = [Inches(1.2), Inches(4.16), Inches(1.2)]
for i, width in enumerate(widths):
    tbl.columns[i].width = width
    tbl.rows[0].cells[i].width = width

# Clear cell padding and borders
tblPr = tbl._tbl.tblPr
tblBorders = OxmlElement('w:tblBorders')
for b_name in ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']:
    border = OxmlElement(f'w:{b_name}')
    border.set(qn('w:val'), 'none')
    tblBorders.append(border)
tblPr.append(tblBorders)

tblCellMar = OxmlElement('w:tblCellMar')
for m_name in ['top', 'left', 'bottom', 'right']:
    margin = OxmlElement(f'w:{m_name}')
    margin.set(qn('w:w'), '0')
    margin.set(qn('w:type'), 'dxa')
    tblCellMar.append(margin)
tblPr.append(tblCellMar)

# Cell 0: Logo (left-aligned)
cell_logo = tbl.rows[0].cells[0]
p_logo = cell_logo.paragraphs[0]
p_logo.alignment = WD_ALIGN_PARAGRAPH.LEFT
p_logo.paragraph_format.space_before = Pt(0)
p_logo.paragraph_format.space_after = Pt(0)
r_logo = p_logo.add_run()
LOGO_PATH = '/Users/macpro/Documents/front-page-generator/backend/templates/logo.jpg'
r_logo.add_picture(LOGO_PATH, width=Inches(0.96), height=Inches(0.72))

# Cell 1: University Name & Department (centered)
cell_text = tbl.rows[0].cells[1]
p_uni = cell_text.paragraphs[0]
p_uni.alignment = WD_ALIGN_PARAGRAPH.CENTER
p_uni.paragraph_format.space_before = Pt(0)
p_uni.paragraph_format.space_after = Pt(2)
r_uni = p_uni.add_run("Shaheed Zulfikar Ali Bhutto Institute of Science & Technology")
r_uni.font.name = "Times New Roman"
r_uni.font.size = Pt(17)
r_uni.bold = False

p_dept = cell_text.add_paragraph()
p_dept.alignment = WD_ALIGN_PARAGRAPH.CENTER
p_dept.paragraph_format.space_before = Pt(2)
p_dept.paragraph_format.space_after = Pt(0)
r_dept = p_dept.add_run("{{ department_name }}")
r_dept.font.name = "Times New Roman"
r_dept.font.size = Pt(14)
r_dept.bold = True

# Cell 2: Empty spacer to balance layout
cell_spacer = tbl.rows[0].cells[2]
p_spacer = cell_spacer.paragraphs[0]
p_spacer.text = ""

# Move table before first paragraph in the document body
p0._p.addprevious(tbl._tbl)

# Update body paragraphs with placeholders
for p in doc.paragraphs:
    # Skip paragraphs inside our newly added table
    parent = p._p.getparent()
    if parent is not None and parent.tag.endswith('tc'):
        continue
        
    text = p.text
    if "Artificial Intelligence" in text:
        p.text = ""
        r = p.add_run("{{ subject_name }}")
        r.font.name = "Times New Roman"
        r.font.size = Pt(36)
        r.bold = True
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    elif "Assignment #" in text:
        p.text = ""
        r = p.add_run("Assignment # {{ assignment_number }}")
        r.font.name = "Times New Roman"
        r.font.size = Pt(26)
        r.bold = True
        r.underline = True
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    elif "Last date of Submission:" in text:
        p.text = ""
        r = p.add_run("Last date of Submission: {{ date }}")
        r.font.name = "Times New Roman"
        r.font.size = Pt(14)
        r.bold = True
        r.underline = True
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    elif "Submitted To:" in text:
        p.text = ""
        r = p.add_run("Submitted To:\t{{ teacher_name }}")
        r.font.name = "Times New Roman"
        r.font.size = Pt(16)
        r.bold = True
    elif "Student Name:" in text:
        p.text = ""
        r = p.add_run("Student Name:\t{{ student_name }}")
        r.font.name = "Times New Roman"
        r.font.size = Pt(16)
        r.bold = True
    elif "Reg Number:" in text:
        p.text = ""
        r = p.add_run("Reg Number:\t\t{{ reg_number }}")
        r.font.name = "Times New Roman"
        r.font.size = Pt(16)
        r.bold = True

# Add footer paragraph at the end of the body
p_foot = doc.add_paragraph()
p_foot.paragraph_format.space_before = Pt(36) # space before footer to push it down
p_foot.paragraph_format.space_after = Pt(0)
tab_stops = p_foot.paragraph_format.tab_stops
tab_stops.add_tab_stop(Inches(3.00), alignment=WD_TAB_ALIGNMENT.CENTER)
tab_stops.add_tab_stop(Inches(6.50), alignment=WD_TAB_ALIGNMENT.RIGHT)

r_foot = p_foot.add_run("{{ subject_name }}\t{{ program_code }} – {{ semester }}{{ section }}\tSZABIST-ISB")
r_foot.font.name = "Times New Roman"
r_foot.font.size = Pt(10)
r_foot.bold = True

doc.save('/Users/macpro/Documents/front-page-generator/backend/templates/template.docx')
print("✅ Template recreated successfully!")
