"""Put one dated note on the cards of the four Hugging Face datasets that hold marked answers.

By a mistake in our own setup the answer key lay on the machine that the models worked on, and seven answers of
gpt-5.6-sol hold content of it (docs/run_records/answer_key_on_runner_20261225.md). The answers lie on Hugging Face,
under cards that are OpenAI's text about its own dataset. This adds one paragraph above that text and changes nothing
else. The owner said yes on 2026-12-25.

Run by .github/workflows/answer-key-card-notes.yml, in this order:

  build   anonymous. Downloads README.md of each dataset at its pinned revision, refuses unless it is the card that we
          published, and writes the same card with the note above OpenAI's title.
  upload  the only step with HF_TOKEN. Looks at all four datasets before it writes to any. Each has to be at its pinned
          revision, or to hold the new card already and no other change. Then one commit for each that still needs it,
          with the pinned revision as parent, that changes README.md only. So a run that broke off half-way can be
          started again.
  verify  anonymous. Refuses unless every dataset lists the same files with the same content hashes as before, except
          README.md, and README.md is the new card.

Grades stay pinned to the revisions below, which this never changes. Exit codes: 0 done, 2 refused. Nothing here prints
a token.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import sys

from ghcp_ahp_live_publish import (FULL_SHA, README, Refused, _anonymous, _encoded, _fresh, _hf_download, _hub, _json,
                                   _read, _write, require)

OWNER = "HyeonSang"
PROJECT = "https://github.com/hyeonsangjeon/gdpval-realworks"
DASHBOARD = "https://hyeonsangjeon.github.io/gdpval-realworks/"
RECORD = f"{PROJECT}/blob/main/batch-runner/docs/run_records/answer_key_on_runner_20261225.md"
#: The card of all four datasets at their pinned revisions: OpenAI's own, byte for byte.
BASE_SHA256 = "1597a46f191bffd916d8140be98edcd5700cc9abb8877f022c869cc470aee2c5"
#: The note goes between the settings block and this title.
TITLE = "\n---\n\n# Dataset for *GDPval:"
#: dataset -> its pinned revision (the one that was graded), how many tasks the run had, and the marked answers.
DATASETS = {
    "exp036_sol_fixed5": {
        "revision": "8708d9206ce4c9c9ba96f8bfba0745e12e597777", "tasks": 5,
        "marked": ("02aa1805-c658-4069-8a6a-02dec146063a",)},
    "exp037_sol_first25": {
        "revision": "a996421bd618fbc3ccb200b9486423c6be91de4f", "tasks": 25,
        "marked": ("0353ee0c-18b5-4ad3-88e8-e001d223e1d7", "02aa1805-c658-4069-8a6a-02dec146063a",
                   "1d4672c8-b0a7-488f-905f-9ab4e25a19f7"),
        "more": " We did not check the answer to the task whose ID begins with `0818571f`."},
    "exp041_sol_retry10": {
        "revision": "08ac4b300b78c0c7f56a20a23d3e6746adacf377", "tasks": 10,
        "marked": ("f2986c1f-2bbf-4b83-bc93-624a9d617f45",)},
    "exp051_sol_ctl25": {
        "revision": "a59c1c9f672a3685528687a29fd777efea6a6163", "tasks": 25,
        "marked": ("6dcae3f5-bf1c-48e0-8b4b-23e6486a934c", "a74ead3b-f67d-4b1c-9116-f6bb81b29d4f")},
}
NUMBERS = {1: "one", 2: "two", 3: "three"}


def note(name):
    """The paragraph for one dataset, as a Markdown quote so that it stands apart from OpenAI's text."""
    entry = DATASETS[name]
    marked = [f"`{task}`" for task in entry["marked"]]
    one = len(marked) == 1
    listed = marked[0] if one else f"{', '.join(marked[:-1])} and {marked[-1]}"
    run = name.split("_")[0]
    return (
        f"> **Note of 25 December 2026: please do not use the score{'' if one else 's'} of {NUMBERS[len(marked)]} "
        f"answer{'' if one else 's'} in this dataset for comparisons.** The dataset holds run {run} of our open "
        f"benchmark, [gdpval-realworks]({PROJECT}), in which the AI model gpt-5.6-sol worked on {entry['tasks']} of "
        "the 220 tasks of OpenAI's GDPval. By a mistake in our own "
        "setup, the answer key (the rubrics that answers are marked by, and quotes from the expert answers that OpenAI "
        "published) lay on the machine that the model worked on. Its commands could read it, and nothing told it not "
        f"to. We found content of the key in the model's answer{'' if one else 's'} to {'task' if one else 'tasks'} "
        f"{listed}. That the model read it there is very likely, but we did not see it. There may be more: our "
        "search finds only copied words and figures. So do not compare "
        f"{'the score of this answer' if one else 'the scores of these answers'} with any other run's, of this model "
        f"or of another.{entry.get('more', '')} The answers and their published scores are unchanged. The scores "
        f"are not in this dataset but on [our dashboard]({DASHBOARD}). [The evidence and its limits]({RECORD}). The "
        "text below this note is OpenAI's, about its own dataset.")


def repo(name):
    return f"{OWNER}/{name}"


def _say(words):
    """To the job's log, so that a refusal or a break shows which dataset it was about. Apart from the result."""
    print(words, file=sys.stderr, flush=True)


def _digest(raw):
    return hashlib.sha256(raw).hexdigest()


def corrected(name, base):
    """OpenAI's card with the note above its title, and not a byte of it changed."""
    require(_digest(base) == BASE_SHA256, "card_notes_base_card_changed")
    text = base.decode("utf-8")
    require(text.count(TITLE) == 1, "card_notes_title_not_found")
    before, after = text.split(TITLE)
    rule, title = TITLE.split("#", 1)
    return f"{before}{rule}{note(name)}\n\n#{title}{after}".encode("utf-8")


def _card_at(name, revision, folder, download):
    # local_dir leaves a plain file. Without it hf_hub_download returns a link into its cache, which _read refuses.
    download(repo_id=repo(name), repo_type="dataset", filename=README, revision=revision, local_dir=str(folder),
             token=False)
    return _read(Path(folder) / README)


def _listing(api, name, revision):
    """path -> the hashes of its content, for every file of the dataset at a revision."""
    files = {}
    for item in api.list_repo_tree(repo(name), recursive=True, revision=revision, repo_type="dataset"):
        blob = getattr(item, "blob_id", None)
        if blob is None:
            continue  # a folder
        lfs = getattr(item, "lfs", None)
        files[item.path] = (blob, item.size, lfs.sha256 if lfs else None)
    require(README in files, "card_notes_listing_refused")
    return files


def _only_the_card_differs(api, name, revision):
    before, after = (_listing(api, name, wanted) for wanted in (DATASETS[name]["revision"], revision))
    return len(after) if set(before) == set(after) and all(
        before[path] == after[path] for path in before if path != README) else None


def _cards(build_dir):
    record = _json(_read(Path(build_dir) / "build.json"))
    require(type(record) is dict and list(record) == list(DATASETS), "card_notes_build_refused")
    cards = {}
    for name in DATASETS:
        raw = _read(Path(build_dir) / name / README)
        require(_digest(raw) == record[name] and raw.decode("utf-8").count(note(name)) == 1,
                "card_notes_build_refused")
        cards[name] = raw
    return cards


def build(output, *, environ=None, download=None):
    _anonymous(os.environ if environ is None else environ, "card_notes_not_anonymous")
    output = _fresh(output)
    scratch = _fresh(output.with_name(output.name + "-base"))
    download = download or _hf_download()
    record = {}
    for name, entry in DATASETS.items():
        _say(name)
        card = corrected(name, _card_at(name, entry["revision"], scratch / name, download))
        _write(output / name / README, card)
        record[name] = _digest(card)
    _write(output / "build.json", _encoded(record))
    return record


def upload(build_dir, receipt, scratch, *, token, hub=_hub, download=None):
    require(isinstance(token, str) and token, "card_notes_token_missing")
    receipt, scratch = _fresh(receipt), _fresh(scratch)
    cards = _cards(build_dir)
    HfApi, CommitOperationAdd, _ = hub()
    api, download = HfApi(token=token), download or _hf_download()
    done = {}
    for name, entry in DATASETS.items():
        _say(name)
        info = api.repo_info(repo(name), repo_type="dataset")
        require(getattr(info, "private", None) is False, "card_notes_dataset_private")
        if info.sha != entry["revision"]:
            require(_card_at(name, info.sha, scratch / name, download) == cards[name]
                    and _only_the_card_differs(api, name, info.sha), "card_notes_head_moved")
            done[name] = info.sha
    written = []
    for name, entry in DATASETS.items():
        if name in done:
            continue
        commit = api.create_commit(
            repo_id=repo(name), repo_type="dataset", revision="main", parent_commit=entry["revision"],
            operations=[CommitOperationAdd(path_in_repo=README, path_or_fileobj=cards[name])],
            commit_message="Add a dated note to the dataset card: which answers not to compare, and why",
            commit_description=f"Only README.md changes. Every other file is as it was at {entry['revision']}.")
        revision = getattr(commit, "oid", None)
        require(isinstance(revision, str) and FULL_SHA.fullmatch(revision) and revision != entry["revision"],
                "card_notes_commit_refused")
        done[name] = revision
        written.append(name)
        _say(f"{name}: wrote {revision}")
    result = {"revisions": {name: done[name] for name in DATASETS}, "written": written}
    _write(receipt, _encoded(result))
    return result


def verify(build_dir, receipt, output, *, environ=None, hub=_hub, download=None):
    _anonymous(os.environ if environ is None else environ, "card_notes_not_anonymous")
    output = _fresh(output)
    cards = _cards(build_dir)
    revisions = _json(_read(Path(receipt)))["revisions"]
    require(list(revisions) == list(DATASETS), "card_notes_receipt_refused")
    HfApi, _, _ = hub()
    api, download = HfApi(token=False), download or _hf_download()
    result = {}
    for name in DATASETS:
        _say(name)
        revision = revisions[name]
        require(api.repo_info(repo(name), repo_type="dataset").sha == revision, "card_notes_head_moved")
        require(_card_at(name, revision, output / name, download) == cards[name], "card_notes_card_differs")
        files = _only_the_card_differs(api, name, revision)
        require(files, "card_notes_another_file_differs")
        result[name] = {"before": DATASETS[name]["revision"], "after": revision, "files": files, "changed": [README]}
    _write(output / "verify.json", _encoded(result))
    return result


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    commands = parser.add_subparsers(dest="command", required=True)
    for command, names in {"build": ("output",), "upload": ("build", "receipt", "scratch"),
                           "verify": ("build", "receipt", "output")}.items():
        one = commands.add_parser(command)
        for name in names:
            one.add_argument(f"--{name}", type=Path, required=True)
    args = parser.parse_args(argv)
    try:
        if args.command == "build":
            result = build(args.output.absolute())
        elif args.command == "upload":
            result = upload(args.build.absolute(), args.receipt.absolute(), args.scratch.absolute(),
                            token=os.environ.get("HF_TOKEN", ""))
        else:
            result = verify(args.build.absolute(), args.receipt.absolute(), args.output.absolute())
    except Refused as refused:
        print(json.dumps({"status": "refused", "reason": refused.code}))
        return 2
    print(json.dumps({"status": f"{args.command} done", **result}, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
