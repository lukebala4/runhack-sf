"""Build Run Hack Condensed ExtraBold in upright and italic.

Run with fonttools, brotli and skia-pathops. Stylistic set 01 adds optional
letter and numeral cuts to the upright face, in its original 1,000 units per em.
"""

from copy import copy
from pathlib import Path

import pathops
from fontTools import subset
from fontTools.otlLib.builder import buildLookup, buildSingleSubstSubtable
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.varLib.featureVars import buildFeatureRecord, sortFeatureList


CUTS = {
    # Lift the capital T's bar; notch the small t below its right arm.
    "T": [(148, 535), (332, 535), (332, 558), (148, 558)],
    "t": [(147, 379), (227, 379), (227, 400), (147, 400)],
    # Open the inside elbow of L while preserving the outer corner and foot.
    "L": [(205, 176), (151, 94), (238, 145), (238, 176)],
    # Follow the meeting of k's diagonals back towards the stem.
    "k": [(341, 347), (331, 336), (270, 309), (261, 300), (277, 298), (336, 307), (348, 300)],
    # Extend the central valley of w upwards from its existing open counter.
    "w": [(295, 136), (332, 136), (324, 300), (317, 312), (310, 300)],
    # Open the inside angle where the flag of 1 meets its stem.
    "1": [(62, 539), (150, 600), (102, 502), (62, 502)],
    # Continue the inside sweep of J slightly deeper into its hook.
    "J": [(245, 212), (261, 211), (265, 161), (298, 111), (288, 106), (223, 140), (215, 169)],
    # Raise the inner edge of the upper S terminal to open its aperture.
    "S": [(257, 456), (440, 456), (440, 475), (257, 520)],
}


def add_cut_glyph(font, name, alternate, corners):
    outlines = font.getGlyphSet()
    original = pathops.Path()
    outlines[name].draw(original.getPen())
    cutter = pathops.Path()
    cutter.moveTo(*corners[0])
    for corner in corners[1:]:
        cutter.lineTo(*corner)
    cutter.close()
    cut = pathops.op(original, cutter, pathops.PathOp.DIFFERENCE, clockwise=True)
    pen = TTGlyphPen(outlines)
    cut.draw(pen)
    font["glyf"][alternate] = pen.glyph()
    font["hmtx"][alternate] = font["hmtx"][name]


def extend_classes(class_def, alternates):
    for name, alternate in alternates.items():
        if name in class_def.classDefs:
            class_def.classDefs[alternate] = class_def.classDefs[name]


def extend_coverage(coverage, alternates, records=None):
    # Alternate glyph IDs follow the source IDs. Any parallel anchor/pair
    # records must follow the same order as the appended coverage entries.
    for name, alternate in alternates.items():
        if name in coverage.glyphs:
            if records is not None:
                records.append(records[coverage.glyphs.index(name)])
            coverage.glyphs.append(alternate)


def inherit_positioning(font, alternates):
    extend_classes(font["GDEF"].table.GlyphClassDef, alternates)
    for lookup in font["GPOS"].table.LookupList.Lookup:
        for subtable in lookup.SubTable:
            if lookup.LookupType == 2 and subtable.Format == 2:  # class kerning
                extend_coverage(subtable.Coverage, alternates)
                extend_classes(subtable.ClassDef1, alternates)
                extend_classes(subtable.ClassDef2, alternates)
            elif lookup.LookupType == 2:  # individual kerning pairs
                for pair_set in subtable.PairSet:
                    extra = []
                    for pair in pair_set.PairValueRecord:
                        if pair.SecondGlyph in alternates:
                            new_pair = copy(pair)
                            new_pair.SecondGlyph = alternates[pair.SecondGlyph]
                            extra.append(new_pair)
                    pair_set.PairValueRecord.extend(sorted(extra, key=lambda p: font.getGlyphID(p.SecondGlyph)))
                    pair_set.PairValueCount = len(pair_set.PairValueRecord)
                extend_coverage(subtable.Coverage, alternates, subtable.PairSet)
                subtable.PairSetCount = len(subtable.PairSet)
            elif lookup.LookupType == 4:  # mark-to-base anchors
                extend_coverage(subtable.BaseCoverage, alternates, subtable.BaseArray.BaseRecord)
                subtable.BaseArray.BaseCount = len(subtable.BaseArray.BaseRecord)


def add_stylistic_set(font, alternates):
    table = font["GSUB"].table
    lookups = table.LookupList.Lookup
    feature = buildFeatureRecord("ss01", [len(lookups)])
    lookups.append(buildLookup([buildSingleSubstSubtable(alternates)], table="GSUB"))
    table.LookupList.LookupCount = len(lookups)
    features = table.FeatureList.FeatureRecord
    features.append(feature)
    table.FeatureList.FeatureCount = len(features)
    sortFeatureList(table)  # also updates every original language's feature indices
    feature_index = table.FeatureList.FeatureRecord.index(feature)
    for script_record in table.ScriptList.ScriptRecord:
        script = script_record.Script
        for language in [script.DefaultLangSys, *(r.LangSys for r in script.LangSysRecord)]:
            if language is not None:
                language.FeatureIndex = sorted([*language.FeatureIndex, feature_index])
                language.FeatureCount = len(language.FeatureIndex)


def save_family_face(font, destination, style, license_text, version="1.201"):
    family = "Run Hack Condensed"
    postscript_name = "RunHackCondensed-" + style.replace(" ", "")
    names = {
        1: family,
        2: style,
        3: f"{version};RunHack;{postscript_name}",
        4: family + " " + style,
        5: f"Version {version}",
        6: postscript_name,
        13: license_text,
        16: family,
        17: style,
    }
    for name_id, value in names.items():
        font["name"].removeNames(nameID=name_id)
        font["name"].setName(value, name_id, 3, 1, 0x409)
    font.flavor = "woff2"
    font.save(destination)


def build():
    folder = Path(__file__).resolve().parent
    catalogue = folder.parents[2] / "assets/catalogue"
    license_text = (catalogue / "licenses/barlowcondensed-OFL.txt").read_text(encoding="utf-8")
    upright = TTFont(catalogue / "barlow-condensed-800.woff2", recalcTimestamp=False)
    if upright["name"].getDebugName(6) != "BarlowCondensed-ExtraBold" or upright["head"].unitsPerEm != 1000:
        raise ValueError("Expected upright Barlow Condensed ExtraBold at 1,000 units per em")

    cmap = upright.getBestCmap()
    order = list(upright.getGlyphOrder())
    alternates = {}
    for letter, corners in CUTS.items():
        name = cmap[ord(letter)]
        alternate = name + ".ss01"
        add_cut_glyph(upright, name, alternate, corners)
        alternates[name] = alternate
    upright.setGlyphOrder(order + list(alternates.values()))
    inherit_positioning(upright, alternates)
    add_stylistic_set(upright, alternates)
    upright_version = "1.409"
    upright["head"].fontRevision = float(upright_version)
    save_family_face(upright, folder / "run-hack-display.woff2", "ExtraBold", license_text, upright_version)

    source = folder.parents[1] / "17 Meadow Retro Explorations/assets/fonts/barlow-condensed-italic.ttf"
    italic = TTFont(source, recalcTimestamp=False)
    if italic["name"].getDebugName(6) != "BarlowCondensed-ExtraBoldItalic":
        raise ValueError("Expected Barlow Condensed ExtraBold Italic from Meadow Retro Explorations")
    options = subset.Options()
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.glyph_names = True
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=cmap.keys())
    subsetter.subset(italic)
    if italic.getBestCmap().keys() != cmap.keys():
        raise ValueError("Italic character coverage must match the upright Latin font")
    save_family_face(italic, folder / "run-hack-display-italic.woff2", "ExtraBold Italic", license_text)


if __name__ == "__main__":
    build()
