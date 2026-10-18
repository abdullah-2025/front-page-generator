"""
Create template.docx based on Sample-Front-Page.docx layout with Jinja2 placeholders.

Layout structure (from sample analysis):
- Header: Logo (centered), University name, Department name
- Body: Subject name (large), Assignment number, Submission date, 
        Marks table, Submitted To, Student Name, Reg Number
- Footer: Subject, Section, Campus
"""
from docx import Document
from docx.shared import Inches, Pt, Cm, Emu, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import os

TEMPLATE_DIR = '/Users/macpro/Documents/front-page-generator/backend/templates'
LOGO_PATH = os.path.join(TEMPLATE_DIR, 'logo.jpg')
OUTPUT_PATH = os.path.join(TEMPLATE_DIR, 'template.docx')

doc = Document()

# ─── PAGE SETUP ───
section = doc.sections[0]
section.page_width = Emu(7772400)    # 8.5 inches
section.page_height = Emu(10058400)  # 11.0 inches
section.top_margin = Emu(729615)     # ~0.80 inches
section.bottom_margin = Emu(514350)  # ~0.56 inches
section.left_margin = Emu(914400)    # 1.00 inches
section.right_margin = Emu(857250)   # ~0.94 inches

# ─── HELPER FUNCTIONS ───
def add_run(paragraph, text, bold=False, underline=False, font_name='Times New Roman', font_size=None, font_color=None):
    run = paragraph.add_run(text)
    run.bold = bold
    if underline:
        run.underline = True
    run.font.name = font_name
    if font_size:
        run.font.size = Pt(font_size)
    if font_color:
        run.font.color.rgb = RGBColor(*font_color)
    return run

def add_empty_para(doc_or_body, count=1, alignment=None):
    for _ in range(count):
        p = doc_or_body.add_paragraph()
        if alignment is not None:
            p.alignment = alignment
        # Reduce spacing
        pf = p.paragraph_format
        pf.space_before = Pt(0)
        pf.space_after = Pt(0)
    return p

def set_cell_border(cell, **kwargs):
    """Set cell border. Usage: set_cell_border(cell, top={"sz": 12, "val": "single", "color": "000000"})"""
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    tcBorders = OxmlElement('w:tcBorders')
    for edge, attrs in kwargs.items():
        element = OxmlElement(f'w:{edge}')
        for key, val in attrs.items():
            element.set(qn(f'w:{key}'), str(val))
        tcBorders.append(element)
    tcPr.append(tcBorders)

# ─── HEADER ───
header = section.header
header.is_linked_to_previous = False

# Clear default paragraph
for para in header.paragraphs:
    para.clear()

# Logo paragraph (centered)
logo_para = header.paragraphs[0]
logo_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = logo_para.add_run()
run.add_picture(LOGO_PATH, width=Inches(1.5))

# University name
uni_para = header.add_paragraph()
uni_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
add_run(uni_para, 'Shaheed Zulfikar Ali Bhutto Institute of Science & Technology',
        font_name='Times New Roman', font_size=17)

# Empty line
header.add_paragraph()

# Department name
dept_para = header.add_paragraph()
dept_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
add_run(dept_para, '{{ department_name }}', bold=True, font_name='Times New Roman', font_size=14)

# ─── BODY ───

# Para 0-4: Empty right-aligned paragraphs (spacing from header)
for _ in range(5):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = p.add_run(' ')
    r.bold = True
    r.underline = True
    r.font.name = 'Times New Roman'
    r.font.size = Pt(12)
    pf = p.paragraph_format
    pf.space_before = Pt(0)
    pf.space_after = Pt(0)

# Subject Name (large, centered, bold) - Jinja2 placeholder
subject_para = doc.add_paragraph()
subject_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
add_run(subject_para, '{{ subject_name }}', bold=True, font_name='Times New Roman', font_size=36)

# Empty line
add_empty_para(doc, alignment=WD_ALIGN_PARAGRAPH.CENTER)

# Assignment Number (centered, bold, underlined) - Jinja2 placeholder
assign_para = doc.add_paragraph()
assign_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
add_run(assign_para, 'Assignment # {{ assignment_number }}', bold=True, underline=True,
        font_name='Times New Roman', font_size=26)

# Empty line
add_empty_para(doc, alignment=WD_ALIGN_PARAGRAPH.CENTER)

# Submission Date (centered, bold, underlined) - Jinja2 placeholder
date_para = doc.add_paragraph()
date_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
add_run(date_para, 'Last date of Submission: {{ date }}', bold=True, underline=True,
        font_name='Times New Roman', font_size=14)

# Empty line
add_empty_para(doc, alignment=WD_ALIGN_PARAGRAPH.CENTER)

# ─── MARKS TABLE ───
# 2x2 table for marks (right-aligned area)
table = doc.add_table(rows=2, cols=2)
table.alignment = WD_TABLE_ALIGNMENT.RIGHT

# Style the table
border_style = {"sz": "6", "val": "single", "color": "000000"}
for row in table.rows:
    for cell in row.cells:
        set_cell_border(cell,
                       top=border_style, bottom=border_style,
                       start=border_style, end=border_style)
        for p in cell.paragraphs:
            for r in p.runs:
                r.font.name = 'Times New Roman'

# Row 0: Total Marks
cell_00 = table.cell(0, 0)
cell_00.text = ''
r = cell_00.paragraphs[0].add_run('Total Marks:')
r.bold = True
r.font.name = 'Times New Roman'
r.font.size = Pt(11)

cell_01 = table.cell(0, 1)
cell_01.text = ''
r = cell_01.paragraphs[0].add_run('{{ total_marks }}')
r.bold = True
r.font.name = 'Times New Roman'
r.font.size = Pt(11)

# Row 1: Obtained Marks
cell_10 = table.cell(1, 0)
cell_10.text = ''
r = cell_10.paragraphs[0].add_run('Obtained Marks:')
r.bold = True
r.font.name = 'Times New Roman'
r.font.size = Pt(11)

cell_11 = table.cell(1, 1)
cell_11.text = ''
r = cell_11.paragraphs[0].add_run('')
r.font.name = 'Times New Roman'
r.font.size = Pt(11)

# Set column widths
for row in table.rows:
    row.cells[0].width = Inches(1.5)
    row.cells[1].width = Inches(1.0)

# Empty lines after table
add_empty_para(doc, count=5)

# ─── SUBMITTED TO ───
submitted_to_para = doc.add_paragraph()
add_run(submitted_to_para, 'Submitted To:\t{{ teacher_name }}',
        bold=True, font_name='Times New Roman', font_size=16)

# Horizontal line
hr_para = doc.add_paragraph()
hr_para.alignment = WD_ALIGN_PARAGRAPH.RIGHT
add_run(hr_para, '_' * 78, bold=True, font_name='Times New Roman')

# Empty line
add_empty_para(doc)

# ─── STUDENT NAME ───
name_para = doc.add_paragraph()
add_run(name_para, 'Student Name:\t{{ student_name }}',
        bold=True, font_name='Times New Roman', font_size=16)

# Horizontal line
hr_para2 = doc.add_paragraph()
hr_para2.alignment = WD_ALIGN_PARAGRAPH.CENTER
add_run(hr_para2, ' ' * 39, bold=True, font_name='Times New Roman')
add_run(hr_para2, '_' * 78, bold=True, font_name='Times New Roman')

# Empty lines
add_empty_para(doc, count=2)

# ─── REG NUMBER ───
reg_para = doc.add_paragraph()
add_run(reg_para, 'Reg Number:\t\t{{ reg_number }}',
        bold=True, font_name='Times New Roman', font_size=16)

# Horizontal line
hr_para3 = doc.add_paragraph()
hr_para3.alignment = WD_ALIGN_PARAGRAPH.CENTER
add_run(hr_para3, ' ' * 37, bold=True, font_name='Times New Roman')
add_run(hr_para3, '_' * 77, bold=True, font_name='Times New Roman')

# Empty lines
add_empty_para(doc, count=2)

# ─── SEMESTER ───
semester_para = doc.add_paragraph()
add_run(semester_para, 'Semester:\t\t{{ semester }}',
        bold=True, font_name='Times New Roman', font_size=16)

# Horizontal line
hr_para4 = doc.add_paragraph()
hr_para4.alignment = WD_ALIGN_PARAGRAPH.CENTER
add_run(hr_para4, ' ' * 37, bold=True, font_name='Times New Roman')
add_run(hr_para4, '_' * 77, bold=True, font_name='Times New Roman')

# Remaining empty lines
for _ in range(2):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    pf = p.paragraph_format
    pf.line_spacing = 1.5

# ─── FOOTER ───
footer = section.footer
footer.is_linked_to_previous = False

# Clear default
for para in footer.paragraphs:
    para.clear()

footer_para = footer.paragraphs[0]
add_run(footer_para, '{{ subject_name }}\t      {{ program_code }} – {{ semester }}{{ section }}',
        bold=True, font_name='Times New Roman', font_size=10)
add_run(footer_para, ' ' * 40,
        bold=True, font_name='Times New Roman')
add_run(footer_para, '     \t  SZABIST-ISB',
        bold=True, font_name='Times New Roman', font_size=10)

# Save
doc.save(OUTPUT_PATH)
print(f"✅ Template saved to {OUTPUT_PATH}")
