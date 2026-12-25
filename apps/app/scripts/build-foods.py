"""Makes src/lib/foods.json from the UK's food tables (CoFID 2021, Open Government Licence v3.0).

Get the spreadsheet from https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid, then:
    python3 -I scripts/build-foods.py path/to/spreadsheet.xlsx src/lib/foods.json

Values are per 100g (drinks per 100ml where the tables say so). "Tr" is a trace, so 0. "N" means it's in the food but nobody
measured how much, so it's null, never 0.
"""
import json, re, sys, zipfile
from xml.etree import ElementTree as ET

N = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
z = zipfile.ZipFile(sys.argv[1])
shared = ["".join(t.text or "" for t in si.iter(N + "t")) for si in ET.fromstring(z.read("xl/sharedStrings.xml"))]

def sheet(i):
    out = {}
    for r in ET.fromstring(z.read(f"xl/worksheets/sheet{i}.xml")).iter(N + "row"):
        o = {}
        for c in r.iter(N + "c"):
            v = c.find(N + "v")
            if v is not None:
                o[re.match("[A-Z]+", c.get("r"))[0]] = shared[int(v.text)] if c.get("t") == "s" else v.text
        if re.match(r"\d+-\d+", o.get("A", "")): out[o["A"]] = o
    return out

prox, inorg, vit = sheet(4), sheet(5), sheet(6)

def num(v):
    v = (v or "").strip().strip("()")
    if v.lower() == "tr": return 0
    try: return float(v)
    except ValueError: return None

def tidy(v, places):
    if v is None: return None
    v = round(max(v, 0), places)
    return int(v) if v == int(v) else v

# Order matters: src/lib/foods.ts reads them by position.
def values(code):
    p, i, t = prox[code], inorg.get(code, {}), vit.get(code, {})
    fibre = num(p.get("Z"))
    # Older entries only have fibre measured the older way (NSP), which comes out about a quarter lower.
    if fibre is None and num(p.get("Y")) is not None: fibre = num(p.get("Y")) * 1.33
    sodium = num(i.get("H"))
    return [
        tidy(num(p.get("M")), 0), tidy(num(p.get("J")), 1), tidy(num(p.get("L")), 1), tidy(num(p.get("K")), 1),
        tidy(fibre, 1), tidy(num(p.get("Q")), 1), tidy(num(p.get("AB")), 1), tidy(None if sodium is None else sodium * 2.5 / 1000, 2),
        tidy(num(i.get("M")), 2), tidy(num(i.get("J")), 0), tidy(num(i.get("K")), 0), tidy(num(i.get("I")), 0), tidy(num(i.get("O")), 1),
        tidy(num(i.get("S")), 0), tidy(num(i.get("R")), 0),
        tidy(num(t.get("J")), 0), tidy(num(t.get("T")), 1), tidy(num(t.get("X")), 0), tidy(num(t.get("K")), 1), tidy(num(t.get("U")), 0),
    ]

foods = []
for code, p in prox.items():
    v = values(code)
    # No calories, or a second entry for the same food with its bone, skin or core counted in the weight.
    if v[0] is None or "weighed with" in p["B"]: continue
    foods.append([code, " ".join(p["B"].split()), p.get("D", ""), *v])
foods.sort(key=lambda f: f[1].lower())
with open(sys.argv[2], "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in foods) + "\n]\n")
cols = "kcal protein carbs fat fibre sugars saturates salt iron calcium magnesium potassium zinc iodine selenium vitamin_a b12 vitamin_c vitamin_d folate".split()
print(len(prox), "foods,", len(foods), "kept")
print({c: f"{sum(x[3+k] is not None for x in foods)*100//len(foods)}%" for k, c in enumerate(cols)})
