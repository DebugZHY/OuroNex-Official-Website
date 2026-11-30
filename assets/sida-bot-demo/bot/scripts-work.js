/* Conversation scripts for the Bots outside Engineering. Every number comes from the delivered
 * files under ../media/ (see each Bot's manifest in demos/<bot>/manifest.json). */
Object.assign(window.SIDA_SHOWCASE_SCRIPTS, {
  /* Short live-coding demo: the editor beside the reply (live-code.js) types the real fix from the delivered
   * patch, then its terminal runs the recorded checks. */
  'global-bot:software-engineer-1': {
    inputs: ['orderdesk.zip', 'orders-50k.zip'],
    files: ['code-patch', 'code-benchmark'],
    prompt: 'The nightly order export times out at 50,000 rows. I’ve attached the orderdesk source and the failing extract. Find the cause and fix it.',
    thinkMs: 1200,
    segments: [
      { text: 'Profiling the export on the 50,000-row extract.\n\n' },
      { pause: 700, text: '✓ Found it: every row re-reads rules.csv (50,001 opens) and scans all 4,033 customers  \n' },

      { run: 'code-file:0', text: '✓ pricing.py: parse the price rules once  \n' },
      { run: 'code-file:1', text: '✓ customers.py: index customers by id once  \n' },
      { run: 'code-terminal', text: '✓ 19 tests pass and the output is byte for byte the same\n\n' },
      { text: '### Result\n\nThe export now takes **0.13 s instead of 44.55 s, 343× faster**. The patch is ready to apply.\n\n', chunk: 6 },
    ],
  },

  'global-bot:web-developer-26': {
    files: ['web-site', 'web-tests'],
    prompt: 'Our structures lab has an open day on 14 March. Build a one-page site: what visitors will see, the schedule, an interactive beam demo they can play with, and a sign-up form. It must work on phones.',
    thinkMs: 1400,
    segments: [
      { text: 'Building the site as plain HTML, CSS and JavaScript.\n\n' },
      { pause: 500, text: '✓ Wrote the page: hero, four exhibit cards, a schedule of 10 sessions in 3 tracks with filters, and the sign-up form  \n' },
      { pause: 1100, text: '✓ Drew the animated test-rig illustration and the icons as SVG, with no photos and no external files  \n' },
      { pause: 1100, text: '✓ Built the beam demo: drag a 1 to 40 kN load along a 4 m span, pick one of 3 sections, and watch deflection and bending moment update  \n' },
      { pause: 1000, text: '✓ Tested it in Chrome at desktop, tablet and phone sizes: 143 of 143 checks passed, 0 console errors  \n' },
      { pause: 900, text: '✓ Checked the demo against an independent calculation in 27 states: equal to 3 significant figures\n\n' },
      { text: '### Result\n\n**Structures Lab Open Day** is ready. It weighs 89.7 KB, makes no external requests and follows the visitor’s light or dark theme.\n\n| Load at (20 kN, steel I-section) | Page shows | Independent |\n| --- | --- | --- |\n| 1.00 m | 4.81 mm | 4.808 mm |\n| 2.00 m | 6.88 mm | 6.880 mm |\n| 3.20 m | 3.99 mm | 3.986 mm |\n\nOpen the site below and drag the load. I tested Chrome only, so check Safari and Firefox before you publish.\n\n', chunk: 6 },
    ],
  },

  'global-bot:research-scientist-12': {
    inputs: ['Concrete_Data.xls', 'Concrete_Readme.txt'],
    files: ['research-paper', 'research-figures', 'research-code', 'research-tex'],
    prompt: 'Here is the public concrete compressive strength dataset (Concrete_Data.xls, 1,030 mixes). Which mix variables drive strength, how well can we predict it, and does it agree with Abrams’ law? Write it up as a short paper with figures.',
    thinkMs: 1400,
    segments: [
      { text: 'Working on Concrete_Data.xls.\n\n' },
      { pause: 500, text: '✓ Loaded the dataset: 1,030 mixes, 8 mix variables, no missing values; 425 are 28-day tests  \n' },
      { pause: 1000, text: '✓ Fitted Abrams’ law to the 28-day mixes: R² 0.46 with water-to-cement, 0.63 with water-to-binder  \n' },
      { pause: 1200, text: '✓ Compared three models with 10-fold cross-validation; gradient boosting is best at RMSE 4.23 ± 0.58 MPa  \n' },
      { pause: 1000, text: '✓ Checked it on 206 held-out mixes: RMSE 4.63 MPa, R² 0.917  \n' },
      { pause: 1000, text: '✓ Ranked the drivers by permutation importance: age 0.81, cement 0.52, water 0.26  \n' },
      { pause: 1000, text: '✓ Drew 4 figures and typeset a 3-page paper in LaTeX; every number in it is read from the results file  \n' },
      { pause: 900, text: '✓ Checked all 6 references against their DOI or publisher page\n\n' },
      { text: '### Result\n\nStrength is predictable from the mix and its age. Age, cement and water drive it; the aggregates contribute little.\n\n| Model | Cross-validated RMSE | R² |\n| --- | --- | --- |\n| Gradient boosting | 4.23 ± 0.58 MPa | 0.934 |\n| Random forest | 5.01 ± 0.54 MPa | 0.908 |\n| Linear regression | 10.44 ± 0.91 MPa | 0.601 |\n\nAbrams’ law holds in direction, but the water-to-cement ratio alone explains under half of the 28-day variance. Counting slag and fly ash as binder raises that to 0.63. This is a reproducible analysis of a public dataset, not a new finding; the paper says so, and the script reruns to identical numbers.\n\n', chunk: 6 },
    ],
  },

  'global-bot:presentation-designer-12': {
    files: ['slides-deck', 'slides-handout'],
    prompt: 'I teach Structural Mechanics to second-year students on Thursday. Make me a 12-slide lecture on column buckling: the idea, the Euler derivation, effective length, a worked example, and three quiz questions. Add speaker notes.',
    thinkMs: 1400,
    segments: [
      { text: 'Preparing the lecture.\n\n' },
      { pause: 500, text: '✓ Planned 12 slides: the idea, the derivation in 3 steps, effective length, the Euler curve, a worked example, a quiz and a summary  \n' },
      { pause: 1100, text: '✓ Took the UC 203×203×46 section properties from the SCI Blue Book and computed the example: Euler load 2008 kN  \n' },
      { pause: 1100, text: '✓ Drew 8 diagrams and typeset 18 equations  \n' },
      { pause: 1000, text: '✓ Built the deck in PowerPoint format: all text and both tables stay editable, with speaker notes on every slide  \n' },
      { pause: 1000, text: '✓ Rendered every slide in PowerPoint and fixed the layout until nothing overflowed or overlapped\n\n' },
      { text: '### Result\n\nYour lecture is ready: **12 slides with speaker notes, plus a PDF handout**. The quiz answers are in the notes of slide 11.\n\n| Worked example | Pinned at both ends | One end fixed |\n| --- | --- | --- |\n| Effective length | 4.0 m | 2.8 m |\n| Euler load | 2008 kN | 4098 kN |\n| Fails at | 2008 kN | 2084 kN, by yielding |\n\nOne thing to decide before Thursday: the deck uses the ideal effective length factors (0.5, 0.7, 2.0), and design codes recommend slightly larger values. Tell me if you want a slide on that.\n\n', chunk: 6 },
    ],
  },

  'global-bot:office-analyst-42': {
    files: ['office-workbook', 'office-memo'],
    prompt: 'Four quotations came in for the facade steelwork package, all in different formats: two Excel workbooks, a CSV and a Word document, attached with the tender bill of quantities. Compare them like for like, check their arithmetic, flag anything missing, and draft a recommendation memo for the commercial director.',
    thinkMs: 1400,
    segments: [
      { text: 'Working through the four quotations.\n\n' },
      { pause: 500, text: '✓ Read all four files and matched 137 priced lines to the 36 items in the bill of quantities  \n' },
      { pause: 1100, text: '✓ Converted Bidder B’s 17 per-kilogram rates to tonnes and split Bidder C’s 3 lumped lines  \n' },
      { pause: 1100, text: '✓ Recalculated every amount: Bidder D overstates item B2 by HKD 90,000  \n' },
      { pause: 1000, text: '✓ Found 4 bill items left unpriced: two by Bidder C and two by Bidder D  \n' },
      { pause: 1000, text: '✓ Priced those items at the other bidders’ mean and ranked the four like for like  \n' },
      { pause: 1000, text: '✓ Built the workbook with 752 live formulas; Excel’s totals match mine for all four bidders  \n' },
      { pause: 900, text: '✓ Wrote the one-page memo\n\n' },
      { text: '### Result\n\n**Recommend Bidder B at HKD 18,275,163.50.** Bidder C is lowest as submitted, but it leaves out two bill items. Priced in, it is HKD 623,612 (3.4 %) above Bidder B.\n\n| Bidder | As submitted (HKD) | Like for like (HKD) | Rank |\n| --- | --- | --- | --- |\n| A | 18,978,040.00 | 18,978,040.00 | 4 → 3 |\n| **B** | 18,275,163.50 | 18,275,163.50 | 2 → 1 |\n| C | 17,984,842.50 | 18,898,775.83 | 1 → 2 |\n| D | 18,701,695.00 | 19,263,428.33 | 3 → 4 |\n\nThe ranking holds if the unpriced items are taken at the lowest or the highest of the other bids instead of the mean. The workbook lists all 10 exceptions with their money effect.\n\n', chunk: 6 },
    ],
  },
});
