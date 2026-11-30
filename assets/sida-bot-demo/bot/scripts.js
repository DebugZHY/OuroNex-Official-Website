/* Conversation scripts for the Bot showcase. Each bot has one request (typed into the real
 * composer) and a reply streamed in segments; `pause` holds before a segment, `gap` paces it. */
window.SIDA_SHOWCASE_WELCOME = 'Hi, I’m SIDA, your AI assistant for engineering and every other kind of work. I plan the job and assign each task to the right specialist. I handle long task chains and complex decisions, and I keep working on your tasks around the clock.';
window.SIDA_SHOWCASE_QUESTION = 'What do you want me to do today?';
window.SIDA_SHOWCASE_TEAM_LABEL = 'Team';
const STRUCTURAL_REVIEW_TITLE = 'Structural design review';

/* Bots in sidebar order. Ids are chosen so the bundle's avatar hash gives each one its own mascot. */
window.SIDA_SHOWCASE_BOTS = [
  { botId: 'global-bot:sida', displayName: 'SIDA', role: 'Leader',
    brief: 'Your main Bot. Plans the work, hands each part to the right specialist and keeps the project moving.',
    demo: { title: STRUCTURAL_REVIEW_TITLE, by: 'SIDA + four specialists', text: 'Open the project group with SIDA and four specialists' } },
  { botId: 'global-bot:structural-designer-0', displayName: 'Alex', role: 'FE Engineer', section: 'Engineering',
    brief: 'Builds and analyses structural models, checks members against the code and optimises the sections. Returns the model and a design report.',
    demo: { title: 'Optimise a steel frame', text: 'Model, analysis, lighter sections and a design report' } },
  { botId: 'global-bot:cad-engineer-7', displayName: 'Kai', role: 'Connection Engineer', section: 'Engineering',
    brief: 'Turns a written brief into 3D models and dimensioned drawings with the text-to-cad plugin. Exports STEP, GLB and PDF.',
    demo: { title: 'Draw a steel connection', text: 'A 3D model and a dimensioned fabrication drawing' } },
  { botId: 'global-bot:code-specialist-30', displayName: 'Mira', role: 'Code Specialist', section: 'Engineering',
    brief: 'Answers design-code questions with the clause, table and page, and links to the official source.',
    demo: { title: 'Check a design code', text: 'Hong Kong curtain-wall rules with the official clauses' } },
  { botId: 'global-bot:office-analyst-42', displayName: 'Tess', role: 'Quantity Surveyor', section: 'Engineering',
    brief: 'Measures steel quantities, checks published rates and prepares project cost estimates.',
    demo: { title: 'Compare four quotations', text: 'A like-for-like workbook and a recommendation memo' } },
  { botId: 'global-bot:software-engineer-1', displayName: 'Ethan', role: 'Software Engineer', section: 'Development',
    brief: 'Works in your repository: profiles, finds the root cause, fixes it and proves the fix with tests and benchmarks.',
    demo: { title: 'Fix bugs in a program', text: 'Watch it write the fix and run the tests' } },
  { botId: 'global-bot:web-developer-26', displayName: 'Jules', role: 'Web Developer', section: 'Development',
    brief: 'Builds complete websites from a plain-language request, with design, interactive features and browser testing included.',
    demo: { title: 'Build an event website', text: 'A one-page site with an interactive demo, tested on phones' } },
  { botId: 'global-bot:research-scientist-12', displayName: 'Noor', role: 'Research Assistant', section: 'Research',
    brief: 'Runs reproducible analyses and writes them up as papers with figures, verified references and released code.',
    demo: { title: 'Analyse data, write the paper', text: 'Models, figures and a typeset paper from a public dataset' } },
  { botId: 'global-bot:presentation-designer-12', displayName: 'Iris', role: 'Presentation Designer', section: 'Office',
    brief: 'Turns a teaching or briefing request into an editable PowerPoint deck with diagrams, worked numbers and speaker notes.',
    demo: { title: 'Prepare a lecture deck', text: '12 editable slides with diagrams, a quiz and speaker notes' } },

];

window.SIDA_SHOWCASE_SCRIPTS = {
  /* The main Bot runs a design chain: each specialist starts from the previous one's output and the joint check
   * sends the beam back once. Every number is taken from the chain's own files (demos/team: frame/design.json,
   * connection/joint.json, qs/estimate.json), which chain_check.py verifies hand-off by hand-off. */
  'global-bot:sida': {
    files: ['team-report', 'team-joint', 'team-estimate', 'team-code'],
    prompt: 'Take our two-storey steel frame from analysis to a priced design: Hong Kong steel code, standard bolted beam-to-column joints and current Hong Kong steel rates. I need the drawings and a budget figure.',
    thinkMs: 1300,
    segments: [
      { text: 'This is a chain of four specialists. Each one starts from the previous one’s output.\n\n' },
      { pause: 300, text: '- [**Code Specialist** *Set the Hong Kong code basis*](#team-code-specialist-30)\n- [**Structural Designer** *Analyse the frame and size the members*](#team-structural-designer-0)\n- [**CAD Engineer** *Design and draw the beam-to-column joint*](#team-cad-engineer-7)\n- [**Office Analyst** *Take off the steel and price it*](#team-office-analyst-42)\n\n', chunk: 200 },
      { pause: 600, run: 'team-work:code-specialist-30|Reading the HK steel code' },
      { pause: 5000, run: 'team-done:code-specialist-30', text: '✓ **Code Specialist**: HK Code of Practice for Structural Use of Steel 2011 with the 2026 amendments. Load factors 1.4G + 1.6Q, S355 strengths by plate thickness, P398 component checks for the extended end plate  \n' },
      { pause: 200, run: 'team-work:structural-designer-0|Running the frame analysis' },
      { pause: 6000, run: 'team-done:structural-designer-0', text: '✓ **Structural Designer**: the model matches the reference deflections to within 0.08 mm at all 90 nodes; λcr 14.9, so the frame is non-sway. Lightest main beam that passes the member checks: UB 610×305×149  \n' },
      { pause: 200, run: 'team-work:cad-engineer-7|Checking the standard joint' },
      { pause: 5500, run: 'team-done:cad-engineer-7', text: '✗ **CAD Engineer**: the standard joint on UB 610×305×149 carries 660 kN·m, but the beam end needs 984 kN·m. Sent back: SCI P398 advises a bigger beam rather than a haunch  \n' },
      { pause: 200, run: 'team-work:structural-designer-0|Re-analysing with heavier beams' },
      { pause: 6000, run: 'team-done:structural-designer-0', text: '✓ **Structural Designer**: re-analysed the frame with heavier beams and the CAD Engineer checked each joint. UB 1016×305×222 passed the member and P398 resistance checks (0.62 and 0.95)  \n' },
      { pause: 200, run: 'team-work:cad-engineer-7|Drawing the joint' },
      { pause: 5500, run: 'team-done:cad-engineer-7', text: '✓ **CAD Engineer**: the trial end plate carries 1213 kN·m against 1155 kN·m. Its 670.3 mm bolt-row gap exceeds the 150 mm limit in HK §9.3.1.2. Revise the layout before fabrication  \n' },
      { pause: 200, run: 'team-work:office-analyst-42|Pricing 238 t of steel' },
      { pause: 5500, run: 'team-done:office-analyst-42', text: '✓ **Office Analyst**: 238.2 t of steel, HK$9.53 M at RLB’s 2Q 2026 rate of HK$40/kg. That is 26.9 t and HK$1.08 M less than the original design\n\n' },
      { pause: 600,
        ask: { id: 'budget', header: 'Your call', question: 'Which figure should go in the budget?', autoMs: 10000,
          options: [
            { label: 'HK$9.53 M', description: 'Market rate · RLB 2Q 2026, HK$40/kg' },
            { label: 'HK$10.29 M', description: 'Government rate for S355 · ArchSD 2026, HK$43.2/kg' },
          ] },
        branches: {
          'HK$9.53 M': [
            { pause: 500, text: '**HK$9.53 M goes in the budget.** It is the current tendered market rate. The workbook also shows the full published range, HK$7.34 M to HK$10.29 M. Painting adds HK$0.21 M to HK$0.67 M depending on exposure, and fire protection is left out until the fire resistance period is set.\n\n', chunk: 5 },
          ],
          'HK$10.29 M': [
            { pause: 500, text: '**HK$10.29 M goes in the budget.** It is the government schedule rate for S355 and the top of the published range. At today’s market rate the same steel costs HK$9.53 M, so this leaves HK$0.76 M of headroom. Painting adds HK$0.21 M to HK$0.67 M, and fire protection is left out until the fire resistance period is set.\n\n', chunk: 5 },
          ],
        } },
      { pause: 400, text: '### What each specialist handed on\n\n| From → to | Hand-off |\n| --- | --- |\n| Code Specialist → Structural Designer | Load factors and S355 strengths |\n| Structural Designer → CAD Engineer | UB 1016×305×222 with its end forces: 1080 kN·m, 442 kN, 157 kN |\n| CAD Engineer → Structural Designer | 10 lighter beams rejected at the joint |\n| Structural Designer → Office Analyst | 1,202 m of members in 6 groups |\n\n', chunk: 8 },
    ],
  },

  'global-bot:structural-designer-0': {
    files: ['steel-model', 'team-report'],
    prompt: 'Here is the design basis for our two-storey steel frame (Steel-frame-design-basis.pdf). Build the model, run the analysis, optimise the member sizes, and send me the model and a design report.',
    thinkMs: 1500,
    segments: [
      { text: 'Working on Steel-frame-design-basis.pdf.\n\n' },
      { pause: 500, text: '✓ Read the design basis: 48 m × 18 m grid, two 6 m storeys, S355, ULS 1.4(self weight + dead) + 1.6 live  \n' },
      { pause: 900, text: '✓ Built the analysis model: 90 nodes, 192 members, 18 pinned bases, 6 section types  \n' },
      { pause: 1300, text: '✓ Ran first-order elastic and elastic critical-load analysis  \n' },
      { pause: 1100, text: 'The reference model reproduces the service-load displacements at all 90 nodes to within 0.081 mm. I then re-analysed the frame for each trial floor beam.\n\n' },
      { text: '### Floor main beams\n\nUB 610×305×149 passed the member checks. Its extended end plate resisted 660 kN·m against a demand of 984 kN·m, so I took the joint forces back into the section selection.\n\n', chunk: 6 },
      { text: '| Selected design | Result |\n| --- | --- |\n| MB1 lateral-torsional buckling utilisation | 0.62 |\n| Imposed-load deflection over 18 m | 6.75 mm (limit 50 mm) |\n| Joint moment resistance / demand | 1,213 / 1,155 kN·m |\n| Frame elastic critical load factor | 14.91 |\n\n', chunk: 8 },
      { text: 'Carry **UB 1016×305×222** into detailing for the 27 MB1 members. Across 162 m of floor main beams, the change from UB 914×419×388 saves **26.9 t**. The trial joint needs a revised bolt layout: its largest pitch is 670.3 mm against the Hong Kong limit of 150 mm.\n\n', chunk: 6 },
    ],
  },

  'global-bot:cad-engineer-7': {
    files: ['cad-drawing', 'cad-step', 'cad-glb'],
    prompt: 'Draw a fabrication drawing for a bolted end-plate connection: 200 × 360 × 20 mm plate, six M20 bolts, welded to a UB 356×171×51 beam stub. Use text-to-cad and give me the 3D model and a dimensioned PDF.',
    thinkMs: 1400,
    segments: [
      { text: 'Using the text-to-cad plugin.\n\n' },
      { pause: 600, text: '✓ Wrote the build123d model: UB 356×171×51 stub, 400 mm long, S355  \n' },
      { pause: 1000, text: '✓ Added the 200 × 360 × 20 mm end plate with six 22 mm holes for M20 bolts: gauge 100, pitch 100, 80 mm edge distance  \n' },
      { pause: 1300, text: '✓ Built the solid and exported STEP and GLB  \n' },
      { pause: 1200, text: '✓ Projected the views and added dimensions, the hole callout and the title block\n\n' },
      { text: '### Result\n\nThe A2 sheet has top, front and end views plus an isometric, third-angle at 1:2.5. The end view shows the 2 × 3 bolt pattern with gauge, pitch and 80 mm edge distances, and the 6× DIA 22 THRU callout.\n\n', chunk: 5 },
    ],
  },

  /* Same question, answer and six sources as SIDA's documentation app, in English.
   * [n](#cite-n) markers and [..](#src-n) chips open the Locator (mock.js) for sources[n-1]; pages and
   * the Cap. 123Q anchor were checked against the official PDFs and e-Legislation. */
  'global-bot:code-specialist-30': {
    "prompt": "How to check the safety of curtain walls in HK?",
    "thinkMs": 1300,
    "segments": [
      {
        "text": "*Primary source* [PNAP APP-37 · Curtain Wall, Window and Window Wall · §23](#src-1)\n\n",
        "chunk": 200
      },
      {
        "pause": 300,
        "text": "The most direct basis is [1](#cite-1) PNAP APP-37 · Curtain Wall, Window and Window Wall, paragraph 23, and [2](#cite-2) PNRC 84 · Curtain Wall, Window and Window Wall, paragraph 16. Both require the curtain wall safety test to be conducted under item 6 of section 17(1) of the BO [1](#cite-1)[2](#cite-2). Testing a representative specimen before construction is covered by [3](#cite-3) CoP SUG 2018 · Code of Practice for Structural Use of Glass 2018, clause 8.3.1 [3](#cite-3). Plan checks are in Appendix B1 of [4](#cite-4) PNAP ADM-19 · Building Approval Process [4](#cite-4), and material requirements are in section 30 of [6](#cite-6) Cap. 123Q (EN) · Building (Construction) Regulation [6](#cite-6).\n\n",
        "chunk": 5
      },
      {
        "text": "- **Design and plan check:** use the Checklist on Fundamental Issues of Superstructure Plans in Appendix B1 to check the structural stability and safety of the curtain wall, cladding or window wall. It covers the structural system; wind modelling and compatibility of the structural layout with the building plans and of the loading with the foundation plans; stability (B(C)R 15, maximum lateral deflection d/H = 1/…, cast-in, drill-in or through-bolt anchorage, the supporting structure of the curtain wall, cladding or window wall, and the robustness of the building); FRR; floor loads; lateral loads (wind to the HK Wind Code 2004, impact to B(C)R 17(3) & (4)); and dynamic loads (B(C)R 17(5)) [4](#cite-4).\n",
        "chunk": 5
      },
      {
        "text": "- **Performance and safety test:** the curtain wall safety test should be done by an independent HOKLAS-accredited laboratory, or one accredited by a body with a mutual recognition agreement or arrangement with HOKLAS, within its scope of accreditation. Reports go on a HOKLAS endorsed certificate or an equivalent certificate or report, with a statement signed by the RSE who prepared the plans confirming that the acceptance criteria for the test are met, and are submitted before applying for an occupation permit or submitting Form BA14 [1](#cite-1)[2](#cite-2). Before construction commences, a representative portion of the proposed curtain wall system is safety tested; the performance test mock-up is at least 2 storeys high or the full height of the curtain wall with operable sash, at least 3 modules wide with turning corner(s), if any, and includes architectural feature(s), if any. The loading sequence and duration of the cyclic test are in Table 8.1 [3](#cite-3). The test is not required for curtain wall repair or replacement works under the fast track processing procedures in PNAP ADM-19 or minor works item 1.61 of the Minor Works Control System [1](#cite-1)[2](#cite-2).\n",
        "chunk": 6
      },
      {
        "text": "- **Material check:** a curtain wall must be built of non-combustible materials only. Where a material may suffer electrolytic or chemical action from contact with other materials, its surface must be satisfactorily treated or separated to prevent corrosion, and materials for anchors and fixings must be suitable and adequately protected against corrosion [6](#cite-6).\n",
        "chunk": 5
      },
      {
        "text": "- **Site inspection:** the sources retrieved for this question set out no specific requirement or procedure for inspecting the curtain wall on site after construction, so the evidence is insufficient [1](#cite-1)[2](#cite-2)[3](#cite-3)[4](#cite-4)[5](#cite-5)[6](#cite-6).\n",
        "chunk": 5
      },
      {
        "text": "- **Existing buildings:** the sources retrieved for this question set out no specific requirement or procedure for checking curtain walls on existing buildings, so the evidence is insufficient [1](#cite-1)[2](#cite-2)[3](#cite-3)[4](#cite-4)[5](#cite-5)[6](#cite-6).\n\n",
        "chunk": 5
      },
      {
        "pause": 300,
        "text": "*6 sources · 5 documents*\n\n- [PNAP APP-37 · §23](#src-1)\n- [PNRC 84 · §16](#src-2)\n- [CoP SUG 2018 · §8.3.1](#src-3)\n- [PNAP ADM-19 · §Appendix B1](#src-4)\n- [PNRC 84 · §21](#src-5)\n- [Cap. 123Q (EN) · §30](#src-6)\n",
        "chunk": 200
      }
    ],
    "sources": [
      {
        "n": 1,
        "code": "PNAP APP-37",
        "title": "Curtain Wall, Window and Window Wall",
        "clause": "23",
        "page": 8,
        "href": "https://www.bd.gov.hk/doc/en/resources/codes-and-references/practice-notes-and-circular-letters/pnap/APP/APP037.pdf#page=8",
        "excerpt": "Safety test for a curtain wall should be conducted as required under item 6 of section 17(1) of the BO. The test should be carried out by an independent laboratory accredited by the Hong Kong Laboratory Accreditation Scheme (HOKLAS) or by other laboratory accreditation bodies which have reached mutual recognition agreements/arrangements with HOKLAS. The test carried out by an accredited laboratory should be within its scope of accreditation. The test reports should be made on a HOKLAS endorsed certificate or equivalent certificate/report and be also appended with a statement signed by the RSE who has prepared the plans to confirm the acceptance criteria appropriate to the test have been complied with. They should be submitted prior to the application of an occupation permit or the submission of Form BA14 as appropriate. However, such safety test is not required for the curtain wall repair or replacement works carried out under the fast track processing procedures as stipulated in the relevant paragraphs of PNAP ADM-19 or minor works item 1.61 of the Minor Works Control System."
      },
      {
        "n": 2,
        "code": "PNRC 84",
        "title": "Curtain Wall, Window and Window Wall",
        "clause": "16",
        "page": 5,
        "href": "https://www.bd.gov.hk/doc/en/resources/codes-and-references/practice-notes-and-circular-letters/pnrc/Pnrc84.pdf#page=5",
        "excerpt": "Safety test for a curtain wall should be conducted as required under item 6 of section 17(1) of the BO. The test should be carried out by an independent laboratory accredited by the Hong Kong Laboratory Accreditation Scheme (HOKLAS) or by other laboratory accreditation bodies which have reached mutual recognition agreements/arrangements with HOKLAS. The test carried out by an accredited laboratory should be within its scope of accreditation. The test reports should be made on a HOKLAS endorsed certificate or equivalent certificate/report and be also appended with a statement signed by the RSE who has prepared the plans to confirm the acceptance criteria appropriate to the test have been complied with. They should be submitted prior to the application of an occupation permit or the submission of Form BA14 as appropriate. However, such safety test is not required for the curtain wall repair or replacement works carried out under the fast track processing procedures as stipulated in the relevant paragraphs of PNAP ADM-19 or minor works item 1.61 of the Minor Works Control System."
      },
      {
        "n": 3,
        "code": "CoP SUG 2018",
        "title": "Code of Practice for Structural Use of Glass 2018",
        "clause": "8.3.1",
        "page": 50,
        "href": "https://www.bd.gov.hk/doc/en/resources/codes-and-references/code-and-design-manuals/SUG2018e.pdf#page=50",
        "excerpt": "Safety test on a representative portion of the proposed curtain wall system should be carried out by an independent HOKLAS accredited laboratory within its scope of accreditation prior to commencement of construction. The performance test mock-up of curtain walls includes: (1) Minimum of 2-storey height or full height of curtain wall with operable sash; (2) Minimum of 3-module width with turning corner(s), if any; and (3) Architectural feature(s), if any. Loading sequence and duration of the operation of cyclic test are presented in Table 8.1."
      },
      {
        "n": 4,
        "code": "PNAP ADM-19",
        "title": "Building Approval Process",
        "clause": "Appendix B1",
        "page": 13,
        "href": "https://www.bd.gov.hk/doc/en/resources/codes-and-references/practice-notes-and-circular-letters/pnap/ADM/ADM019.pdf#page=13",
        "excerpt": "Checklist on Fundamental Issues of Superstructure Plans. Items to be checked: Structural Stability & Safety (1) Structural System: Beam-column/core wall/shear wall; Flat Slab/Prestressed/Precast; Beam-Slab; Curtain Wall/Cladding/Window Wall; Others. (2) Compatibility Check: Wind modelling; Structural layout compatible with building plans; Loading compatible with foundation plans. (3) Stability Check: Comply with B(C)R 15; Max. lateral deflection = (d/H = 1/ ); Anchorage system: cast-in/drill-in/through bolt; Supporting structure for curtain wall/cladding/window wall; Robustness of the building and in particular those adopting precast concrete construction. (4) FRR Requirements. Loading (5) Floor Loads: Comply with B(C)R 17(1) & (2). (6) Lateral Loads: Wind loads comply with HK Wind Code 2004; Impact loads comply with B(C)R 17(3) & (4). (7) Dynamic Loads: Comply with B(C)R 17(5)."
      },
      {
        "n": 5,
        "code": "PNRC 84",
        "title": "Curtain Wall, Window and Window Wall",
        "clause": "21",
        "page": 6,
        "href": "https://www.bd.gov.hk/doc/en/resources/codes-and-references/practice-notes-and-circular-letters/pnrc/Pnrc84.pdf#page=6",
        "excerpt": "A similar practice note has been issued to authorized persons, RSE and registered geotechnical engineers. Appendix A, Standards Commonly Used for the Design & Construction of Curtain Wall, Window and Window Wall Acceptable to the Building Authority: the standards listed in this appendix and PNAP APP-53 are intended to provide reference information only for the purpose of design and construction of curtain wall, window and window wall systems."
      },
      {
        "n": 6,
        "code": "Cap. 123Q (EN)",
        "title": "Building (Construction) Regulation",
        "clause": "30",
        "page": null,
        "statute": true,
        "href": "https://www.elegislation.gov.hk/hk/cap123Q!en?xpid=ID_1595212646066_221",
        "excerpt": "Part 8, Requirements for External Wall, Cladding and Curtain Wall. 30. Curtain wall—materials. (1) A curtain wall of a building must be constructed of non-combustible materials only. (2) If any material used in the construction of a curtain wall of a building may be affected by electrolytic or chemical action due to its contact with other materials, the surface of the material must be satisfactorily treated or separated to prevent corrosion. (3) The materials used for anchors and fixings in a curtain wall system must be suitable and adequately protected against corrosion."
      }
    ]
  },
};
