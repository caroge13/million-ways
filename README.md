# Millionaire Blueprint — M0 starter

This is the **data-audit stage**, not the React frontend or model training yet.

## 1. Add your data

Copy the two CSVs you already downloaded into `data/raw/`:

- `sample_10k_rows(1).csv`
- `Millionaire_Habits_Data_Dictionary(1).csv`

`correlations.csv` is optional. **Do not commit** the full dataset or the sample CSV to Git — `.gitignore` excludes `data/raw/`.

## 2. Open in VS Code

Open this entire folder (`millionaire-blueprint-m0`) using File > Open Folder. Install Microsoft's **Python** and **Jupyter** VS Code extensions if you haven't already.

### Windows / PowerShell

Run in the VS Code terminal from the project root:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-ml.txt
```

If `py` isn't available, use `python` instead. Using the environment's Python directly means you don't have to activate PowerShell scripts.

### macOS / Linux

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-ml.txt
```

## 3. Run the notebook

Open `notebooks/00_data_audit.ipynb`. Choose the Python interpreter from `.venv` as the notebook **kernel** at top right. Select **Run All** or run one cell at a time with `Shift+Enter`.

Expected first data preview: **10,000 rows × 274 columns**; label share about **42.63%**.

If the notebook says it cannot find `data/raw`, ensure you opened the whole project folder and copied the files to `data/raw` rather than putting them beside the notebook.

## 4. What you'll finish with

- Familiarity with DataFrames, CSVs, missingness, grouping, correlations, and visualizations
- A list of 12 candidate questionnaire fields (not final)
- A target-leakage checklist
- `reports/m0_audit_summary.json` containing non-personal aggregate numbers

## Next: M1

Build preprocessing, split into train/test data, evaluate a classifier against a simple baseline, and check calibration. This is an educational experiment based on **synthetic profiles**, not a real wealth forecast.
