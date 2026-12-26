# Millionaire Blueprint — v1 Project Foundation

**Status:** Working specification, December 2026  
**Project type:** Public-facing portfolio and learning project  
**Working tagline:** *Build and explore your financial journey.*  
**Target build budget:** ~48 focused hours  
**Primary development environment:** VS Code; limited use of Cursor  
**Primary audience:** Young adults and early-career professionals curious about wealth-building

> **Core promise:** Turn a confusing financial journey into a living, interactive blueprint. Build it by answering a few questions; explore its components; experiment with what could change.

## 1. Product strategy

### The problem

Financial education is full of disconnected advice, opaque numbers, and calculators that require users to know what to look for. A user may understand that saving or investing matters without understanding how financial inputs interact or what changes are meaningful for their circumstances.

### The opportunity

Make the relationships between habits, financial circumstances, and projected outcomes **easy to see, manipulate, and understand**. We are not competing with banks on forecasting sophistication or trying to provide a comprehensive financial planning service.

### Experience principles

1. **Understand by interacting.** The user learns by turning, selecting, and changing parts of the blueprint.
2. **Delight with a purpose.** Motion reflects model assembly, connections, selections, and changes—not decoration for decoration's sake.
3. **Clarity over false precision.** Show assumptions, distinguish data from simulation, and do not imply causality where the evidence does not support it.
4. **A single focused journey.** No account, feed, streaks, or long-term companion system in v1.
5. **Money is a means, not the end.** The adjacent Life Dashboard concept informs tone (wealth can enable autonomy), but is **not** being integrated or rebuilt.

### Positioning

A **living, interactive wealth-building blueprint** that combines an experimental machine-learning lens with a transparent financial trajectory simulator.

### Non-goals

Financial advice; individualized investment recommendations; accurate predictions about whether a real person will become wealthy; a comprehensive personal-finance dashboard; bank integrations; user accounts or persistent tracking.

## 2. Product loop and user journey

**Landing → Build → Reveal → Explore → Experiment → Leave with a takeaway**

| Stage | User experience | Required v1 behaviour |
|---|---|---|
| **0. Landing** | Sees an intriguing incomplete blueprint and a concise invitation to build theirs. | Clear start action and one-line explanation of the synthetic-data experiment. |
| **1. Build (assessment)** | Answers ~10–13 short prompts; each completed category places or activates a module. | Saved in session state, progress visible, editable previous answers, no dead-end states. |
| **2. Reveal** | Last module snaps into place; the completed shape rotates into a hero position. | Short, skippable assembly transition; outputs appear in a sensible order. |
| **3. Explore** | Drags to rotate between a few stable views; clicks a part to inspect its meaning and metrics. | Selected component highlights; explanation panel changes; all modules accessible without rotating. |
| **4. Experiment** | Changes savings, monthly investing, return assumptions, or other supported inputs. | Changes update *only* the corresponding model or projection; show baseline vs. scenario. |
| **5. Takeaway** | Sees one or two potential opportunities, limitations, and an invitation to consider what wealth enables. | Results remain explorable; user can restart or adjust inputs. |

**Priority rule:** If effort becomes constrained, preserve **Explore + Experiment** before embellishing the assessment animation.

## 3. The living blueprint system

### Visual metaphor

An **abstract, interlocking modular sculpture**, loosely inspired by Japanese puzzle cubes. It does **not** need to resemble a building, piggy bank, or machine. Distinct components collectively form an intriguing whole.

- The object starts incomplete and **assembles progressively** during the assessment.
- Each major module has a recognizable position, silhouette, and accent treatment.
- Hover/focus subtly separates or illuminates a module; click selects it.
- In results mode, users can drag horizontally to cycle through **four controlled views** (MVP), or use accessible arrow/button navigation. True unrestricted 3D rotation is a later upgrade unless a short technical prototype proves unusually straightforward.
- A selected module is also selectable from a labeled navigation list. Its explanation appears in a panel beside the sculpture.
- Changes to inputs can change a module's glow, pulse, or internal line density, but **must not imply an empirically validated score** unless one exists.

### Seven initial modules

| Module | User-facing meaning | Candidate dataset fields | Interaction in results |
|---|---|---|---|
| **Income Engine** | Earnings and financial inflows | `total_annual_income`, `employment_status` | Inspect current baseline and explore income assumptions. |
| **Savings Core** | Amount and consistency of saving | `savings_rate`, `automatic_savings`, `budgeting_frequency` | Adjust saving contributions/rate. |
| **Investment Growth** | Investing frequency and potential compounding | `investment_frequency`, `monthly_investment_amount`, `invests_regularly` | Adjust contributions and projected returns. |
| **Debt Load** | Financial obligations and repayment habits | `credit_card_payment_behavior`, `high_interest_debt`, `debt_to_income_ratio` | Show friction and context; no invented debt-risk score. |
| **Stability Base** | Ability to withstand interruptions | `emergency_fund_months` | Inspect buffer and resilience. |
| **Habit System** | Repeatable financial practices | `budgeting_frequency`, `financial_goal_setting`, `goal_tracking_frequency` | Explore habits and experimental model associations. |
| **Time Horizon** | Time available to accumulate wealth | `age`, `investment_horizon_years` | Explore projection horizon, distinct from age. |

**Important:** Modules are conceptual groupings for comprehension, not seven equally weighted causal ingredients. One variable may inform more than one interpretation. We will simplify or regroup them if EDA indicates a better structure.

## 4. Assessment: proposed input plan

These are **candidate questions**. Exact labels, permitted options, and any transformations will be finalized after the first notebook audit. Do not train on inputs we cannot reasonably ask users to provide.

| # | User prompt (working copy) | Candidate dataset mapping | Module |
|---|---|---|---|
| 1 | Which age range are you in? | `age` (use a representative value only if clearly disclosed; exact age is preferable for modeling) | Time Horizon |
| 2 | What best describes your current work situation? | `employment_status` | Income Engine |
| 3 | Approximately how much do you earn in a year? | `total_annual_income` | Income Engine |
| 4 | Roughly what share of your income do you save? | `savings_rate` | Savings Core |
| 5 | Do you automate part of your savings? | `automatic_savings` | Savings Core |
| 6 | How often do you invest? | `investment_frequency` | Investment Growth |
| 7 | How much do you typically invest per month? | `monthly_investment_amount` | Investment Growth |
| 8 | How do you typically pay your credit card? | `credit_card_payment_behavior` (+ N/A handling) | Debt Load |
| 9 | Roughly how much high-interest debt do you carry? | `high_interest_debt` (optional; use buckets or skip) | Debt Load |
| 10 | How many months of essential costs could your emergency fund cover? | `emergency_fund_months` | Stability Base |
| 11 | How often do you review or follow a budget? | `budgeting_frequency` | Habit System |
| 12 | Do you set specific financial goals? | `financial_goal_setting` | Habit System |

**Separate optional projection inputs (not necessarily ML features):** starting invested balance / current investable assets, expected monthly contributions, assumed annual return, and target amount (initially **$1 million USD**). Pre-populate from answers when appropriate, but make defaults visible and editable. Projection calculations should not depend on users disclosing precise net worth. If the user skips dollar inputs, offer an illustrative scenario rather than claiming it is personalized.

**Privacy:** No authentication or database; avoid analytics collection of financial answers. Prefer on-device calculations if feasible. Explicitly state whether any inputs are sent to a backend.

## 5. Results and insight architecture

Results contain **two different, visibly separated lenses**:

### Lens A — Synthetic dataset pattern analysis

**Question:** “How does my input profile compare with patterns learned from this simulated dataset?”

- Train a binary classifier to identify **current** `millionaire_status` in the synthetic dataset, using only features available through the assessment.
- Report an **experimental model pattern score or classification output** with an explanation, not “your actual probability of becoming a millionaire.” A numerical probability may be displayed only if calibration is tested and its meaning is stated as *within the synthetic data*.
- Show 2–3 explanatory factors. Use global feature importance plus carefully controlled, user-specific input perturbations; **never label correlations or score changes as proven causal effects**.
- Keep limitations accessible from the result itself, not buried in legal fine print.

### Lens B — Financial path simulator

**Question:** “Under the assumptions I control, what path to $1M might my savings/investments trace?”

- Use a transparent month-by-month compound-growth projection with starting balance, monthly contributions, assumed annual growth, and time.
- Show the first modeled year reaching $1M, **or** “not reached within the simulated horizon.”
- Show an interactive timeline and **baseline vs. what-if** comparison.
- State whether values are nominal and whether inflation, taxes, fees, debt interest, and market volatility are excluded. MVP uses **fixed nominal returns**, not guaranteed outcomes.
- Avoid prescriptive investing advice; describe arithmetic trade-offs and uncertainties.

### Real-world evidence: small but deliberate

- Include **1–3 clearly attributed contextual benchmarks or educational observations** from real data, rather than building an entire third dashboard.
- Candidate sources: the U.S. Federal Reserve **2025 Survey of Consumer Finances** and Statistics Canada's **Survey of Financial Security (through 2023)**.
- Do not blend real-survey rows into synthetic training data without a separate research plan. Do not compare individual synthetic profiles directly against household/family-level survey figures without disclosing the different units and populations.

### Results hierarchy

1. The assembled, explorable blueprint (primary visual).
2. A clearly labeled **financial projection** (practical outcome) and **synthetic-data model lens** (experimental outcome).
3. Selected module details: metrics, what it represents, model evidence/assumptions, one possible lever.
4. What-if controls and baseline comparison.
5. One concise takeaway, data sources, methods, and limitations.

## 6. Machine-learning methodology and guardrails

**Data:** Kaggle Millionaire Habits Dataset, 100,000 synthetic rows / 274 columns in downloaded file. Use the 10,000-row sample first. The dataset is *not* a survey of real people.

**Initial ML task:** Classify **existing** synthetic millionaire status, not eventual wealth or time-to-millionaire status.

**No-leakage rule:** Explicitly exclude `net_worth`, `millionaire_status` from predictors, wealth bracket/categories, direct wealth derivatives, near-target labels, and any post-outcome features that effectively reveal the answer. Inspect derived variables before including them. Start with a deliberately small, user-answerable feature list.

**Development sequence:**

1. Audit the dictionary, observed distributions, class balance, missingness, and candidate feature relationships.
2. Build a preprocessing pipeline handling categorical encoding, missing values, and unit conversion.
3. Make a simple logistic-regression baseline; optionally compare a tree-based classifier.
4. Hold out a test split; compare against a majority-class baseline. Track ROC-AUC, precision/recall, confusion matrix, Brier score, and reliability/calibration plots.
5. Assess robustness to unrealistic or out-of-range questionnaire entries. Explain sample bias, synthetic assumptions, and distribution shift.
6. Examine permutation importance and limited scenario perturbations. Do not assume a model's top features are causal drivers.
7. Save pipeline, feature order/schema, encodings, training metadata, and evaluation metrics in versioned artifacts.

**Model release gate:** If the model is unstable, poorly calibrated, or mostly captures generator artifacts, ship a **clearly educational pattern explorer** instead of a prominent percentage. We will not invent predictive validity.

## 7. Visual direction and interaction principles

### Direction candidates (not decided)

- **Dark living schematic:** Near-black background, fine wireframes, dots, grids, restrained highlights and particle movement; feels like a living technical blueprint.
- **Light soft modular:** Warm near-white background, rounded pastel pieces, gentle shadows and floating layers; feels tactile and friendly.

Both use the **same information hierarchy, component semantics, and user flow**. Choose one after a small technical/visual prototype; do not build two polished implementations for v1.

### Motion design

- **Assembly:** A completed question pulls the relevant module from a ghosted outline into position with a spring snap.
- **Reveal:** Final module locks; the blueprint settles into its resting pose; results enter sequentially. Keep it short and skippable.
- **Explore:** Hover/focus adds glow/lift; click highlights module and updates side panel. Selected state remains obvious without motion.
- **Rotate:** Horizontal drag snaps between controlled viewpoints; arrow buttons and module list provide alternatives.
- **Experiment:** Updated inputs animate the affected module and corresponding graph; display numeric changes immediately and do not use an elaborate delay for every slider adjustment.
- **Accessibility:** Keyboard support, semantic controls, focus indicators, readable contrast, touch targets, and `prefers-reduced-motion` mode. A static or reduced-motion blueprint must remain fully usable.

**Implementation reminder:** Use current **Motion for React** (`motion` package, imports from `motion/react`) for interface/assembly choreography. For the central object, begin with SVG/CSS layers and perspective; evaluate a short true-3D proof of concept only if needed. Motion alone does not create a free-rotating 3D model.

## 8. Technical architecture (provisional)

| Layer | Proposal | Notes |
|---|---|---|
| Frontend | React + TypeScript + Vite | One-page flow with explicit app states. |
| Styles | Tailwind CSS + design tokens | Shared styling across the two considered aesthetics. |
| Animation | Motion for React | Build/reveal/selection/transitions. |
| Blueprint renderer | SVG/CSS layers, four preset viewpoints | Revisit Three.js / React Three Fiber only if MVP prototype demands it. |
| Data work | Python, Jupyter notebooks in VS Code, pandas | Educational, reproducible EDA and model training. |
| ML | scikit-learn | Logistic regression baseline; optional tree model. |
| Projection | TypeScript utility, browser-side | Fully transparent arithmetic; unit-tested. |
| Inference | Decide after training: exported browser-friendly model **or** FastAPI endpoint | Avoid maintaining a Python server unless the chosen model needs one. |
| Database/accounts | None | No storage or login requirements. |
| Deployment | Static frontend first; server hosting only if inference demands it | Avoid unnecessary infrastructure. |

**Potential repository layout**

```text
millionaire-blueprint/
├── notebooks/
│   ├── 00_data_audit.ipynb
│   └── 01_model_training.ipynb
├── ml/
│   ├── feature_schema.json
│   └── metrics.json
├── src/
│   ├── components/
│   │   ├── BlueprintScene.tsx
│   │   ├── AssessmentCard.tsx
│   │   ├── ModuleDetail.tsx
│   │   ├── ResultsSummary.tsx
│   │   └── ScenarioControls.tsx
│   ├── data/questions.ts
│   ├── lib/projection.ts
│   ├── lib/modelAdapter.ts
│   └── types/
├── public/
├── README.md
└── package.json
```

Large raw datasets stay **out of the Git repository**; keep reproducible download instructions and any legitimately redistributable small samples separate from trained artifacts. Never commit personal financial inputs.

## 9. MVP requirements vs. later releases

### Must ship

- Landing, 10–13-step assessment, back/edit controls, progressive module assembly.
- One completed rotatable (or four-view) interactive blueprint with **seven selectable modules**.
- Two distinctly labeled outputs: experimental synthetic ML analysis and practical $1M projection.
- A per-module explanation panel with contextualized input(s) and at least one transparent insight.
- Baseline vs. scenario experiment using at least **three meaningful controls**.
- Clear data/assumptions/limitations, mobile layout, reduced-motion mode.
- Working deployed link plus a concise project README documenting approach and trade-offs.

### Explicitly out of scope

Accounts, storage, fintech integrations, AI chatbot, personalized investment advice, 3D physics, arbitrary shape customization, daily habit logging, multi-currency FX engine, full real-data fusion, rebuilding the Life Dashboard.

### Future possibilities

Custom blueprint silhouettes, continuous 3D rotation, additional goals beyond $1M, shareable snapshots, region-specific real benchmarks, evidence-linked educational snippets, more sophisticated uncertainty simulation, optional reflection about financial freedom and the goals it enables.

## 10. 48-hour milestone plan and exit criteria

| Milestone | Budget | Deliverable / exit criterion |
|---|---:|---|
| **M0 — Data audit** | 5h | Notebook explains actual schema, class balance, leakage risks, and final candidate questions/features. |
| **M1 — ML baseline** | 8h | Reproducible baseline, held-out evaluation, source-aware model limitations; decide what can be displayed. |
| **M2 — Product skeleton + design prototype** | 6h | Routes/app states, question data, one assembled object prototype, one style chosen. |
| **M3 — Assessment + assembly** | 9h | End-to-end answers, navigation, module appearance, controlled view rotation. |
| **M4 — Results + experiment** | 11h | Model integration, transparent projection, selected-module panel, scenario comparisons. |
| **M5 — Polish + QA + ship** | 9h | Responsive, accessible, tested projection formulas, readme, deployment, final UX audit. |
| **Total** | **48h** | **Usable public v1.** |

**Scope rescue rule:** If behind schedule, cut animated ornamentation and seven-way depth of explanation before cutting model transparency, projection correctness, functional interaction, or clarity.

## 11. Testable acceptance criteria

- [ ] Every questionnaire answer maps to a supported and documented feature, or is explicitly a projection-only input.
- [ ] A user can finish the assessment without creating an account or submitting personal contact details.
- [ ] The blueprint visibly grows during the assessment; all seven modules can be selected from the completed screen.
- [ ] Rotation or view-switching works with mouse, touch, and buttons/keyboard.
- [ ] Selecting Savings Core reliably shows the correct inputs and explanation; the same holds for other modules.
- [ ] Model language does not represent synthetic classification as a real-world future probability.
- [ ] Changing a financial projection assumption updates the projection without silently rewriting unrelated ML results.
- [ ] Users can compare original vs. changed values and reset their changes.
- [ ] Simulation handles zero contributions, negative or small starting balances if allowed, no threshold crossing, unrealistic input values, and maximum time horizon gracefully.
- [ ] A user can find the methodology, assumptions, source links, and privacy statement within the experience.
- [ ] Mobile layout and reduced-motion mode remain usable.
- [ ] The deployed app works independently of Jupyter and the local dataset CSVs.

## 12. Decisions deliberately left open

1. **Visual skin:** dark schematic vs. pastel modular. Both have reference mockups; select after implementation spike.
2. **Final module geometry:** an abstract puzzle-like construction is fixed, but exact geometry and number of pieces per module can change.
3. **ML display:** calibrated synthetic model output vs. qualitative experimental classification, depending on evaluation.
4. **Projection input friction:** decide whether to include precise amounts in initial assessment or ask them only in Experiment mode.
5. **Inference method:** browser-side exported model vs. Python inference endpoint, based on trained model complexity.
6. **Product name:** “Millionaire Blueprint” is the working name, not yet trademark-cleared branding.

## 13. Source and technical references

- Dataset: https://www.kaggle.com/datasets/datascikhan/millionaire-habits-dataset (synthetic; user-supplied CSV, data dictionary, README, and validation report).
- U.S. Federal Reserve, **2025 Survey of Consumer Finances:** https://www.federalreserve.gov/econres/scfindex.htm
- Statistics Canada, **Survey of Financial Security public-use microdata:** https://www150.statcan.gc.ca/n1/en/catalogue/13M0006X
- **Motion for React** documentation: https://motion.dev/docs/react

---

**Next implementation step:** M0 — set up VS Code's Jupyter environment, inspect the 10k sample and dictionary, enumerate leak-prone columns, check distributions, and finalize the question-to-feature map. No frontend code is required until that audit produces a reliable model input contract.
