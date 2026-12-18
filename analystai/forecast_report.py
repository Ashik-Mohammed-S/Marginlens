"""Build a standalone, editable forecast report using the sales report layout helpers."""
import json
import sys
import zipfile
import powerbi as bi
from forecast import inputs, run, ROOT

metrics, detail, plans = run(inputs())
products = {item["sku"]: item["name"] for item in bi.source}
week = metrics["next_monday"]
model = metrics["window"]
plan = {sku: (p, b, target) for sku, p, b, target in plans}
last = max(row[1] for row in detail)
rows = []
for sku, date, actual, forecast, naive in detail:
    p, buffer, target = plan[sku] if date == last else (0, 0, 0)
    fields = [bi.quoted(sku), bi.quoted(products[sku]), f"#date({date.year},{date.month},{date.day})",
              actual, forecast, naive, abs(actual-forecast), p, buffer, target]
    rows.append("{" + ",".join(map(str, fields)) + "}")
cols = [("SKU","string"),("Product","string"),("Monday","dateTime"),("Sold","int64"),
        ("Estimate","double"),("Naive","int64"),("Deviation","double"),
        ("NextUnits","double"),("Reserve","double"),("Level","int64")]
types = {"string":"text","dateTime":"date","int64":"Int64.Type","double":"number"}
spec = ", ".join(f"{c}={types[t]}" for c,t in cols)
sales = bi.table("Retail", cols, [f"#table(type table [{spec}], {{"] +
                 [r + ("," if i < len(rows)-1 else "") for i,r in enumerate(rows)] + ["})"])
stock = bi.table("Period", [("Weeks","int64")],
                 ["#table(type table [Weeks=Int64.Type], List.Transform({0..100}, each {_ * 50}))"])
# Share the existing slicer helper and give the field an explicit stock label.
stock["columns"][0]["name"] = "Stock per SKU"
bi.measures = {
    "Actual":"SUM(Retail[Sold])",
    "Forecast":"SUM(Retail[Estimate])",
    "Last week":"SUM(Retail[Naive])",
    "WAPE":"DIVIDE(SUM(Retail[Deviation]), [Actual])",
    "MAE":"AVERAGE(Retail[Deviation])",
    "Bias":"[Forecast] - [Actual]",
    "Demand":"SUM(Retail[NextUnits])",
    "Buffer":"SUM(Retail[Reserve])",
    "Target":"SUM(Retail[Level])",
    "Order units":"IF(HASONEVALUE(Period[Stock per SKU]), SUMX(VALUES(Retail[SKU]), MAX(0, [Target] - SELECTEDVALUE(Period[Stock per SKU]))))",
}
sales["measures"] = [dict(name=k, expression=v, formatString="0.0%" if k=="WAPE" else "#,0.0;(#,0.0);0" if k in ("Demand","Buffer","Forecast","MAE","Bias") else "#,0")
                     for k,v in bi.measures.items()]
files = bi.files
for key in list(files):
    if key.startswith(bi.base+"pages/"):
        del files[key]
model_path = bi.model+"model.bim"
metadata = json.loads(files[model_path])
metadata["model"]["tables"] = [sales,stock]
bi.write(model_path, metadata)
bi.write(bi.base+"pages/pages.json",dict(**bi.schema("pagesMetadata","1.0.0"),
         pageOrder=["accuracy","orders"],activePageName="accuracy"))
for page, title in [("accuracy","Forecast vs actual"),("orders","Stock scenario")]:
    bi.folder = bi.base+"pages/"+page+"/"
    bi.write(bi.folder+"page.json",dict(**bi.schema("page","2.0.0"),name=page,
             displayName=title,displayOption="FitToPage",height=800,width=1280,
             objects={"background":bi.bg("#EAF2EF")}))
    bi.visual("products","slicer","Product filter",16,16,355,162,Values=["Product"])
    if page == "accuracy":
        for i, measure in enumerate(["Actual","Forecast","WAPE","MAE","Bias"]):
            bi.visual("card"+str(i),"card",measure,383+i*178,16,169,162,Values=[measure])
        status = "Review flagged" if metrics["warnings"] else "Checks passed"
        bi.visual("trend","lineChart",f"{model}-week mean vs actual units  |  All products model check: {status}",
                  16,190,1248,310,Category=["Monday"],Y=["Actual","Forecast","Last week"])
        bi.visual("comparison","tableEx","Eight holdout weeks by product   |   Bias = forecast minus actual",
                  16,512,1248,274,Values=["SKU","Product","Actual","Forecast","Bias","MAE","WAPE"])
    else:
        bi.visual("weeks","slicer","Assumed stock per SKU",383,16,218,162,Values=["Weeks"])
        path = bi.folder+"visuals/weeks/visual.json"
        bi.write(path,json.loads(files[path].decode().replace('"Weeks"', '"Stock per SKU"').replace('Period.Weeks','Period.Stock per SKU')))
        for i, measure in enumerate(["Demand","Target","Order units"]):
            bi.visual("card"+str(i),"card",measure,613+i*220,16,211,162,Values=[measure])
        bi.visual("orders","tableEx",f"Week of {week}   |   Select stock to simulate orders. Review before use.",
                  16,190,1248,596,Values=["SKU","Product","Demand","Buffer","Target","Order units"])
archive = ROOT / "AnalystAI-Forecast.zip"
if "--check" in sys.argv:
    with zipfile.ZipFile(archive) as z:
        assert set(z.namelist()) == set(files)
        for name, data in files.items():
            assert z.read(name) == data, name
else:
    with zipfile.ZipFile(archive, "w") as z:
        for name, data in files.items():
            z.writestr(zipfile.ZipInfo(name), data, compress_type=zipfile.ZIP_DEFLATED)
print(len(files), "forecast project files")
