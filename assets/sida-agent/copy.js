(() => {
  'use strict';
  const text = {
    skip: ['跳到正文', '跳到正文', 'Skip to content'],
    nav: ['本页导航', '本頁導覽', 'Page navigation'],
    lang: ['选择语言', '選擇語言', 'Choose language'],
    navAgent: ['认识 SIDA', '認識 SIDA', 'Meet SIDA'],
    navArch: ['产品架构', '產品架構', 'Workspace'],
    navUse: ['应用场景', '應用情境', 'In practice'],
    accessShort: ['申请体验', '申請體驗', 'Early access'],
    access: ['申请抢先体验', '申請優先體驗', 'Get early access'],
    titleStart: ['交代一件事，', '交代一件事，', 'Give it a task.'],
    titleEnd: [' 接着做。', ' 接著做。', ' is on it.'],
    intro: [
      'SIDA 是为工程团队打造的通用 AI Agent。在 Chat 开个新对话，或让有长期记忆的 Bot 接上次的工作。两者都能拆任务、调工具、交付文件。',
      'SIDA 是為工程團隊打造的通用 AI Agent。在 Chat 開個新對話，或讓有長期記憶的 Bot 接續上次的工作。兩者都能拆分任務、呼叫工具、交付檔案。',
      'SIDA is a general-purpose AI agent for engineering teams. Start in Chat or return to a Bot with memory. Both can manage tasks, use tools and deliver files.',
    ],
    watch: ['看 SIDA 接手', '看 SIDA 接手', 'See SIDA at work'],
    explore: ['探索工作台', '探索工作台', 'Workspace'],
    playbackKind: ['工作方式演示', '工作方式示範', 'Product walkthrough'],
    modePicker: ['选择会话入口', '選擇會話入口', 'Choose a session entry'],
    chapters: ['叙事章节', '敘事章節', 'Walkthrough chapters'],
    ch0: ['开口', '開口', 'Ask'],
    ch1: ['分工', '分工', 'Assign'],
    ch2: ['协作', '協作', 'Team up'],
    ch3: ['交付', '交付', 'Deliver'],
    seeFiles: ['看交付', '看交付', 'View files'],
    play: ['播放演示', '播放示範', 'Play walkthrough'],
    pause: ['暂停演示', '暫停示範', 'Pause walkthrough'],
    replay: ['重播演示', '重播示範', 'Replay walkthrough'],
    mapTitle: ['SIDA 的工作台', 'SIDA 的工作台', 'Inside SIDA'],
    g0: ['从哪开始', '從哪開始', 'Where to start'],
    g1: ['怎样组织工作', '如何組織工作', 'How work is organised'],
    g2: ['用什么，产出什么', '用什麼，產出什麼', 'Tools and deliverables'],
    archTitle: [
      '一次对话，怎样变成一项工作？',
      '一次對話，怎樣變成一項工作？',
      'How does SIDA work?',
    ],
    archBody: [
      '从 Chat 或 Bot 都能开始。点一个模块，试试它在同一件事里负责哪一步。',
      '從 Chat 或 Bot 都能開始。點一個模組，試試它在同一件事裡負責哪一步。',
      'Start in either Chat or Bot. Choose a module to see the part it plays in taking a request through to delivery.',
    ],
    projectNote: [
      '项目用文件夹归集材料和成果。第一次对话可以直接开始。',
      '專案用資料夾歸集材料和成果。第一次對話可以直接開始。',
      'Projects group related inputs and outputs in a folder. Your first conversation can start right away.',
    ],
    realUi: ['打开工作台界面（英文）', '開啟工作台介面（英文）', 'Open the desktop preview'],
    usesKey: ['应用场景', '應用情境', 'In practice'],
    usesTitle: ['换件事，仍是同一个 Agent。', '換件事，仍是同一個 Agent。', 'Different work. The same agent.'],
    usesBody: [
      '目标决定要用的工具和专家。看看同一种交接方式，怎样得到不同的成果。',
      '目標決定用哪些工具和專家。看看同一種交接方式，怎樣得到不同的成果。',
      'The assignment determines the tools and expertise. Explore what a handoff looks like for three different kinds of work.',
    ],
    casePicker: ['选择应用场景', '選擇應用情境', 'Choose an example'],
    feedback: ['整理客户反馈', '整理客戶意見', 'Customer feedback'],
    meeting: ['准备交接会议', '準備交接會議', 'Meeting handover'],
    engineering: ['复核结构设计', '覆核結構設計', 'Structural review'],
    openExample: ['打开样例文件', '開啟範例檔案', 'Open sample files'],
    openSteel: ['打开钢框架案例', '開啟鋼框架案例', 'Open the steel frame study'],
    closeTitle: [
      '下一件事，你想交给 SIDA 吗？',
      '下一件事，你想交給 SIDA 嗎？',
      'What would you hand to SIDA?',
    ],
    privacy: ['隐私', '私隱', 'Privacy'],
    terms: ['条款', '條款', 'Terms'],
    planLink: ['改版说明', '改版說明', 'Design notes (中文)'],
    close: ['关闭', '關閉', 'Close'],
    fileNav: ['选择文件内容', '選擇檔案內容', 'Choose a file'],
    sampleTitle: ['这次委托的文件', '這次委託的檔案', 'Files for this request'],
    fileBrief: ['交付正文', '交付正文', 'Document'],
    fileActions: ['跟进清单', '跟進清單', 'Action list'],
    fileSource: ['输入材料', '輸入材料', 'Sources'],
    fileNotice: ['演示样例 · 可下载', '示範樣例 · 可下載', 'Illustrative sample · Downloadable'],
    download: ['下载当前文件', '下載目前檔案', 'Download this file'],
    you: ['你', '你', 'You'],
    sourceTitle: ['委托附带的原始材料', '委託附上的原始資料', 'Source materials'],
    actionsTitle: ['待跟进的工作', '待跟進的工作', 'Actions to follow up'],
    chatLine: [
      '“把这几份反馈整理成一页简报，再列出跟进项。”',
      '「把這幾份意見整理成一頁簡報，再列出跟進事項。」',
      '“Turn this feedback into a one-page brief and a list of actions.”',
    ],
    chatCue: [
      '在 Chat 里开个会话，把材料和目标交代给 SIDA。',
      '在 Chat 裡開個會話，把材料和目標交代給 SIDA。',
      'Open a Chat and give SIDA the materials and the goal.',
    ],
    botLine: [
      '“接着昨天的简报，把今天的新反馈也加进去。”',
      '「接著昨天的簡報，把今天的新意見也加進去。」',
      '“Pick up yesterday’s brief and add today’s feedback.”',
    ],
    botCue: [
      '这个 Bot 记得上次保存的约定：结论放在开头。',
      '這個 Bot 記得上次保存的約定：結論放在開頭。',
      'This Bot recalls your saved preference to put the conclusion first.',
    ],
    assignLine: [
      '“简报和跟进表各有负责人，可以分头做。”',
      '「簡報和跟進清單各有負責人，可以分頭做。」',
      '“I’ll give the brief and the action list separate owners.”',
    ],
    assignCue: [
      'Tasks 登记两项工作和写入范围。同一文件被再次认领时，任务板会指出冲突。',
      'Tasks 登記兩項工作和寫入範圍。同一檔案被再次認領時，任務板會指出衝突。',
      'Tasks records who may write each file. An overlapping claim shows the conflict and its holder.',
    ],
    teamLine: [
      '“先核对原话，再让写作专家整理成文。”',
      '「先核對原話，再讓寫作專家整理成文。」',
      '“Check the original remarks, then hand the draft to a writing Expert.”',
    ],
    teamCue: [
      '在 Workflow 的成文阶段调用 Expert。它只带这一阶段需要的知识与工具，能力可从 Market 添加。',
      '在 Workflow 的成文階段呼叫 Expert。它只帶這一階段需要的知識與工具，能力可從 Market 加入。',
      'A workflow stage uses the Expert’s selected knowledge and tools. Market is where you add capabilities.',
    ],
    doneLine: [
      '“简报和跟进表在这里，原始反馈也一起归档了。”',
      '「簡報和跟進清單在這裡，原始意見也一起歸檔了。」',
      '“Here are the brief, the action list and the source feedback.”',
    ],
    doneCue: [
      '打开 Files 里的样例，核对结论来自哪条意见。',
      '開啟 Files 裡的範例，核對結論來自哪條意見。',
      'Open Files to check which original comment supports each conclusion.',
    ],
    botDoneCue: [
      '成果归到 Files。下次找这个 Bot，可以从保存的简报格式接着做。',
      '成果歸到 Files。下次找這個 Bot，可以沿用保存的簡報格式繼續。',
      'The files stay with the project. Return to this Bot to reuse the saved briefing preference.',
    ],
    feedbackTitle: [
      '让零散意见变成一页简报',
      '讓零散意見變成一頁簡報',
      'Turn scattered feedback into a one-page brief',
    ],
    feedbackBody: [
      '梳理试用者对交付文件的意见，分清已知问题和待验证的改动。',
      '梳理試用者對交付檔案的意見，分清已知問題和有待驗證的改動。',
      'Summarise feedback on file delivery and separate confirmed issues from changes that need testing.',
    ],
    feedbackCover: ['反馈简报', '意見簡報', 'Feedback brief'],
    meetingTitle: [
      '让接手的人带着问题进会',
      '讓接手的人帶著問題開會',
      'Give the next owner a useful meeting agenda',
    ],
    meetingBody: [
      '让 Bot 沿用上次的议程格式，从交接留言里找出待决事项，以及需要谁出席。',
      '讓 Bot 沿用上次的議程格式，從交接留言中找出待決事項，以及需要誰出席。',
      'Reuse the agenda format saved with a Bot. Turn handover notes into decisions to make and people to involve.',
    ],
    meetingCover: ['会议议程', '會議議程', 'Meeting agenda'],
    engineeringTitle: [
      '把同一套分工带入结构复核',
      '把同一套分工帶入結構覆核',
      'Bring the same coordination into structural review',
    ],
    engineeringBody: [
      '把输入换成任务书与模型，分析阶段调用 SODA，梁柱验算和计算摘录成为可核查的交付物。',
      '把輸入換成任務書與模型，分析階段呼叫 SODA，梁柱驗算和計算摘錄成為可核查的交付物。',
      'Use a design brief and model as inputs. SODA supplies the analysis, and member checks and a calculation extract become reviewable outputs.',
    ],
  };
  const examples = {
    feedback: {
      filename: 'brief.md',
      tasks: 'actions.csv',
      input: 'feedback.txt',
      copies: [
        {
          title: '文件交付体验 · 反馈简报',
          summary: '先验证把下载入口放到预览旁。后续简报保持一页，并标出谁来跟进。',
          points: [
            '两位试用者都在报告预览里寻找下载按钮。将入口放在预览旁，便于下一轮验证。〔A、B〕',
            '第二位试用者还希望在一页内看到摘要和跟进人。〔B〕',
          ],
          columns: ['跟进项', '建议负责人', '依据'],
          rows: [
            ['在预览旁试放下载按钮', '产品设计', 'A、B'],
            ['邀请两位试用者再次查找下载入口', '用户研究', 'A、B'],
            ['为简报补上负责人列', '文档编辑', 'B'],
          ],
          sources: [
            'A · 昨天的试用留言：“我看到了报告，想下载，在预览旁边找了一圈。”',
            'B · 今天的访谈笔记：“我也在预览里找下载。摘要能控制在一页，并标出谁跟进吗？”',
          ],
        },
        {
          title: '檔案交付體驗 · 意見簡報',
          summary: '先驗證把下載入口放在預覽旁。往後的簡報維持一頁，並標明誰來跟進。',
          points: [
            '兩位試用者都在報告預覽裡尋找下載按鈕。把入口放在預覽旁，供下一輪驗證。〔A、B〕',
            '第二位試用者還希望在一頁內看到摘要和跟進人。〔B〕',
          ],
          columns: ['跟進事項', '建議負責人', '依據'],
          rows: [
            ['在預覽旁試放下載按鈕', '產品設計', 'A、B'],
            ['邀請兩位試用者再次尋找下載入口', '用戶研究', 'A、B'],
            ['為簡報補上負責人欄', '文件編輯', 'B'],
          ],
          sources: [
            'A · 昨天的試用留言：「我看到了報告，想下載，在預覽旁邊找了一圈。」',
            'B · 今天的訪談筆記：「我也在預覽裡找下載。摘要可以控制在一頁，並標出誰跟進嗎？」',
          ],
        },
        {
          title: 'File delivery · Feedback brief',
          summary:
            'Test a download action next to the preview. Keep future briefs to one page and name the owner of each follow-up.',
          points: [
            'Both participants looked for Download in the report preview. Test placing the action next to the preview. [A, B]',
            'The second participant also asked for a one-page summary with named owners. [B]',
          ],
          columns: ['Action', 'Suggested owner', 'Source'],
          rows: [
            ['Try a download action beside the preview', 'Product design', 'A, B'],
            ['Ask both participants to find Download again', 'User research', 'A, B'],
            ['Add owners to the briefing sheet', 'Document editor', 'B'],
          ],
          sources: [
            'A · Yesterday’s trial note: “I could see the report. I wanted to download it and looked next to the preview.”',
            'B · Today’s interview note: “I also looked inside the preview for Download. Could the summary fit on one page and say who follows up?”',
          ],
        },
      ],
    },
    meeting: {
      filename: 'agenda.md',
      tasks: 'questions.csv',
      input: 'handover.txt',
      copies: [
        {
          title: '交接会议 · 议程',
          summary: '本次会议先确定谁维护资料，再确认第一份交付的复核人。',
          points: [
            '原维护人演示资料目录，接手人当场定位交接说明。〔A〕',
            '交付前明确复核人，并由接手人把决定写进项目记录。〔B〕',
          ],
          columns: ['会上要确认的问题', '由谁说明', '依据'],
          rows: [
            ['交接说明在哪个目录？', '原维护人', 'A'],
            ['第一份交付交给谁复核？', '项目负责人', 'B'],
          ],
          sources: [
            'A · 交接留言：“我已经整理好项目资料，会上可以带新同事走一遍目录。”',
            'B · 接手人留言：“第一次交付前，我需要确认谁来复核。”',
          ],
        },
        {
          title: '交接會議 · 議程',
          summary: '本次會議先確定誰維護資料，再確認第一份交付的覆核人。',
          points: [
            '原維護人示範資料目錄，接手人即場找出交接說明。〔A〕',
            '交付前明確覆核人，並由接手人把決定寫入專案紀錄。〔B〕',
          ],
          columns: ['會上要確認的問題', '由誰說明', '依據'],
          rows: [
            ['交接說明在哪個目錄？', '原維護人', 'A'],
            ['第一份交付應交給誰覆核？', '專案負責人', 'B'],
          ],
          sources: [
            'A · 交接留言：「我已整理好專案資料，會上可以帶新同事走一遍目錄。」',
            'B · 接手人留言：「第一次交付前，我需要確認誰來覆核。」',
          ],
        },
        {
          title: 'Handover meeting · Agenda',
          summary: 'Agree on who maintains the materials and who reviews the first deliverable.',
          points: [
            'Have the current owner walk through the project folder. Ask the new owner to locate the handover note. [A]',
            'Name the first reviewer and have the new owner record the decision in the project. [B]',
          ],
          columns: ['Question for the meeting', 'Who can answer', 'Source'],
          rows: [
            ['Which folder holds the handover note?', 'Current owner', 'A'],
            ['Who reviews the first delivery?', 'Project lead', 'B'],
          ],
          sources: [
            'A · Handover note: “The project materials are organised. I can walk the new colleague through the folder at the meeting.”',
            'B · Incoming owner: “Before my first delivery I need to know who will review it.”',
          ],
        },
      ],
    },
  };
  const locales = ['zh-CN', 'zh-TW', 'en'];
  window.SidaAgentContent = {
    locales,
    t: (key, locale) => text[key]?.[locales.indexOf(locale)] ?? '',
    examples,
  };
})();
