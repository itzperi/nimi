import openpyxl
"""Builds the downloadable files from src/data/templates, so they always match the on-page previews."""
import json, pathlib
from docx import Document
from docx.enum.section import WD_ORIENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

root = pathlib.Path(__file__).resolve().parent.parent
load = lambda n: json.loads((root / f"src/data/templates/{n}.json").read_text(encoding="utf8"))
out = root / "public/downloads"
FOOT = "Template by Firebot AI, seo.firebot.co.uk. Not legal or audit advice."
INK, FIRE, WASH, INPUT = "17181B", "FF7A00", "F4F5F7", "FFFBE6"
thin = Border(*[Side(style="thin", color="DCDEE3")] * 4)

def sheet(ws, headers, widths, rows, first):
    for i, (h, w) in enumerate(zip(headers, widths), 1):
        c = ws.cell(first, i, h); c.font = Font(name="Arial", bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor=INK)
        c.alignment = Alignment(wrap_text=True, vertical="center"); ws.column_dimensions[c.column_letter].width = w
    for r, row in enumerate(rows, first + 1):
        for i in range(1, len(headers) + 1):
            c = ws.cell(r, i, row[i - 1] if i <= len(row) else None)
            c.font = Font(name="Arial", size=10); c.alignment = Alignment(wrap_text=True, vertical="top"); c.border = thin
            if i > len(row): c.fill = PatternFill("solid", fgColor=INPUT)
    ws.freeze_panes = ws.cell(first + 1, 1)
    ws.auto_filter.ref = f"A{first}:{ws.cell(first + len(rows), len(headers)).coordinate}"
    ws.page_setup.orientation = "landscape"; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True; ws.print_title_rows = f"{first}:{first}"; ws.oddFooter.left.text = FOOT

def head(ws, title, text):
    ws["A1"] = title; ws["A1"].font = Font(name="Arial", size=16, bold=True, color=INK)
    ws["A2"] = text; ws["A2"].font = Font(name="Arial", size=10, color="5D6068")

def pick(ws, rng, opts):
    dv = DataValidation(type="list", formula1=f'"{opts}"', allow_blank=True); ws.add_data_validation(dv); dv.add(rng)

# 1. Audit checklist
d = load("audit-checklist"); rows = [[g["name"], *r] for g in d["groups"] for r in g["rows"]]
assert len(rows) == 28, len(rows)
wb = Workbook(); ws = wb.active; ws.title = "Checklist"
head(ws, "Firewall audit checklist", "Fill in the yellow columns. Status is a drop-down. The Summary tab counts for you.")
sheet(ws, ["Area", *d["columns"], "Status", "Owner", "Evidence link", "Notes"], [20, 42, 38, 38, 24, 14, 18, 28, 30], rows, 4)
last = 4 + len(rows); pick(ws, f"F5:F{last}", "Pass,Fail,In progress,Not applicable")
for v, col in (("Pass", "DDF3E6"), ("Fail", "F9DAD7")): ws.conditional_formatting.add(f"F5:F{last}", FormulaRule(formula=[f'$F5="{v}"'], fill=PatternFill("solid", bgColor=col)))
s = wb.create_sheet("Summary"); head(s, "Summary", "Counts come from the Checklist tab. Do not type here.")
heads = ["Area", "Checks", "Pass", "Fail", "In progress", "Not applicable", "Not started"]
body = []
for i, g in enumerate(d["groups"], 5):
    body.append([g["name"], f"=COUNTIF(Checklist!$A$5:$A${last},A{i})", *[f'=COUNTIFS(Checklist!$A$5:$A${last},$A{i},Checklist!$F$5:$F${last},"{x}")' for x in heads[2:6]], f"=B{i}-SUM(C{i}:F{i})"])
e = 4 + len(body); body.append(["Total", *[f"=SUM({c}5:{c}{e})" for c in "BCDEFG"]])
sheet(s, heads, [28, 10, 10, 10, 14, 16, 14], body, 4); s.auto_filter.ref = None
for c in s[e + 1]: c.font = Font(name="Arial", size=10, bold=True)
x = wb.create_sheet("Example"); head(x, "Example row", "Fictional data, to show the level of detail that helps an auditor.")
sheet(x, ["Area", *d["columns"], "Status", "Owner", "Evidence link", "Notes"], [20, 42, 38, 38, 24, 14, 18, 28, 30], [[*rows[1], "Fail", "A. Example", "Evidence/2027-01/hit-counts.csv", "14 rules with no hits in 120 days. Counters last reset 2 September. Removal ticket CHG-10490."]], 4); x.auto_filter.ref = None
wb.properties.creator = "Firebot AI"; wb.save(out / "firewall-audit-checklist.xlsx")

# 2. Evidence register
d = load("evidence-pack"); rows = [[g["name"], *r] for g in d["groups"] for r in g["rows"]]
wb = Workbook(); ws = wb.active; ws.title = "Evidence register"
head(ws, "Firewall audit evidence register", "Fill in the yellow columns. Keep the files themselves in one folder per audit period.")
sheet(ws, ["Type", *d["columns"], "Owner", "Location", "Last checked", "Gap or note"], [20, 28, 42, 28, 44, 18, 30, 14, 30], rows, 4)
for r in range(5, 5 + len(rows)): ws.cell(r, 8).number_format = "yyyy-mm-dd"
c = wb.create_sheet("Change log"); head(c, "Change log", "One row per firewall change in the audit period. The first row is a fictional example: delete it.")
sheet(c, ["Ticket", "Firewall", "Rule", "Reason", "Security impact", "Requested by", "Approved by", "Approved at", "Implemented by", "Implemented at", "Tested (link)", "Rollback (link)"], [14, 16, 16, 34, 34, 18, 18, 18, 18, 18, 24, 24],
      [["CHG-10482", "fw-lon-01", "CHG-10482", "Reporting service reads settlement data", "One host to one database port", "A. Example", "B. Sample", "2027-01-13 10:05", "C. Placeholder", "2027-01-14 21:10", "tests/CHG-10482.txt", "backup/2027-01-14-2045.cfg"]] + [[]] * 30, 4)
wb.properties.creator = "Firebot AI"; wb.save(out / "firewall-audit-evidence-pack.xlsx")

# Word files
def shade(cell, color):
    p = cell._tc.get_or_add_tcPr(); s = OxmlElement("w:shd")
    for k, v in (("val", "clear"), ("color", "auto"), ("fill", color)): s.set(qn(f"w:{k}"), v)
    p.append(s)
def doc(title, intro, landscape=False):
    D = Document(); s = D.sections[0]; w, h = Cm(21), Cm(29.7)
    if landscape: s.orientation = WD_ORIENT.LANDSCAPE; w, h = h, w
    s.page_width, s.page_height = w, h; s.left_margin = s.right_margin = s.top_margin = s.bottom_margin = Cm(2)
    st = D.styles["Normal"]; st.font.name = "Arial"; st.font.size = Pt(11); st.element.rPr.rFonts.set(qn("w:eastAsia"), "Arial")
    for n, z in (("Heading 1", 20), ("Heading 2", 13)):
        q = D.styles[n]; q.font.name = "Arial"; q.font.size = Pt(z); q.font.bold = True; q.font.color.rgb = RGBColor.from_string(INK)
        q.element.rPr.rFonts.set(qn("w:ascii"), "Arial"); q.element.rPr.rFonts.set(qn("w:hAnsi"), "Arial")
        for a in ("asciiTheme", "hAnsiTheme"): q.element.rPr.rFonts.attrib.pop(qn(f"w:{a}"), None)
    D.add_heading(title, 1); D.add_paragraph(intro); f = s.footer.paragraphs[0]; f.text = FOOT; f.runs[0].font.size = Pt(8)
    return D
def table(D, heads, rows, widths):
    t = D.add_table(rows=1, cols=len(heads)); t.style = "Table Grid"; t.autofit = False
    for i, h in enumerate(heads): c = t.rows[0].cells[i]; c.text = h; shade(c, WASH); c.paragraphs[0].runs[0].bold = True
    r0 = t.rows[0]._tr.get_or_add_trPr(); el = OxmlElement("w:tblHeader"); el.set(qn("w:val"), "true"); r0.append(el)
    for r in rows:
        row = t.add_row(); cs = OxmlElement("w:cantSplit"); row._tr.get_or_add_trPr().append(cs)
        for i, v in enumerate(r): row.cells[i].text = v
    for row in t.rows:
        for i, w in enumerate(widths):
            row.cells[i].width = Cm(w)
            for p in row.cells[i].paragraphs: p.paragraph_format.space_after = Pt(3); [setattr(u.font, "size", Pt(10)) for u in p.runs]
    return t
d = load("change-request"); D = doc("Firewall change request", "Fill in every field. If a field does not apply, write why. A worked example follows the blank form.")
for g in d["groups"]: D.add_heading(g["name"], 2); table(D, ["Field", "Your answer"], [[r[0], f"[{r[1]}]"] for r in g["rows"]], [5, 12])
D.add_page_break(); D.add_heading("Worked example (fictional data)", 1)
for g in d["groups"]: D.add_heading(g["name"], 2); table(D, ["Field", "Example"], [[r[0], r[2]] for r in g["rows"]], [5, 12])
D.core_properties.author = "Firebot AI"; D.core_properties.comments = ""; D.save(out / "firewall-change-request-template.docx")
d = load("cleanup-playbook"); D = doc("Firewall rule cleanup playbook", "Work through the stages in order for one scope at a time. Disable before you delete, and wait a full business cycle in between.")
for g in d["groups"]: D.add_heading(g["name"], 2); table(D, [*d["columns"], "Date and initials"], [[*r, ""] for r in g["rows"]], [3.6, 6.4, 4.2, 2.8])
D.add_page_break(); D.add_heading("Decision log", 1); D.add_paragraph("One line per rule. The first line is a fictional example.")
table(D, ["Rule", "Tag", "Owner", "Decision and reason", "Disabled", "Deleted"], [["112", "Unused", "A. Example", "Remove: server retired in 2025", "2027-01-20", "2027-04-20"]] + [[""] * 6] * 14, [1.8, 2.4, 3, 5.2, 2.3, 2.3])
D.core_properties.author = "Firebot AI"; D.core_properties.comments = ""; D.save(out / "firewall-rule-cleanup-playbook.docx")

# openpyxl stores no formula results, and Excel's Protected View (used for downloads) does not calculate.
# Store the results for the blank form, so the summary is not empty on first open. Excel recalculates once editing is on.
import re, zipfile
def store_results(path, sheet, values):
    with zipfile.ZipFile(path) as z: parts = {i: z.read(i) for i in z.namelist()}
    x = parts[sheet].decode("utf8")
    for ref, v in values.items():
        x, n = re.subn(rf'(<c r="{ref}"[^>]*><f>[^<]*</f>)(?:<v\s*/>|<v></v>)', lambda m: f"{m[1]}<v>{v}</v>", x)
        assert n == 1, ref
    parts[sheet] = x.encode("utf8")
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        for i, b in parts.items(): z.writestr(i, b)
f = out / "firewall-audit-checklist.xlsx"; wb = openpyxl.load_workbook(f); col = [c.value for c in wb["Checklist"]["A"][4:32]]
vals = {}
for r in range(5, 11):
    n = len(col) if r == 10 else col.count(wb["Summary"][f"A{r}"].value)
    vals.update({f"B{r}": n, f"C{r}": 0, f"D{r}": 0, f"E{r}": 0, f"F{r}": 0, f"G{r}": n})
store_results(f, f"xl/worksheets/sheet{wb.sheetnames.index('Summary') + 1}.xml", vals)
print([p.name for p in out.iterdir()])
