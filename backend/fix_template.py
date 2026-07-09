"""
fix_template.py
---------------
Fixes template.docx so it opens without warnings in Microsoft Word on Windows.

ROOT CAUSES FOUND (comprehensive investigation):

  1. Wrong default XML namespace on every word/*.xml root element.
     All files declare:
         xmlns="http://schemas.microsoft.com/office/tasks/2019/documenttasks"
     This is a 2019 document-tasks namespace that is completely wrong for OOXML
     word processing documents. Since every un-prefixed XML element inherits
     this namespace, Word's schema validator flags the entire document as
     containing "unreadable content". Google Docs silently ignores extra
     namespace declarations, but Word on Windows is strict.

  2. Wrong namespace URI reused in core.xml (docProps).
     cp:lastModifiedBy and cp:revision are re-declared with:
         xmlns:cp="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties"
     instead of reusing the already-declared core-properties namespace. Word
     treats this as a schema violation in the document metadata.

  3. w:embedTrueTypeFonts w:val="1" set in settings.xml, but no font binaries
     exist in the package (they were stripped in the previous fix). Word
     attempts to validate/load the fonts and fails. This flag must be removed
     when there are no embedded fonts.

  4. Float w:w attribute values (e.g. "100.0", "4305.0") in styles.xml and
     document.xml. OOXML requires these to be integers.

  5. Embedded font binary files (Arial Narrow + Tahoma) with zeroed-out
     fontKey GUIDs ({00000000-0000-0000-0000-000000000000}). These were
     carried over from the original sample document and cause the "Styles 1"
     repair warning. Fonts not used in the document are safely removed.

FIX STRATEGY:
  - Re-pack the .docx zip in-memory applying targeted XML patches.
  - All patches use string/regex replacement to avoid re-serialising the XML
    (which would alter whitespace, encoding declarations, etc.).
"""

import zipfile
import io
import re
import os
import shutil

TEMPLATE_PATH = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "templates", "template.docx"
)

# ─── OOXML WORD FILES that carry the wrong default namespace ───
WORD_XML_FILES = {
    "word/document.xml",
    "word/header1.xml",
    "word/footer1.xml",
    "word/styles.xml",
    "word/settings.xml",
    "word/fontTable.xml",
    "word/numbering.xml",
    "word/theme/theme1.xml",
}

# The wrong default namespace injected by the original Mac Word version
BAD_DEFAULT_NS = 'xmlns="http://schemas.microsoft.com/office/tasks/2019/documenttasks"'


def fix_default_namespace(xml_text: str) -> str:
    """
    Remove the spurious default namespace declaration from the root element.
    All OOXML elements use prefixed namespaces (w:, r:, etc.) so a default
    xmlns has no valid purpose here and breaks Word's schema validator.
    """
    # Remove the exact declaration (with optional surrounding whitespace)
    xml_text = re.sub(
        r'\s*xmlns="http://schemas\.microsoft\.com/office/tasks/2019/documenttasks"',
        '',
        xml_text
    )
    return xml_text


def fix_float_w_attrs(xml_text: str) -> str:
    """
    Convert float w:w='N.0' attribute values to integer w:w='N'.
    OOXML spec §17.18.116 requires w:w to be an ST_DecimalNumber (integer).
    """
    def replace_float(m):
        val = m.group(1)
        try:
            return f'w:w="{int(float(val))}"'
        except ValueError:
            return m.group(0)
    return re.sub(r'w:w="(\d+\.\d+)"', replace_float, xml_text)


def fix_embed_true_type_fonts(xml_text: str) -> str:
    """
    Remove <w:embedTrueTypeFonts w:val="1"/> from settings.xml.
    When this flag is set but no font binaries exist in the package,
    Word fails to validate the font table and reports an error.
    """
    xml_text = re.sub(
        r'<w:embedTrueTypeFonts[^/]*/>\s*',
        '',
        xml_text
    )
    return xml_text


def strip_embedded_fonts_from_fonttable(xml_text: str) -> str:
    """
    Remove w:embedRegular / w:embedBold / w:embedItalic / w:embedBoldItalic
    elements. These reference font binaries that no longer exist in the package,
    and the zeroed GUID causes "Styles 1" repair warnings.
    """
    for tag in ('embedRegular', 'embedBold', 'embedItalic', 'embedBoldItalic'):
        xml_text = re.sub(rf'<w:{tag}[^/]*/>', '', xml_text)
    return xml_text


def fix_font_rels(xml_text: str) -> str:
    """
    Remove dangling font Relationship entries from fontTable.xml.rels.
    These point to font binary files that no longer exist in the package.
    """
    xml_text = re.sub(
        r'<Relationship\s[^>]*relationships/font[^>]*/\s*>',
        '',
        xml_text
    )
    return xml_text


def fix_core_xml(xml_text: str) -> str:
    """
    Fix the corrupt namespace redeclaration in docProps/core.xml.

    python-docx incorrectly redeclares xmlns:cp with the wrong URI on
    cp:lastModifiedBy and cp:revision elements:
        xmlns:cp="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties"
    
    The correct URI for the cp: prefix is already declared on the root:
        xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
    
    Fix: strip the inline xmlns:cp redeclaration from child elements.
    """
    xml_text = re.sub(
        r'\s*xmlns:cp="http://schemas\.openxmlformats\.org/officeDocument/2006/custom-properties"',
        '',
        xml_text
    )
    return xml_text


def fix_template(src_path: str) -> None:
    """Read, patch, and overwrite the template .docx."""
    src_path = os.path.abspath(src_path)
    backup_path = src_path + ".bak"

    shutil.copy2(src_path, backup_path)
    print(f"📦 Backup saved to: {backup_path}")

    # Font binary files to exclude entirely
    SKIP_PREFIXES = ("word/fonts/",)

    output_buf = io.BytesIO()

    with zipfile.ZipFile(src_path, "r") as zin, \
         zipfile.ZipFile(output_buf, "w", compression=zipfile.ZIP_DEFLATED) as zout:

        for item in zin.infolist():
            name = item.filename
            data = zin.read(name)

            # Drop embedded font binary files
            if any(name.startswith(p) for p in SKIP_PREFIXES):
                print(f"  🗑  Removing embedded font file: {name}")
                continue

            if name.endswith(".xml") or name.endswith(".rels"):
                try:
                    text = data.decode("utf-8")
                except UnicodeDecodeError:
                    zout.writestr(item, data)
                    continue

                original = text

                # FIX 1: Wrong default namespace on all OOXML word files
                if name in WORD_XML_FILES:
                    text = fix_default_namespace(text)

                # FIX 2: Float w:w attribute values
                if name in ("word/styles.xml", "word/document.xml",
                            "word/header1.xml", "word/footer1.xml"):
                    text = fix_float_w_attrs(text)

                # FIX 3: embedTrueTypeFonts flag with no fonts present
                if name == "word/settings.xml":
                    text = fix_embed_true_type_fonts(text)

                # FIX 4 & 5: Embedded font entries and dangling rels
                if name == "word/fontTable.xml":
                    text = strip_embedded_fonts_from_fonttable(text)
                if name == "word/_rels/fontTable.xml.rels":
                    text = fix_font_rels(text)

                # FIX 6: Wrong namespace redeclaration in core.xml
                if name == "docProps/core.xml":
                    text = fix_core_xml(text)

                if text != original:
                    print(f"  ✏️  Patched: {name}")

                zout.writestr(item, text.encode("utf-8"))
            else:
                zout.writestr(item, data)

    output_buf.seek(0)
    with open(src_path, "wb") as f:
        f.write(output_buf.read())

    print(f"\n✅ Template fixed and saved to: {src_path}")


def verify(src_path: str) -> bool:
    """Verify all known issues are resolved."""
    print("\n=== Verification ===")
    issues = []

    with zipfile.ZipFile(src_path) as z:
        names = z.namelist()

        # Check no font binaries remain
        font_files = [n for n in names if n.startswith("word/fonts/")]
        if font_files:
            issues.append(f"Embedded font binaries remain: {font_files}")
        else:
            print("✅ No embedded font binary files")

        for fname in ["word/document.xml", "word/header1.xml", "word/footer1.xml",
                      "word/styles.xml", "word/settings.xml", "word/fontTable.xml",
                      "word/numbering.xml"]:
            if fname not in names:
                continue
            content = z.read(fname).decode("utf-8")

            # Check bad default namespace
            if 'xmlns="http://schemas.microsoft.com/office/tasks/2019/documenttasks"' in content:
                issues.append(f"{fname}: bad default xmlns still present")
            else:
                print(f"✅ {fname}: default namespace removed")

            # Check float w:w
            floats = re.findall(r'w:w="(\d+\.\d+)"', content)
            if floats:
                issues.append(f"{fname}: float w:w values remain: {floats[:5]}")

        # Check settings.xml
        settings = z.read("word/settings.xml").decode()
        if "embedTrueTypeFonts" in settings:
            issues.append("settings.xml: embedTrueTypeFonts still present")
        else:
            print("✅ settings.xml: embedTrueTypeFonts removed")

        # Check fontTable.xml
        ft = z.read("word/fontTable.xml").decode()
        if re.search(r"<w:embed\w+", ft):
            issues.append("fontTable.xml: embedded font entries remain")
        else:
            print("✅ fontTable.xml: no embedded font entries")

        # Check fontTable.xml.rels (may not exist in rendered output)
        if "word/_rels/fontTable.xml.rels" in names:
            rels = z.read("word/_rels/fontTable.xml.rels").decode()
            if "relationships/font" in rels:
                issues.append("fontTable.xml.rels: font relationships remain")
            else:
                print("✅ fontTable.xml.rels: no dangling font relationships")
        else:
            print("✅ fontTable.xml.rels: not present (no embedded fonts)")

        # Check core.xml (only present in rendered output, not template itself)
        if "docProps/core.xml" in names:
            core = z.read("docProps/core.xml").decode()
            if "officeDocument/2006/custom-properties" in core:
                issues.append("docProps/core.xml: wrong namespace redeclaration remains")
            else:
                print("✅ docProps/core.xml: namespace is correct")
        else:
            print("ℹ️  docProps/core.xml not present in template (added at render time)")

    if issues:
        print("\n❌ REMAINING ISSUES:")
        for i in issues:
            print(f"   {i}")
        return False
    else:
        print("\n🎉 All checks passed — document should open cleanly in Word on Windows!")
        return True


if __name__ == "__main__":
    fix_template(TEMPLATE_PATH)
    verify(TEMPLATE_PATH)
