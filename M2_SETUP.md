# M2 — Living Blueprint Interaction Prototype

This is a **visual/interaction prototype**, not a completed financial product. It does not run the M1 classifier, calculate timelines, or send answers anywhere.

## Integrate into your existing project

1. Extract the ZIP file.
2. **Copy only its `web/` folder** into the root of your existing Git repository (alongside `notebooks/`, `data/`, `requirements-ml.txt`, and your existing README). Do not replace your repository's existing files.
3. Open the VS Code terminal **at your project root**.
4. Run:

   ```powershell
   cd web
   npm install
   npm run dev
   ```

5. Open the local URL shown in the terminal (usually `http://localhost:5173`).

   If `npm` is not recognized, install a current LTS version of Node.js and restart VS Code. Check with `node -v` and `npm -v`.

6. When you're ready to check compilation, use:

   ```powershell
   npm run build
   ```

7. Git commit suggestion: `Build M2 living blueprint interaction prototype`.

## What to try

- Complete all seven demonstration questions to assemble each module progressively.
- Switch to **Explore** at any point to preview the fully assembled object.
- On the Explore view, **drag left or right** over the object to rotate it or use the arrow controls below it.
- Select a module inside the object, or use the module strip at the bottom. The detail panel will change.
- Toggle **Light / Dark** in the top right. These are experimental treatments, not a final visual decision.
- Resize your browser to phone width. Check layout and tap targets.

## How it works (the three files to understand first)

- `src/data/modules.ts`: the seven modules, their prototype questions and answers, their detail-panel text, and their 3D positions.
- `src/components/Blueprint.tsx`: the modular sculpture. CSS gives pieces depth; Motion springs control the rotation and assembly reveals.
- `src/App.tsx`: app state (`mode`, `step`, `answers`, `selectedId`, `theme`), progression, and UI.
- `src/styles.css`: theme tokens + styling. Keeping colors here lets us switch directions without rewriting components.

### Note on Motion and the rotation design

This prototype uses **CSS 3D transformations and Motion**, not a heavy WebGL engine. Horizontal drag rotates the assembled object; the arrow buttons provide the same functionality. Module faces are constructed using HTML and CSS, so they are clickable/keyboard accessible. This deliberately validates the interaction before we choose whether we need true 3D in a later iteration.

## Explicitly out of scope until M3/M4

- Final dataset-aligned assessment questions and numeric entry
- User input validation and ML preprocessing
- Model inference and reliability disclosures
- Transparent compounding/wealth-projection formulas
- Personalized results, benchmarks, and actionable insights
- Persistence, account creation, or analytics

The prototype **does not display invented model probabilities or fabricated financial projections**. That is intentional.

## Quick troubleshooting

- `npm` not recognized: install Node.js LTS and reopen terminal.
- Missing modules: ensure terminal location is `web/`, then run `npm install`.
- Blank page: open DevTools (F12), review Console errors, and ensure `npm run dev` is running.
- Object looks small on mobile: M2's primary testing target is desktop; CSS scaling can be adjusted after visual feedback.
- Notebook setup: independent of the web app; continue running Jupyter from your root Python `.venv`.

## Done criteria for M2

- [ ] Loads locally without runtime errors
- [ ] A selected answer reveals a new modular piece when clicking Add this piece
- [ ] Seven pieces complete the blueprint
- [ ] Object rotates and selection updates the right panel
- [ ] Both theme directions work
- [ ] You can explain how state flows from `App` to `Blueprint`

At the end of M2, share a screen recording or screenshots and any errors, and we can choose which aesthetic to advance before wiring assessment logic in M3.
