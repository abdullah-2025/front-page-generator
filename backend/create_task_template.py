"""Build the single-student lab task cover from the assignment template.

Only the heading in word/document.xml changes. All other package members,
including formatting, headers, footers, media, and page settings, are preserved.
"""

from pathlib import Path
import zipfile


TEMPLATE_DIR = Path(__file__).resolve().parent / "templates"
SOURCE_TEMPLATE = TEMPLATE_DIR / "template.docx"
TASK_TEMPLATE = TEMPLATE_DIR / "task_template.docx"


def build_task_template() -> None:
    with zipfile.ZipFile(SOURCE_TEMPLATE, "r") as source:
        xml = source.read("word/document.xml").decode("utf-8")
        if xml.count("Assignment #") != 1:
            raise ValueError("Expected exactly one Assignment # heading in the source template.")
        xml = xml.replace("Assignment #", "Lab Task #", 1)

        with zipfile.ZipFile(TASK_TEMPLATE, "w") as destination:
            for item in source.infolist():
                data = xml.encode("utf-8") if item.filename == "word/document.xml" else source.read(item.filename)
                destination.writestr(item, data)

    print(f"Task template created at {TASK_TEMPLATE}")


if __name__ == "__main__":
    build_task_template()
