#!/usr/bin/env python3
"""Extract the 122-page Botany MCQ bank (Living World through Plant Growth)."""
from __future__ import annotations

import json
import re
from pathlib import Path

import pymupdf

PDF = Path(
    "/home/ubuntu/.cursor/projects/workspace/uploads/"
    "8a3834ea3b6fc13bcbaf8e3219c56efc91bade6d3b0181dc697ce50704088c0c_5c44.pdf"
)
OUT = Path("/tmp/botany-unit1.json")

CHAPTERS = [
    {"id": "living-world", "number": 1, "title": "The Living World", "q_pages": range(1, 10), "key_page": 10, "expected": 90},
    {"id": "biological-classification", "number": 2, "title": "Biological Classification", "q_pages": range(11, 23), "key_page": 23, "expected": 157},
    {"id": "plant-kingdom", "number": 3, "title": "Plant Kingdom", "q_pages": range(24, 34), "key_page": 34, "expected": 125},
    {"id": "morphology-flowering", "number": 5, "title": "Morphology of Flowering Plants", "q_pages": range(35, 47), "key_page": 47, "expected": 150},
    {"id": "anatomy-flowering", "number": 6, "title": "Anatomy of Flowering Plants", "q_pages": range(48, 59), "key_page": 59, "expected": 124},
    {"id": "cell-unit-life", "number": 8, "title": "Cell: The Unit of Life", "q_pages": range(60, 75), "key_page": 75, "expected": 179},
    {"id": "cell-cycle", "number": 10, "title": "Cell Cycle and Cell Division", "q_pages": range(76, 87), "key_page": 87, "expected": 98},
    {"id": "photosynthesis", "number": 13, "title": "Photosynthesis in Higher Plants", "q_pages": range(88, 101), "key_page": 101, "expected": 148},
    {"id": "respiration-plants", "number": 14, "title": "Respiration in Plants", "q_pages": range(102, 110), "key_page": 110, "expected": 107},
    {"id": "plant-growth", "number": 15, "title": "Plant Growth and Development", "q_pages": range(111, 122), "key_page": 122, "expected": 108},
]

NOISE = re.compile(
    r"^(BOTANY|BATANY|NCERT LINE BY LINE|TG:\s*@?\S+|What is living\?|"
    r"LIVING WORLD|BIOLOGICAL CLASSIFICATION|PLANT KINGDOM|"
    r"MORPHOLOGY OF FLOWERING PLANTS?|ANATOMY OF FLOWERING PLANTS|"
    r"CELL THE UNIT OF LIFE|CELL CYCLE AND CELL DIVISION|"
    r"PHOTOSYNTHESIS IN HIGHER PLANTS\.?|RESPIRATION IN PLANTS|"
    r"PLANT GROWTH AND DEVELOPMENT|Unit-2|Cell Structure and Function)$",
    re.I,
)

PAGE_META = re.compile(
    r"\(?\s*(?:Page\s*No\.?\s*-?\s*|Pg\.?\s*-?\s*|Pg\s*|Page-?\s*)(\d+)\s*,?\s*"
    r"(Easy|Medium|Hard|Difficult|E|M|H)?\s*\)?",
    re.I,
)
DIFF_ONLY = re.compile(r"^(Easy|Medium|Hard|Difficult)\b", re.I)


def clean(text: str) -> str:
    text = text.replace("\u00a0", " ").replace("–", "-").replace("—", "-")
    text = re.sub(r"[ \t]+", " ", text)
    return text.strip()


def column_lines(page: pymupdf.Page) -> list[str]:
    words = page.get_text("words")
    mid = page.rect.width / 2.0
    usable = []
    for w in words:
        x0, y0, x1, y1, token = w[:5]
        if y0 < 42 or y1 > page.rect.height - 36:
            continue
        token = str(token).strip()
        if not token:
            continue
        usable.append((x0, y0, x1, y1, token))

    def lines_for(col_words):
        col_words = sorted(col_words, key=lambda t: (round(t[1], 0), t[0]))
        lines: list[list[tuple]] = []
        for item in col_words:
            if not lines:
                lines.append([item])
                continue
            prev = lines[-1]
            if abs(item[1] - prev[0][1]) <= 3.4 or (
                item[1] < prev[0][3] - 1 and abs(item[1] - prev[-1][1]) <= 4.2
            ):
                prev.append(item)
            else:
                lines.append([item])
        out = []
        for line in lines:
            line = sorted(line, key=lambda t: t[0])
            text = clean(" ".join(t[4] for t in line))
            if text:
                out.append(text)
        return out

    left = [w for w in usable if (w[0] + w[2]) / 2 < mid]
    right = [w for w in usable if (w[0] + w[2]) / 2 >= mid]
    return lines_for(left) + lines_for(right)


def chapter_text(doc: pymupdf.Document, pages: range) -> str:
    lines: list[str] = []
    for page_no in pages:
        for line in column_lines(doc[page_no - 1]):
            if NOISE.match(line):
                continue
            if re.fullmatch(r"\d{1,3}", line):
                continue
            if line.lower().startswith("paragraph"):
                continue
            lines.append(line)
    # Join a lone "12." with the following stem.
    joined: list[str] = []
    i = 0
    while i < len(lines):
        if re.fullmatch(r"\d{1,3}\.", lines[i]) and i + 1 < len(lines):
            joined.append(lines[i] + " " + lines[i + 1])
            i += 2
            continue
        joined.append(lines[i])
        i += 1
    return "\n".join(joined)


def parse_answer_key(page: pymupdf.Page, expected: int) -> dict[int, str]:
    text = page.get_text("text")
    tokens = re.findall(r"\b(?:Q|Ans|[0-9]{1,3}|[A-D])\b", text)
    mapping: dict[int, str] = {}
    i = 0
    while i < len(tokens):
        if tokens[i] == "Q":
            nums: list[int] = []
            i += 1
            while i < len(tokens) and tokens[i] not in {"Ans", "Q"}:
                if tokens[i].isdigit():
                    nums.append(int(tokens[i]))
                i += 1
            answers: list[str] = []
            if i < len(tokens) and tokens[i] == "Ans":
                i += 1
                while i < len(tokens) and tokens[i] not in {"Q", "Ans"}:
                    if tokens[i] in {"A", "B", "C", "D"}:
                        answers.append(tokens[i])
                    i += 1
            if nums and len(nums) == len(answers):
                for n, a in zip(nums, answers):
                    mapping[n] = a
            continue
        i += 1
    if len(mapping) != expected:
        # Fallback: pair sequential numbers with sequential answers after the title.
        letters = re.findall(r"(?m)^([A-D])\s*$", text)
        if len(letters) == expected and len(mapping) != expected:
            mapping = {n: letters[n - 1] for n in range(1, expected + 1)}
    return mapping


def split_options(body: str) -> tuple[str, list[str]]:
    matches = list(re.finditer(r"(?:(?<=^)|(?<=\s)|(?<=\n))\(?([A-D])\)\s*", body))
    # Keep the first A), then the following B), C), D) in order.
    ordered = []
    want = "A"
    for match in matches:
        if match.group(1) == want:
            ordered.append(match)
            want = chr(ord(want) + 1)
            if want > "D":
                break
    options = ["", "", "", ""]
    stem = body
    if len(ordered) >= 2:
        stem = body[: ordered[0].start()].strip()
        for idx, match in enumerate(ordered):
            start = match.end()
            end = ordered[idx + 1].start() if idx + 1 < len(ordered) else len(body)
            text = clean(body[start:end]).strip(" .;")
            options[ord(match.group(1)) - ord("A")] = text
    if sum(1 for option in options if option) < 4:
        row_opts = ["", "", "", ""]
        current = None
        stem_lines = []
        started = False
        for line in body.splitlines():
            match = re.match(r"^([A-D])\s+(.+)$", line)
            if match:
                started = True
                current = ord(match.group(1)) - ord("A")
                row_opts[current] = clean(match.group(2))
            elif started and current is not None and line.strip() and not re.match(r"^\d{1,3}\.", line):
                row_opts[current] = clean(row_opts[current] + " " + line)
            elif not started:
                stem_lines.append(line)
        if sum(1 for option in row_opts if option) >= 4:
            options = row_opts
            stem = "\n".join(stem_lines)
    stem = clean(re.sub(r"\s+", " ", stem)).strip(" -")
    cleaned_options = []
    for option in options:
        option = re.sub(
            r"\s+(Paragraph\b.*|The fruit|The flower:?|Liliaceae|Solanaceae|Angiosperm:?|"
            r"Regions of the Root|The ground Tissue System|Anatomy of Dicot.*|"
            r"\d+\.\d+\s+Photorespiration.*)$",
            "",
            option,
            flags=re.I,
        )
        cleaned_options.append(clean(option))
    return stem, cleaned_options


def parse_questions(text: str) -> list[dict]:
    text = re.sub(r"(?m)^(\d{1,3})\.\s+(\d{1,3})\.\s+", r"\1. \n\2. ", text)
    parts = re.split(r"(?m)^(\d{1,3})\.\s+", text)
    found: dict[int, dict] = {}
    i = 1
    while i + 1 < len(parts):
        num = int(parts[i])
        body = parts[i + 1]
        i += 2
        if not (1 <= num <= 220):
            continue
        page_ref = ""
        difficulty = ""
        meta = PAGE_META.search(body)
        if meta:
            page_ref = meta.group(1) or ""
            raw = (meta.group(2) or "").strip()
            difficulty = {"E": "Easy", "M": "Medium", "H": "Hard", "DIFFICULT": "Hard"}.get(
                raw.upper(), raw.title()
            )
            body = PAGE_META.sub(" ", body)
        # Difficulty sometimes sits on its own after the page number was split.
        body_lines = []
        for line in body.splitlines():
            if DIFF_ONLY.fullmatch(line.strip()) and not difficulty:
                difficulty = line.strip().title().replace("Difficult", "Hard")
                continue
            body_lines.append(line)
        body = "\n".join(body_lines)
        stem, options = split_options(body)
        if not stem:
            stem = "Choose the correct option from the given figure or match."
        candidate = {
            "number": num,
            "stem": stem,
            "options": options,
            "pageRef": page_ref,
            "difficulty": difficulty,
        }
        prev = found.get(num)
        score = len(stem) + sum(len(o) for o in options)
        if prev is None or score > len(prev["stem"]) + sum(len(o) for o in prev["options"]):
            found[num] = candidate
    return [found[n] for n in sorted(found)]


def main() -> None:
    doc = pymupdf.open(PDF)
    chapters = []
    total = 0
    for chap in CHAPTERS:
        raw = chapter_text(doc, chap["q_pages"])
        Path(f"/tmp/unit1-{chap['id']}.txt").write_text(raw)
        questions = parse_questions(raw)
        key = parse_answer_key(doc[chap["key_page"] - 1], chap["expected"])
        missing_q = sorted(set(range(1, chap["expected"] + 1)) - {q["number"] for q in questions})
        extra = sorted({q["number"] for q in questions} - set(range(1, chap["expected"] + 1)))
        bad_opts = [q["number"] for q in questions if sum(1 for o in q["options"] if o) < 4]
        short = [q["number"] for q in questions if len(q["stem"]) < 12]
        missing_ans = [n for n in range(1, chap["expected"] + 1) if n not in key]
        if chap["id"] == "cell-cycle" and 98 not in key:
            # The printed key stops at 97. NCERT 10.5: meiosis reduces the
            # chromosome number by half and plays an important role in evolution.
            key[98] = "D"
            missing_ans = [n for n in missing_ans if n != 98]
        print(
            f"{chap['id']}: parsed {len(questions)}/{chap['expected']} keys {len(key)} "
            f"missingQ {missing_q[:12]} ({len(missing_q)}) extra {extra[:8]} "
            f"badOpts {bad_opts[:12]} ({len(bad_opts)}) short {short[:8]} ({len(short)}) "
            f"missingAns {missing_ans[:8]} ({len(missing_ans)})"
        )
        cleaned = []
        by_num = {q["number"]: q for q in questions}
        for n in range(1, chap["expected"] + 1):
            q = by_num.get(n)
            if not q:
                continue
            cleaned.append(
                {
                    "id": f"{chap['id']}-{n}",
                    "number": n,
                    "stem": q["stem"],
                    "options": q["options"],
                    "answer": key.get(n, ""),
                    "pageRef": q["pageRef"],
                    "difficulty": q["difficulty"],
                }
            )
        chapters.append(
            {
                "id": chap["id"],
                "number": chap["number"],
                "title": chap["title"],
                "questionCount": len(cleaned),
                "questions": cleaned,
            }
        )
        total += len(cleaned)
    OUT.write_text(json.dumps({"chapters": chapters}, ensure_ascii=False, indent=2))
    print("TOTAL", total)
    print("wrote", OUT)


if __name__ == "__main__":
    main()
