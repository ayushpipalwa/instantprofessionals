#!/usr/bin/env python3
"""Add AcroForm widgets to the Chrome-rendered questionnaire PDF."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from pypdf import PdfReader, PdfWriter
from pypdf.generic import (
    ArrayObject,
    BooleanObject,
    DecodedStreamObject,
    DictionaryObject,
    FloatObject,
    NameObject,
    NumberObject,
    TextStringObject,
)

NAVY = (0.027, 0.106, 0.247)
GREEN = (0.145, 0.643, 0.282)
TEXT_SIZE = 10.5
TABLE_TEXT_SIZE = 10.0
MULTILINE_FLAG = 4096
PRINT_FLAG = 4


def appearance_stream(width: float, height: float, content: bytes, resources: DictionaryObject | None = None) -> DecodedStreamObject:
    stream = DecodedStreamObject()
    stream.set_data(content)
    stream.update(
        {
            NameObject("/Type"): NameObject("/XObject"),
            NameObject("/Subtype"): NameObject("/Form"),
            NameObject("/BBox"): ArrayObject(
                [FloatObject(0), FloatObject(0), FloatObject(width), FloatObject(height)]
            ),
            NameObject("/Resources"): resources or DictionaryObject(),
        }
    )
    return stream


def helvetica_resources() -> DictionaryObject:
    font = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        }
    )
    return DictionaryObject({NameObject("/Font"): DictionaryObject({NameObject("/Helv"): font})})


def empty_appearance(writer: PdfWriter, width: float, height: float):
    return writer._add_object(appearance_stream(width, height, b""))


def tick_appearance(writer: PdfWriter, width: float, height: float):
    # Tick drawn inside the existing printed square; no extra border.
    pad_x = max(width * 0.18, 1.2)
    pad_y = max(height * 0.18, 1.2)
    content = (
        "q\n"
        f"{GREEN[0]:.3f} {GREEN[1]:.3f} {GREEN[2]:.3f} RG\n"
        "1.35 w\n"
        "1 J\n"
        "1 j\n"
        f"{pad_x:.2f} {height * 0.48:.2f} m\n"
        f"{width * 0.40:.2f} {pad_y:.2f} l\n"
        f"{width - pad_x:.2f} {height - pad_y:.2f} l\n"
        "S\n"
        "Q\n"
    ).encode("ascii")
    return writer._add_object(appearance_stream(width, height, content))


def inset_rect(field: dict) -> tuple[float, float, float, float]:
    x, y, w, h = field["x"], field["y"], field["w"], field["h"]
    if field["kind"] == "checkbox":
        return x, y, w, h
    pad_x = 1.6 if w > 40 else 1.1
    # Single-line underline fields sit on the printed rule, even when the
    # handwriting box is tall. Multiline areas keep the full writing height.
    if field.get("role") == "underline" and not field.get("multiline"):
        height = min(max(h - 1.0, 11.0), 14.5)
        return x + pad_x, y + 1.1, max(w - 2 * pad_x, 6), height
    pad_y = 1.4 if h > 16 else 0.8
    return x + pad_x, y + pad_y, max(w - 2 * pad_x, 6), max(h - pad_y - 0.8, 8)


def font_size_for(field: dict) -> float:
    if field["name"].startswith("capital_") and not field["name"].endswith("shareholder_name"):
        return TABLE_TEXT_SIZE
    if field["w"] < 70:
        return TABLE_TEXT_SIZE
    return TEXT_SIZE


def add_text_field(writer: PdfWriter, page, field: dict, helv_ref) -> DictionaryObject:
    x, y, w, h = inset_rect(field)
    size = font_size_for(field)
    flags = MULTILINE_FLAG if field.get("multiline") or h >= 22 else 0
    annot = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Annot"),
            NameObject("/Subtype"): NameObject("/Widget"),
            NameObject("/FT"): NameObject("/Tx"),
            NameObject("/T"): TextStringObject(field["name"]),
            NameObject("/TU"): TextStringObject(field["name"].replace("_", " ")),
            NameObject("/V"): TextStringObject(""),
            NameObject("/Rect"): ArrayObject(
                [FloatObject(x), FloatObject(y), FloatObject(x + w), FloatObject(y + h)]
            ),
            NameObject("/F"): NumberObject(PRINT_FLAG),
            NameObject("/Ff"): NumberObject(flags),
            NameObject("/Q"): NumberObject(0),
            NameObject("/DA"): TextStringObject(
                f"/Helv {size:.1f} Tf {NAVY[0]:.3f} {NAVY[1]:.3f} {NAVY[2]:.3f} rg"
            ),
            NameObject("/BS"): DictionaryObject(
                {NameObject("/W"): NumberObject(0), NameObject("/S"): NameObject("/S")}
            ),
            NameObject("/MK"): DictionaryObject(),
            NameObject("/AP"): DictionaryObject({NameObject("/N"): empty_appearance(writer, w, h)}),
        }
    )
    annot_ref = writer._add_object(annot)
    if page.annotations is None:
        page[NameObject("/Annots")] = ArrayObject()
    page.annotations.append(annot_ref)
    annot[NameObject("/P")] = page.indirect_reference
    return annot_ref


def add_checkbox(writer: PdfWriter, page, field: dict) -> DictionaryObject:
    x, y, w, h = inset_rect(field)
    off = empty_appearance(writer, w, h)
    yes = tick_appearance(writer, w, h)
    annot = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Annot"),
            NameObject("/Subtype"): NameObject("/Widget"),
            NameObject("/FT"): NameObject("/Btn"),
            NameObject("/T"): TextStringObject(field["name"]),
            NameObject("/TU"): TextStringObject(field["name"].replace("_", " ")),
            NameObject("/V"): NameObject("/Off"),
            NameObject("/AS"): NameObject("/Off"),
            NameObject("/Rect"): ArrayObject(
                [FloatObject(x), FloatObject(y), FloatObject(x + w), FloatObject(y + h)]
            ),
            NameObject("/F"): NumberObject(PRINT_FLAG),
            NameObject("/Ff"): NumberObject(0),
            NameObject("/BS"): DictionaryObject(
                {NameObject("/W"): NumberObject(0), NameObject("/S"): NameObject("/S")}
            ),
            NameObject("/MK"): DictionaryObject({NameObject("/CA"): TextStringObject("4")}),
            NameObject("/AP"): DictionaryObject(
                {
                    NameObject("/N"): DictionaryObject(
                        {NameObject("/Off"): off, NameObject("/Yes"): yes}
                    )
                }
            ),
        }
    )
    annot_ref = writer._add_object(annot)
    if page.annotations is None:
        page[NameObject("/Annots")] = ArrayObject()
    page.annotations.append(annot_ref)
    annot[NameObject("/P")] = page.indirect_reference
    return annot_ref


def main() -> int:
    if len(sys.argv) != 4:
        print("Usage: add-questionnaire-fields.py <in.pdf> <fields.json> <out.pdf>", file=sys.stderr)
        return 2
    src, fields_path, dest = map(Path, sys.argv[1:])
    fields = json.loads(fields_path.read_text())
    reader = PdfReader(str(src))
    if len(reader.pages) != 4:
        print(f"Expected a 4-page questionnaire, got {len(reader.pages)}.", file=sys.stderr)
        return 1

    writer = PdfWriter()
    writer.append(reader)
    if reader.metadata:
        writer.add_metadata({k: v for k, v in reader.metadata.items() if v is not None})
    helv = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        }
    )
    helv_ref = writer._add_object(helv)
    field_refs = []
    for field in fields:
        page = writer.pages[int(field["page"])]
        page[NameObject("/Tabs")] = NameObject("/W")
        if field["kind"] == "checkbox":
            field_refs.append(add_checkbox(writer, page, field))
        else:
            field_refs.append(add_text_field(writer, page, field, helv_ref))

    writer._root_object[NameObject("/AcroForm")] = writer._add_object(
        DictionaryObject(
            {
                NameObject("/Fields"): ArrayObject(field_refs),
                NameObject("/NeedAppearances"): BooleanObject(True),
                NameObject("/DA"): TextStringObject(
                    f"/Helv {TEXT_SIZE:.1f} Tf {NAVY[0]:.3f} {NAVY[1]:.3f} {NAVY[2]:.3f} rg"
                ),
                NameObject("/DR"): DictionaryObject(
                    {NameObject("/Font"): DictionaryObject({NameObject("/Helv"): helv_ref})}
                ),
            }
        )
    )
    writer.set_need_appearances_writer(True)
    with dest.open("wb") as handle:
        writer.write(handle)

    check = PdfReader(str(dest))
    found = check.get_fields() or {}
    if len(found) != len(fields):
        print(f"Expected {len(fields)} form fields, found {len(found)}.", file=sys.stderr)
        return 1
    print(f"Added {len(found)} fillable fields.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
