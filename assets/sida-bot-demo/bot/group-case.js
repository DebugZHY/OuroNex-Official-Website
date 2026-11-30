/* The group and its member conversations share this project and its delivery files. */
const GROUP_ID = 'room:steel-review';
const MAIN_ID = 'global-bot:sida';
const TEAM = {
  sida: { id: MAIN_ID },
  code: { id: 'global-bot:code-specialist-30' },
  frame: { id: 'global-bot:structural-designer-0' },
  joint: { id: 'global-bot:cad-engineer-7' },
  cost: { id: 'global-bot:office-analyst-42' },
};
const PROJECT_AVATAR_SIZE = 60;
const showcaseRoles = new Map(window.SIDA_SHOWCASE_BOTS.map(bot => [bot.botId,bot.role]));
const STAGES = [
  { who: 'code', input: 'Steel-frame-design-basis.pdf', file: 'team-code',
    work: 'For ultimate gravity use 1.4G + 1.6Q. [1] Here 150 mm governs the bolt pitch. [2] I’ve marked both clauses for Alex and Kai.' },
  { who: 'frame', input: 'HK-steel-code-digest.md', file: 'trial-actions',
    work: 'UB 610×305×149 clears the member checks. At member 13, node 19, Kai needs 927.3 kN·m moment, 361.3 kN shear and 189.6 kN tension.' },
  { who: 'joint', input: 'Trial-beam-actions.json', file: 'trial-review',
    work: 'The M24 end plate develops 660.4 kN·m. That falls short of 983.5 kN·m. I’m sending Alex the failed check to size the next section.' },
  { who: 'frame', input: 'Trial-joint-review.json', file: 'team-report',
    work: 'UB 1016×305×222 clears the member and joint resistance checks. The revised end moment is 1,080.3 kN·m. I’ve updated all 27 floor beams.' },
  { who: 'joint', input: 'Frame-design-summary.docx · revised actions', file: 'team-dwg', companion: 'team-joint',
    work: 'I’ve detailed 20 M24 bolts, with five rows per half and 120 mm between columns. The largest pitch is 120.3 mm. The revised connection passes the gravity moment and shear checks.' },
  { who: 'cost', input: 'Frame-design-summary.docx + Rev P2 joint drawing', file: 'team-estimate',
    work: 'The member schedule totals 238.194 t. RLB at HK$40/kg gives HK$9.53 M. ArchSD at HK$43.20/kg gives HK$10.29 M. The estimate is based on member tonnage.' },
];
window.SIDA_PROJECT_ROOM = {id:GROUP_ID, sessionId:GROUP_ID, name:STRUCTURAL_REVIEW_TITLE, members:Object.values(TEAM).map(p => p.id), admin:MAIN_ID, pinned:true};
