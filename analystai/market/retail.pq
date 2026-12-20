let
    Source = Json.Document(Binary.Buffer(Web.Contents("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/sts_trtu_m", [
        Query=[lang="en",freq="M",indic_bt="VOL_SLS",nace_r2="G47",unit="I21",s_adj="SCA",geo="EU27_2020",sinceTimePeriod="2019-01"],
        Timeout=#duration(0,0,0,45)]))),
    Keys = [freq="M",indic_bt="VOL_SLS",nace_r2="G47",unit="I21",s_adj="SCA",geo="EU27_2020"],
    Valid = List.AllTrue(List.Transform(Record.FieldNames(Keys), (k) =>
        Record.FieldNames(Record.Field(Source[dimension],k)[category][index]) = {Record.Field(Keys,k)})),
    Dates = Source[dimension][time][category][index],
    Start = #date(2019,1,1),
    Stamp = (i) => Date.AddMonths(Start,i),
    At = (i) => Record.FieldOrDefault(Source[value],Text.From(i,"en-US"),null),
    Indices = List.Select({0..(Record.FieldCount(Dates)-1)},each At(_) <> null),
    Count = List.Max(Indices)+1,
    Values = List.Buffer(List.Transform({0..(Count-1)},(i) =>
        if Record.Field(Dates,Date.ToText(Stamp(i),"yyyy-MM","en-US"))=i
        and At(i) is number and At(i)>0 and At(i)<500 then At(i) else error "Invalid or missing index")),
    Y = if Valid and Count>=60 and Count<=600 and Stamp(Count-1)<Date.StartOfMonth(Date.From(DateTimeZone.FixedUtcNow()))
        then Values else error "Unexpected Eurostat monthly series",
    Estimate = (t,k) => List.Average(List.Range(Y,t-k,k)),
    Win = (t) =>
        let
            Windows = {1,3,6,12},
            Scores = List.Transform(Windows,(k) => List.Average(List.Transform({(t-12)..(t-1)},(j) => Number.Abs(Y{j}-Estimate(j,k))))),
            Best = List.Min(Scores)
        in Windows{List.PositionOf(Scores,Best)},
    Rows = List.Transform({(Count-24)..Count},(i) =>
        let
            K = Win(i),
            F = Estimate(i,K),
            A = if i<Count then Y{i} else null,
            B = Y{i-1}
        in {Stamp(i),Count-1-i,A,F,B,K,if A=null then null else Number.Abs(A-F),if A=null then null else Number.Abs(A-B)}),
    Result = #table(type table [MonthStart=date,Age=Int64.Type,Observed=nullable number,Predicted=number,Prior=number,Span=Int64.Type,Deviation=nullable number,ReferenceError=nullable number],Rows)
in
    Result
