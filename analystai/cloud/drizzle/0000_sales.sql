CREATE TABLE weekly_sales (
  sku TEXT NOT NULL,
  week_no INTEGER NOT NULL CHECK (week_no BETWEEN 1 AND 52),
  units INTEGER NOT NULL CHECK (units >= 0),
  pence INTEGER NOT NULL CHECK (pence >= 0),
  PRIMARY KEY (sku, week_no)
);
