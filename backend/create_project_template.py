"""Build the project cover template from the assignment template.

The source template is never modified. Only ``word/document.xml`` is changed
in the copied package so that all existing styles, media, headers, footers,
relationships, and page settings remain intact.
"""

from __future__ import annotations

import zipfile
from pathlib import Path


TEMPLATE_DIR = Path(__file__).resolve().parent / "templates"
SOURCE_TEMPLATE = TEMPLATE_DIR / "template.docx"
PROJECT_TEMPLATE = TEMPLATE_DIR / "project_template.docx"

def update_document_xml(xml: str) -> str:
    replacements = (
        ("Assignment #", "Project #"),
        ("<w:t>03</w:t>", "<w:t>7.5</w:t>"),
        ("<w:t>Student Name:</w:t>", "<w:t>Student Names:</w:t>"),
        ("<w:t>Reg</w:t>", "<w:t>Registration</w:t>"),
        (
            '<w:t xml:space="preserve"> Number:</w:t>',
            '<w:t xml:space="preserve"> Numbers: </w:t>',
        ),
    )
    for original, replacement in replacements:
        if original not in xml:
            raise ValueError(f"Expected template content not found: {original}")
        xml = xml.replace(original, replacement, 1)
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
