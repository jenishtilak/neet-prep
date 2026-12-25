#!/usr/bin/env python3
"""Extract every Botany MCQ and answer key from the typed question-bank PDF."""
from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

import pymupdf

PDF = Path(
    "/home/ubuntu/.cursor/projects/workspace/uploads/"
    "c63e36776a4375fdcb8332fb8bdecb5aceabef82cca8ddb686c9c207dc4300fd_828d.pdf"
)
OUT = Path("/workspace/public/data/botany-questions.json")
LAYOUT = Path("/tmp/pdf-extract/botany.txt")

CHAPTERS = [
    {
        "id": "sexual-reproduction",
        "number": 13,
        "title": "Sexual Reproduction in Flowering Plants",
        "q_pages": range(1, 15),
        "expected": 146,
    },
    {
        "id": "inheritance-variation",
        "number": 14,
        "title": "Principles of Inheritance and Variation",
        "q_pages": range(16, 31),
        "expected": 149,
    },
    {
        "id": "molecular-basis",
        "number": 15,
        "title": "Molecular Basis of Inheritance",
        "q_pages": range(32, 48),
        "expected": 199,
    },
    {
        "id": "microbes-welfare",
        "number": 16,
        "title": "Microbes in Human Welfare",
        "q_pages": range(49, 58),
        "expected": 72,
    },
    {
        "id": "organisms-populations",
        "number": 17,
        "title": "Organisms and Populations",
        "q_pages": range(59, 67),
        "expected": 108,
    },
    {
        "id": "ecosystem",
        "number": 18,
        "title": "Ecosystem",
        "q_pages": range(68, 76),
        "expected": 101,
    },
    {
        "id": "biodiversity",
        "number": 19,
        "title": "Biodiversity and Conservation",
        "q_pages": range(77, 85),
        "expected": 101,
    },
]


def reconstruct_page(page: pymupdf.Page) -> str:
    """Rebuild reading order: left column top-to-bottom, then right column."""
    words = page.get_text("words")  # x0,y0,x1,y1,word,block,line,word_no
    r = page.rect
    mid = r.width / 2.0
    usable = []
    for w in words:
        x0, y0, x1, y1, text = w[:5]
        if y0 < 48 or y1 > r.height - 42:
            continue
        token = str(text).strip()
        if not token:
            continue
        if token in {"BOTANY", "NCERT", "LINE", "BY"} and (y0 < 70 or y1 > r.height - 55):
            continue
        usable.append((x0, y0, x1, y1, token))

    def column_lines(col_words):
        col_words = sorted(col_words, key=lambda t: (round(t[1], 0), t[0]))
        lines: list[list[tuple]] = []
        for item in col_words:
            if not lines:
                lines.append([item])
                continue
            prev = lines[-1]
            # same line if vertical overlap / close baseline
            if abs(item[1] - prev[0][1]) <= 3.2 or (
                item[1] < prev[0][3] - 1 and abs(item[1] - prev[-1][1]) <= 4
            ):
                prev.append(item)
            else:
                lines.append([item])
        out_lines = []
        for line in lines:
            line = sorted(line, key=lambda t: t[0])
            text = " ".join(t[4] for t in line)
            text = re.sub(r"\s+", " ", text).strip()
            if text:
                out_lines.append(text)
        return out_lines

    left = [w for w in usable if (w[0] + w[2]) / 2 < mid]
    right = [w for w in usable if (w[0] + w[2]) / 2 >= mid]
    return "\n".join(column_lines(left) + [""] + column_lines(right))


def clean_line(line: str) -> str:
    line = line.replace("\u00a0", " ")
    line = re.sub(r"[ \t]+", " ", line).strip()
    return line


NOISE = re.compile(
    r"^(BOTANY|NCERT LINE BY LINE|TG:\s*@?\S+|Answer Key|ANSWER KEY)$",
    re.I,
)

PAGE_META = re.compile(
    r"\(?\s*(?:Page\s*No\.?\s*-?\s*|Pg\.?\s*|Page-?\s*)(\d+)\s*,?\s*(Easy|Medium|Hard|E|M|H)?\s*\)?",
    re.I,
)


def parse_answer_keys_from_layout(layout_text: str) -> dict[str, dict[int, str]]:
    keys: dict[str, dict[int, str]] = {}
    sections = re.split(r"(?i)(?:Answer Key|ANSWER KEY)", layout_text)
    titles = [
        ("SEXUAL REPRODUCTION IN FLOWERING PLANT", "sexual-reproduction"),
        ("PRINCIPLE OF INHERITANCE AND VARIATION", "inheritance-variation"),
        ("MOLECULAR BASIS OF INHERITENCE", "molecular-basis"),
        ("MICROBES IN HUMAN WELFARE", "microbes-welfare"),
        ("ORGANISMS AND POPULATIONS", "organisms-populations"),
        ("ECOSYSTEM", "ecosystem"),
        ("BIODIVERSITY AND CONSERVATION", "biodiversity"),
    ]
    for block in sections[1:]:
        head = block[:500].upper()
        chap_id = None
        for title, cid in titles:
            if title in head:
                chap_id = cid
                break
        if not chap_id:
            continue
        mapping: dict[int, str] = {}
        lines = [clean_line(x) for x in block.splitlines() if clean_line(x)]
        i = 0
        while i < len(lines):
            if re.match(r"(?i)^(?:Q|B|D)?\s*\d", lines[i]) and i + 1 < len(lines) and re.match(
                r"(?i)^Ans\b", lines[i + 1]
            ):
                answers = re.findall(r"\b[A-D]\b", lines[i + 1])
                nums = [int(n) for n in re.findall(r"\b\d{1,3}\b", lines[i])]
                if nums and answers and len(nums) == len(answers):
                    for n, a in zip(nums, answers):
                        mapping[n] = a
                    i += 2
                    continue
            i += 1
        keys[chap_id] = mapping
    return keys


def normalize_chapter_text(text: str) -> str:
    lines = []
    for raw in text.splitlines():
        line = clean_line(raw)
        if not line:
            continue
        if NOISE.match(line):
            continue
        # drop leftover vertical-split garbage: single letters / digits stacked
        if re.fullmatch(r"[A-Za-z0-9.?]", line):
            continue
        lines.append(line)
    # Join "12." that sits alone with following stem
    joined = []
    i = 0
    while i < len(lines):
        if re.fullmatch(r"\d{1,3}\.", lines[i]) and i + 1 < len(lines):
            joined.append(lines[i] + " " + lines[i + 1])
            i += 2
            continue
        joined.append(lines[i])
        i += 1
    return "\n".join(joined)


def parse_questions(chapter_text: str) -> list[dict]:
    text = normalize_chapter_text(chapter_text)
    parts = re.split(r"(?m)^(\d{1,3})\.\s+", text)
    questions = []
    i = 1
    while i + 1 < len(parts):
        num = int(parts[i])
        body = parts[i + 1].strip()
        i += 2
        if 1 <= num <= 250:
            questions.append(parse_question_body(num, body))
    by_num: dict[int, dict] = {}
    for q in questions:
        prev = by_num.get(q["number"])
        score = len(q["stem"]) + sum(len(o) for o in q["options"])
        if prev is None or score > len(prev["stem"]) + sum(len(o) for o in prev["options"]):
            by_num[q["number"]] = q
    return [by_num[n] for n in sorted(by_num)]


def parse_question_body(num: int, body: str) -> dict:
    page_ref = ""
    difficulty = ""
    m = PAGE_META.search(body)
    if m:
        page_ref = m.group(1) or ""
        if m.group(2):
            d = m.group(2).upper()
            difficulty = {"E": "Easy", "M": "Medium", "H": "Hard"}.get(d, m.group(2).title())
        body = PAGE_META.sub(" ", body)

    # Options may appear as A) text, A ) text, or match-table rows "A Style ..."
    opt_matches = list(re.finditer(r"(?:(?<=^)|(?<=\s)|(?<=\n))([A-D])\s*\)\s*", body))
    options = ["", "", "", ""]
    stem = body
    if len(opt_matches) >= 2:
        stem = body[: opt_matches[0].start()].strip()
        for idx, match in enumerate(opt_matches):
            letter = match.group(1)
            start = match.end()
            end = opt_matches[idx + 1].start() if idx + 1 < len(opt_matches) else len(body)
            text = re.sub(r"\s+", " ", body[start:end]).strip(" .;")
            pos = ord(letter) - ord("A")
            if 0 <= pos <= 3 and not options[pos]:
                options[pos] = text
    if sum(1 for o in options if o) < 4:
        # Match-the-following tables often list rows as "A ...." without parentheses
        row_opts = ["", "", "", ""]
        rows = re.findall(r"(?m)^([A-D])\s+(.+)$", body)
        if len(rows) >= 4:
            for letter, text in rows:
                pos = ord(letter) - ord("A")
                if not row_opts[pos]:
                    row_opts[pos] = re.sub(r"\s+", " ", text).strip()
            if sum(1 for o in row_opts if o) >= 3:
                options = row_opts
                # keep table in stem for context
                stem = re.sub(r"(?m)^[A-D]\s+.+$", "", body)
    stem = re.sub(r"\s+", " ", stem).strip(" -–")
    if not stem:
        stem = "Choose the correct option from the given match / figure."
    # Recover standard assertion-reason choices when a letter was clipped
    if re.search(r"\bAssertion\b", stem, re.I) and sum(1 for o in options if o) < 4:
        standard = [
            "Both assertion and reason are true and reason is the correct explanation of assertion.",
            "Both assertion and reason are true but reason is not the correct explanation of assertion.",
            "Assertion is true, but reason is false.",
            "Both assertion and reason are false.",
        ]
        for i, val in enumerate(options):
            if not val:
                options[i] = standard[i]
    # trim next-question bleed if a later number leaked
    stem = re.sub(r"\s+\d{1,3}\.\s+[A-Z].*$", "", stem)
    return {
        "number": num,
        "stem": stem,
        "options": options,
        "pageRef": page_ref,
        "difficulty": difficulty,
    }


def chapter_text(doc: pymupdf.Document, pages: range) -> str:
    chunks = []
    for p in pages:
        chunks.append(reconstruct_page(doc[p - 1]))
    return "\n".join(chunks)


def main() -> None:
    if not LAYOUT.exists():
        LAYOUT.parent.mkdir(parents=True, exist_ok=True)
        subprocess.check_call(["pdftotext", "-layout", str(PDF), str(LAYOUT)])
    keys = parse_answer_keys_from_layout(LAYOUT.read_text())
    doc = pymupdf.open(PDF)

    result = {
        "subject": "Botany",
        "source": "NCERT Line by Line Botany MCQ bank",
        "chapters": [],
    }
    total = 0
    dump_dir = Path("/tmp/pdf-extract/chapters")
    dump_dir.mkdir(parents=True, exist_ok=True)

    for chap in CHAPTERS:
        raw = chapter_text(doc, chap["q_pages"])
        (dump_dir / f"{chap['id']}.txt").write_text(raw)
        qs = parse_questions(raw)
        key = keys.get(chap["id"], {})
        cleaned = []
        missing_opts = []
        missing_ans = []
        empty_stem = []
        for q in qs:
            ans = key.get(q["number"], "")
            if not ans:
                missing_ans.append(q["number"])
            if sum(1 for o in q["options"] if o) < 4:
                missing_opts.append(q["number"])
            if len(q["stem"]) < 8:
                empty_stem.append(q["number"])
            cleaned.append(
                {
                    "id": f"{chap['id']}-{q['number']}",
                    "number": q["number"],
                    "stem": q["stem"],
                    "options": q["options"],
                    "answer": ans,
                    "pageRef": q["pageRef"],
                    "difficulty": q["difficulty"],
                }
            )
        nums = [q["number"] for q in cleaned]
        expected_nums = set(range(1, chap["expected"] + 1))
        missing_nums = sorted(expected_nums - set(nums))
        extra = sorted(set(nums) - expected_nums)
        print(
            f"{chap['id']}: parsed {len(cleaned)}/{chap['expected']}; keys {len(key)}; "
            f"missingQ {missing_nums[:20]} ({len(missing_nums)}); extra {extra[:10]}; "
            f"badOpts {missing_opts[:15]} ({len(missing_opts)}); emptyStem {empty_stem[:10]}; "
            f"missingAns {missing_ans[:10]} ({len(missing_ans)})"
        )
        result["chapters"].append(
            {
                "id": chap["id"],
                "number": chap["number"],
                "title": chap["title"],
                "questionCount": len(cleaned),
                "questions": cleaned,
            }
        )
        total += len(cleaned)

    print("TOTAL", total)
    print("KEY COUNTS", {k: len(v) for k, v in keys.items()})
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2))
    print("wrote", OUT)


if __name__ == "__main__":
    main()
