"""Build the project cover template from the assignment template.

The source template is never modified. Only ``word/document.xml`` is changed
in the copied package so that all existing styles, media, headers, footers,
relationships, and page settings remain intact.
"""

from __future__ import annotations

import re
import zipfile
from pathlib import Path


TEMPLATE_DIR = Path(__file__).resolve().parent / "templates"
SOURCE_TEMPLATE = TEMPLATE_DIR / "template.docx"
PROJECT_TEMPLATE = TEMPLATE_DIR / "project_template.docx"

PARAGRAPH_PATTERN = re.compile(r"<w:p\b.*?</w:p>", re.DOTALL)
TEXT_PATTERN = re.compile(r"<w:t(?:\s[^>]*)?>(.*?)</w:t>", re.DOTALL)


def paragraph_text(paragraph_xml: str) -> str:
    return "".join(TEXT_PATTERN.findall(paragraph_xml))


def control_paragraph(tag: str) -> str:
    return f"<w:p><w:r><w:t>{tag}</w:t></w:r></w:p>"


def keep_with_next(paragraph_xml: str) -> str:
    if "<w:keepNext" in paragraph_xml:
        return paragraph_xml
    return paragraph_xml.replace("<w:pPr>", "<w:pPr><w:keepNext/>", 1)


def update_document_xml(xml: str) -> str:
    paragraphs = list(PARAGRAPH_PATTERN.finditer(xml))
    student_index = next(
        index for index, match in enumerate(paragraphs)
        if "Student Name:" in paragraph_text(match.group(0))
    )
    reg_index = next(
        index for index, match in enumerate(paragraphs)
        if "Reg Number:" in paragraph_text(match.group(0))
    )
    student_paragraph = paragraphs[student_index]
    student_underline_paragraph = paragraphs[student_index + 1]
    reg_paragraph = paragraphs[reg_index]
    reg_underline_paragraph = paragraphs[reg_index + 1]

    before_members = xml[:student_paragraph.start()]
    after_members = xml[reg_underline_paragraph.end():]

    # Keep each member compact enough for group submissions and keep the name
    # and registration-number lines together across page boundaries.
    member_block = "".join((
        keep_with_next(student_paragraph.group(0)),
        keep_with_next(student_underline_paragraph.group(0)),
        keep_with_next(reg_paragraph.group(0)),
        reg_underline_paragraph.group(0),
    ))

    member_block = member_block.replace(
        "<w:t>student</w:t>",
        "<w:t>member.student</w:t>",
        1,
    ).replace(
        "<w:t>reg</w:t>",
        "<w:t>member.reg</w:t>",
        1,
    )

    xml = (
        before_members
        + control_paragraph("{%p for member in members %}")
        + member_block
        + control_paragraph("{%p endfor %}")
        + after_members
    )

    # The assignment cover intentionally leaves a large writing gap. Recover
    # most of that space in the project copy so common group sizes remain on a
    # single front page while retaining a visible gap before Submitted To.
    paragraphs = list(PARAGRAPH_PATTERN.finditer(xml))
    date_paragraph = next(
        match for match in paragraphs
        if "Last date of Submission:" in paragraph_text(match.group(0))
    )
    submitted_to_paragraph = next(
        match for match in paragraphs
        if "Submitted To:" in paragraph_text(match.group(0))
    )
    spacing_xml = xml[date_paragraph.end():submitted_to_paragraph.start()]
    blank_paragraphs = [
        match for match in PARAGRAPH_PATTERN.finditer(spacing_xml)
        if not paragraph_text(match.group(0)).strip()
    ]
    for match in reversed(blank_paragraphs[3:]):
        spacing_xml = spacing_xml[:match.start()] + spacing_xml[match.end():]
    xml = (
        xml[:date_paragraph.end()]
        + spacing_xml
        + xml[submitted_to_paragraph.start():]
    )

    xml = xml.replace("Assignment #", "Project #", 1)
    xml = xml.replace("<w:t>03</w:t>", "<w:t>7.5</w:t>", 1)
    return xml


def build_project_template() -> None:
    if not SOURCE_TEMPLATE.exists():
        raise FileNotFoundError(f"Assignment template not found: {SOURCE_TEMPLATE}")

    with zipfile.ZipFile(SOURCE_TEMPLATE, "r") as source, zipfile.ZipFile(
        PROJECT_TEMPLATE,
        "w",
    ) as destination:
        for item in source.infolist():
            data = source.read(item.filename)
            if item.filename == "word/document.xml":
                document_xml = data.decode("utf-8")
                data = update_document_xml(document_xml).encode("utf-8")
            destination.writestr(item, data)

    print(f"Project template created at {PROJECT_TEMPLATE}")


if __name__ == "__main__":
    build_project_template()
