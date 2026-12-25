#!/usr/bin/env python3
"""Patch, illustrate, and merge the new Botany chapters into the question bank."""
from __future__ import annotations

import json
import re
from pathlib import Path

import pymupdf
from PIL import Image

PDF = Path(
    "/home/ubuntu/.cursor/projects/workspace/uploads/"
    "8a3834ea3b6fc13bcbaf8e3219c56efc91bade6d3b0181dc697ce50704088c0c_5c44.pdf"
)
PARSED = Path("/tmp/botany-unit1.json")
BANK = Path("/workspace/public/data/botany-questions.json")
CARDS = Path("/workspace/public/data/botany-flashcards.json")
FIG = Path("/workspace/public/figures")

CHAPTER_PAGES = {
    "living-world": range(1, 10),
    "biological-classification": range(11, 23),
    "plant-kingdom": range(24, 34),
    "morphology-flowering": range(35, 47),
    "anatomy-flowering": range(48, 59),
    "cell-unit-life": range(60, 75),
    "cell-cycle": range(76, 87),
    "photosynthesis": range(88, 101),
    "respiration-plants": range(102, 110),
    "plant-growth": range(111, 122),
}

FIGURE_HINT = re.compile(
    r"figure|diagram|label|identify|given|shown|floral formula|phyllotaxy|life cycle",
    re.I,
)


def patch(chapters: list[dict]) -> None:
    by = {q["id"]: q for ch in chapters for q in ch["questions"]}

    q = by["biological-classification-92"]
    q["stem"] = (
        "The diagram shows a generalized life cycle of a fungus. "
        "The appropriate terms for A to E are"
    )
    q["options"] = [
        "A-Mycelium, B-Mitosis, C-Meiosis, D-Fertilization, E-Spore",
        "A-Dikaryotic phase, B-Fertilization, C-Meiosis, D-Spores, E-Mitosis",
        "A-Fertilization, B-Meiosis, C-Mitosis, D-Spore, E-Mitosis",
        "A-Meiosis, B-Mitosis, C-Spore, D-Fertilization, E-Fertilization",
    ]
    q["answer"] = "B"
    q["pageRef"] = "23"
    q["difficulty"] = "Hard"

    q = by["biological-classification-93"]
    q["stem"] = "When moist bread is kept exposed to air, it becomes mouldy and black because"
    q["options"] = [
        "Spores are absent in air",
        "Spores are present in the bread",
        "Spores are in the air",
        "The bread gets decomposed",
    ]

    q = by["morphology-flowering-14"]
    q["stem"] = "Identify the given diagram of root types. Columns are headed A, B and C."
    q["options"] = [
        "Tap root, fibrous root, adventitious root",
        "Tap root, adventitious root, fibrous root",
        "Adventitious root, fibrous root, tap root",
        "Fibrous root, tap root, adventitious root",
    ]

    q = by["morphology-flowering-61"]
    q["options"] = [
        "Opposite, alternate, whorled",
        "Alternate, opposite, whorled",
        "Alternate, whorled, opposite",
        "None of these",
    ]

    q = by["morphology-flowering-86"]
    q["stem"] = "Which of the following flower-to-plant matches is mismatched? See the figure."
    q["options"] = [
        "Match A with mustard",
        "Match B with brinjal",
        "Match C with peach",
        "Match D with cucumber",
    ]

    for qid, labels in {
        "morphology-flowering-118": ["Placentation shown in A", "Placentation shown in B", "Placentation shown in C", "Placentation shown in D"],
        "morphology-flowering-136": ["Floral formula shown in A", "Floral formula shown in B", "Floral formula shown in C", "Floral formula shown in D"],
    }.items():
        by[qid]["options"] = labels
        by[qid]["stem"] = by[qid]["stem"].rstrip(" -") + ". Choose from the diagrams."

    q = by["morphology-flowering-148"]
    q["options"] = [
        "Floral formula shown in A",
        "Floral formula shown in B",
        "G(3)",
        "All of these",
    ]

    q = by["morphology-flowering-142"]
    q["stem"] = (
        "The floral formula shown in the figure belongs to how many of the following: "
        "Aloe, belladonna, ashwagandha, mulathi, sunhemp, Indigofera, Gloriosa?"
    )

    q = by["photosynthesis-7"]
    q["stem"] = "Who showed that it is only the green part of the plants that could release oxygen?"

    q = by["cell-cycle-95"]
    q["stem"] = "Find the mismatched column for the stages of meiosis II."
    q["options"] = [
        "Metaphase II — chromosomes align at the equator and microtubules from opposite poles attach to kinetochores of sister chromatids",
        "Prophase II — nuclear membrane disappears",
        "Telophase II — formation of a tetrad of cells",
        "Anaphase II — centromeres split and sister chromatids move toward opposite poles",
    ]
    q["difficulty"] = "Hard"
    q["pageRef"] = "169"

    q = by["cell-cycle-98"]
    q["stem"] = "Choose the correct statement about meiosis."
    q["options"] = [
        "Increase genetic variability of an individual of an organism",
        "Decrease genetic variability of an organism from one generation to the other",
        "Reduction of chromosome number by one-fourth",
        "Play an important role in evolution",
    ]
    q["difficulty"] = "Medium"
    q["pageRef"] = "170"

    # Clean leftover section titles stuck on the last option.
    tail = re.compile(
        r"\s+(The fruit|The flower:?|Liliaceae|Solanaceae|Angiosperm:?|Measurable.*)$",
        re.I,
    )
    for ch in chapters:
        for question in ch["questions"]:
            question["stem"] = re.sub(r"\s+", " ", question["stem"]).strip()
            question["options"] = [tail.sub("", re.sub(r"\s+", " ", opt)).strip() for opt in question["options"]]
            question["pageRef"] = question.get("pageRef") or ""
            question["difficulty"] = question.get("difficulty") or ""


def question_markers(page: pymupdf.Page) -> list[dict]:
    mid = page.rect.width / 2
    found = []
    for word in page.get_text("words"):
        x0, y0, x1, y1, text = word[:5]
        if y0 < 40 or y1 > page.rect.height - 30:
            continue
        match = re.fullmatch(r"(\d{1,3})\.", str(text).strip())
        if not match:
            continue
        col = "L" if x0 < mid else "R"
        left = 28 if col == "L" else mid
        if x0 - left > 36:
            continue
        found.append({"n": int(match.group(1)), "y": y0, "col": col})
    found.sort(key=lambda item: (item["col"], item["y"]))
    return found


def diagram_boxes(page: pymupdf.Page) -> list[pymupdf.Rect]:
    boxes = []
    for info in page.get_image_info():
        box = pymupdf.Rect(info["bbox"])
        if box.width < 70 or box.height < 70:
            continue
        if box.width > 500 or box.height > 720:
            continue
        boxes.append(box)
    return boxes


def extract_figures(chapters: list[dict]) -> int:
    doc = pymupdf.open(PDF)
    by_id = {q["id"]: q for ch in chapters for q in ch["questions"]}
    attached = 0
    for chapter_id, pages in CHAPTER_PAGES.items():
        out_dir = FIG / chapter_id
        out_dir.mkdir(parents=True, exist_ok=True)
        pending: dict[int, list[tuple[int, pymupdf.Rect]]] = {}
        last_on_page: dict[str, int] = {}
        for page_no in pages:
            page = doc[page_no - 1]
            markers = question_markers(page)
            for marker in markers:
                last_on_page[marker["col"]] = marker["n"]
            for box in diagram_boxes(page):
                col = "L" if (box.x0 + box.x1) / 2 < page.rect.width / 2 else "R"
                above = [m for m in markers if m["col"] == col and m["y"] <= box.y0 + 12]
                if above:
                    number = above[-1]["n"]
                elif last_on_page.get(col):
                    number = last_on_page[col]
                else:
                    continue
                pending.setdefault(number, []).append((page_no, box))
        for number, items in pending.items():
            question = by_id.get(f"{chapter_id}-{number}")
            if not question:
                continue
            # Keep a figure when the question refers to one, or when the crop is large.
            hint = bool(FIGURE_HINT.search(question["stem"]))
            if not hint and not any(not opt or opt.startswith("See ") or "shown in" in opt for opt in question["options"]):
                # Still keep clear diagrams; skip tiny decorative marks already filtered.
                if max((box.width * box.height) for _, box in items) < 12000:
                    continue
            page_no, _ = items[0]
            page = doc[page_no - 1]
            union = items[0][1]
            for other_page, box in items[1:]:
                if other_page == page_no:
                    union |= box
            union = pymupdf.Rect(
                max(24, union.x0 - 2),
                max(36, union.y0 - 2),
                min(page.rect.width - 18, union.x1 + 2),
                min(page.rect.height - 28, union.y1 + 2),
            )
            markers = question_markers(page)
            col = "L" if (union.x0 + union.x1) / 2 < page.rect.width / 2 else "R"
            below = [m["y"] for m in markers if m["col"] == col and m["y"] > union.y0 + 8]
            if below:
                union.y1 = min(union.y1, min(below) - 3)
            pix = page.get_pixmap(matrix=pymupdf.Matrix(2.6, 2.6), clip=union, alpha=False)
            image = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            path = out_dir / f"q{number:03d}.webp"
            image.save(path, "WEBP", quality=78, method=4)
            question["figure"] = f"/figures/{chapter_id}/q{number:03d}.webp"
            attached += 1
    return attached


FLASHCARDS = {
    "living-world": [
        ("Growth in living organisms", "Living organisms grow from inside by cell division; non-living things grow by accumulation on the surface."),
        ("Metabolism", "The sum of all chemical reactions in a living body. Isolated metabolic reactions in a test tube are neither living nor non-living."),
        ("Binomial nomenclature", "Each organism has a two-part scientific name: genus and species, written in Latin and italicised."),
        ("Taxonomic hierarchy", "Species, genus, family, order, class, phylum or division, and kingdom."),
        ("Herbarium", "A storehouse of dried, pressed and preserved plant specimens mounted on sheets."),
    ],
    "biological-classification": [
        ("Five kingdom system", "Whittaker classified organisms into Monera, Protista, Fungi, Plantae and Animalia."),
        ("Archaebacteria", "Ancient bacteria living in extreme habitats: methanogens, halophiles and thermoacidophiles."),
        ("Dikaryophase", "A stage in ascomycetes and basidiomycetes with two haploid nuclei per cell, written n + n."),
        ("Lichen", "A symbiotic association of a fungus (mycobiont) and an alga (phycobiont)."),
        ("Viroid", "An infectious RNA particle smaller than a virus, discovered by T.O. Diener."),
    ],
    "plant-kingdom": [
        ("Algae", "Chlorophyll-bearing, simple, thalloid, autotrophic organisms; reserve food is usually starch."),
        ("Bryophytes", "Amphibians of the plant kingdom; the gametophyte is the dominant independent phase."),
        ("Pteridophytes", "First terrestrial plants with vascular tissue; the sporophyte is the dominant phase."),
        ("Gymnosperms", "Naked-seed plants; ovules are not enclosed by an ovary wall."),
        ("Double fertilisation", "Syngamy plus triple fusion, unique to angiosperms."),
    ],
    "morphology-flowering": [
        ("Tap root", "The primary root that grows directly from the radicle, typical of dicots."),
        ("Phyllotaxy", "The pattern of leaf arrangement: alternate, opposite or whorled."),
        ("Racemose inflorescence", "The main axis continues to grow and flowers arise in acropetal order."),
        ("Hypogynous flower", "The ovary is superior and other floral parts sit below it, as in mustard."),
        ("Axile placentation", "Ovules are attached to a central axis in a multilocular ovary, as in china rose and tomato."),
    ],
    "anatomy-flowering": [
        ("Meristem", "Tissue whose cells keep the ability to divide."),
        ("Collenchyma", "Living mechanical tissue with cellulose thickening at the corners."),
        ("Endarch xylem", "Protoxylem lies toward the centre; typical of stems."),
        ("Exarch xylem", "Protoxylem lies toward the periphery; typical of roots."),
        ("Casparian strips", "Suberin bands in the endodermis that control water movement into the stele."),
    ],
    "cell-unit-life": [
        ("Cell theory", "Schleiden and Schwann proposed it; Virchow added that new cells arise from pre-existing cells."),
        ("Fluid mosaic model", "Singer and Nicolson: proteins float in a lipid bilayer and can move laterally."),
        ("Mitochondria", "Double-membrane organelles that make ATP; the inner membrane forms cristae."),
        ("Ribosome", "The site of protein synthesis; 70S in prokaryotes and 80S in eukaryotic cytoplasm."),
        ("Centromere", "The primary constriction that holds sister chromatids together."),
    ],
    "cell-cycle": [
        ("S phase", "DNA is replicated, so DNA content doubles while chromosome number stays the same."),
        ("G0 phase", "Quiescent stage in which cells leave the cycle but remain metabolically active."),
        ("Crossing over", "Exchange of segments between non-sister chromatids of homologous chromosomes at pachytene."),
        ("Metaphase plate", "Chromosomes align at the equator, attached to spindle fibres at the kinetochore."),
        ("Significance of meiosis", "It halves the chromosome number and increases genetic variation, which is important for evolution."),
    ],
    "photosynthesis": [
        ("Light reaction", "Occurs in the thylakoid membrane and produces ATP and NADPH."),
        ("Calvin cycle", "The dark reaction in the stroma that fixes CO2 into carbohydrate."),
        ("RuBisCO", "The enzyme that carboxylates RuBP; it can also oxygenate RuBP in photorespiration."),
        ("C4 plants", "Kranz anatomy; primary CO2 fixation is in mesophyll cells and the Calvin cycle runs in bundle-sheath cells."),
        ("Photorespiration", "A wasteful pathway in C3 plants when RuBisCO binds O2 instead of CO2."),
    ],
    "respiration-plants": [
        ("Glycolysis", "Breakdown of glucose to pyruvate in the cytoplasm; also called EMP pathway."),
        ("Fermentation", "Anaerobic breakdown of pyruvate to lactic acid or ethanol and CO2."),
        ("Krebs cycle", "Occurs in the mitochondrial matrix and releases CO2."),
        ("ETS", "Electron transport on the inner mitochondrial membrane that creates the proton gradient for ATP synthesis."),
        ("RQ", "Respiratory quotient: volume of CO2 released divided by volume of O2 consumed."),
    ],
    "plant-growth": [
        ("Open growth", "Plants keep growing throughout life because meristems remain active."),
        ("Auxin", "Promotes apical dominance, cell elongation and parthenocarpy; IAA is the natural auxin."),
        ("Gibberellin", "Promotes stem elongation and bolting in rosette plants."),
        ("Cytokinin", "Promotes cell division and delays leaf senescence."),
        ("Abscisic acid", "The stress hormone; it promotes dormancy and closes stomata."),
        ("Ethylene", "A gaseous hormone that promotes fruit ripening."),
    ],
}


def merge(chapters: list[dict]) -> None:
    bank = json.loads(BANK.read_text())
    existing = [ch for ch in bank["chapters"] if ch["id"] not in {c["id"] for c in chapters}]
    for ch in chapters:
        ch["questionCount"] = len(ch["questions"])
    bank["chapters"] = chapters + existing
    bank["source"] = "NCERT Line by Line Botany MCQ banks"
    BANK.write_text(json.dumps(bank, ensure_ascii=False, indent=2))

    cards = json.loads(CARDS.read_text())
    keep = [card for card in cards["cards"] if card["chapterId"] not in FLASHCARDS]
    added = []
    for chapter_id, items in FLASHCARDS.items():
        for index, (front, back) in enumerate(items, 1):
            added.append(
                {
                    "id": f"{chapter_id}-{index}",
                    "subject": "Botany",
                    "chapterId": chapter_id,
                    "front": front,
                    "back": back,
                }
            )
    cards["cards"] = added + keep
    CARDS.write_text(json.dumps(cards, ensure_ascii=False, indent=2))
    total = sum(len(ch["questions"]) for ch in bank["chapters"])
    print("chapters", len(bank["chapters"]), "questions", total, "flashcards", len(cards["cards"]))


def main() -> None:
    parsed = json.loads(PARSED.read_text())
    chapters = parsed["chapters"]
    patch(chapters)
    attached = extract_figures(chapters)
    print("figures attached", attached)
    bad = []
    for ch in chapters:
        for q in ch["questions"]:
            if q["answer"] not in "ABCD" or len(q["options"]) != 4 or any(not o.strip() for o in q["options"]):
                bad.append(q["id"])
    print("bad", bad)
    merge(chapters)


if __name__ == "__main__":
    main()
