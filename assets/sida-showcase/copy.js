(() => {
  'use strict';
  // Each row holds Simplified Chinese, Traditional Chinese and English in that order.
  const text = {
    swapMember: ['切换主梁与柱的截面', '切換主梁與柱的截面', 'Switch between the beam and column sections'],
    skip: ['跳到正文', '跳到正文', 'Skip to content'],
    nav: ['页面导航', '頁面導覽', 'Page navigation'],
    navCase: ['工程案例', '工程案例', 'Case study'],
    navHow: ['工作方式', '工作方式', 'How it works'],
    navDesk: ['工作台', '工作台', 'Workspace'],
    early: ['申请体验', '申請體驗', 'Early access'],
    access: ['申请抢先体验', '申請優先體驗', 'Get early access'],
    kind: ['结构工程 AI Agent', '結構工程 AI Agent', 'Structural engineering agent'],
    title1: ['从设计任务书', '從設計任務書', 'From design brief'],
    title2: ['到结构计算报告', '到結構計算報告', 'to structural report.'],
    intro: [
      '在对话里交代任务。SIDA 调用 SODA 分析钢框架，把模型、梁柱验算和报告交到工程师手里。',
      '在對話中交代任務。SIDA 呼叫 SODA 分析鋼框架，把模型、梁柱驗算和報告交到工程師手上。',
      'Give SIDA the brief. It brings the steel frame into SODA, checks the beams and columns, and puts the results in a report you can review.',
    ],
    watch: ['播放钢框架案例', '播放鋼框架案例', 'Play the case study'],
    caseName: ['钢框架设计与分析', '鋼框架設計與分析', 'Steel frame design study'],
    sample: ['样例回放', '範例重播', 'Case playback'],
    modelAlt: [
      '钢框架轴测图，48 米长、18 米宽、两层各高 6 米',
      '鋼框架軸測圖，長 48 米、寬 18 米，兩層各高 6 米',
      'Axonometric view of the 48 by 18 metre steel frame with two 6 metre storeys',
    ],
    angle: ['切换观察角度', '切換觀察角度', 'Change viewing angle'],
    getReport: [
      '下载英文计算摘录（Word）',
      '下載英文計算摘錄（Word）',
      'Download the calculation extract (Word)',
    ],
    chapters: ['案例章节', '案例章節', 'Case chapters'],
    brief: ['任务书', '任務書', 'Brief'],
    analysis: ['结构分析', '結構分析', 'Analysis'],
    checks: ['梁柱验算', '梁柱驗算', 'Checks'],
    handover: ['交付报告', '交付報告', 'Report'],
    beam: ['主梁', '主梁', 'Beam'],
    column: ['柱', '柱', 'Column'],
    st0: ['读取设计任务书', '讀取設計任務書', 'Read the design brief'],
    st1: ['在 SODA 中分析钢框架', '在 SODA 中分析鋼框架', 'Analyse the frame in SODA'],
    st2: ['定位受检的梁和柱', '定位受檢的梁和柱', 'Inspect the governing members'],
    st3: ['打开结构计算摘录', '開啟結構計算摘錄', 'Open the calculation extract'],
    sn0: [
      '从 Word 任务书和参考模型提取设计依据。',
      '從 Word 任務書和參考模型提取設計依據。',
      'Read the Word brief alongside the reference model.',
    ],
    sn1: [
      '橙线将位移放大 150 倍。节点 35 的实际合位移为 12.30 mm。',
      '橙線將位移放大 150 倍。節點 35 的實際合位移為 12.30 mm。',
      'Orange shows displacement at 150× scale. Node 35 actually moves 12.30 mm.',
    ],
    sn2: [
      '13 号梁的弯矩为 838.7 kN·m，70 号柱的轴力为 625.0 kN。',
      '13 號梁的彎矩為 838.7 kN·m，70 號柱的軸力為 625.0 kN。',
      'Beam 13 carries 838.7 kN·m. Column 70 carries 625.0 kN axially.',
    ],
    sn3: [
      '下载英文 Word 摘录，逐项核对位移、内力和计算假设。',
      '下載英文 Word 摘錄，逐項核對位移、內力和計算假設。',
      'Download the Word extract to inspect the displacements, forces and assumptions.',
    ],
    play: ['播放案例', '播放案例', 'Play case'],
    pause: ['暂停案例', '暫停案例', 'Pause case'],
    replay: ['重播案例', '重播案例', 'Replay case'],
    inputSheet: ['设计任务书', '設計任務書', 'Design brief'],
    beamMark: ['梁 13 / M', '梁 13 / M', 'Beam 13 / M'],
    columnMark: ['柱 70 / N', '柱 70 / N', 'Column 70 / N'],
    refModel: ['算例参考模型', '算例參考模型', 'Reference model'],
    axes: ['钢框架 · 两层', '鋼框架 · 兩層', 'Two-storey steel frame'],
    grid: ['平面轴网', '平面軸網', 'Plan dimensions'],
    nodes: ['模型节点', '模型節點', 'Model nodes'],
    members: ['梁柱与支撑构件', '梁柱與支撐構件', 'Frame members'],
    software: ['结构分析工具', '結構分析工具', 'Analysis engine'],
    methodEyebrow: ['SIDA 的工作方式', 'SIDA 的工作方式', 'Working with SIDA'],
    methodTitle: ['在同一个项目里接力。', '在同一個專案裡接力。', 'One shared project.'],
    methodIntro: [
      '从 Chat 或 Bot 发起任务。把重复步骤存成模板，为各阶段配置专业工具和 Expert，随时回看每一步的产物。',
      '從 Chat 或 Bot 發起任務。把重複步驟存成範本，為各階段配置專業工具和 Expert，隨時回看每一步的產物。',
      'Start in Chat or Bot. Save repeatable workflows, assign tools and Experts to individual stages, and revisit the output of each step.',
    ],
    chooseMethod: ['选择工作方式', '選擇工作方式', 'Explore workspace features'],
    m0: ['换一份输入，复用整套流程', '換一份輸入，重用整套流程', 'Use a workflow again'],
    m1: ['先认领文件，再并行工作', '先認領檔案，再平行工作', 'Coordinate file ownership'],
    m2: ['从报告回到计算依据', '從報告回到計算依據', 'Trace a result to its source'],
    flowTitle: ['钢框架工作流模板', '鋼框架工作流程範本', 'Steel frame workflow template'],
    flowAlt: [
      '任务书、SODA 建模分析、主梁验算、柱验算、报告五个连续阶段',
      '任務書、SODA 建模分析、主梁驗算、柱驗算、報告五個連續階段',
      'Five linked stages, from the brief and SODA analysis to beam and column checks and the report',
    ],
    flowInitial: [
      '复制模板到另一个项目，保留五个阶段与依赖关系。',
      '複製範本到另一個專案，保留五個階段與依賴關係。',
      'Copy the template into a new project with all five stages and their dependencies.',
    ],
    flowSwapped: [
      '项目 B 沿用同一模板。新任务书从第一阶段进入。',
      '專案 B 沿用同一範本。新任務書從第一階段進入。',
      'Project B uses the same template. Its new brief enters the first stage.',
    ],
    swap: ['更换输入', '更換輸入', 'Swap input'],
    claimTitle: ['两个会话，一份模型', '兩個會話，一份模型', 'Two sessions, one model'],
    holds: ['持有写入权', '持有寫入權', 'Holds the claim'],
    ready: ['等待认领', '等待認領', 'Ready to claim'],
    conflict: ['写入范围重叠', '寫入範圍重疊', 'Write scope overlaps'],
    released: ['已释放', '已釋放', 'Released'],
    claim0: [
      'Chat A 已认领模型文件。试着让 Bot B 认领同一路径。',
      'Chat A 已認領模型檔案。試著讓 Bot B 認領同一路徑。',
      'Chat A holds the model file. Try claiming the same path with Bot B.',
    ],
    claim1: [
      '任务板指出重叠路径和持有人。B 可以等 A 释放后重试。',
      '任務板指出重疊路徑和持有人。B 可以等 A 釋放後重試。',
      'The board identifies the overlap and its holder. B can retry after A releases the file.',
    ],
    claim2: [
      'A 已释放模型文件，B 现在持有这项任务的写入权。',
      'A 已釋放模型檔案，B 現在持有這項任務的寫入權。',
      'A released the model file. Bot B now holds the task’s claim.',
    ],
    tryClaim: ['让 B 认领', '讓 B 認領', 'Claim with B'],
    retryClaim: ['释放并重试', '釋放並重試', 'Release and retry'],
    resetClaim: ['重新演示', '重新示範', 'Try again'],
    filesTitle: ['钢框架交付文件', '鋼框架交付檔案', 'Steel frame case files'],
    extractTitle: ['钢框架计算摘录', '鋼框架計算摘錄', 'Steel frame calculations'],
    basisTitle: ['模型设计依据', '模型設計依據', 'Model design basis'],
    filesBody: [
      '把原始轴网、截面和工况，与 SODA 的位移和内力结果一起复核。',
      '把原始軸網、截面和工況，與 SODA 的位移和內力結果一同覆核。',
      'Review the original grid, sections and load cases alongside the SODA results.',
    ],
    desktopEyebrow: ['SIDA 工作台', 'SIDA 工作台', 'The SIDA workspace'],
    desktopTitle: ['打开工程师的桌面。', '打開工程師的桌面。', 'Inside the engineering workspace.'],
    desktopBody: [
      '在完整界面里切换 Chat、Workflows 和 Files，看看任务、模型与交付物各自放在哪里。',
      '在完整介面中切換 Chat、Workflows 和 Files，看看任務、模型與交付物各自放在哪裡。',
      'Explore Chat, Workflows and Files in the desktop preview. See where tasks, models and deliverables live.',
    ],
    openDesk: ['探索完整工作台', '探索完整工作台', 'Explore the workspace'],
    deskPreview: ['工作台预览（英文）', '工作台預覽（英文）', 'Workspace preview'],
    close: ['关闭预览', '關閉預覽', 'Close preview'],
    join: ['用你自己的项目试试。', '用你自己的專案試試。', 'Try it on your own project.'],
    privacy: ['隐私政策', '隱私政策', 'Privacy'],
    terms: ['服务条款', '服務條款', 'Terms'],
    login: ['登录', '登入', 'Log in'],
  };
  const locales = ['zh-CN', 'zh-TW', 'en'];
  let language = 'zh-CN';
  function t(key) {
    return text[key]?.[locales.indexOf(language)] || '';
  }
  function apply(value) {
    if (!locales.includes(value)) return;
    language = value;
    document.documentElement.lang = { 'zh-CN': 'zh-Hans', 'zh-TW': 'zh-Hant', en: 'en' }[value];
    document.querySelectorAll('[data-copy]').forEach((node) => {
      node.textContent = t(node.dataset.copy);
    });
    document.querySelectorAll('[data-label]').forEach((node) => {
      node.setAttribute('aria-label', t(node.dataset.label));
    });
    document.querySelectorAll('[data-tip]').forEach((node) => {
      node.title = t(node.dataset.tip);
    });
    document
      .querySelectorAll('[data-locale]')
      .forEach((node) => node.setAttribute('aria-pressed', String(node.dataset.locale === value)));
    document.dispatchEvent(new CustomEvent('showcase:locale', { detail: value }));
  }
  const parameter = new URLSearchParams(location.search).get('lang');
  let saved;
  try {
    saved = localStorage.getItem('ouronex.language');
  } catch (_) {}
  apply(locales.includes(parameter) ? parameter : locales.includes(saved) ? saved : language);
  document.querySelector('.locales').addEventListener('click', (event) => {
    const button = event.target.closest('[data-locale]');
    if (!button) return;
    apply(button.dataset.locale);
    try {
      localStorage.setItem('ouronex.language', language);
    } catch (_) {}
    if (new URLSearchParams(location.search).has('lang')) {
      const url = new URL(location.href);
      url.searchParams.set('lang', language);
      try {
        history.replaceState(null, '', url);
      } catch (_) {}
    }
  });
  window.SidaCaseCopy = { t };
})();
