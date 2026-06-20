"""Inspect header/footer types and different_first_page property of Sample-Front-Page.docx"""
from docx import Document

doc = Document('/Users/macpro/Documents/front-page-generator/Sample-Front-Page.docx')
section = doc.sections[0]

print("=== SECTION PROPERTIES ===")
print(f"Different first page header/footer: {section.different_first_page_header_footer}")

print("\n=== HEADERS ===")
print(f"Has header: {section.header is not None}")
if section.header:
    print(f"Header is_linked_to_previous: {section.header.is_linked_to_previous}")
    print(f"Header paragraphs: {len(section.header.paragraphs)}")
    for i, p in enumerate(section.header.paragraphs):
        print(f"  Para {i}: text='{p.text}', align={p.alignment}")

print("\n=== FOOTERS ===")
print(f"Has footer: {section.footer is not None}")
if section.footer:
    print(f"Footer is_linked_to_previous: {section.footer.is_linked_to_previous}")
    print(f"Footer paragraphs: {len(section.footer.paragraphs)}")
    for i, p in enumerate(section.footer.paragraphs):
        print(f"  Para {i}: text='{p.text}', align={p.alignment}")

print("\n=== BODY PARAGRAPHS ===")
print(f"Number of paragraphs: {len(doc.paragraphs)}")
for idx, p in enumerate(doc.paragraphs):
    print(f"Para {idx}: align={p.alignment}, text='{p.text}'")
