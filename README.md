# Million Ways

**Build, explore, and experiment with your financial journey.**

What if understanding how wealth is built felt less like reading a spreadsheet and more like putting a puzzle together?

*Million Ways* is an interactive web-app project that turns financial habits and circumstances into a **living, modular blueprint**. The idea is simple: answer a few questions, watch your blueprint assemble, then explore its pieces and experiment with different financial scenarios.

> **Status:** In development. Data exploration and initial machine-learning experiments are complete; the interactive website is next.

## The idea

Financial advice is everywhere, but it's not always clear how different decisions fit together. This project aims to make wealth-building concepts **more accessible, visual, and understandable**—not to replace a bank, financial planner, or investing platform.

The planned experience has four parts:

1. **Build** — Answer a short assessment as an abstract, puzzle-like object assembles piece by piece.
2. **Explore** — Rotate the completed blueprint and select components such as income, savings, investing, debt, and financial stability.
3. **Understand** — See what an experimental ML model identifies in its dataset, with clear explanations of its limitations.
4. **Experiment** — Adjust inputs and compare financial projections using explicit assumptions.

The visual concept is inspired by interlocking geometric puzzles: each module contributes to a whole that can change over time.

## What's built so far

- **M0 · Data exploration:** Audited the data, reviewed distributions and missing values, and identified possible target leakage.
- **M1 · Model training:** Compared a baseline, logistic regression, and random forests using 4-input and 12-input feature sets. Evaluated on separate training, validation, and test partitions.
- **Next:** Prototype the interactive blueprint, design the assessment flow, and build a transparent path-to-$1M calculator.

### Initial ML results

Training currently uses a **10,000-row sample** of the [Millionaire Habits Dataset on Kaggle](https://www.kaggle.com/datasets/datascikhan/millionaire-habits-dataset). The downloaded dataset contains **synthetic profiles**, not survey data from real people. Its classification label describes **current** synthetic net worth of at least US$1 million—not whether a person will become a millionaire.

| Model | Validation ROC AUC | Validation Brier score ↓ |
|---|---:|---:|
| Dummy baseline | 0.500 | 0.245 |
| Logistic regression · 4 inputs | 0.873 | 0.143 |
| Logistic regression · 12 inputs | 0.870 | 0.145 |
| Random forest · 4 inputs | **0.881** | **0.138** |
| Random forest · 12 inputs | 0.878 | 0.146 |

The four-input random forest was selected using validation Brier score. On the held-out test set it achieved **78.7% accuracy, 0.874 ROC AUC, and 0.143 Brier score**.

Its inputs are **age, annual income, savings rate, and monthly investment amount**. Adding eight more assessment variables did not improve performance in this initial experiment—an encouraging reason to keep the eventual user experience focused.

**Important:** These metrics describe performance *within synthetic data generated under particular assumptions*. They are **not evidence that the app can predict an actual person's chance of becoming wealthy**. Model associations are not proof that changing a habit causes a financial outcome. The current test set also has relatively few profiles under 35, so we will be particularly cautious about claims for young professionals.

The eventual financial projection will be a **separate, transparent calculation**, not an output disguised as an ML prediction.

## Tech stack

**In use:** Python · pandas · NumPy · scikit-learn · matplotlib · Jupyter notebooks (in VS Code)

**Planned web app:** React · TypeScript · Vite · Tailwind CSS · Motion for React

## Run the notebooks locally

1. Download `sample_10k_rows.csv` and `Millionaire_Habits_Data_Dictionary.csv` from the [Kaggle dataset](https://www.kaggle.com/datasets/datascikhan/millionaire-habits-dataset).
2. Place the files in `data/raw/`. This directory is excluded from Git.
3. Create a Python environment and install dependencies.

**Windows / PowerShell**, from the repository root:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-ml.txt jinja2
```

**macOS / Linux:**

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-ml.txt jinja2
```

4. In VS Code, open `notebooks/00_data_audit.ipynb` and then `notebooks/01_model_training.ipynb`. Select the `.venv` kernel and run the cells from top to bottom.

The notebooks write aggregate results to `reports/`. Raw datasets and local virtual environments are not committed.

## Roadmap

- [x] **M0:** Explore and audit the dataset
- [x] **M1:** Train, compare, and evaluate baseline models
- [ ] **M2:** Prototype the app and living blueprint
- [ ] **M3:** Build the assessment and animated assembly
- [ ] **M4:** Integrate results, module exploration, and what-if projections
- [ ] **M5:** Polish, test, and deploy

## Data & limitations

The [Millionaire Habits Dataset](https://www.kaggle.com/datasets/datascikhan/millionaire-habits-dataset) is synthetic and published under **CC0**. This project uses it to learn and demonstrate machine-learning methods, **not** to make validated financial forecasts.

Real-world financial survey data may provide additional context in a future iteration; it has not yet been integrated.

*An educational side project exploring ML, interaction design, and financial literacy—not personalized financial advice.*