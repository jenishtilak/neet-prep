#!/usr/bin/env python3
"""Crop diagrams, tables and label figures from the Botany question-bank PDF."""
from __future__ import annotations

import json
import re
from pathlib import Path

import pymupdf
from PIL import Image

PDF = Path(
    "/home/ubuntu/.cursor/projects/workspace/uploads/"
    "c63e36776a4375fdcb8332fb8bdecb5aceabef82cca8ddb686c9c207dc4300fd_828d.pdf"
)
DATA = Path("/workspace/public/data/botany-questions.json")
OUT_DIR = Path("/workspace/public/figures")
ZOOM = 2.2

CHAPTER_PAGES = {
    "sexual-reproduction": range(1, 15),
    "inheritance-variation": range(16, 31),
    "molecular-basis": range(32, 48),
    "microbes-welfare": range(49, 58),
    "organisms-populations": range(59, 67),
    "ecosystem": range(68, 76),
    "biodiversity": range(77, 85),
}

QNUM = re.compile(r"^(\d+)\.$")
FIGURE_HINT = re.compile(
    r"figure|diagram|label|pedigree|pyramid|image of|given figures|identify the",
    re.I,
)


def column_bounds(page: pymupdf.Page, col: str) -> tuple[float, float]:
    mid = page.rect.width / 2.0
    if col == "L":
        return (36.0, mid - 4.0)
    return (mid + 2.0, page.rect.width - 28.0)


def question_markers(page: pymupdf.Page, page_no: int) -> list[dict]:
    mid = page.rect.width / 2.0
    found = []
    for w in page.get_text("words"):
        x0, y0, x1, y1, text = w[:5]
        if y0 < 48 or y1 > page.rect.height - 36:
            continue
        m = QNUM.match(str(text).strip())
        if not m:
            continue
        # Question numbers sit at the left edge of a column.
        col = "L" if x0 < mid else "R"
        left_edge = 48.0 if col == "L" else mid + 8.0
        if abs(x0 - left_edge) > 28 and not (col == "L" and 40 < x0 < 78) and not (
            col == "R" and mid < x0 < mid + 40
        ):
            continue
        found.append(
            {
                "page": page_no,
                "col": col,
                "num": int(m.group(1)),
                "x0": x0,
                "y0": y0,
                "y1": y1,
            }
        )
    found.sort(key=lambda m: (0 if m["col"] == "L" else 1, m["y0"]))
    # Drop duplicate detections of the same number on one page.
    uniq = []
    seen = set()
    for m in found:
        key = (m["num"], m["col"])
        if key in seen:
            continue
        seen.add(key)
        uniq.append(m)
    return uniq


def page_figures(page: pymupdf.Page) -> list[tuple[float, float, float, float]]:
    boxes = []
    for info in page.get_image_info():
        x0, y0, x1, y1 = info["bbox"]
        if (x1 - x0) < 28 or (y1 - y0) < 28:
            continue
        # Skip tiny header ornaments.
        if y1 < 50:
            continue
        boxes.append((x0, y0, x1, y1))
    # Vector diagrams (growth curves, simple line figures).
    drawings = page.get_drawings()
    clusters: list[list[float]] = []
    for d in drawings:
        r = d.get("rect")
        if r is None:
            continue
        if r.width < 18 or r.height < 18:
            continue
        if r.width > page.rect.width * 0.85 and r.height > page.rect.height * 0.7:
            continue  # page border
        if r.y1 < 55 or r.y0 > page.rect.height - 40:
            continue
        clusters.append([r.x0, r.y0, r.x1, r.y1])
    # Merge nearby drawing rects into figure blobs.
    clusters.sort(key=lambda b: (b[1], b[0]))
    merged: list[list[float]] = []
    for b in clusters:
        placed = False
        for m in merged:
            if b[0] <= m[2] + 12 and b[2] >= m[0] - 12 and b[1] <= m[3] + 12 and b[3] >= m[1] - 12:
                m[0] = min(m[0], b[0])
                m[1] = min(m[1], b[1])
                m[2] = max(m[2], b[2])
                m[3] = max(m[3], b[3])
                placed = True
                break
        if not placed:
            merged.append(b)
    for m in merged:
        if (m[2] - m[0]) >= 70 and (m[3] - m[1]) >= 55:
            boxes.append(tuple(m))
    return boxes


def overlaps(a, b) -> bool:
    return not (a[2] < b[0] or b[2] < a[0] or a[3] < b[1] or b[3] < a[1])


def span_segments(markers: list[dict], index: int, pages: dict[int, pymupdf.Page]) -> list[tuple[int, str, float, float]]:
    """Regions belonging to markers[index], up to the next question marker."""
    cur = markers[index]
    nxt = markers[index + 1] if index + 1 < len(markers) else None
    segs = []
    page_nos = sorted(pages)
    # Walk reading order from current marker until next marker.
    started = False
    for page_no in page_nos:
        if page_no < cur["page"]:
            continue
        if nxt and page_no > nxt["page"]:
            break
        page = pages[page_no]
        top = 52.0
        bot = page.rect.height - 40.0
        for col in ("L", "R"):
            if page_no == cur["page"] and col == "L" and cur["col"] == "R":
                continue
            y0 = top
            y1 = bot
            if page_no == cur["page"] and col == cur["col"]:
                y0 = cur["y0"] - 2
                started = True
            if not started:
                continue
            if nxt and page_no == nxt["page"] and col == nxt["col"]:
                y1 = nxt["y0"] - 2
                if y1 > y0 + 4:
                    segs.append((page_no, col, y0, y1))
                return segs
            if y1 > y0 + 4:
                segs.append((page_no, col, y0, y1))
            if nxt and page_no == nxt["page"] and col == "R":
                return segs
    return segs


def crop_region(page: pymupdf.Page, box, dest: Path) -> None:
    x0, y0, x1, y1 = box
    pad = 6
    clip = pymupdf.Rect(
        max(0, x0 - pad),
        max(0, y0 - pad),
        min(page.rect.width, x1 + pad),
        min(page.rect.height, y1 + pad),
    )
    pix = page.get_pixmap(matrix=pymupdf.Matrix(ZOOM, ZOOM), clip=clip, alpha=False)
    img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    dest.parent.mkdir(parents=True, exist_ok=True)
    img.save(dest, "WEBP", quality=82, method=4)


def main() -> None:
    doc = pymupdf.open(PDF)
    data = json.loads(DATA.read_text())
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    attached = 0

    for chapter in data["chapters"]:
        cid = chapter["id"]
        pages = {n: doc[n - 1] for n in CHAPTER_PAGES[cid]}
        markers = []
        for n, page in pages.items():
            markers.extend(question_markers(page, n))
        # Keep the longest increasing run that matches expected numbering.
        by_num = {}
        for m in markers:
            by_num.setdefault(m["num"], m)
        expected = list(range(1, chapter["questionCount"] + 1))
        ordered = [by_num[n] for n in expected if n in by_num]
        missing = [n for n in expected if n not in by_num]
        print(f"{cid}: markers {len(ordered)}/{chapter['questionCount']} missing {missing[:12]}")

        qmap = {q["number"]: q for q in chapter["questions"]}
        fig_cache = {n: page_figures(page) for n, page in pages.items()}

        for i, marker in enumerate(ordered):
            q = qmap.get(marker["num"])
            if not q:
                continue
            segs = span_segments(ordered, i, pages)
            hits = []
            for page_no, col, y0, y1 in segs:
                page = pages[page_no]
                cx0, cx1 = column_bounds(page, col)
                region = (cx0, y0, cx1, y1)
                for box in fig_cache[page_no]:
                    if overlaps(region, box):
                        # Keep figure if its centre sits in this column span.
                        mx = (box[0] + box[2]) / 2
                        my = (box[1] + box[3]) / 2
                        if cx0 - 8 <= mx <= cx1 + 8 and y0 - 8 <= my <= y1 + 8:
                            hits.append((page_no, box))
            wants_crop = bool(hits) or bool(FIGURE_HINT.search(q["stem"]))
            if not wants_crop:
                q.pop("figure", None)
                continue
            # Prefer the tight figure box; fall back to the question block.
            if hits:
                page_no, box = hits[0]
                # If several figures belong to the question, union them on the same page.
                same = [b for p, b in hits if p == page_no]
                x0 = min(b[0] for b in same)
                y0 = min(b[1] for b in same)
                x1 = max(b[2] for b in same)
                y1 = max(b[3] for b in same)
                # Include a little of the stem above the figure when it is close.
                dest = OUT_DIR / cid / f"q{marker['num']:03d}.webp"
                crop_region(pages[page_no], (x0, y0, x1, y1), dest)
                q["figure"] = f"/figures/{cid}/q{marker['num']:03d}.webp"
                attached += 1
            elif FIGURE_HINT.search(q["stem"]) and segs:
                page_no, col, y0, y1 = segs[0]
                page = pages[page_no]
                cx0, cx1 = column_bounds(page, col)
                dest = OUT_DIR / cid / f"q{marker['num']:03d}.webp"
                crop_region(page, (cx0, y0, cx1, min(y1, y0 + 280)), dest)
                q["figure"] = f"/figures/{cid}/q{marker['num']:03d}.webp"
                q["figureNote"] = "Original question block from the source PDF"
                attached += 1

    DATA.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print("attached figures", attached)


if __name__ == "__main__":
    main()
