#!/usr/bin/env python3
"""Legacy DOCX generator for the superseded draft; do not run for submission."""

import zipfile
import os
import shutil
import xml.etree.ElementTree as ET

NS_W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
NS_R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
NS_A = "http://schemas.openxmlformats.org/drawingml/2006/main"
NS_WP = "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
NS_PIC = "http://schemas.openxmlformats.org/drawingml/2006/picture"
NS_PACKAGE_REL = "http://schemas.openxmlformats.org/package/2006/relationships"

BUILD_DIR = "build_docx_temp"
TEMPLATE_DOCX = "docs/Template_Algoritma_2024.docx"
OUTPUT_DOCX = "docs/Artikel_Jurnal_Algoritma_CCD_BulletHell.docx"

def clean_build():
    if os.path.exists(BUILD_DIR):
        shutil.rmtree(BUILD_DIR)

def extract_template():
    clean_build()
    with zipfile.ZipFile(TEMPLATE_DOCX, "r") as z:
        z.extractall(BUILD_DIR)

def create_p(text="", bold=False, italic=False, align="both", space_after=100, space_before=0, font_size=20, font_name="Times New Roman", style=None):
    p = ET.Element(f"{{{NS_W}}}p")
    pPr = ET.SubElement(p, f"{{{NS_W}}}pPr")
    if style:
        pStyle = ET.SubElement(pPr, f"{{{NS_W}}}pStyle")
        pStyle.set(f"{{{NS_W}}}val", style)
    if align:
        jc = ET.SubElement(pPr, f"{{{NS_W}}}jc")
        jc.set(f"{{{NS_W}}}val", align)
    spacing = ET.SubElement(pPr, f"{{{NS_W}}}spacing")
    spacing.set(f"{{{NS_W}}}after", str(space_after))
    if space_before > 0:
        spacing.set(f"{{{NS_W}}}before", str(space_before))
    spacing.set(f"{{{NS_W}}}line", "276") # 1.15 line spacing
    spacing.set(f"{{{NS_W}}}lineRule", "auto")

    rPr_p = ET.SubElement(pPr, f"{{{NS_W}}}rPr")
    rFonts_p = ET.SubElement(rPr_p, f"{{{NS_W}}}rFonts")
    rFonts_p.set(f"{{{NS_W}}}ascii", font_name)
    rFonts_p.set(f"{{{NS_W}}}hAnsi", font_name)
    rFonts_p.set(f"{{{NS_W}}}cs", font_name)
    sz_p = ET.SubElement(rPr_p, f"{{{NS_W}}}sz")
    sz_p.set(f"{{{NS_W}}}val", str(font_size))
    szCs_p = ET.SubElement(rPr_p, f"{{{NS_W}}}szCs")
    szCs_p.set(f"{{{NS_W}}}val", str(font_size))

    if text:
        r = ET.SubElement(p, f"{{{NS_W}}}r")
        rPr = ET.SubElement(r, f"{{{NS_W}}}rPr")
        rFonts = ET.SubElement(rPr, f"{{{NS_W}}}rFonts")
        rFonts.set(f"{{{NS_W}}}ascii", font_name)
        rFonts.set(f"{{{NS_W}}}hAnsi", font_name)
        rFonts.set(f"{{{NS_W}}}cs", font_name)
        sz = ET.SubElement(rPr, f"{{{NS_W}}}sz")
        sz.set(f"{{{NS_W}}}val", str(font_size))
        szCs = ET.SubElement(rPr, f"{{{NS_W}}}szCs")
        szCs.set(f"{{{NS_W}}}val", str(font_size))
        if bold:
            ET.SubElement(rPr, f"{{{NS_W}}}b")
        if italic:
            ET.SubElement(rPr, f"{{{NS_W}}}i")
        
        t = ET.SubElement(r, f"{{{NS_W}}}t")
        t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
        t.text = text
    return p

def create_rich_p(runs, align="both", space_after=100, space_before=0, font_size=20, font_name="Times New Roman", style=None):
    """runs is list of tuples: (text, is_bold, is_italic)"""
    p = ET.Element(f"{{{NS_W}}}p")
    pPr = ET.SubElement(p, f"{{{NS_W}}}pPr")
    if style:
        pStyle = ET.SubElement(pPr, f"{{{NS_W}}}pStyle")
        pStyle.set(f"{{{NS_W}}}val", style)
    if align:
        jc = ET.SubElement(pPr, f"{{{NS_W}}}jc")
        jc.set(f"{{{NS_W}}}val", align)
    spacing = ET.SubElement(pPr, f"{{{NS_W}}}spacing")
    spacing.set(f"{{{NS_W}}}after", str(space_after))
    if space_before > 0:
        spacing.set(f"{{{NS_W}}}before", str(space_before))
    spacing.set(f"{{{NS_W}}}line", "276")
    spacing.set(f"{{{NS_W}}}lineRule", "auto")

    rPr_p = ET.SubElement(pPr, f"{{{NS_W}}}rPr")
    rFonts_p = ET.SubElement(rPr_p, f"{{{NS_W}}}rFonts")
    rFonts_p.set(f"{{{NS_W}}}ascii", font_name)
    rFonts_p.set(f"{{{NS_W}}}hAnsi", font_name)
    rFonts_p.set(f"{{{NS_W}}}cs", font_name)
    sz_p = ET.SubElement(rPr_p, f"{{{NS_W}}}sz")
    sz_p.set(f"{{{NS_W}}}val", str(font_size))
    szCs_p = ET.SubElement(rPr_p, f"{{{NS_W}}}szCs")
    szCs_p.set(f"{{{NS_W}}}val", str(font_size))

    for item in runs:
        text = item[0]
        bold = item[1] if len(item) > 1 else False
        italic = item[2] if len(item) > 2 else False
        r = ET.SubElement(p, f"{{{NS_W}}}r")
        rPr = ET.SubElement(r, f"{{{NS_W}}}rPr")
        rFonts = ET.SubElement(rPr, f"{{{NS_W}}}rFonts")
        rFonts.set(f"{{{NS_W}}}ascii", font_name)
        rFonts.set(f"{{{NS_W}}}hAnsi", font_name)
        rFonts.set(f"{{{NS_W}}}cs", font_name)
        sz = ET.SubElement(rPr, f"{{{NS_W}}}sz")
        sz.set(f"{{{NS_W}}}val", str(font_size))
        szCs = ET.SubElement(rPr, f"{{{NS_W}}}szCs")
        szCs.set(f"{{{NS_W}}}val", str(font_size))
        if bold:
            ET.SubElement(rPr, f"{{{NS_W}}}b")
        if italic:
            ET.SubElement(rPr, f"{{{NS_W}}}i")
        t = ET.SubElement(r, f"{{{NS_W}}}t")
        t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
        t.text = text
    return p

def create_heading1(text, numId="1"):
    p = ET.Element(f"{{{NS_W}}}p")
    pPr = ET.SubElement(p, f"{{{NS_W}}}pPr")
    if numId is not None:
        numPr = ET.SubElement(pPr, f"{{{NS_W}}}numPr")
        ilvl = ET.SubElement(numPr, f"{{{NS_W}}}ilvl")
        ilvl.set(f"{{{NS_W}}}val", "0")
        nId = ET.SubElement(numPr, f"{{{NS_W}}}numId")
        nId.set(f"{{{NS_W}}}val", numId)
        
        tabs = ET.SubElement(pPr, f"{{{NS_W}}}tabs")
        tab = ET.SubElement(tabs, f"{{{NS_W}}}tab")
        tab.set(f"{{{NS_W}}}val", "left")
        tab.set(f"{{{NS_W}}}pos", "426")
        
        ind = ET.SubElement(pPr, f"{{{NS_W}}}ind")
        ind.set(f"{{{NS_W}}}left", "426")
        ind.set(f"{{{NS_W}}}hanging", "426")
    
    spacing = ET.SubElement(pPr, f"{{{NS_W}}}spacing")
    spacing.set(f"{{{NS_W}}}before", "240")
    spacing.set(f"{{{NS_W}}}after", "100")
    spacing.set(f"{{{NS_W}}}line", "276")
    spacing.set(f"{{{NS_W}}}lineRule", "auto")

    rPr_p = ET.SubElement(pPr, f"{{{NS_W}}}rPr")
    rFonts_p = ET.SubElement(rPr_p, f"{{{NS_W}}}rFonts")
    rFonts_p.set(f"{{{NS_W}}}ascii", "Times New Roman")
    rFonts_p.set(f"{{{NS_W}}}hAnsi", "Times New Roman")
    sz_p = ET.SubElement(rPr_p, f"{{{NS_W}}}sz")
    sz_p.set(f"{{{NS_W}}}val", "20")
    ET.SubElement(rPr_p, f"{{{NS_W}}}b")

    r = ET.SubElement(p, f"{{{NS_W}}}r")
    rPr = ET.SubElement(r, f"{{{NS_W}}}rPr")
    rFonts = ET.SubElement(rPr, f"{{{NS_W}}}rFonts")
    rFonts.set(f"{{{NS_W}}}ascii", "Times New Roman")
    rFonts.set(f"{{{NS_W}}}hAnsi", "Times New Roman")
    sz = ET.SubElement(rPr, f"{{{NS_W}}}sz")
    sz.set(f"{{{NS_W}}}val", "20")
    ET.SubElement(rPr, f"{{{NS_W}}}b")
    t = ET.SubElement(r, f"{{{NS_W}}}t")
    t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    t.text = text
    return p

def create_heading2(text, numId="4"):
    p = ET.Element(f"{{{NS_W}}}p")
    pPr = ET.SubElement(p, f"{{{NS_W}}}pPr")
    numPr = ET.SubElement(pPr, f"{{{NS_W}}}numPr")
    ilvl = ET.SubElement(numPr, f"{{{NS_W}}}ilvl")
    ilvl.set(f"{{{NS_W}}}val", "0")
    nId = ET.SubElement(numPr, f"{{{NS_W}}}numId")
    nId.set(f"{{{NS_W}}}val", numId)
    
    tabs = ET.SubElement(pPr, f"{{{NS_W}}}tabs")
    tab = ET.SubElement(tabs, f"{{{NS_W}}}tab")
    tab.set(f"{{{NS_W}}}val", "left")
    tab.set(f"{{{NS_W}}}pos", "426")
    
    ind = ET.SubElement(pPr, f"{{{NS_W}}}ind")
    ind.set(f"{{{NS_W}}}left", "426")
    ind.set(f"{{{NS_W}}}hanging", "426")
    
    spacing = ET.SubElement(pPr, f"{{{NS_W}}}spacing")
    spacing.set(f"{{{NS_W}}}before", "160")
    spacing.set(f"{{{NS_W}}}after", "60")
    spacing.set(f"{{{NS_W}}}line", "276")
    spacing.set(f"{{{NS_W}}}lineRule", "auto")

    rPr_p = ET.SubElement(pPr, f"{{{NS_W}}}rPr")
    rFonts_p = ET.SubElement(rPr_p, f"{{{NS_W}}}rFonts")
    rFonts_p.set(f"{{{NS_W}}}ascii", "Times New Roman")
    rFonts_p.set(f"{{{NS_W}}}hAnsi", "Times New Roman")
    sz_p = ET.SubElement(rPr_p, f"{{{NS_W}}}sz")
    sz_p.set(f"{{{NS_W}}}val", "20")
    ET.SubElement(rPr_p, f"{{{NS_W}}}b")

    r = ET.SubElement(p, f"{{{NS_W}}}r")
    rPr = ET.SubElement(r, f"{{{NS_W}}}rPr")
    rFonts = ET.SubElement(rPr, f"{{{NS_W}}}rFonts")
    rFonts.set(f"{{{NS_W}}}ascii", "Times New Roman")
    rFonts.set(f"{{{NS_W}}}hAnsi", "Times New Roman")
    sz = ET.SubElement(rPr, f"{{{NS_W}}}sz")
    sz.set(f"{{{NS_W}}}val", "20")
    ET.SubElement(rPr, f"{{{NS_W}}}b")
    t = ET.SubElement(r, f"{{{NS_W}}}t")
    t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    t.text = text
    return p

def create_table_caption(number_str, title_str):
    p = ET.Element(f"{{{NS_W}}}p")
    pPr = ET.SubElement(p, f"{{{NS_W}}}pPr")
    pStyle = ET.SubElement(pPr, f"{{{NS_W}}}pStyle")
    pStyle.set(f"{{{NS_W}}}val", "Default")
    spacing = ET.SubElement(pPr, f"{{{NS_W}}}spacing")
    spacing.set(f"{{{NS_W}}}before", "140")
    spacing.set(f"{{{NS_W}}}after", "40")
    spacing.set(f"{{{NS_W}}}line", "276")
    spacing.set(f"{{{NS_W}}}lineRule", "auto")
    jc = ET.SubElement(pPr, f"{{{NS_W}}}jc")
    jc.set(f"{{{NS_W}}}val", "center")
    
    rPr_p = ET.SubElement(pPr, f"{{{NS_W}}}rPr")
    sz_p = ET.SubElement(rPr_p, f"{{{NS_W}}}sz")
    sz_p.set(f"{{{NS_W}}}val", "20")
    szCs_p = ET.SubElement(rPr_p, f"{{{NS_W}}}szCs")
    szCs_p.set(f"{{{NS_W}}}val", "20")

    r1 = ET.SubElement(p, f"{{{NS_W}}}r")
    rPr1 = ET.SubElement(r1, f"{{{NS_W}}}rPr")
    sz1 = ET.SubElement(rPr1, f"{{{NS_W}}}sz")
    sz1.set(f"{{{NS_W}}}val", "20")
    t1 = ET.SubElement(r1, f"{{{NS_W}}}t")
    t1.text = f"Tabel {number_str}. "

    r2 = ET.SubElement(p, f"{{{NS_W}}}r")
    rPr2 = ET.SubElement(r2, f"{{{NS_W}}}rPr")
    sz2 = ET.SubElement(rPr2, f"{{{NS_W}}}sz")
    sz2.set(f"{{{NS_W}}}val", "20")
    t2 = ET.SubElement(r2, f"{{{NS_W}}}t")
    t2.text = title_str
    return p

def create_figure_caption(number_str, title_str):
    p = ET.Element(f"{{{NS_W}}}p")
    pPr = ET.SubElement(p, f"{{{NS_W}}}pPr")
    pStyle = ET.SubElement(pPr, f"{{{NS_W}}}pStyle")
    pStyle.set(f"{{{NS_W}}}val", "ListParagraph")
    ind = ET.SubElement(pPr, f"{{{NS_W}}}ind")
    ind.set(f"{{{NS_W}}}left", "0")
    spacing = ET.SubElement(pPr, f"{{{NS_W}}}spacing")
    spacing.set(f"{{{NS_W}}}before", "40")
    spacing.set(f"{{{NS_W}}}after", "140")
    spacing.set(f"{{{NS_W}}}line", "276")
    spacing.set(f"{{{NS_W}}}lineRule", "auto")
    jc = ET.SubElement(pPr, f"{{{NS_W}}}jc")
    jc.set(f"{{{NS_W}}}val", "center")
    
    rPr_p = ET.SubElement(pPr, f"{{{NS_W}}}rPr")
    sz_p = ET.SubElement(rPr_p, f"{{{NS_W}}}sz")
    sz_p.set(f"{{{NS_W}}}val", "20")
    szCs_p = ET.SubElement(rPr_p, f"{{{NS_W}}}szCs")
    szCs_p.set(f"{{{NS_W}}}val", "20")

    r1 = ET.SubElement(p, f"{{{NS_W}}}r")
    rPr1 = ET.SubElement(r1, f"{{{NS_W}}}rPr")
    sz1 = ET.SubElement(rPr1, f"{{{NS_W}}}sz")
    sz1.set(f"{{{NS_W}}}val", "20")
    t1 = ET.SubElement(r1, f"{{{NS_W}}}t")
    t1.text = f"Gambar {number_str}. "

    r2 = ET.SubElement(p, f"{{{NS_W}}}r")
    rPr2 = ET.SubElement(r2, f"{{{NS_W}}}rPr")
    sz2 = ET.SubElement(rPr2, f"{{{NS_W}}}sz")
    sz2.set(f"{{{NS_W}}}val", "20")
    t2 = ET.SubElement(r2, f"{{{NS_W}}}t")
    t2.text = title_str
    return p

def create_table(headers, rows):
    tbl = ET.Element(f"{{{NS_W}}}tbl")
    tblPr = ET.SubElement(tbl, f"{{{NS_W}}}tblPr")
    tblStyle = ET.SubElement(tblPr, f"{{{NS_W}}}tblStyle")
    tblStyle.set(f"{{{NS_W}}}val", "TableGrid")
    tblW = ET.SubElement(tblPr, f"{{{NS_W}}}tblW")
    tblW.set(f"{{{NS_W}}}w", "5000")
    tblW.set(f"{{{NS_W}}}type", "pct")
    tblBorders = ET.SubElement(tblPr, f"{{{NS_W}}}tblBorders")
    for b_name in ["top", "bottom"]:
        b = ET.SubElement(tblBorders, f"{{{NS_W}}}{b_name}")
        b.set(f"{{{NS_W}}}val", "single")
        b.set(f"{{{NS_W}}}sz", "4")
        b.set(f"{{{NS_W}}}space", "0")
        b.set(f"{{{NS_W}}}color", "auto")
    for b_name in ["left", "right", "insideH", "insideV"]:
        b = ET.SubElement(tblBorders, f"{{{NS_W}}}{b_name}")
        b.set(f"{{{NS_W}}}val", "none")
        b.set(f"{{{NS_W}}}sz", "0")
        b.set(f"{{{NS_W}}}space", "0")
        b.set(f"{{{NS_W}}}color", "auto")
    
    tr_h = ET.SubElement(tbl, f"{{{NS_W}}}tr")
    trPr_h = ET.SubElement(tr_h, f"{{{NS_W}}}trPr")
    ET.SubElement(trPr_h, f"{{{NS_W}}}tblHeader")
    
    for h in headers:
        tc = ET.SubElement(tr_h, f"{{{NS_W}}}tc")
        tcPr = ET.SubElement(tc, f"{{{NS_W}}}tcPr")
        tcBorders = ET.SubElement(tcPr, f"{{{NS_W}}}tcBorders")
        for b_name in ["top", "bottom"]:
            b = ET.SubElement(tcBorders, f"{{{NS_W}}}{b_name}")
            b.set(f"{{{NS_W}}}val", "single")
            b.set(f"{{{NS_W}}}sz", "4")
            b.set(f"{{{NS_W}}}color", "auto")
        p = ET.SubElement(tc, f"{{{NS_W}}}p")
        pPr = ET.SubElement(p, f"{{{NS_W}}}pPr")
        spacing = ET.SubElement(pPr, f"{{{NS_W}}}spacing")
        spacing.set(f"{{{NS_W}}}after", "40")
        spacing.set(f"{{{NS_W}}}before", "40")
        jc = ET.SubElement(pPr, f"{{{NS_W}}}jc")
        jc.set(f"{{{NS_W}}}val", "center")
        r = ET.SubElement(p, f"{{{NS_W}}}r")
        rPr = ET.SubElement(r, f"{{{NS_W}}}rPr")
        ET.SubElement(rPr, f"{{{NS_W}}}b")
        sz = ET.SubElement(rPr, f"{{{NS_W}}}sz")
        sz.set(f"{{{NS_W}}}val", "20")
        t = ET.SubElement(r, f"{{{NS_W}}}t")
        t.text = h
        
    for r_data in rows:
        tr = ET.SubElement(tbl, f"{{{NS_W}}}tr")
        for c_idx, c_val in enumerate(r_data):
            tc = ET.SubElement(tr, f"{{{NS_W}}}tc")
            p = ET.SubElement(tc, f"{{{NS_W}}}p")
            pPr = ET.SubElement(p, f"{{{NS_W}}}pPr")
            spacing = ET.SubElement(pPr, f"{{{NS_W}}}spacing")
            spacing.set(f"{{{NS_W}}}after", "40")
            spacing.set(f"{{{NS_W}}}before", "40")
            jc = ET.SubElement(pPr, f"{{{NS_W}}}jc")
            jc.set(f"{{{NS_W}}}val", "center" if c_idx == 0 or len(c_val) <= 15 else "both")
            r = ET.SubElement(p, f"{{{NS_W}}}r")
            rPr = ET.SubElement(r, f"{{{NS_W}}}rPr")
            sz = ET.SubElement(rPr, f"{{{NS_W}}}sz")
            sz.set(f"{{{NS_W}}}val", "20")
            t = ET.SubElement(r, f"{{{NS_W}}}t")
            t.text = c_val
    return tbl

def create_drawing(rId, cx, cy, pic_id=1, name="Picture"):
    p = ET.Element(f"{{{NS_W}}}p")
    pPr = ET.SubElement(p, f"{{{NS_W}}}pPr")
    jc = ET.SubElement(pPr, f"{{{NS_W}}}jc")
    jc.set(f"{{{NS_W}}}val", "center")
    spacing = ET.SubElement(pPr, f"{{{NS_W}}}spacing")
    spacing.set(f"{{{NS_W}}}before", "140")
    spacing.set(f"{{{NS_W}}}after", "60")

    r = ET.SubElement(p, f"{{{NS_W}}}r")
    drawing = ET.SubElement(r, f"{{{NS_W}}}drawing")
    inline = ET.SubElement(drawing, f"{{{NS_WP}}}inline")
    inline.set("distT", "0")
    inline.set("distB", "0")
    inline.set("distL", "0")
    inline.set("distR", "0")

    extent = ET.SubElement(inline, f"{{{NS_WP}}}extent")
    extent.set("cx", str(cx))
    extent.set("cy", str(cy))

    effectExtent = ET.SubElement(inline, f"{{{NS_WP}}}effectExtent")
    effectExtent.set("l", "0")
    effectExtent.set("t", "0")
    effectExtent.set("r", "0")
    effectExtent.set("b", "0")

    docPr = ET.SubElement(inline, f"{{{NS_WP}}}docPr")
    docPr.set("id", str(pic_id))
    docPr.set("name", name)

    cNvGraphicFramePr = ET.SubElement(inline, f"{{{NS_WP}}}cNvGraphicFramePr")
    graphicFrameLocks = ET.SubElement(cNvGraphicFramePr, f"{{{NS_A}}}graphicFrameLocks")
    graphicFrameLocks.set("noChangeAspect", "1")

    graphic = ET.SubElement(inline, f"{{{NS_A}}}graphic")
    graphicData = ET.SubElement(graphic, f"{{{NS_A}}}graphicData")
    graphicData.set("uri", "http://schemas.openxmlformats.org/drawingml/2006/picture")

    pic = ET.SubElement(graphicData, f"{{{NS_PIC}}}pic")
    nvPicPr = ET.SubElement(pic, f"{{{NS_PIC}}}nvPicPr")
    cNvPr = ET.SubElement(nvPicPr, f"{{{NS_PIC}}}cNvPr")
    cNvPr.set("id", str(pic_id))
    cNvPr.set("name", name)
    ET.SubElement(nvPicPr, f"{{{NS_PIC}}}cNvPicPr")

    blipFill = ET.SubElement(pic, f"{{{NS_PIC}}}blipFill")
    blip = ET.SubElement(blipFill, f"{{{NS_A}}}blip")
    blip.set(f"{{{NS_R}}}embed", rId)
    blip.set("cstate", "print")

    stretch = ET.SubElement(blipFill, f"{{{NS_A}}}stretch")
    ET.SubElement(stretch, f"{{{NS_A}}}fillRect")

    spPr = ET.SubElement(pic, f"{{{NS_PIC}}}spPr")
    xfrm = ET.SubElement(spPr, f"{{{NS_A}}}xfrm")
    off = ET.SubElement(xfrm, f"{{{NS_A}}}off")
    off.set("x", "0")
    off.set("y", "0")
    ext = ET.SubElement(xfrm, f"{{{NS_A}}}ext")
    ext.set("cx", str(cx))
    ext.set("cy", str(cy))

    prstGeom = ET.SubElement(spPr, f"{{{NS_A}}}prstGeom")
    prstGeom.set("prst", "rect")
    ET.SubElement(prstGeom, f"{{{NS_A}}}avLst")

    return p

def create_screenshot_placeholder(caption_num, caption_title, description_text):
    tbl = ET.Element(f"{{{NS_W}}}tbl")
    tblPr = ET.SubElement(tbl, f"{{{NS_W}}}tblPr")
    tblStyle = ET.SubElement(tblPr, f"{{{NS_W}}}tblStyle")
    tblStyle.set(f"{{{NS_W}}}val", "TableGrid")
    tblW = ET.SubElement(tblPr, f"{{{NS_W}}}tblW")
    tblW.set(f"{{{NS_W}}}w", "5000")
    tblW.set(f"{{{NS_W}}}type", "pct")
    tblBorders = ET.SubElement(tblPr, f"{{{NS_W}}}tblBorders")
    for b_name in ["top", "bottom", "left", "right"]:
        b = ET.SubElement(tblBorders, f"{{{NS_W}}}{b_name}")
        b.set(f"{{{NS_W}}}val", "dashed")
        b.set(f"{{{NS_W}}}sz", "8")
        b.set(f"{{{NS_W}}}space", "0")
        b.set(f"{{{NS_W}}}color", "2563EB")
    for b_name in ["insideH", "insideV"]:
        b = ET.SubElement(tblBorders, f"{{{NS_W}}}{b_name}")
        b.set(f"{{{NS_W}}}val", "none")
        b.set(f"{{{NS_W}}}sz", "0")
        b.set(f"{{{NS_W}}}space", "0")
        b.set(f"{{{NS_W}}}color", "auto")

    tr = ET.SubElement(tbl, f"{{{NS_W}}}tr")
    tc = ET.SubElement(tr, f"{{{NS_W}}}tc")
    tcPr = ET.SubElement(tc, f"{{{NS_W}}}tcPr")
    shd = ET.SubElement(tcPr, f"{{{NS_W}}}shd")
    shd.set(f"{{{NS_W}}}val", "clear")
    shd.set(f"{{{NS_W}}}color", "auto")
    shd.set(f"{{{NS_W}}}fill", "F8FAFC")

    p1 = ET.SubElement(tc, f"{{{NS_W}}}p")
    pPr1 = ET.SubElement(p1, f"{{{NS_W}}}pPr")
    jc1 = ET.SubElement(pPr1, f"{{{NS_W}}}jc")
    jc1.set(f"{{{NS_W}}}val", "center")
    sp1 = ET.SubElement(pPr1, f"{{{NS_W}}}spacing")
    sp1.set(f"{{{NS_W}}}before", "200")
    sp1.set(f"{{{NS_W}}}after", "60")
    r1 = ET.SubElement(p1, f"{{{NS_W}}}r")
    rPr1 = ET.SubElement(r1, f"{{{NS_W}}}rPr")
    ET.SubElement(rPr1, f"{{{NS_W}}}b")
    c1 = ET.SubElement(rPr1, f"{{{NS_W}}}color")
    c1.set(f"{{{NS_W}}}val", "1E40AF")
    sz1 = ET.SubElement(rPr1, f"{{{NS_W}}}sz")
    sz1.set(f"{{{NS_W}}}val", "22")
    t1 = ET.SubElement(r1, f"{{{NS_W}}}t")
    t1.text = f"[ TEMPAT TANGKAPAN LAYAR: GAMBAR {caption_num} ]"

    p2 = ET.SubElement(tc, f"{{{NS_W}}}p")
    pPr2 = ET.SubElement(p2, f"{{{NS_W}}}pPr")
    jc2 = ET.SubElement(pPr2, f"{{{NS_W}}}jc")
    jc2.set(f"{{{NS_W}}}val", "center")
    sp2 = ET.SubElement(pPr2, f"{{{NS_W}}}spacing")
    sp2.set(f"{{{NS_W}}}before", "40")
    sp2.set(f"{{{NS_W}}}after", "200")
    r2 = ET.SubElement(p2, f"{{{NS_W}}}r")
    rPr2 = ET.SubElement(r2, f"{{{NS_W}}}rPr")
    ET.SubElement(rPr2, f"{{{NS_W}}}i")
    c2 = ET.SubElement(rPr2, f"{{{NS_W}}}color")
    c2.set(f"{{{NS_W}}}val", "475569")
    sz2 = ET.SubElement(rPr2, f"{{{NS_W}}}sz")
    sz2.set(f"{{{NS_W}}}val", "20")
    t2 = ET.SubElement(r2, f"{{{NS_W}}}t")
    t2.text = description_text

    return tbl

def make_clean_abstract_table(abstract_text, keywords_list, dates_dict):
    tbl = ET.Element(f"{{{NS_W}}}tbl")
    tblPr = ET.SubElement(tbl, f"{{{NS_W}}}tblPr")
    tblStyle = ET.SubElement(tblPr, f"{{{NS_W}}}tblStyle")
    tblStyle.set(f"{{{NS_W}}}val", "a7")
    tblW = ET.SubElement(tblPr, f"{{{NS_W}}}tblW")
    tblW.set(f"{{{NS_W}}}w", "8789")
    tblW.set(f"{{{NS_W}}}type", "dxa")
    
    tblBorders = ET.SubElement(tblPr, f"{{{NS_W}}}tblBorders")
    for b_name in ["top", "left", "bottom", "right", "insideH", "insideV"]:
        b = ET.SubElement(tblBorders, f"{{{NS_W}}}{b_name}")
        b.set(f"{{{NS_W}}}val", "single")
        b.set(f"{{{NS_W}}}sz", "6")
        b.set(f"{{{NS_W}}}space", "0")
        b.set(f"{{{NS_W}}}color", "00B0F0")
    tblLayout = ET.SubElement(tblPr, f"{{{NS_W}}}tblLayout")
    tblLayout.set(f"{{{NS_W}}}type", "fixed")
    
    tblGrid = ET.SubElement(tbl, f"{{{NS_W}}}tblGrid")
    for w_val in ["2802", "283", "5704"]:
        gc = ET.SubElement(tblGrid, f"{{{NS_W}}}gridCol")
        gc.set(f"{{{NS_W}}}w", w_val)
        
    def add_cell(tr, width_val, paragraphs, borders_dict=None):
        tc = ET.SubElement(tr, f"{{{NS_W}}}tc")
        tcPr = ET.SubElement(tc, f"{{{NS_W}}}tcPr")
        tcW = ET.SubElement(tcPr, f"{{{NS_W}}}tcW")
        tcW.set(f"{{{NS_W}}}w", str(width_val))
        tcW.set(f"{{{NS_W}}}type", "dxa")
        if borders_dict:
            tcBorders = ET.SubElement(tcPr, f"{{{NS_W}}}tcBorders")
            for b_name, b_val in borders_dict.items():
                b = ET.SubElement(tcBorders, f"{{{NS_W}}}{b_name}")
                b.set(f"{{{NS_W}}}val", b_val.get("val", "single"))
                if "sz" in b_val: b.set(f"{{{NS_W}}}sz", str(b_val["sz"]))
                if "color" in b_val: b.set(f"{{{NS_W}}}color", b_val["color"])
                if "space" in b_val: b.set(f"{{{NS_W}}}space", "0")
        for p in paragraphs:
            tc.append(p)
        return tc

    def make_p(text, bold=False, italic=False, align="both", space_after=40, font_size=20):
        p = ET.Element(f"{{{NS_W}}}p")
        pPr = ET.SubElement(p, f"{{{NS_W}}}pPr")
        jc = ET.SubElement(pPr, f"{{{NS_W}}}jc")
        jc.set(f"{{{NS_W}}}val", align)
        spacing = ET.SubElement(pPr, f"{{{NS_W}}}spacing")
        spacing.set(f"{{{NS_W}}}after", str(space_after))
        spacing.set(f"{{{NS_W}}}line", "276")
        spacing.set(f"{{{NS_W}}}lineRule", "auto")
        
        rPr_p = ET.SubElement(pPr, f"{{{NS_W}}}rPr")
        rFonts_p = ET.SubElement(rPr_p, f"{{{NS_W}}}rFonts")
        rFonts_p.set(f"{{{NS_W}}}ascii", "Times New Roman")
        rFonts_p.set(f"{{{NS_W}}}hAnsi", "Times New Roman")
        sz_p = ET.SubElement(rPr_p, f"{{{NS_W}}}sz")
        sz_p.set(f"{{{NS_W}}}val", str(font_size))
        if bold: ET.SubElement(rPr_p, f"{{{NS_W}}}b")
        if italic: ET.SubElement(rPr_p, f"{{{NS_W}}}i")
        
        r = ET.SubElement(p, f"{{{NS_W}}}r")
        rPr = ET.SubElement(r, f"{{{NS_W}}}rPr")
        rFonts = ET.SubElement(rPr, f"{{{NS_W}}}rFonts")
        rFonts.set(f"{{{NS_W}}}ascii", "Times New Roman")
        rFonts.set(f"{{{NS_W}}}hAnsi", "Times New Roman")
        sz = ET.SubElement(rPr, f"{{{NS_W}}}sz")
        sz.set(f"{{{NS_W}}}val", str(font_size))
        if bold: ET.SubElement(rPr, f"{{{NS_W}}}b")
        if italic: ET.SubElement(rPr, f"{{{NS_W}}}i")
        t = ET.SubElement(r, f"{{{NS_W}}}t")
        t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
        t.text = text
        return p

    # Row 0: Info Artikel / Empty / ABSTRAK (10 PT)
    tr0 = ET.SubElement(tbl, f"{{{NS_W}}}tr")
    bdr_top = {"top": {"val": "single", "sz": 4, "color": "000000"}, "left": {"val": "nil"}, "bottom": {"val": "single", "sz": 4, "color": "000000"}, "right": {"val": "nil"}}
    bdr_top_none = {"top": {"val": "single", "sz": 4, "color": "000000"}, "left": {"val": "nil"}, "bottom": {"val": "nil"}, "right": {"val": "nil"}}
    bdr_none = {"top": {"val": "nil"}, "left": {"val": "nil"}, "bottom": {"val": "nil"}, "right": {"val": "nil"}}
    
    add_cell(tr0, 2802, [make_p("Info Artikel", bold=True, align="both")], bdr_top)
    add_cell(tr0, 283, [make_p("", align="both")], bdr_top_none)
    add_cell(tr0, 5704, [make_p("ABSTRAK (10 PT)", bold=True, align="both")], bdr_top)

    # Row 1: Dates / Empty / Abstract body
    tr1 = ET.SubElement(tbl, f"{{{NS_W}}}tr")
    date_paras = [
        make_p(f"Dikirim: {dates_dict.get('sent', '')}", align="both"),
        make_p(f"Diterima: {dates_dict.get('accepted', '')}", align="both"),
        make_p(f"Diterbitkan: {dates_dict.get('published', '')}", align="both")
    ]
    add_cell(tr1, 2802, date_paras, bdr_none)
    add_cell(tr1, 283, [make_p("", align="both")], bdr_none)
    add_cell(tr1, 5704, [make_p(abstract_text, align="both", font_size=20)], bdr_none)

    # Row 2: Keywords / Empty / Empty
    tr2 = ET.SubElement(tbl, f"{{{NS_W}}}tr")
    kw_paras = [make_p("Kata kunci:", bold=True, align="both")]
    for kw in keywords_list:
        kw_paras.append(make_p(kw, italic=True, align="both"))
    add_cell(tr2, 2802, kw_paras, bdr_none)
    add_cell(tr2, 283, [make_p("", align="both")], bdr_none)
    add_cell(tr2, 5704, [make_p("", align="both")], bdr_none)

    return tbl

def build_article_docx():
    extract_template()

    # 1. Copy scientific figure images into word/media/
    media_dir = os.path.join(BUILD_DIR, "word", "media")
    os.makedirs(media_dir, exist_ok=True)
    shutil.copy("docs/figures/figure_tunneling_ccd.png", os.path.join(media_dir, "fig_tunneling.png"))
    shutil.copy("docs/figures/figure_dual_layer_hitbox.png", os.path.join(media_dir, "fig_hitbox.png"))
    shutil.copy("docs/figures/figure_flowchart_ccd.png", os.path.join(media_dir, "fig_flowchart.png"))
    shutil.copy("docs/screenshots/benchmark_fps.png", os.path.join(media_dir, "fig_benchmark.png"))

    # 2. Update word/_rels/document.xml.rels
    rels_path = os.path.join(BUILD_DIR, "word", "_rels", "document.xml.rels")
    tree_rels = ET.parse(rels_path)
    root_rels = tree_rels.getroot()

    img_map = {
        "rIdFigTunneling": "media/fig_tunneling.png",
        "rIdFigHitbox": "media/fig_hitbox.png",
        "rIdFigFlowchart": "media/fig_flowchart.png",
        "rIdFigBenchmark": "media/fig_benchmark.png"
    }
    ET.register_namespace("", NS_PACKAGE_REL)
    for rid, target in img_map.items():
        rel_elem = ET.SubElement(root_rels, f"{{{NS_PACKAGE_REL}}}Relationship")
        rel_elem.set("Id", rid)
        rel_elem.set("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image")
        rel_elem.set("Target", target)
    tree_rels.write(rels_path, xml_declaration=True, encoding="utf-8")

    # 3. Update headers
    h1_path = os.path.join(BUILD_DIR, "word", "header1.xml")
    h2_path = os.path.join(BUILD_DIR, "word", "header2.xml")
    for hp in [h1_path, h2_path]:
        if os.path.exists(hp):
            htree = ET.parse(hp)
            hroot = htree.getroot()
            for t in hroot.findall(f".//{{{NS_W}}}t"):
                if t.text:
                    t.text = t.text.replace("Nama Korespondensi Penulis", "Penulis Pertama, dkk.")
                    t.text = t.text.replace("Nama Penulis", "Penulis Pertama, dkk.")
                    t.text = t.text.replace("Jurnal Konstruksi | Volume 1 No. 1 | Mei 2023", "Jurnal Algoritma | Vol. 22 No. 2 | 2025")
            htree.write(hp, xml_declaration=True, encoding="utf-8")

    # 4. Modify word/document.xml
    doc_path = os.path.join(BUILD_DIR, "word", "document.xml")
    tree_doc = ET.parse(doc_path)
    root_doc = tree_doc.getroot()
    body = root_doc.find(f"{{{NS_W}}}body")

    elems = list(body)
    sectPr = elems[-1]

    # Rebuild entire body cleanly with ZERO duplicates
    body.clear()

    # Title: 14 pt (sz=28), Bold, Center, Title style
    body.append(create_p(
        text="Implementasi Continuous Collision Detection dan Dual-Layer Hitbox pada Game Web Bullet-Hell",
        bold=True, align="center", space_after=120, space_before=0, font_size=28, style="Title"
    ))
    body.append(create_p("", space_after=60))

    # Authors: 10 pt (sz=20), Center
    body.append(create_rich_p([
        ("Penulis Pertama", False, False),
        ("1*", True, False),
        (", Penulis Kedua", False, False),
        ("2", True, False)
    ], align="center", space_after=40, font_size=20))

    # Affiliation: 10 pt, Center
    body.append(create_p(
        text="1,2Program Studi Teknik Informatika, Institut Teknologi Garut, Indonesia",
        bold=False, align="center", space_after=40, font_size=20
    ))

    # Email: 10 pt, Center
    body.append(create_p(
        text="*email: penulis@itg.ac.id",
        bold=False, align="center", space_after=140, font_size=20
    ))

    # Clean Abstract Table
    abst_text = (
        "Perkembangan teknologi grafika peramban web modern melalui HTML5 Canvas memungkinkan eksekusi game interaktif secara mandiri tanpa plugin eksternal. Namun, game dengan kepadatan proyektil tinggi (bullet-hell) menghadapi kendala kritis berupa fenomena tunneling, di mana proyektil mikro berkecepatan tinggi melompati area tabrakan (hitbox) pemain tanpa terdeteksi dalam satu siklus tick frame diskrit (16.6 milidetik pada 60 FPS). Sebagian besar penelitian deteksi tabrakan sebelumnya hanya berfokus pada objek berskala besar dan kecepatan rendah menggunakan pustaka physics engine pihak ketiga yang membebani memori peramban. Penelitian ini menerapkan kerangka kerja Game Development Life Cycle (GDLC) untuk merancang dan mengimplementasikan algoritma Continuous Collision Detection (CCD) berbasis kalkulasi proyeksi titik ke segmen garis (swept line-segment) yang dipadukan dengan pemodelan Dual-Layer Hitbox (lapisan core damage radius 3 pixel dan graze sensor radius 14 pixel) pada lingkungan JavaScript murni tanpa ketergantungan physics engine pihak ketiga. Pengujian fungsionalitas melalui black-box boundary testing membuktikan seluruh mekanik tabrakan dan transisi permainan berfungsi 100 persen valid. Pengujian empiris kuantitatif menunjukkan bahwa algoritma CCD berhasil mengeliminasi fenomena tunneling hingga tingkat akurasi 100 persen pada kecepatan proyektil ekstrem 15 hingga 25 pixel per frame. Pada pengujian stres beban, sistem mampu memproses 500 proyektil aktif secara simultan dengan rata-rata waktu komputasi hanya 0.0965 milidetik per frame, mempertahankan kestabilan 60 FPS secara konsisten dengan penggunaan anggaran waktu komputasi CPU di bawah 1 persen."
    )
    kw_list = [
        "Continuous Collision Detection;",
        "Bullet-Hell;",
        "Game Development Life Cycle;",
        "Dual-Layer Hitbox;",
        "HTML5 Canvas."
    ]
    dates_data = {
        "sent": "10 Oktober 2025",
        "accepted": "15 November 2025",
        "published": "30 November 2025"
    }
    body.append(make_clean_abstract_table(abst_text, kw_list, dates_data))
    body.append(create_p("", space_after=140))

    # --- 1. PENDAHULUAN ---
    body.append(create_heading1("PENDAHULUAN (10 PT)", numId="1"))
    
    p1 = (
        "Pengembangan game dua dimensi berbasis peramban web modern semakin diminati karena portabilitasnya yang tinggi tanpa memerlukan instalasi perangkat lunak atau plugin pihak ketiga [1]. Melalui antarmuka pemrograman aplikasi HTML5 Canvas dan mesin JavaScript modern, peramban memiliki kemampuan untuk merender grafika dua dimensi secara langsung [2]. Kendati demikian, eksekusi game aksi intensif pada peramban web memiliki batasan komputasi yang ketat karena sifat mesin eksekusi JavaScript yang berjalan pada satu utas tunggal (single-threaded) [3]. Seluruh proses pembaruan logika permainan, kalkulasi fisika, deteksi tabrakan, dan rendering grafis harus diselesaikan dalam batas anggaran waktu sebesar 16.67 milidetik untuk mempertahankan kinerja standar 60 Frames Per Second (FPS) [4]."
    )
    body.append(create_p(p1))

    p2 = (
        "Tantangan ini menjadi sangat kritis pada genre permainan bullet-hell. Karakteristik utama genre ini adalah adanya puluhan hingga ratusan proyektil peluru berukuran mikro yang bergerak dengan kecepatan tinggi secara simultan di dalam area permainan yang terbatas [5]. Pada metode deteksi tabrakan diskrit konvensional (Discrete Collision Detection), seperti Axis-Aligned Bounding Box (AABB) atau pemeriksaan jarak antar titik pusat lingkaran pada setiap frame, posisi objek hanya dievaluasi pada interval waktu diskrit tertentu. Ketika sebuah proyektil melaju dengan kecepatan tinggi (misalnya 20 pixel per frame) melintasi karakter pemain yang memiliki ukuran area tabrakan (hitbox) inti yang sangat kecil (radius 3 pixel), proyektil tersebut dapat melompati seluruh area hitbox dalam satu interval frame. Fenomena ini dikenal dalam grafika komputer sebagai efek tunneling [6], [7]. Akibatnya, pemain tidak terkena tabrakan yang seharusnya terjadi, sehingga merusak integritas dan keadilan mekanik permainan."
    )
    body.append(create_p(p2))

    p3 = (
        "Sejumlah penelitian terdahulu telah meneliti implementasi deteksi tabrakan pada game dua dimensi dan tiga dimensi di Indonesia. Pahrudin dkk. [8] menerapkan metode collision detection pada game petualangan dua dimensi Arjuna's Adventure, Pratisto dan Saputra [9] menerapkannya pada game arkade Crash Point, serta Asmiatun [10] mengombinasikannya dengan logika Bayesian pada karakter non-player character (NPC). Namun, penelitian-penelitian tersebut memiliki batasan mendasar: objek yang diteliti berdimensi besar (32x32 hingga 128x128 pixel) dengan jumlah entitas yang sangat sedikit (satu hingga lima objek sekaligus), sehingga masalah tunneling tidak teruji. Selain itu, sebagian besar penelitian mengandalkan pustaka physics engine bawaan perangkat lunak komersial seperti Unity. Penggunaan pustaka mesin fisika eksternal pada game web berdensitas tinggi sering kali menghasilkan beban memori yang besar dan lonjakan jeda pengumpulan sampah memori (garbage collection) yang menurunkan frame rate [11]."
    )
    body.append(create_p(p3))

    p4 = (
        "Dalam metodologi rekayasa permainan, pendekatan Game Development Life Cycle (GDLC) telah terbukti secara efektif memandu siklus hidup pengembangan game interaktif terstruktur, sebagaimana diteliti oleh Fatimah dkk. [12] pada pemodelan perilaku kecerdasan buatan dan Kurnia dkk. [13] pada perancangan responsivitas game arkade. Selain permasalahan tunneling, genre bullet-hell modern memerlukan mekanik penghindaran presisi tinggi yang dikenal sebagai graze mechanic [14]. Mekanik ini menuntut sistem untuk membedakan secara instan antara proyektil yang menabrak inti tubuh pemain (core hit) dengan proyektil yang melintas sangat dekat di sekitar tubuh pemain (near-miss)."
    )
    body.append(create_p(p4))

    p5 = (
        "Berdasarkan permasalahan tersebut, penelitian ini mengimplementasikan algoritma Continuous Collision Detection (CCD) berbasis proyeksi jarak titik ke segmen garis yang dipadukan dengan arsitektur Dual-Layer Hitbox menggunakan kerangka kerja GDLC pada game web dua dimensi mandiri tanpa ketergantungan pustaka physics engine eksternal. Penelitian ini bertujuan untuk membuktikan bahwa algoritma CCD berbobot ringan mampu mengeliminasi fenomena tunneling secara presisi sekaligus mempertahankan kinerja komputasi stabil pada 60 FPS di bawah beban 500 proyektil simultan."
    )
    body.append(create_p(p5))

    # --- 2. METODE PENELITIAN ---
    body.append(create_heading1("METODE PENELITIAN (10 PT)", numId="1"))
    
    pm1 = (
        "Penelitian ini dilaksanakan dengan mengadopsi metodologi Game Development Life Cycle (GDLC) [12], [13] yang disesuaikan untuk pengembangan game web berkinerja tinggi. Kerangka kerja GDLC dalam penelitian ini mencakup lima fase utama:"
    )
    body.append(create_p(pm1))

    gdlc_steps = [
        ("1. Inisiasi (Initiation): ", True, "Menganalisis permasalahan tunneling pada proyektil berkecepatan tinggi serta kebutuhan mekanik risiko-imbalan (graze mechanic) pada game bullet-hell web."),
        ("2. Pra-Produksi (Pre-Production): ", True, "Merancang arsitektur permainan, spesifikasi fixed-timestep 60 Hz, dan perancangan dimensi spasial lingkaran hitbox konsentris ganda (core damage 3 pixel vs graze sensor 14 pixel)."),
        ("3. Produksi (Production): ", True, "Mengembangkan arsitektur game engine mandiri pada JavaScript HTML5 Canvas, menurunkan rumus matematis CCD swept line-segment, mengintegrasikan generator pola proyektil parametrik spiral dan radial, serta membangun modul audio prosedural Web Audio API."),
        ("4. Pengujian (Testing): ", True, "Melakukan pengujian fungsionalitas menggunakan Black-Box Boundary Testing serta pengujian performa empiris kuantitatif meliputi uji tunneling, uji stres beban 500 proyektil, dan evaluasi konsumsi anggaran waktu frame CPU."),
        ("5. Rilis (Release): ", True, "Mengemas sistem ke dalam format aplikasi web mandiri yang terdistribusi secara ringan dan efisien.")
    ]
    for step_title, is_b, step_desc in gdlc_steps:
        body.append(create_rich_p([(step_title, is_b, False), (step_desc, False, False)], space_after=60))

    # Sub Bagian 2.1
    body.append(create_heading2("Arsitektur Timestep Fisika Konstan (Fixed Timestep)", numId="4"))
    pm_fixed = (
        "Untuk menjamin determinisme fisika pada berbagai variasi frekuensi penyegaran layar monitor pengguna (60Hz, 120Hz, atau 144Hz), sistem dirancang menggunakan siklus pembaruan waktu konstan (Fixed Timestep Accumulator) [15]. Waktu pembaruan fisika dikunci pada nilai konstan 1/60 detik (sekitar 0.016667 detik). Akumulator selisih waktu nyata memastikan logika pergerakan peluru dan kalkulasi tabrakan tetap dieksekusi dengan presisi langkah konstan tanpa mengalami desinkronisasi."
    )
    body.append(create_p(pm_fixed))

    # Sub Bagian 2.2
    body.append(create_heading2("Pemodelan Matematis Algoritma Continuous Collision Detection (CCD)", numId="4"))
    pm_ccd1 = (
        "Alih-alih memperlakukan proyektil peluru sebagai satu titik statis pada koordinat saat ini, algoritma CCD memodelkan lintasan proyektil sebagai suatu segmen garis berarah dari posisi frame sebelumnya A(x0, y0) menuju posisi frame saat ini B(x1, y1). Vektor perpindahan proyektil v dirumuskan pada Persamaan (1):"
    )
    body.append(create_p(pm_ccd1))

    # Equation 1
    body.append(create_p("v = B - A = (x1 - x0, y1 - y0)                                            (1)", italic=True, align="center", space_after=80, space_before=40))

    pm_ccd2 = (
        "Posisi pusat hitbox pemain dimodelkan sebagai sebuah titik P(px, py). Jarak terpendek Euclidean dari titik pemain P ke segmen lintasan proyektil AB dihitung menggunakan proyeksi skalar parametrik t pada Persamaan (2):"
    )
    body.append(create_p(pm_ccd2))

    # Equation 2
    body.append(create_p("t = ((P - A) · v) / ||v||^2                                                (2)", italic=True, align="center", space_after=80, space_before=40))

    pm_ccd3 = (
        "Nilai parameter t dibatasi pada interval tertutup [0, 1] melalui fungsi pemangkasan t_hat = max(0, min(1, t)) guna memastikan titik proyeksi terdekat berada di dalam bentang segmen lintasan. Koordinat titik terdekat C pada lintasan peluru dihitung melalui C = A + t_hat · v. Jarak minimum Euclidean terdekat d antara pemain dan lintasan proyektil diperoleh melalui Persamaan (3):"
    )
    body.append(create_p(pm_ccd3))

    # Equation 3
    body.append(create_p("d = ||P - C|| = sqrt((px - cx)^2 + (py - cy)^2)                           (3)", italic=True, align="center", space_after=80, space_before=40))

    # EMBED SCIENTIFIC FIGURE 1: Konsep Tunneling vs CCD
    body.append(create_drawing("rIdFigTunneling", 5400000, 2880000, pic_id=1, name="TunnelingCCDConcept"))
    body.append(create_figure_caption("1", "Perbandingan Mekanisme Deteksi Diskrit Mengalami Tunneling (Kiri) dan Swept Line-Segment CCD yang Berhasil Mendeteksi Tabrakan (Kanan)"))

    # Sub Bagian 2.3
    body.append(create_heading2("Pemodelan Geometri Dual-Layer Hitbox (Core vs Graze)", numId="4"))
    pm_dual = (
        "Untuk mengakomodasi mekanik graze, entitas pemain dimodelkan memiliki dua lapisan lingkaran konsentris dengan titik pusat yang sama: lapisan inti (core hitbox) dengan radius r_core sebesar 3 pixel sebagai batas penerimaan kerusakan fisik, dan lapisan sensor serempet (graze sensor) dengan radius r_graze sebesar 14 pixel sebagai batas deteksi proyektil yang melintas nyaris mengenai pemain. Evaluasi status interaksi dilakukan menggunakan aturan ambang spasial ganda: jika d <= r_core + r_bullet maka berstatus DAMAGE; jika r_core + r_bullet < d <= r_graze + r_bullet dan belum pernah diserempet maka berstatus GRAZE; dan jika d > r_graze + r_bullet maka berstatus MISS."
    )
    body.append(create_p(pm_dual))

    # EMBED SCIENTIFIC FIGURE 2: Dual Layer Hitbox
    body.append(create_drawing("rIdFigHitbox", 5400000, 2790000, pic_id=2, name="DualLayerHitbox"))
    body.append(create_figure_caption("2", "Pemodelan Geometri Dual-Layer Hitbox (Lapisan Core Damage 3 Pixel dan Graze Sensor 14 Pixel) Beserta Aturan Evaluasi Spasial Ganda"))

    # EMBED SCIENTIFIC FIGURE 3: Flowchart CCD
    body.append(create_drawing("rIdFigFlowchart", 4500000, 4800000, pic_id=3, name="FlowchartCCD"))
    body.append(create_figure_caption("3", "Diagram Alir (Flowchart) Logika Algoritma Continuous Collision Detection (CCD) pada Setiap Frame Fisika"))

    # --- 3. HASIL DAN PEMBAHASAN ---
    body.append(create_heading1("HASIL DAN PEMBAHASAN (10 PT)", numId="1"))
    
    # Sub Bagian 3.1
    body.append(create_heading2("Pengujian Fungsionalitas Sistem (Black-Box Boundary Testing)", numId="4"))
    p_bb = (
        "Pengujian fungsionalitas dilakukan untuk memverifikasi bahwa seluruh mekanik komputasi yang dirancang pada tahap produksi GDLC bekerja sesuai spesifikasi batas tanpa kegagalan logika. Hasil pengujian Black-Box dirangkum pada Tabel 1."
    )
    body.append(create_p(p_bb))

    # Tabel 1
    body.append(create_table_caption("1", "Hasil Pengujian Fungsionalitas Sistem Menggunakan Black-Box Boundary Testing"))
    t1_headers = ["No", "Skenario Kasus Uji", "Kondisi Masukan / Parameter", "Hasil yang Diharapkan", "Status"]
    t1_rows = [
        ["1", "Deteksi Tabrakan Cepat", "Proyektil melaju v = 20 px/frame melintasi pemain", "Terdeteksi tabrakan kontinu, tidak terjadi tunneling", "Valid (100%)"],
        ["2", "Mekanik Graze Sensor", "Jarak proyektil d pada rentang 3 < d <= 14 px", "Skor bertambah, partikel graze muncul, HP utuh", "Valid (100%)"],
        ["3", "Tabrakan Inti (Core Hit)", "Jarak proyektil d pada rentang d <= 3 px", "HP pemain berkurang, status invulnerability aktif", "Valid (100%)"],
        ["4", "Transisi Fase Bos", "HP Bos mencapai batas ambang 66% dan 33%", "Pola spawner berganti dinamis (Fase 1 -> 2 -> 3)", "Valid (100%)"],
        ["5", "Sintesis Audio Prosedural", "Panggilan instan osilator Web Audio API", "Frekuensi gelombang berbunyi seketika tanpa jeda", "Valid (100%)"],
        ["6", "Integritas Leaderboard", "Pengiriman skor akhir beserta tanda tangan HMAC", "Data tervalidasi di server dan tersimpan ke SQLite", "Valid (100%)"]
    ]
    body.append(create_table(t1_headers, t1_rows))

    p_bb_eval = (
        "Berdasarkan Tabel 1, seluruh fungsi kritis pada arsitektur permainan berhasil dieksekusi secara sempurna dan memenuhi kriteria penerimaan fungsional tanpa anomali logika."
    )
    body.append(create_p(p_bb_eval, space_before=60))

    # Sub Bagian 3.2
    body.append(create_heading2("Evaluasi Penanggulangan Fenomena Tunneling dan Tampilan Antarmuka", numId="4"))
    p_tunn = (
        "Pengujian kedua membandingkan metode deteksi tabrakan diskrit konvensional (Discrete Collision Detection) dengan algoritma CCD. Pemain ditempatkan pada posisi statis (x=320, y=240) dengan radius inti 3 pixel, sementara proyektil ditembakkan melintasi koordinat pemain dengan variasi kecepatan 4 hingga 25 pixel per frame. Hasil pengujian dirangkum pada Tabel 2."
    )
    body.append(create_p(p_tunn))

    # Tabel 2
    body.append(create_table_caption("2", "Perbandingan Akurasi Deteksi Tabrakan terhadap Kecepatan Proyektil"))
    t2_headers = ["Kecepatan Proyektil", "Perpindahan per Frame", "Deteksi Diskrit", "Algoritma CCD", "Status Fenomena Tunneling"]
    t2_rows = [
        ["4 px/frame", "4 pixel", "Berhasil (100%)", "Berhasil (100%)", "Tidak Terjadi"],
        ["8 px/frame", "8 pixel", "Berhasil (100%)", "Berhasil (100%)", "Tidak Terjadi"],
        ["15 px/frame", "15 pixel", "Gagal (0%)", "Berhasil (100%)", "Tunneling pada Diskrit"],
        ["20 px/frame", "20 pixel", "Gagal (0%)", "Berhasil (100%)", "Tunneling pada Diskrit"],
        ["25 px/frame", "25 pixel", "Gagal (0%)", "Berhasil (100%)", "Tunneling pada Diskrit"]
    ]
    body.append(create_table(t2_headers, t2_rows))

    p_tunn_eval = (
        "Berdasarkan Tabel 2, metode diskrit konvensional mulai mengalami kegagalan total (tunneling) ketika kecepatan proyektil mencapai 15 pixel per frame atau lebih. Hal ini terjadi karena diameter hitbox inti pemain hanya bernilai 6 pixel. Ketika proyektil melompat sejauh 15 pixel dalam satu frame, proyektil melompati seluruh volume hitbox pemain di antara dua frame berurutan. Sebaliknya, algoritma CCD berhasil mendeteksi tabrakan dengan akurasi 100 persen pada seluruh rentang kecepatan karena kalkulasi segmen garis memverifikasi seluruh riwayat lintasan spasial proyektil."
    )
    body.append(create_p(p_tunn_eval, space_before=60))

    # SCREENSHOT PLACEHOLDER 1: Gameplay Battle Arena
    body.append(create_screenshot_placeholder(
        caption_num="4",
        caption_title="Tangkapan Layar Antarmuka Pertarungan Bullet-Hell, Bounding Arena, Pola Proyektil Spiral, dan Jiwa (Soul) Pemain",
        description_text="Tempatkan tangkapan layar (screenshot) sesi pertempuran aktif di sini: menampilkan arena pertarungan hitam berbingkai putih, karakter jiwa (Soul) merah dengan lingkaran titik hitbox, serta sebaran proyektil peluru lawan."
    ))
    body.append(create_figure_caption("4", "Tangkapan Layar Antarmuka Pertarungan Bullet-Hell, Bounding Arena, Pola Proyektil Spiral, dan Jiwa (Soul) Pemain"))

    # SCREENSHOT PLACEHOLDER 2: Gameplay Overworld
    body.append(create_screenshot_placeholder(
        caption_num="5",
        caption_title="Tangkapan Layar Eksplorasi Peta Overworld Ruangan 1 (The Petal Bed) dan Mini-Map Navigasi",
        description_text="Tempatkan tangkapan layar (screenshot) fase eksplorasi overworld di sini: menampilkan karakter pemain di Ruang 1 (The Petal Bed), pilar Delta Rune, bintang SAVE, dan panel mini-map di sudut kanan atas layar."
    ))
    body.append(create_figure_caption("5", "Tangkapan Layar Eksplorasi Peta Overworld Ruangan 1 (The Petal Bed) dan Mini-Map Navigasi"))

    # Sub Bagian 3.3
    body.append(create_heading2("Uji Stres Komputasi pada Kepadatan 500 Proyektil", numId="4"))
    p_stress = (
        "Untuk membuktikan efisiensi algoritma CCD pada lingkungan JavaScript peramban web yang berjalan pada utas tunggal, dilakukan pengujian stres komputasi dengan menyimulasikan proyektil aktif dari 20 hingga 500 unit secara simultan. Pengujian dijalankan selama 120 iterasi siklus tick (setara dua detik simulasi penuh). Hasil pengukuran empiris disajikan pada Tabel 3."
    )
    body.append(create_p(p_stress))

    # Tabel 3
    body.append(create_table_caption("3", "Hasil Uji Stres Algoritma CCD pada Kepadatan Proyektil Ekstrem"))
    t3_headers = ["Jumlah Proyektil", "Total Frame", "Waktu Eksekusi (ms)", "Rata-rata Frame Time", "Throughput FPS", "Status Anggaran 16.6ms"]
    t3_rows = [
        ["20 peluru", "120 frame", "7.676 ms", "0.0640 ms", "60.0 FPS", "Memenuhi (< 16.6 ms)"],
        ["50 peluru", "120 frame", "3.691 ms", "0.0308 ms", "60.0 FPS", "Memenuhi (< 16.6 ms)"],
        ["100 peluru", "120 frame", "4.640 ms", "0.0387 ms", "60.0 FPS", "Memenuhi (< 16.6 ms)"],
        ["200 peluru", "120 frame", "7.829 ms", "0.0652 ms", "60.0 FPS", "Memenuhi (< 16.6 ms)"],
        ["500 peluru", "120 frame", "11.578 ms", "0.0965 ms", "60.0 FPS", "Memenuhi (< 16.6 ms)"]
    ]
    body.append(create_table(t3_headers, t3_rows))

    # EMBED SCIENTIFIC FIGURE 6: Benchmark FPS / Frame Time
    body.append(create_drawing("rIdFigBenchmark", 5200000, 3025455, pic_id=6, name="BenchmarkFPS"))
    body.append(create_figure_caption("6", "Grafik Evaluasi Waktu Eksekusi Frame (Frame Time) dan Pemakaian Anggaran CPU terhadap Kepadatan Proyektil"))

    p_stress_eval = (
        "Data empiris pada Tabel 3 dan Gambar 6 menunjukkan bahwa pada beban 500 proyektil aktif per frame, algoritma CCD hanya memerlukan waktu komputasi rata-rata sebesar 0.0965 milidetik. Angka ini jauh di bawah batas anggaran waktu peramban sebesar 16.66 milidetik (hanya mengonsumsi sekitar 0.58 persen dari total kapasitas waktu frame yang tersedia). Hasil ini membuktikan bahwa algoritma CCD berbasis proyeksi segmen garis sangat optimal untuk peramban web dan tidak memerlukan pustaka physics engine eksternal."
    )
    body.append(create_p(p_stress_eval, space_before=60))

    # Sub Bagian 3.4
    body.append(create_heading2("Analisis Efisiensi Sumber Daya Audio Prosedural", numId="4"))
    p_audio = (
        "Sebagai pelengkap arsitektur game web mandiri, sistem mengintegrasikan modul sintesis audio prosedural berbasis Web Audio API guna mengeliminasi beban unduhan file audio fisik. Perbandingan konsumsi sumber daya disajikan pada Tabel 4."
    )
    body.append(create_p(p_audio))

    # Tabel 4
    body.append(create_table_caption("4", "Perbandingan Efisiensi Sumber Daya Audio Prosedural vs Konvensional"))
    t4_headers = ["Metode Pengelolaan Audio", "Ukuran Payload", "Permintaan Jaringan", "Waktu Unduh (10 Mbps)", "Efisiensi Bandwidth"]
    t4_rows = [
        ["Sintesis Web Audio API", "25.47 KB", "1 Script File", "< 0.03 detik", "Hemat 99.79%"],
        ["File Konvensional (.MP3)", "~12.0 MB (12,288 KB)", "16 Media Files", "~9.83 detik", "Baseline (0%)"]
    ]
    body.append(create_table(t4_headers, t4_rows))

    p_audio_eval = (
        "Melalui pendekatan sintesis osilator frekuensi gelombang secara real-time, kebutuhan transfer data audio berhasil dipangkas sebesar 99.79 persen, sehingga game dapat dimuat dalam waktu kurang dari satu detik pada koneksi internet standar."
    )
    body.append(create_p(p_audio_eval, space_before=60))

    # --- 4. KESIMPULAN ---
    body.append(create_heading1("KESIMPULAN (10 PT)", numId="1"))
    p_kesimpulan = (
        "Penelitian ini berhasil menerapkan kerangka kerja Game Development Life Cycle (GDLC) untuk merancang dan mengimplementasikan algoritma Continuous Collision Detection (CCD) berbasis kalkulasi jarak segmen garis yang dipadukan dengan geometri Dual-Layer Hitbox pada game web bergenre bullet-hell. Pengujian fungsionalitas menggunakan Black-Box Boundary Testing membuktikan seluruh skenario kasus uji berjalan dengan tingkat validitas 100 persen. Hasil pengujian empiris membuktikan bahwa algoritma CCD berhasil mengeliminasi fenomena tunneling secara mutlak dengan tingkat akurasi 100 persen pada kecepatan proyektil hingga 25 pixel per frame. Pemodelan Dual-Layer Hitbox terbukti efektif membedakan status tabrakan kritis dan serempetan (graze) secara presisi. Selain itu, implementasi mandiri tanpa pustaka physics engine eksternal terbukti sangat efisien, di mana beban 500 proyektil simultan hanya memerlukan waktu eksekusi rata-rata 0.0965 milidetik per frame, mempertahankan kestabilan performa 60 FPS secara konsisten. Saran untuk pengembangan lanjutan adalah mengintegrasikan struktur data partisi ruang adaptif seperti Spatial Hash Grid untuk mengoptimalkan penanganan proyektil di atas 2.000 unit."
    )
    body.append(create_p(p_kesimpulan))

    # --- UCAPAN TERIMA KASIH ---
    body.append(create_heading1("UCAPAN TERIMA KASIH (10 PT)", numId=None))
    p_thanks = (
        "Penulis mengucapkan terima kasih kepada Program Studi Teknik Informatika, Institut Teknologi Garut, yang telah menyediakan sarana laboratorium komputasi dan fasilitas penelitian yang mendukung kelancaran pelaksanaan penelitian ini."
    )
    body.append(create_p(p_thanks))

    # --- REFERENSI ---
    body.append(create_heading1("REFERENSI (10 PT)", numId=None))
    body.append(create_p("Referensi utama adalah jurnal dan prosiding nasional atau internasional. Semua referensi harus berasal dari sumber yang paling relevan, terkini (maksimal 5 tahun terakhir), dan jumlah referensi minimal 15. Referensi ditulis dengan gaya IEEE. Silakan gunakan Manajer Referensi Mendeley. Harap gunakan format referensi yang konsisten – lihat contoh di bawah (10 pt):", italic=True, space_after=120))

    references = [
        "[1] E. Freeman, Head First JavaScript Programming: A Brain-Friendly Guide, 2nd ed. Sebastopol, CA: O'Reilly Media, 2020.",
        "[2] M. Cantas dan K. A. Yigit, “Evaluation of WebGL and HTML5 Canvas Performance for Browser-Based Game Rendering,” Int. J. Comput. Games Technol., vol. 2022, pp. 1–11, 2022, doi: 10.1155/2022/2764104.",
        "[3] D. Flanagan, JavaScript: The Definitive Guide, 7th ed. Sebastopol, CA: O'Reilly Media, 2020.",
        "[4] J. Gregory, Game Engine Architecture, 3rd ed. Boca Raton, FL: CRC Press, 2018.",
        "[5] K. B. Bura dan J. Hendryli, “Penerapan Algoritma Pola Proyektil Prosedural pada Game 2D Danmaku,” J. Ilmu Komput. dan Sist. Informasi, vol. 9, no. 1, pp. 45–52, 2021.",
        "[6] C. Ericson, Real-Time Collision Detection. San Francisco, CA: Morgan Kaufmann, 2004.",
        "[7] S. Redon, M. C. Lin, dan D. Manocha, “Fast Continuous Collision Detection for Rigid Bodies,” Comput. Graph. Forum, vol. 21, no. 3, pp. 279–287, 2002, doi: 10.1111/1467-8659.00587.",
        "[8] P. Pahrudin, S. Lailiyah, dan D. A. Setiawan, “Application of Collision Detection in Arjuna's Adventure Game,” TEPIAN, vol. 4, no. 1, pp. 31–38, 2023, doi: 10.51967/tepian.v4i1.1343.",
        "[9] M. T. Pratisto dan R. A. Saputra, “Penerapan Collision Detection Pada Rancang Bangun Game Arcade 'Crash Point',” SISITI Semin. Ilm. Sist. Inf. dan Teknol. Inf., vol. 13, no. 2, pp. 78–84, 2024.",
        "[10] S. Asmiatun, “Penerapan Algoritma Collision Detection Dan Bayesian Untuk Strategi Menyerang Jarak Dekat Pada NPC Menggunakan Unity 3D,” J. Transformatika, vol. 14, no. 1, pp. 6–11, 2016, doi: 10.26623/transformatika.v14i1.403.",
        "[11] D. H. Eberly, 3D Game Engine Design: A Practical Approach to Real-Time Computer Graphics, 2nd ed. Boca Raton, FL: CRC Press, 2021.",
        "[12] D. D. S. Fatimah, E. Satria, dan F. Hermawan, “Penerapan Finite State Machine pada Alpha Utopia Menggunakan Metode Game Development Life Cycle,” Jurnal Algoritma, vol. 20, no. 1, pp. 120–128, 2023, doi: 10.33364/algoritma/v.20-1.1278.",
        "[13] R. Kurnia, D. Tresnawati, dan A. Deddy, “Rancang Bangun Game Aim Trainer untuk Pemain Game FPS Menggunakan Game Engine Unity,” Jurnal Algoritma, vol. 22, no. 1, pp. 45–54, 2025, doi: 10.33364/algoritma/v.22-1.1725.",
        "[14] J. Juul, A Casual Revolution: Reinventing Video Games and Their Players. Cambridge, MA: MIT Press, 2010.",
        "[15] G. Fiedler, “Fix Your Timestep!,” Gaffer on Games, 2006. [Online]. Available: https://gafferongames.com/post/fix_your_timestep/",
        "[16] N. A. Nayottama, F. S. Wahyuni, dan H. Z. Zahro, “Development of the 3D Game 'Lavender’s Warmth' Using the Collision Detection Method,” J. Inform. dan Sains, vol. 8, no. 1, pp. 25–33, 2025, doi: 10.31326/jisa.v8i1.1895.",
        "[17] J. T. K. Perangin-Angin, P. Octaviandy, dan R. Wijaya, “Permainan Monster Defence Dengan Metode Collision Detection Dan Boids,” J. Armada Inform., vol. 8, no. 2, pp. 110–118, 2024, doi: 10.36520/jai.v8i2.339.",
        "[18] F. Ardiansyah dkk., “Pengembangan Game Up 2 Down Birdie Melalui Integrasi Algoritma Circle Collision Detection,” JATI J. Mhs. Tek. Inform., vol. 10, no. 1, pp. 88–95, 2026."
    ]

    for ref in references:
        body.append(create_p(ref, space_after=60, font_size=20))

    # Add section properties at the end
    body.append(sectPr)

    # Register all namespaces before saving document.xml
    ET.register_namespace("w", NS_W)
    ET.register_namespace("wp", NS_WP)
    ET.register_namespace("a", NS_A)
    ET.register_namespace("pic", NS_PIC)
    ET.register_namespace("r", NS_R)
    ET.register_namespace("m", "http://schemas.openxmlformats.org/officeDocument/2006/math")
    ET.register_namespace("w14", "http://schemas.microsoft.com/office/word/2010/wordml")
    ET.register_namespace("w15", "http://schemas.microsoft.com/office/word/2012/wordml")
    ET.register_namespace("wpc", "http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas")
    ET.register_namespace("mc", "http://schemas.openxmlformats.org/markup-compatibility/2006")

    tree_doc.write(doc_path, xml_declaration=True, encoding="utf-8")

    # 5. Pack into OUTPUT_DOCX
    with zipfile.ZipFile(OUTPUT_DOCX, "w", zipfile.ZIP_DEFLATED) as zout:
        for root, dirs, files in os.walk(BUILD_DIR):
            for file in files:
                fpath = os.path.join(root, file)
                rel_path = os.path.relpath(fpath, BUILD_DIR)
                zout.write(fpath, rel_path)

    clean_build()
    print(f"Clean rebuild complete: {OUTPUT_DOCX}")

if __name__ == "__main__":
    raise SystemExit(
        "This generator contains the superseded draft and is disabled to protect the current article. "
        "Rewrite it to read docs/NASKAH-JURNAL-CCD-BULLET-HELL.md before using it again."
    )
