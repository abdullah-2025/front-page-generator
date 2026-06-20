"""Inspect table positioning and XML of the marks table"""
from docx import Document
from lxml import etree

doc = Document('/Users/macpro/Documents/front-page-generator/Sample-Front-Page.docx')
table = doc.tables[0]
tbl_xml = table._tbl.xml

print("=== TABLE XML ===")
print(tbl_xml[:2000])

root = etree.fromstring(tbl_xml.encode('utf-8'))
namespaces = {
    'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
}

# Check for tblpPr (table positioning properties)
tblpPr = root.xpath('.//w:tblpPr', namespaces=namespaces)
if tblpPr:
    print("\nTable is FLOATING/POSITIONED!")
    p = tblpPr[0]
    print(f"  leftFromText: {p.get(qn('w:leftFromText')) if qn('w:leftFromText') in p.attrib else 'None'}")
    # Print all attributes of tblpPr
    for k, v in p.attrib.items():
        print(f"  {k}: {v}")
else:
    print("\nTable is inline (not floating).")
