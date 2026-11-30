# Hong Kong steel code digest for the steel-frame chain

Code: Buildings Department, *Code of Practice for the Structural Use of Steel 2011 (2023 Edition)*, with the
amendments of PNAP APP-168 (April 2026). Sources: https://www.bd.gov.hk/doc/en/resources/codes-and-references/code-and-design-manuals/SUOS2011.pdf
and http://www.bd.gov.hk/doc/en/resources/codes-and-references/practice-notes-and-circular-letters/pnap/APP/APP168.pdf .
"PDF p" is the page of SUOS2011.pdf; the printed page number is PDF p − 19.

## Where the Code stops and which reference it names

| Topic | Clause | PDF p | What it says |
| --- | --- | --- | --- |
| Connection design, general | 9.1 | 193 | "Connections should be designed on the basis of direct load paths … Clauses 6.11.1, 6.11.2 and 6.11.3 describe these assumptions for pinned, rigid and semi-rigid connections respectively." |
| Connection classes | 6.11.1–6.11.3 | 83 | Rigid: "designed and detailed such that its deformation will not adversely affect the force and moment distribution … able to transmit forces and moments calculated in design." Pinned: "avoid development of significant moment … allowing for sufficient rotations." |
| Section 9 scope | 9.2–9.5 (contents, PDF p8) | 8 | Welds, bolts (spacing, holes, shear, bearing, tension, prying, combined), pins, base plates. **There is no design method for bolted end-plate moment connections in the Code.** |
| Moment connections reference | Annex A2.2 | 405 | Informative reference, Joint SCI & BCSA publications: "Joints in steel construction: 1995 – Moment connections" (SCI P207). |
| Simple connections reference | Annex A2.2 | 406 | "Joints in steel construction: 2002 – Simple connections (2nd edition)" (SCI P212). |
| Eurocode joints | Annex A1.3 (PDF 395) and A2.3 (PDF 407) | 395, 407 | "BS EN 1993-1-8: 2005 Eurocode 3: Design of steel structures. Part 1-8: Design of joints". |
| April 2026 amendments touching Section 9 | APP-168 items (e), (f) | APP168 | Eq. 9.9 (lap-joint weld length factor) typo corrected; Eq. 9.10 restated as a_e = K_e a_n ≤ a_g. Neither affects an end-plate or fin-plate design. |

Consequence for the chain: member and frame checks, bolt and weld strengths follow the Code. The beam-to-column
moment connection follows the method of the referenced green book. P207 (BS 5950 basis) is not freely available;
its official successor SCI P398 *Joints in Steel Construction: Moment-Resisting Joints to Eurocode 3* (2013) states
"This publication is the successor to Joints in steel construction – Moment connections (P207/95)" and implements
BS EN 1993-1-8, which Annex A2.3 also lists (P398 PDF p5). P398: https://steelconstruction.info/upload/Wiki-Files/5/5d/SCI_P398.pdf ; P212: https://steelconstruction.info/upload/Wiki-Files/2/29/SCI_P212.pdf .

## Material, loads, frame

| Topic | Clause / Table | PDF p | Value |
| --- | --- | --- | --- |
| py of S355 | Table 3.2 | 52 | t ≤ 16: 355; ≤ 40: 345; ≤ 63: 335; ≤ 80: 325; ≤ 100: 315; ≤ 150: 295 N/mm². "the thickness of the thickest element of the cross section should be used" |
| Bolt strengths include material factors | 4.2.2 | 64 | "Design strengths for bolts, which implicitly include partial materials factors … are given in clause 9.3." |
| ULS combination 1 | 4.3.1, Table 4.2 | 64 | Dead 1.4 (adverse) / 1.0 (beneficial); imposed 1.6 |
| λcr definition | 6.3.2.1 | 74 | "ratio by which the factored loads would have to be increased to cause elastic instability"; eigenvalue analysis allowed |
| Non-sway frame | 6.3.3, Eq. 6.2 | 75 | λcr ≥ 10: non-sway, P-Δ may be ignored |
| Sway frame | 6.3.4, Eq. 6.4 | 75 | 5 ≤ λcr < 10 |
| Sway ultra-sensitive | 6.3.5, Eq. 6.6 | 75 | λcr < 5: second-order or advanced analysis only |
| Deflection, beams, imposed load | 5.2, Table 5.1(c) | 67 | brittle finish span/360; other beams span/200; cantilever length/180 |
| Inter-storey drift | Table 5.1(d) | 67 | storey height/400 |

## Members

| Topic | Clause / Eq. | PDF p | Rule |
| --- | --- | --- | --- |
| Restrained beam | 8.2 | 95 | full lateral restraint when the compression flange is connected to the floor; restraint force 2.5 % of flange force |
| Shear capacity | 8.2.1, Eq. 8.1 | 95 | V_c = p_y A_v / √3; rolled I/H: A_v = tD |
| Moment, low shear (V ≤ 0.6 V_c), Class 1/2 | 8.2.2.1, Eq. 8.2 | 96 | M_c = p_y S ≤ 1.2 p_y Z |
| Moment, high shear, Class 1/2 | 8.2.2.2, Eq. 8.7 | 96 | M_c = p_y(S − ρ S_v) ≤ 1.2 p_y (Z − ρ S_v/1.5), ρ = (2V/V_c − 1)² |
| Shear buckling | 8.2.2.2 | 97 | check clause 8.4.6 when d/t > 70ε (rolled) |
| Section classification | Table 7.1 | 87 | rolled flange outstand b/T: 9ε / 10ε / 15ε; web, neutral axis at mid-depth d/t: 80ε / 100ε / 120ε; ε = √(275/p_y) |

## Welds (clause 9.2)

| Topic | Clause / Table | PDF p | Rule |
| --- | --- | --- | --- |
| Minimum fillet leg | Table 9.1 | 196 | thicker part ≤ 6: 3 mm; 7–13: 5; 14–19: 6; > 19: 8 mm |
| Effective length | 9.2.5.1.3 | 196 | full length − 2s, ≥ 40 mm |
| p_w, S355 with matching electrode | Table 9.2a | 197 | 250 N/mm² (EN ISO 42 / AWS ER70) |
| Simplified method | 9.2.5.1.6(a) | 198 | vector sum of forces / throat area ≤ p_w |
| Directional method | Eqs. 9.4–9.7 | 198 | P_L = p_w a; P_T = K P_L, K = 1.25 √(1.5/(1 + cos² θ)); (F_L/P_L)² + (F_T/P_T)² ≤ 1 |
| Single-sided welds | 9.2.5.1.5 | 198 | not to transmit a moment about the weld's longitudinal axis |

## Bolts (clause 9.3)

| Topic | Clause / Table / Eq. | PDF p | Rule / value |
| --- | --- | --- | --- |
| Minimum pitch | 9.3.1.1 | 202 | 2.5d in the load direction; 3d across (≥ 2.5d if bearing ≤ 2/3 P_bb) |
| Maximum pitch | 9.3.1.2 | 202 | lesser of 12t and 150 mm |
| Min end/edge distance | Table 9.3 | 202 | M20: 34 (sheared) / 26 (rolled or gas cut); M24: 42 / 30; M27+: 1.75d / 1.25d |
| Max end/edge distance | 9.3.2 | 202 | 11tε |
| Standard holes | Table 9.4 | 203 | M20: 22; M24: 26; M27+: d + 3 mm |
| Shear | 9.3.6.1.1, Eq. 9.15, Table 9.5 | 205–206 | P_s = p_s A_s; grade 8.8: p_s = 375 N/mm² (A_s = tensile area when threads in the shear plane) |
| Bearing on bolt | Eq. 9.16, Table 9.6 | 206 | P_bb = d t_p p_bb; grade 8.8: p_bb = 1000 N/mm² |
| Bearing on plate | Eqs. 9.17–9.19 | 206–207 | P_bs = k_bs d t_p p_bs; ≤ 0.5 k_bs e t_p p_bs; P_bs = 1.5 l_c t_p U_s ≤ 2.0 d t_p U_b; S355 p_bs = 550 N/mm²; standard holes k_bs = 1.0 |
| Tension | 9.3.7.1, Eq. 9.25, Table 9.8 | 209 | P_t = A_s p_t; grade 8.8: p_t = 560 N/mm² |
| Prying, simple method | 9.3.7.2(a), Eq. 9.26 | 209 | no prying calculation if P_nom = 0.8 A_t p_t and gauge ≤ 0.55B |
| Prying, explicit | 9.3.7.2(b), Eq. 9.27 | 209 | F_tot = F_t + Q ≤ P_t |
| Shear + tension | 9.3.8.1, Eqs. 9.28 / 9.29 | 210 | F_s/P_s + F_t/P_nom ≤ 1.4; with prying F_s/P_s + F_tot/P_t ≤ 1.4 |
| Block shear | 9.3.5, Eqs. 9.13–9.14 | 205 | P_r = (1/√3) p_y A_v,eff; A_v,eff = t(L_v + K_e(L_t − k D_t)); S355 K_e = 1.1; k = 0.5 one row, 2.5 two rows |
| Bolts with welds | 9.3.9 | 210 | only preloaded non-slip bolts tightened after welding may share load with welds |
