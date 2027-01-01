"""What a task asks for is shown to the judge, whatever else lies beside it.

Every task, file name and checklist line below is made up: ``choose`` puts a
row of its own into the table of asked files (``core.tools.asked_files``).
"""

from __future__ import annotations

import ast
import json
from pathlib import Path

import pytest

import core.deliverable_selector as selector
from core.tools import asked_files as table

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "experiments" / "execution_envelope" / "gdpval_task_catalog.json"


def choose(row: str, *files: str, instruction: str = "Prepare the work.", lines=("The work is complete",),
           references=()):
    with pytest.MonkeyPatch.context() as patch:
        patch.setitem(table._ROWS, "made-up", row)
        return selector.select_deliverables(
            task_id="made-up", deliverable_files=list(files), instruction=instruction,
            reference_files=list(references),
            rubric_items=[{"criterion": line, "score": 1} for line in lines])


def shown(selection) -> list[str]:
    return [path for target in selection.primary_targets for path in target.paths]


# -- the table ----------------------------------------------------------------


def test_every_row_names_a_task_and_known_kinds():
    text = CATALOG.read_text(encoding="utf-8")
    assert len(table._ROWS) == 215
    for task_id in table._ROWS:
        assert task_id in text
        asked = table.asked_files(task_id)
        assert asked.things and all(asked.things)
        for thing in asked.things:
            assert thing <= {*table.KINDS, table.ANY}
            assert table.extensions(thing)
        assert asked.helpers <= set(table.KINDS)
    assert table.asked_files("no-such-task") is None


def test_no_ending_belongs_to_two_kinds():
    endings = [ending for kind in table.KINDS.values() for ending in kind]
    assert len(endings) == len(set(endings))


def test_rows_hold_kinds_and_nothing_else():
    # A row may say what kind of file is asked for, never a word of a checklist.
    tree = ast.parse((ROOT / "core/tools/asked_files.py").read_text(encoding="utf-8"))
    (rows,) = [node.value for node in tree.body
               if isinstance(node, ast.AnnAssign) and node.target.id == "_ROWS"]
    allowed = {*table.KINDS, table.ANY}
    for row in ast.literal_eval(rows).values():
        words = row.replace("(+ ", "").replace(")", "").replace(",", "").replace("/", " ").replace("+", " ").split()
        assert words and set(words) <= allowed, row


# -- a file that was asked for is shown ---------------------------------------


def test_the_deck_is_shown_and_its_print_steps_back():
    got = choose("powerpoint", "Slides.pdf", "Slides.pptx")
    assert shown(got) == ["Slides.pptx"]
    assert got.support_artifacts == ["Slides.pdf"]
    assert got.selection_status == "ok" and got.selection_rule.endswith("+asked_files")


def test_the_print_steps_back_from_another_folder_too():
    got = choose("word", "working_files/Plan.pdf", "Plan.docx", instruction="Write a report. A PDF is fine.")
    assert shown(got) == ["Plan.docx"]


def test_a_print_stays_where_either_form_serves():
    got = choose("powerpoint/pdf", "Deck.pdf", "Deck.pptx")
    assert len(shown(got)) == 1 and not got.selection_rule.endswith("+asked_files")


def test_the_second_document_is_shown_beside_the_first():
    got = choose("pdf + word", "First.pdf", "Second.docx", lines=("Submits a single PDF file",))
    assert sorted(shown(got)) == ["First.pdf", "Second.docx"]
    assert got.task_class == "separate_equivalent"


def test_two_kinds_of_one_name_are_shown_when_both_are_asked_for():
    got = choose("excel + pdf", "Analysis.pdf", "Analysis.xlsx")
    assert sorted(shown(got)) == ["Analysis.pdf", "Analysis.xlsx"]
    assert len({target.target_id for target in got.primary_targets}) == 2


def test_an_email_beside_a_workbook_is_shown():
    got = choose("excel + email", "Plan.xlsx", "Message.eml", lines=("The table is an Excel file (.xlsx)",))
    assert sorted(shown(got)) == ["Message.eml", "Plan.xlsx"]


def test_a_note_whose_form_is_left_open_is_shown_once():
    got = choose("excel + any", "Plan.xlsx", "Summary.docx", "Summary.pdf", "Plan.pdf", "README.md",
                 lines=("The table is an Excel file (.xlsx)",))
    assert sorted(shown(got)) == ["Plan.xlsx", "Summary.pdf"]


def test_a_requested_drawing_goes_only_to_the_lines_about_pictures():
    got = choose("excel + image + pdf", "Table.xlsx", "Report.pdf", "Layout.png",
                 lines=("The table is an Excel file (.xlsx)",))
    assert sorted(shown(got)) == ["Layout.png", "Report.pdf", "Table.xlsx"]
    rules = {target.paths[0]: target.evidence_rule for target in got.primary_targets}
    assert rules["Layout.png"] == selector.REQUESTED_IMAGE_EVIDENCE_RULE
    plan = selector.plan_targets_for_criterion(got, "States the sum of the first column")
    assert "Layout.png" not in plan.selected_paths


def test_of_several_files_of_an_asked_kind_the_outermost_are_shown():
    got = choose("pdf", "Report.pdf", "supporting/Figure 1.pdf", "supporting/Figure 2.pdf",
                 "supporting/Table.xlsx", "supporting/README.md", "supporting/Report.xlsx")
    assert shown(got) == ["Report.pdf"]


def test_deeper_files_are_shown_if_the_task_asks_for_more_than_lie_on_top():
    got = choose("pdf + pdf + pdf", "One.pdf", "more/Two.pdf", "more/Three.pdf", "One.html")
    assert sorted(shown(got)) == ["One.pdf", "more/Three.pdf", "more/Two.pdf"]


# -- a refusal is lifted only by an asked file --------------------------------


def test_one_document_of_an_accepted_kind_is_never_a_wrong_format():
    line = ("Submits a single PDF file",)
    refused = selector._select_deliverables(
        task_id="", deliverable_files=["Work.docx"], reference_file_urls=[], reference_files=[], instruction="",
        rubric_items=[{"criterion": line[0], "score": 1}], deliverable_summary="", set_aside_copies=True)
    assert refused.selection_status == "wrong_format_primary"
    got = choose("word/pdf", "Work.docx", lines=line)
    assert shown(got) == ["Work.docx"] and got.selection_error is None and got.task_class == "single_primary"


def test_a_wrong_format_stays_refused():
    got = choose("word/pdf", "Work.pages", lines=("Submits a single PDF file",))
    assert got.selection_status != "ok" and not shown(got)


def test_no_files_stay_no_files():
    got = choose("word/pdf")
    assert got.selection_status == "no_generated_candidate" and not shown(got)


def test_an_input_handed_back_is_not_an_answer():
    got = choose("pdf + word", "First.pdf", "Given.docx", references=["Given.docx"])
    assert shown(got) == ["First.pdf"] and got.reference_files_excluded == ["Given.docx"]


# -- helper files -------------------------------------------------------------


@pytest.mark.parametrize("helper", ["build_report.py", "validation.json", "settings.yaml", "README.md", "Read Me.txt",
                                    "qa/extracted_text.txt", "research/source_notes.md", "data/table.csv"])
def test_a_helper_steps_back_from_the_work(helper):
    got = choose("pdf", "Views.pdf", helper)
    assert shown(got) == ["Views.pdf"] and got.support_artifacts == [helper]


@pytest.mark.parametrize("note", ["Mix Notes.txt", "Media Log.csv", "Research and Assumptions.md"])
def test_a_note_beside_the_work_stays(note):
    got = choose("pdf", "Views.pdf", "Second View.pdf", note, lines=("Provides two separate files",))
    assert note in shown(got)


def test_helpers_stay_while_the_asked_file_is_missing():
    got = choose("pdf + image", "article.md", "make_chart.py", "chart.jpg")
    assert "article.md" in shown(got)


def test_a_helper_the_task_asks_for_stays():
    got = choose("pdf (+ json)", "Report.pdf", "data.json", "build.py")
    assert sorted(shown(got)) == ["Report.pdf", "data.json"]


# -- an email -----------------------------------------------------------------


def test_an_email_that_came_as_a_document_is_the_email():
    got = choose("pdf + email", "Deck.pdf", "Message.docx", "tools/build.py", "tools/README.md")
    assert sorted(shown(got)) == ["Deck.pdf", "Message.docx"]


@pytest.mark.parametrize("email", ["mail/Message.md", "out/mail/Message.txt"])
def test_an_email_below_the_helpers_is_never_taken_for_one(email):
    got = choose("email", email, "build.py", "README.md")
    assert got.selection_status == "ok" and shown(got) == [email]
    assert email in shown(choose("pdf + email", "Deck.pdf", email))


@pytest.mark.parametrize("row, files", [
    ("excel + email", ("out/Plan.xlsx", "out/Message.txt", "CHECKS.txt")),
    ("email", ("SUMMARY.md", "work/Message.txt")),
    ("excel + any", ("Plan.xlsx", "CHECKS.txt", "part two/Summary.md")),
])
def test_a_note_on_top_does_not_hide_the_one_that_was_asked_for(row, files):
    assert sorted(shown(choose(row, *files))) == sorted(files)


def test_a_note_in_the_folder_of_the_work_comes_first():
    got = choose("excel + any", "out/Plan.xlsx", "out/Summary.txt", "CHECKS.txt",
                 lines=("The table is an Excel file (.xlsx)",))
    assert "out/Summary.txt" in shown(got)


def test_the_work_in_another_format_is_not_the_email():
    assert shown(choose("pdf + email", "Deck.pdf", "Deck.docx")) == ["Deck.pdf"]


def test_a_saved_email_is_shown_although_a_document_is():
    got = choose("excel + email", "Table.xlsx", "Note.docx", "Message.eml",
                 lines=("Submits two separate files: the table and the note",))
    assert "Message.eml" in shown(got)


def test_without_any_email_nothing_changes():
    assert shown(choose("excel + email", "Table.xlsx")) == ["Table.xlsx"]


# -- one file for one thing ---------------------------------------------------


@pytest.mark.parametrize("files", [
    ("Table.xlsx", "part two/Summary.md"),
    ("out/Table.xlsx", "out/Summary.md", "README.md"),
])
def test_a_note_the_task_asks_for_is_not_a_helper(files):
    assert sorted(shown(choose("excel + any", *files))) == sorted(f for f in files if f != "README.md")


def test_a_memo_with_the_name_of_its_workbook_is_the_memo():
    got = choose("excel + any", "Report.xlsx", "Report.docx")
    assert got.selection_status == "ok" and sorted(shown(got)) == ["Report.docx", "Report.xlsx"]


def test_two_things_of_one_name_need_two_files():
    assert sorted(shown(choose("pdf + powerpoint/pdf", "Report.pdf", "Report.pptx"))) == ["Report.pdf", "Report.pptx"]
    assert sorted(shown(choose("markdown + code/text/markdown", "Work.md", "Work.py"))) == ["Work.md", "Work.py"]


def test_a_file_nobody_can_open_does_not_replace_one_that_can_be_read():
    assert shown(choose("email", "Message.msg", "Message.txt")) == ["Message.txt"]
    assert shown(choose("powerpoint", "Deck.ppt", "Deck.pdf")) == ["Deck.pdf"]
    assert shown(choose("email", "Message.msg")) == ["Message.msg"]


# -- everything else is as it was ---------------------------------------------


def test_a_task_without_a_row_is_left_alone(monkeypatch):
    files = ["Deck.pdf", "Deck.pptx", "build.py"]
    with_table = selector.select_deliverables(task_id="synthetic", deliverable_files=files, instruction="A deck.")
    monkeypatch.setattr(selector, "asked_files", lambda task_id: None)
    assert with_table == selector.select_deliverables(task_id="synthetic", deliverable_files=files,
                                                      instruction="A deck.")


def test_a_choice_that_shows_everything_asked_for_is_returned_as_it_is():
    got = choose("pdf", "Views.pdf")
    assert got.selection_rule == "set_diff_single"


def test_of_the_experts_own_answers_only_one_script_steps_back(monkeypatch):
    """File names of the 185 expert answers, through the choice with and without the table."""
    manifest = json.loads((ROOT / "experiments/gold_corpus/gold_deliverable_manifest.json").read_text())
    changed = {}
    for row in manifest["tasks"]:
        files = sorted(entry["graded_path"] for entry in row["files"])
        if not files:
            continue
        task_id = files[0].split("/")[1]
        args = dict(task_id=task_id, deliverable_files=files)
        now = selector.select_deliverables(**args)
        with monkeypatch.context() as patch:
            patch.setattr(selector, "asked_files", lambda _task: None)
            before = selector.select_deliverables(**args)
        lost = {Path(path).suffix.lower() for path in set(shown(before)) - set(shown(now))}
        if lost:
            changed[task_id[:8]] = lost
    # Without the task text the older rules show more files, so only what is
    # taken away can be checked here: one script beside the report it made.
    assert changed == {"46fc494e": {".py"}}
