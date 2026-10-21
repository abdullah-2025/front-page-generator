"""Inspect the XML of the header paragraph 0 drawing to find its positioning details"""
from docx import Document
from lxml import etree

doc = Document('/Users/macpro/Documents/front-page-generator/Sample-Cover-Page.docx')
section = doc.sections[0]
header = section.header

# Get the first paragraph in the header which has the drawing
p = header.paragraphs[0]
p_xml = p._p.xml
print("=== XML of Header Para 0 ===")
print(p_xml[:2000]) # Print first 2000 chars

# Parse XML to find drawing positioning
root = etree.fromstring(p_xml.encode('utf-8'))
namespaces = {
    'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
    'wp': 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing',
    'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
    'pic': 'http://schemas.openxmlformats.org/drawingml/2006/picture'
}

print("\n=== Drawing elements ===")
drawings = root.xpath('.//w:drawing', namespaces=namespaces)
for idx, drawing in enumerate(drawings):
    print(f"Drawing {idx}:")
    # Check if it is inline or anchor
    inline = drawing.xpath('.//wp:inline', namespaces=namespaces)
    anchor = drawing.xpath('.//wp:anchor', namespaces=namespaces)
    if inline:
        print("  Type: Inline")
        extent = inline[0].find('.//wp:extent', namespaces=namespaces)
        if extent is not None:
            cx = int(extent.get('cx'))
            cy = int(extent.get('cy'))
            print(f"  Extent: cx={cx} ({cx/914400:.2f} in), cy={cy} ({cy/914400:.2f} in)")
    elif anchor:
        print("  Type: Anchor (Floating)")
        # Check alignment and offset
        extent = anchor[0].find('.//wp:extent', namespaces=namespaces)
        if extent is not None:
            cx = int(extent.get('cx'))
            cy = int(extent.get('cy'))
            print(f"  Extent: cx={cx} ({cx/914400:.2f} in), cy={cy} ({cy/914400:.2f} in)")
        
        # Horizontal positioning
        positionH = anchor[0].find('.//wp:positionH', namespaces=namespaces)
        if positionH is not None:
            relativeFrom = positionH.get('relativeFrom')
            align = positionH.find('.//wp:align', namespaces=namespaces)
            posOffset = positionH.find('.//wp:posOffset', namespaces=namespaces)
            align_txt = align.text if align is not None else "None"
            offset_txt = posOffset.text if posOffset is not None else "None"
            print(f"  Horizontal Position: relativeFrom={relativeFrom}, align={align_txt}, offset={offset_txt}")
            
        # Vertical positioning
        positionV = anchor[0].find('.//wp:positionV', namespaces=namespaces)
        if positionV is not None:
            relativeFrom = positionV.get('relativeFrom')
            align = positionV.find('.//wp:align', namespaces=namespaces)
            posOffset = positionV.find('.//wp:posOffset', namespaces=namespaces)
            align_txt = align.text if align is not None else "None"
            offset_txt = posOffset.text if posOffset is not None else "None"
            print(f"  Vertical Position: relativeFrom={relativeFrom}, align={align_txt}, offset={offset_txt}")

# Let's inspect paragraphs in the body to see if they contain any drawings or tables.
print("\n=== Body drawings ===")
body_xml = doc._body._body.xml
body_root = etree.fromstring(body_xml.encode('utf-8'))
body_drawings = body_root.xpath('.//w:drawing', namespaces=namespaces)
print(f"Number of drawings in body: {len(body_drawings)}")
