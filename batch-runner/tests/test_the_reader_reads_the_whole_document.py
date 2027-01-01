"""Text a person sees in a file is text the judge gets, and a plain file reads as before."""

from __future__ import annotations

import importlib
import shutil
import zipfile
from pathlib import Path

import pytest
from docx import Document
from docx.oxml import parse_xml

reader = importlib.import_module("core.tools.read_deliverable")
W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'


def read(path: Path) -> dict:
    answer = reader.read_deliverable("read_content", path.name, base_dir=str(path.parent))
    assert answer["ok"], answer
    return answer.get("data") or answer["result"]


def text_of(path: Path) -> str:
    return read(path)["text"]


def before_the_end(document, *pieces: str) -> None:
    for piece in pieces:
        document.element.body.insert(len(document.element.body) - 1, parse_xml(piece))


def paragraph(inside: str) -> str:
    return f"<w:p {W}>{inside}</w:p>"


def run(words: str) -> str:
    return f'<w:r><w:t xml:space="preserve">{words}</w:t></w:r>'


# -- Word ---------------------------------------------------------------------


def test_a_plain_document_reads_byte_for_byte_as_before(tmp_path):
    document = Document()
    document.add_heading("Plan", 1)
    table = document.add_table(rows=2, cols=3)
    table.cell(0, 0).merge(table.cell(0, 1)).text = "merged"
    table.cell(1, 2).text = "last"
    document.add_paragraph("After the table\twith a tab")
    document.sections[0].header.paragraphs[0].text = "a header"
    document.save(tmp_path / "plain.docx")
    # Paragraphs first, tables after them, a merged cell once per column.
    assert text_of(tmp_path / "plain.docx") == (
        "Plan\n\nAfter the table\twith a tab\n\n[Table]\nmerged | merged | \n |  | last")


def test_a_table_inside_a_cell_is_read_in_its_place(tmp_path):
    document = Document()
    document.add_paragraph("before")
    outer = document.add_table(rows=1, cols=2)
    outer.cell(0, 0).text = "left"
    inner = outer.cell(0, 1).add_table(rows=1, cols=2)
    inner.cell(0, 0).text, inner.cell(0, 1).text = "deep one", "deep two"
    document.add_paragraph("after")
    document.save(tmp_path / "nested.docx")
    text = text_of(tmp_path / "nested.docx")
    assert "deep one | deep two" in text
    assert text.index("before") < text.index("left") < text.index("deep one") < text.index("after")


def test_insertions_are_read_and_deletions_are_not(tmp_path):
    document = Document()
    mark = 'w:id="1" w:author="E" w:date="2026-01-01T00:00:00Z"'
    before_the_end(document, paragraph(
        f'{run("The city has ")}<w:ins {mark}>{run("nine")}</w:ins>'
        f'<w:del {mark}><w:r><w:delText>four</w:delText></w:r></w:del>{run(" bridges")}'),
        paragraph(f"<w:moveFrom {mark}>{run('moved away')}</w:moveFrom>"),
        paragraph(f"<w:moveTo {mark}>{run('moved here')}</w:moveTo>"))
    document.save(tmp_path / "marked.docx")
    assert text_of(tmp_path / "marked.docx") == "The city has nine bridges\n\nmoved here"


def test_content_controls_are_read_around_runs_paragraphs_rows_and_cells(tmp_path):
    def control(inside):
        return f"<w:sdt><w:sdtContent>{inside}</w:sdtContent></w:sdt>"

    cell = lambda words: f"<w:tc><w:p>{run(words)}</w:p></w:tc>"  # noqa: E731
    document = Document()
    before_the_end(
        document,
        paragraph(run("Name: ") + control(run("Ada"))),
        f"<w:sdt {W}><w:sdtContent><w:p>{run('whole paragraph')}</w:p></w:sdtContent></w:sdt>",
        f"<w:tbl {W}><w:tr>{cell('a')}{control(cell('b'))}</w:tr>{control(f'<w:tr>{cell(chr(99))}</w:tr>')}</w:tbl>")
    document.save(tmp_path / "form.docx")
    assert text_of(tmp_path / "form.docx") == "Name: Ada\n\nwhole paragraph\n\n[Table]\na | b\nc"


def test_a_text_box_is_read_once(tmp_path):
    box = f"<w:txbxContent><w:p>{run('in the box')}</w:p></w:txbxContent>"
    drawing = (f'<w:p {W} xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" '
               'xmlns:v="urn:schemas-microsoft-com:vml"><w:r><mc:AlternateContent>'
               f'<mc:Choice Requires="wps"><w:drawing>{box}</w:drawing></mc:Choice>'
               f"<mc:Fallback><w:pict><v:textbox>{box}</v:textbox></w:pict></mc:Fallback>"
               "</mc:AlternateContent></w:r></w:p>")
    document = Document()
    before_the_end(document, drawing)
    document.save(tmp_path / "box.docx")
    assert text_of(tmp_path / "box.docx") == "[Text box]\nin the box"


def test_an_equation_is_named_in_its_place_and_not_spelled_out(tmp_path):
    math = 'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"'
    # Word draws the brackets of ``m:d`` itself: the letters alone read "1-p+q".
    equation = f"<m:oMath {math}><m:r><m:t>1-</m:t></m:r><m:d><m:e><m:r><m:t>p+q</m:t></m:r></m:e></m:d></m:oMath>"
    document = Document()
    before_the_end(document, paragraph(run("Share ") + equation + run(" holds")))
    document.save(tmp_path / "share.docx")
    assert text_of(tmp_path / "share.docx") == "Share [equation: see the rendered page] holds"
    before_the_end(document, paragraph(f'<w:ins w:id="1" w:author="a">{run("inserted")}</w:ins>'))
    document.save(tmp_path / "both.docx")
    assert text_of(tmp_path / "both.docx") == "Share [equation: see the rendered page] holds\n\ninserted"


def test_a_cell_merged_over_rows_is_said_in_each_of_them(tmp_path):
    document = Document()
    table = document.add_table(rows=3, cols=3)
    for row, cells in enumerate((("Group A", "x", "1"), ("", "y", "2"), ("Group B", "z", "3"))):
        for column, words in enumerate(cells):
            table.cell(row, column).text = words
    table.cell(0, 0).merge(table.cell(1, 0))
    table.cell(2, 1).merge(table.cell(2, 2))
    before_the_end(document, paragraph(f'<w:ins w:id="1" w:author="a">{run("inserted")}</w:ins>'))
    document.save(tmp_path / "groups.docx")
    assert text_of(tmp_path / "groups.docx").startswith(
        "[Table]\nGroup A | x | 1\nGroup A | y | 2\nGroup B | z\n3\n\n")


# -- PDF forms ----------------------------------------------------------------


def form(path: Path, *fields, words: str = "Application") -> Path:
    fitz = pytest.importorskip("fitz")
    document = fitz.open()
    page = document.new_page()
    page.insert_text((72, 60), words)
    for number, (kind, name, value) in enumerate(fields):
        widget = fitz.Widget()
        widget.field_type = getattr(fitz, f"PDF_WIDGET_TYPE_{kind}")
        widget.field_name, widget.field_value = name, value
        widget.rect = fitz.Rect(72, 100 + 30 * number, 300, 120 + 30 * number)
        page.add_widget(widget)
    document.save(path)
    return path


def test_what_is_filled_into_a_form_is_read(tmp_path):
    path = form(tmp_path / "form.pdf", ("TEXT", "Patient", "R. Example"), ("TEXT", "Phone", ""),
                ("CHECKBOX", "Agrees", True), ("CHECKBOX", "Declines", False))
    text = text_of(path)
    assert "Patient: R. Example" in text and "Agrees: ticked" in text
    assert "Declines" not in text and "Phone" not in text


def test_a_value_counts_as_shown_only_where_its_field_is(tmp_path):
    # "14" and "No" stand on the page for another reason.
    path = form(tmp_path / "form.pdf", ("TEXT", "Total", "14"), ("TEXT", "Smoker", "No"), words="Yes / No, page 14")
    assert "[Form fields filled in on page 1]\nTotal: 14\nSmoker: No" in text_of(path)

    def printed(words: str, left: float) -> list[dict]:
        return [{"text": letter, "x0": left + 5 * n, "x1": left + 5 * n + 5, "top": 102, "bottom": 112}
                for n, letter in enumerate(words)]

    share = reader._PdfField("Share", "1", (72, 100, 300, 120))
    assert reader._pdf_form_block(1, [share], printed("1", 80)) == []
    assert reader._pdf_form_block(1, [share], printed("14", 80)) != []
    field = reader._PdfField("Patient", "R. Example", (72, 100, 300, 120))
    assert reader._pdf_form_block(1, [field], printed("R. Example", 80)) == []
    assert reader._pdf_form_block(1, [field], printed("R. Example", 400)) == [
        "[Form fields filled in on page 1]\nPatient: R. Example"]


@pytest.mark.parametrize("value, on_state, checkbox, ticked", [
    ("Yes", "Yes", True, True),
    ("I agree", "I#20agree", True, True),
    ("Café", "Caf#C3#A9", False, True),
    ("Café", "Caf#E9", False, True),
    ("S\udced", "S#ED", True, True),
    ("On", True, True, True),  # filled in without a picture of the tick
    ("On", TypeError, True, True),  # the same box in PyMuPDF 2.1
    ("On", True, False, False),  # one of a group, and nobody can say which
    ("On", TypeError, False, False),
    ("first", "second", False, False),
    ("Off", "Yes", True, False),
    ("", "Yes", True, False),
])
def test_a_box_is_ticked_when_it_has_its_on_state(value, on_state, checkbox, ticked):
    class Box:
        field_value = value

        def on_state(self):
            if on_state is TypeError:
                raise on_state("'NoneType' object is not iterable")
            return on_state

    assert reader._pdf_box_is_ticked(Box(), checkbox) is ticked


def test_a_tick_without_a_picture_and_a_hidden_field_in_a_real_file(tmp_path):
    fitz = pytest.importorskip("fitz")
    path = form(tmp_path / "form.pdf", ("CHECKBOX", "Agrees", True), ("TEXT", "Sum", "42"), ("TEXT", "Seen", "43"))
    document = fitz.open(path)
    for widget in document[0].widgets():
        if widget.field_name == "Agrees":
            document.xref_set_key(widget.xref, "AP", "null")
            document.xref_set_key(widget.xref, "V", "/On")
            document.xref_set_key(widget.xref, "AS", "/On")
        if widget.field_name == "Sum":
            document.xref_set_key(widget.xref, "F", "2")  # hidden
    document.save(tmp_path / "other.pdf")
    text = text_of(tmp_path / "other.pdf")
    assert "Agrees: ticked" in text and "Seen: 43" in text and "Sum" not in text


def test_a_pdf_without_a_form_has_no_fields(tmp_path):
    assert reader._pdf_filled_fields(form(tmp_path / "plain.pdf")) == {}
    (tmp_path / "broken.pdf").write_bytes(b"not a pdf")
    assert reader._pdf_filled_fields(tmp_path / "broken.pdf") == {}


# -- workbooks saved without their results ------------------------------------


@pytest.fixture
def workbook(tmp_path, monkeypatch):
    """A workbook of four formulas without results, and a stand-in for LibreOffice."""
    import openpyxl

    def write(name, rows):
        book = openpyxl.Workbook()
        book.active.title = "Pay"
        for row in rows:
            book.active.append(row)
        book.save(tmp_path / name)
        return tmp_path / name

    calls = []

    def convert(source, out_dir, target_format):
        calls.append(target_format)
        return write("calculated.xlsx", [["hours", 8], ["pay", 200], ["rate", "#DIV/0!"], ["item", "#8"], ["note", ""]])

    reader._XLSX_RESULTS.clear()
    monkeypatch.setattr(reader, "_convert_office", convert)
    return write("pay.xlsx", [
        ["hours", 8], ["pay", "=B1*25"], ["rate", "=B1/B9"], ["item", '="#"&B1'], ["note", '=IF(B9="","",B9)'],
    ]), calls


def test_results_a_workbook_was_saved_without_are_calculated_and_said_to_be(workbook):
    path, calls = workbook
    result = read(path)
    assert "pay,200" in result["text"]
    assert "rate,\n" in result["text"]  # an error is no result
    assert "item,#8" in result["text"]  # a text that begins like one is
    assert "without the results of 2 formula cell(s)" in result["note"]
    assert "1 formula cell(s) were saved without a result and gave none in LibreOffice" in result["note"]
    # In an archive the same workbook lies under another path each time.
    with zipfile.ZipFile(path.with_name("all.zip"), "w") as archive:
        archive.write(path, "pay.xlsx")
    for _ in range(2):
        answer = reader.read_deliverable("read_content", "all.zip", base_dir=str(path.parent),
                                         scope={"member": "pay.xlsx"})
        assert answer["ok"] and "pay,200" in str(answer)
    assert calls == ["xlsx"]


def test_the_note_speaks_of_the_sheet_that_was_asked_for(workbook, tmp_path):
    import openpyxl

    path, _calls = workbook
    book = openpyxl.load_workbook(path)
    book.create_sheet("Empty").append(["nothing"])
    book.save(path)
    answer = reader.read_deliverable("read_content", path.name, base_dir=str(tmp_path), scope={"sheet": "Empty"})
    assert answer["ok"] and "LibreOffice" not in str(answer)
    assert "2 formula cell(s)" in read(path)["note"]


def test_without_a_converter_the_cells_stay_blank_and_the_reader_says_so(workbook, monkeypatch):
    path, _calls = workbook
    tried = []

    def missing(*_args):
        tried.append(1)
        raise reader.RendererDependencyError("no LibreOffice")

    monkeypatch.setattr(reader, "_convert_office", missing)
    result = read(path)
    assert "pay,\n" in result["text"]
    assert "could not be worked out here" in result["note"] and "calculated" not in result["note"]
    # Every later reading is the same one, and waits for nothing.
    monkeypatch.setattr(reader, "_convert_office", lambda *_args: pytest.fail("converted again"))
    assert read(path) == result and len(tried) == reader._XLSX_CALCULATION_TRIES


def test_a_conversion_that_fails_once_is_tried_again(workbook, monkeypatch):
    path, _calls = workbook
    convert, tried = reader._convert_office, []

    def second_time(*args):
        tried.append(1)
        if len(tried) == 1:
            raise reader.ReadDeliverableError("did not start")
        return convert(*args)

    monkeypatch.setattr(reader, "_convert_office", second_time)
    result = read(path)
    assert "pay,200" in result["text"] and "without the results of 2 formula cell(s)" in result["note"]


def test_a_workbook_with_its_results_is_never_converted(workbook, tmp_path):
    path, calls = workbook
    for formula, attributes, saved in (("B1*25", "", "<v>200</v>"), ("B1/B9", ' t="e"', "<v>#DIV/0!</v>")):
        full = tmp_path / f"full{len(attributes)}.xlsx"
        with zipfile.ZipFile(path) as source, zipfile.ZipFile(full, "w") as target:
            for name in source.namelist():
                data = source.read(name)
                if name == "xl/worksheets/sheet1.xml":
                    data = (b'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
                            b'<row r="1"><c r="A1"' + attributes.encode() + b"><f>" + formula.encode() + b"</f>"
                            + saved.encode() + b'</c><c r="B1" t="str"><f>IF(A1=0,1,"")</f><v></v></c></row>'
                            b"</sheetData></worksheet>")
                target.writestr(name, data)
        assert not reader._xlsx_has_unsaved_results(full)
        read(full)
    assert calls == []


# -- packages written with an XML prefix --------------------------------------


def test_a_prefixed_package_is_handed_to_libreoffice_without_the_prefix(tmp_path):
    Document().save(tmp_path / "plain.docx")
    with zipfile.ZipFile(tmp_path / "plain.docx") as source, zipfile.ZipFile(tmp_path / "prefixed.docx", "w") as target:
        for name in source.namelist():
            data = source.read(name)
            if name == "[Content_Types].xml" or name.endswith(".rels"):
                for tag in (b"Types", b"Default", b"Override", b"Relationships", b"Relationship"):
                    data = data.replace(b"<" + tag + b" ", b"<ns0:" + tag + b" ").replace(
                        b"</" + tag + b">", b"</ns0:" + tag + b">")
                data = data.replace(b" xmlns=", b" xmlns:ns0=")
            target.writestr(name, data)
    out = tmp_path / "out"
    out.mkdir()
    assert reader._with_plain_package_parts(tmp_path / "plain.docx", out) == tmp_path / "plain.docx"
    mended = reader._with_plain_package_parts(tmp_path / "prefixed.docx", out)
    assert mended != tmp_path / "prefixed.docx" and mended.name == "prefixed.docx"
    with zipfile.ZipFile(mended) as new, zipfile.ZipFile(tmp_path / "plain.docx") as old:
        assert new.namelist() == old.namelist()
        assert all(b"ns0" not in new.read(name) for name in new.namelist())
        assert new.read("word/document.xml") == old.read("word/document.xml")
    assert Document(mended).paragraphs == [] or Document(mended)
    if shutil.which("soffice") or shutil.which("libreoffice"):
        pages = tmp_path / "pages"
        pages.mkdir()
        assert reader._convert_office_to_pdf(tmp_path / "prefixed.docx", pages).is_file()


def test_a_package_that_cannot_be_copied_goes_to_libreoffice_as_it_is(tmp_path, monkeypatch):
    package = tmp_path / "odd.docx"
    relationships = "http://schemas.openxmlformats.org/package/2006/relationships"
    with zipfile.ZipFile(package, "w") as target:
        target.writestr("_rels/.rels", f'<a:Relationships xmlns:a="{relationships}" xmlns="urn:other"/>')
    (tmp_path / "out").mkdir()
    # Two default namespaces in one element would be no XML at all.
    assert reader._with_plain_package_parts(package, tmp_path / "out") == package

    def encrypted(*_args, **_kwargs):
        raise RuntimeError("File is encrypted, password required for extraction")

    monkeypatch.setattr(zipfile.ZipFile, "read", encrypted)
    assert reader._with_plain_package_parts(package, tmp_path / "out") == package
