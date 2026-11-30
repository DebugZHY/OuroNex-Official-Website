/* SIDA agent-first workspace — interactive sample section.
 *
 * Classic deferred script (no modules, no build): expose
 *   window.SidaAgentWorkspace.mount(element, { locale })
 *     -> { setLocale(locale), selectModule(key) }
 *   locale : "en" | "zh-CN" | "zh-TW"   (unknown values fall back to "en";
 *             the parent page controls the locale — there is no in-section
 *             language switcher)
 *   key    : "chat" | "bot" | "tasks" | "workflows" | "experts" | "market" | "files"
 *
 * The parent page supplies a light page, the section title, the outer width
 * and the body font (var(--body) with a fallback stack is used here).
 * This file renders only inside the element it is mounted on, using scoped
 * .aw-* classes from assets/sida-agent/workspace.css.
 *
 * Product facts kept accurate (see SIDA架构.txt / docs/workbench.md):
 * - Chat keeps saved multi-turn history; a new *chat* is the fresh start,
 *   and switching to a Bot is a deliberate choice — never automatic.
 * - Task claims declare write scopes as FILE PATHS; an overlapping path
 *   conflicts and is resolved by waiting for release or claiming a
 *   different path — never by splitting one file.
 * - Market items are enabled for deliberate selection by a profile; no
 *   blanket rollout to every Bot or Expert, no shared memory claims.
 * Everything is illustrative local state: no live server, no network, no
 * timers or requestAnimationFrame — motion is short CSS transitions and
 * insertion animations on user action, disabled under reduced motion.
 */
(function () {
  "use strict";

  var KEYS = ["chat", "bot", "tasks", "workflows", "experts", "market", "files"];
  var CANONICAL = {
    chat: "Chat",
    bot: "Bot",
    tasks: "Tasks",
    workflows: "Workflows",
    experts: "Experts",
    market: "Market",
    files: "Files"
  };
  var LAYERS = [
    { id: "start", modules: ["chat", "bot"] },
    { id: "coordinate", modules: ["tasks", "workflows", "experts"] },
    { id: "equip", modules: ["market", "files"] }
  ];
  var LAYER_OF = {};
  LAYERS.forEach(function (layer, i) {
    layer.modules.forEach(function (key) { LAYER_OF[key] = i; });
  });

  /* ------------------------------------------------------------------ copy */
  var LOC = {
    "en": {
      chrome: {
        navLabel: "Workspace layers",
        detailLabel: "Module detail",
        linksTitle: "Connects to",
        foot: "These examples use sample materials. You can replay each one.",
        selected: "{m} — selected"
      },
      layers: [
        { name: "Start" },
        { name: "Organise" },
        { name: "Assets" }
      ],
      modules: {
        chat: {
          role: "multi-turn chat",
          sentence: "Start a Chat for one topic. Attach your materials and ask follow-up questions in the same conversation.",
          demo: {
            asks: [
              "Where did both participants look for Download?",
              "What should we try first?"
            ],
            replies: [
              "Both looked in the report preview. One searched beside the page, the other inside the preview.",
              "Place Download beside the preview and ask the same two people to find it again."
            ],
            newChatBtn: "New chat",
            caption: "Two turns, one thread — the second reply reads the first."
          },
          links: [
            ["bot", "deliberate switch"],
            ["workflows", "run from the composer"],
            ["files", "attachments saved here"]
          ]
        },
        bot: {
          role: "ongoing memory",
          sentence: "Return to the same Bot tomorrow. It can use its saved notes and preferences to continue the work.",
          demo: {
            mem: ["One-page brief", "Conclusion first"],
            paused: "Yesterday you agreed on a format for the feedback brief.",
            resumed: "Today’s brief opens with the recommendation to test Download beside the preview.",
            resumeBtn: "Return the next day",
            pauseBtn: "Revisit yesterday",
            caption: "The same Bot picks up both saved preferences."
          },
          links: [
            ["chat", "fresh start anytime"],
            ["tasks", "claims write paths"],
            ["market", "picks its tools"]
          ]
        },
        tasks: {
          role: "claims & ordering",
          sentence: "Register and order related tasks. When a session claims one, SIDA checks which files it plans to change against existing claims.",
          demo: {
            anna: "Anna's chat",
            ben: "Ben's bot",
            annaScope: "claims notes.md",
            claimBtn: "Ben's bot claims notes.md",
            requested: "requests notes.md",
            conflict: "Anna already holds notes.md. Ben’s request overlaps that claim.",
            takeBtn: "Stop Anna’s task and hand it over",
            released: "released notes.md",
            transferred: "Anna’s task stopped and released notes.md. Ben’s Bot now holds the new claim.",
            waitBtn: "Ben waits and retries after release",
            switchBtn: "Ben claims actions.csv instead",
            resolvedWait: "Ben will retry notes.md once Anna's task completes and the path is free.",
            resolvedSwitch: "No overlap — notes.md and actions.csv are separate paths.",
            benScopeSwitch: "claims actions.csv",
            benScopeWait: "retries notes.md later",
            reset: "Replay",
            caption: "Write scopes are file paths; overlaps are reported before writing starts."
          },
          links: [
            ["chat", "claims start here"],
            ["bot", "same check applies"],
            ["files", "paths live here"]
          ]
        },
        workflows: {
          role: "reusable flow",
          sentence: "Save a sequence of script and agent stages as a template. Give the next run new inputs and follow each stage to its output.",
          demo: {
            input: "input",
            inputColon: ":",
            stages: ["Parse input", "Draft reply", "Send for review"],
            loopNote: "revise loop: Review → Draft",
            steps: [
              "Ready — one click per stage.",
              "Stage 1 — the attachment is parsed into text and tables.",
              "Stage 2 — the pinned Expert drafts the reply.",
              "Review returns one revision request — looping back to Draft.",
              "Drafted again by the same pinned Expert.",
              "Delivered — the reply lands in the project's Files."
            ],
            advanceBtn: "Advance one stage",
            rerunBtn: "Rerun with the v2 input",
            caption: "Stages can be scripts or pinned Experts — the graph stays reusable."
          },
          links: [
            ["experts", "stage profiles"],
            ["files", "deliverables land here"],
            ["chat", "run from the composer"]
          ]
        },
        experts: {
          role: "scoped profiles",
          sentence: "An Expert bundles knowledge, skills and tools for a particular job. In Super Agent mode your conversation coordinates workers, each with its own profile.",
          demo: {
            copywriter: "Copywriter",
            reviewer: "Reviewer",
            toolsOf: "tools",
            styleGuide: "style guide",
            toneSheet: "tone sheet",
            checklist: "checklist",
            handBtn: "Hand the style guide to the Reviewer",
            returnBtn: "Return it to the Copywriter",
            caption: "A tool belongs to a profile — change the profile, change who receives it."
          },
          links: [
            ["workflows", "pinned per stage"],
            ["market", "tools from here"],
            ["bot", "delegate with a profile"]
          ]
        },
        market: {
          role: "capability catalog",
          sentence: "Browse Computer Use, Experts, Skills and Apps. Add a capability, then select it for the work that needs it.",
          demo: {
            cats: [
              ["Computer Use", "drive desktop apps"],
              ["Experts", "ready-made profiles"],
              ["Skills", "task instructions"],
              ["Apps", "built-in applications"]
            ],
            skill: "Meeting-notes skill",
            copywriter: "Copywriter",
            enableBtn: "Enable it",
            selectBtn: "Select it for the Copywriter profile",
            enabledNote: "Enabled — profiles can now select it deliberately.",
            selectedNote: "Selected — the Copywriter profile now carries the skill.",
            reset: "Start over",
            caption: "Enabling makes it selectable — no blanket rollout to every assistant."
          },
          links: [
            ["experts", "selected by profiles"],
            ["bot", "chosen per bot"],
            ["files", "per-project apps"]
          ]
        },
        files: {
          role: "per-project files",
          sentence: "Open a project folder to find the original materials alongside the files SIDA delivered.",
          demo: {
            tabs: ["Team site", "Launch event"],
            siteFiles: ["brief.docx", "notes.md"],
            launchFiles: ["run-sheet.md"],
            cloneBtn: "Clone brief.docx → Launch event",
            clonedNote: "Copied — switch to Launch event to see it.",
            copySuffix: "(copy)",
            undo: "Undo the clone",
            caption: "A project is only an identity and a folder — never a gate."
          },
          links: [
            ["tasks", "write paths here"],
            ["chat", "attachments here"],
            ["workflows", "deliverables here"]
          ]
        }
      }
    },

    "zh-CN": {
      chrome: {
        navLabel: "工作台层级",
        detailLabel: "模块详情",
        linksTitle: "关联模块",
        foot: "这里使用预设材料，每个示例都可以重新体验。",
        selected: "已选择 {m}"
      },
      layers: [
        { name: "入口" },
        { name: "组织工作" },
        { name: "资源与文件" }
      ],
      modules: {
        chat: {
          role: "话题会话",
          sentence: "围绕一件事开个 Chat，附上材料就能开始。接着追问，前面的对话仍在。",
          demo: {
            asks: [
              "两位试用者都去哪里找下载按钮了？",
              "那我们先试哪项改动？"
            ],
            replies: [
              "都在报告预览里找过。第一位在页面旁边找，第二位在预览区里面找。",
              "先把下载入口放到预览旁，请这两位试用者再找一次。"
            ],
            newChatBtn: "新开对话",
            caption: "接着问一句，看看上一轮的材料怎样用在下一步。"
          },
          links: [
            ["bot", "由你决定"],
            ["workflows", "输入框可运行"],
            ["files", "附件存这里"]
          ]
        },
        bot: {
          role: "长期记忆",
          sentence: "明天回来找同一个 Bot，它可以读回保存的笔记和偏好，接着上次的工作。",
          demo: {
            mem: ["简报只写一页", "结论放在开头"],
            paused: "昨天，你和 Bot 定下了这份反馈简报的格式。",
            resumed: "今天的简报沿用这个格式。第一句就给出建议，把下载入口放到预览旁做一次试用。",
            resumeBtn: "第二天回来",
            pauseBtn: "回看昨天的约定",
            caption: "同一个 Bot 会用到这两条已保存的偏好。"
          },
          links: [
            ["chat", "随时新开"],
            ["tasks", "认领声明写域"],
            ["market", "按需挑工具"]
          ]
        },
        tasks: {
          role: "认领与排序",
          sentence: "把工作拆成几项后，可以登记、排序。会话认领任务时要声明会修改哪些文件，路径重叠时会看到冲突提示。",
          demo: {
            anna: "Anna 的 Chat",
            ben: "Ben 的 Bot",
            annaScope: "认领 notes.md",
            claimBtn: "Ben 的 Bot 认领 notes.md",
            requested: "申请写入 notes.md",
            conflict: "Anna 已认领 notes.md，Ben 也想修改这个文件。",
            takeBtn: "停止 Anna 的任务并移交",
            released: "已释放 notes.md",
            transferred: "Anna 的任务已停止并释放 notes.md，Ben 的 Bot 现在已认领这个文件。",
            waitBtn: "Ben 等待，释放后重试",
            switchBtn: "Ben 改认领 actions.csv",
            resolvedWait: "等 Anna 的任务完成、路径释放后，Ben 再重试 notes.md。",
            resolvedSwitch: "不冲突——notes.md 与 actions.csv 是两个不同路径。",
            benScopeSwitch: "认领 actions.csv",
            benScopeWait: "稍后重试 notes.md",
            reset: "重演",
            caption: "由你决定两项工作怎样排开。"
          },
          links: [
            ["chat", "认领来自会话"],
            ["bot", "同样要检查"],
            ["files", "路径在这里"]
          ]
        },
        workflows: {
          role: "可复用流程",
          sentence: "把步骤和依赖存成模板。固定步骤可以跑脚本，需要判断的阶段可以指定 Expert。下次换份材料，沿用同一套流程。",
          demo: {
            input: "输入",
            inputColon: "：",
            stages: ["解析输入", "起草回复", "送交评审"],
            loopNote: "修订回路：评审 → 起草",
            steps: [
              "就绪——每次点击推进一个阶段。",
              "阶段 1——附件已解析为文本和表格。",
              "阶段 2——挂载的专家起草了回复。",
              "评审返回：需要一处修订——回到起草。",
              "起草二轮，仍由同一位专家负责。",
              "已交付——回复落入该项目的 Files。"
            ],
            advanceBtn: "推进一个阶段",
            rerunBtn: "换 v2 输入重跑",
            caption: "阶段既可以是脚本，也可以是挂载的专家——整张图保持可复用。"
          },
          links: [
            ["experts", "阶段可指定"],
            ["files", "交付物入项目"],
            ["chat", "输入框可运行"]
          ]
        },
        experts: {
          role: "专业配置",
          sentence: "Expert 把某项工作需要的知识、技能和工具放在一份配置里。在 Super Agent 模式下，主对话负责协调，执行任务的子 Agent 按分工加载配置。",
          demo: {
            copywriter: "文案",
            reviewer: "评审",
            toolsOf: "工具",
            styleGuide: "风格手册",
            toneSheet: "语气卡",
            checklist: "核对清单",
            handBtn: "把风格手册交给评审",
            returnBtn: "还给文案",
            caption: "工具属于档案——改档案，就是改谁拿到这件工具。"
          },
          links: [
            ["workflows", "每个阶段一位"],
            ["market", "工具从这里挑"],
            ["bot", "为子 Agent 选配置"]
          ]
        },
        market: {
          role: "能力目录",
          sentence: "从 Market 找到 Computer Use、Experts、Skills 和 Apps。添加能力后，可以按任务选用，例如给写作专家配上会议纪要技能。",
          demo: {
            cats: [
              ["Computer Use", "接管桌面应用"],
              ["Experts", "现成档案"],
              ["Skills", "任务指令"],
              ["Apps", "内置应用"]
            ],
            skill: "会议记录技能",
            copywriter: "文案",
            enableBtn: "启用",
            selectBtn: "选给「文案」档案",
            enabledNote: "已启用——各档案可主动选用。",
            selectedNote: "已选入——「文案」档案带上了这项技能。",
            reset: "重来",
            caption: "先启用，再由档案主动选用——不会全员下发。"
          },
          links: [
            ["experts", "档案按需选用"],
            ["bot", "按需选用"],
            ["files", "应用随项目存取"]
          ]
        },
        files: {
          role: "项目文件",
          sentence: "打开项目文件夹，就能在一处找到原始材料、过程文件和最终交付物。",
          demo: {
            tabs: ["团队官网", "发布活动"],
            siteFiles: ["brief.docx", "notes.md"],
            launchFiles: ["run-sheet.md"],
            cloneBtn: "把 brief.docx 复制到「发布活动」",
            clonedNote: "已复制——切到「发布活动」就能看到。",
            copySuffix: "(副本)",
            undo: "撤销复制",
            caption: "项目只是一个身份和文件夹——从来不是一道门。"
          },
          links: [
            ["tasks", "写域指向这里"],
            ["chat", "附件存这里"],
            ["workflows", "交付物入运行"]
          ]
        }
      }
    },

    "zh-TW": {
      chrome: {
        navLabel: "工作台層級",
        detailLabel: "模組詳情",
        linksTitle: "關聯模組",
        foot: "這裡使用預設資料，每個範例都可以重新體驗。",
        selected: "已選取 {m}"
      },
      layers: [
        { name: "入口" },
        { name: "組織工作" },
        { name: "資源與檔案" }
      ],
      modules: {
        chat: {
          role: "話題會話",
          sentence: "圍繞一件事開個 Chat，附上資料就能開始。接著追問，前面的對話仍在。",
          demo: {
            asks: [
              "兩位試用者都去哪裡找下載按鈕了？",
              "那我們先試哪項改動？"
            ],
            replies: [
              "都在報告預覽裡找過。第一位在頁面旁邊找，第二位在預覽區裡面找。",
              "先把下載入口放在預覽旁，請這兩位試用者再找一次。"
            ],
            newChatBtn: "新開對話",
            caption: "接著再問一句，看看上一輪的資料如何用在下一步。"
          },
          links: [
            ["bot", "由你決定"],
            ["workflows", "輸入框可執行"],
            ["files", "附件存這裡"]
          ]
        },
        bot: {
          role: "長期記憶",
          sentence: "明天回來找同一個 Bot，它可以讀回已儲存的筆記和偏好，接續上次的工作。",
          demo: {
            mem: ["簡報只寫一頁", "結論放在開頭"],
            paused: "昨天，你和 Bot 定下了這份意見簡報的格式。",
            resumed: "今天的簡報沿用這個格式。第一句就提出建議，把下載入口放在預覽旁做一次試用。",
            resumeBtn: "第二天回來",
            pauseBtn: "回看昨天的約定",
            caption: "同一個 Bot 會用到這兩項已儲存的偏好。"
          },
          links: [
            ["chat", "隨時新開"],
            ["tasks", "認領宣告寫域"],
            ["market", "按需挑工具"]
          ]
        },
        tasks: {
          role: "認領與排序",
          sentence: "把工作拆成幾項後，可以登記、排序。會話認領任務時要說明會修改哪些檔案，路徑重疊時會看到衝突提示。",
          demo: {
            anna: "Anna 的 Chat",
            ben: "Ben 的 Bot",
            annaScope: "認領 notes.md",
            claimBtn: "Ben 的 Bot 認領 notes.md",
            requested: "申請寫入 notes.md",
            conflict: "Anna 已認領 notes.md，Ben 也想修改這個檔案。",
            takeBtn: "停止 Anna 的任務並移交",
            released: "已釋出 notes.md",
            transferred: "Anna 的任務已停止並釋出 notes.md，Ben 的 Bot 現在已認領這個檔案。",
            waitBtn: "Ben 等待，釋出後重試",
            switchBtn: "Ben 改認領 actions.csv",
            resolvedWait: "等 Anna 的任務完成、路徑釋出後，Ben 再重試 notes.md。",
            resolvedSwitch: "不衝突——notes.md 與 actions.csv 是兩個不同路徑。",
            benScopeSwitch: "認領 actions.csv",
            benScopeWait: "稍後重試 notes.md",
            reset: "重演",
            caption: "由你決定兩項工作如何安排。"
          },
          links: [
            ["chat", "認領來自對話"],
            ["bot", "同樣要檢查"],
            ["files", "路徑在這裡"]
          ]
        },
        workflows: {
          role: "可複用流程",
          sentence: "把步驟和依賴關係存成範本。固定步驟可執行指令碼，需要判斷的階段可指定 Expert。下次換份資料，沿用同一套流程。",
          demo: {
            input: "輸入",
            inputColon: "：",
            stages: ["解析輸入", "起草回覆", "送交評審"],
            loopNote: "修訂回路：評審 → 起草",
            steps: [
              "就緒——每次點擊推進一個階段。",
              "階段 1——附件已解析為文字和表格。",
              "階段 2——掛載的專家起草了回覆。",
              "評審返回：需要一處修訂——回到起草。",
              "起草第二輪，仍由同一位專家負責。",
              "已交付——回覆落入該專案的 Files。"
            ],
            advanceBtn: "推進一個階段",
            rerunBtn: "換 v2 輸入重跑",
            caption: "階段既可以是指令碼，也可以是掛載的專家——整張圖保持可複用。"
          },
          links: [
            ["experts", "階段可指定"],
            ["files", "交付物入專案"],
            ["chat", "輸入框可執行"]
          ]
        },
        experts: {
          role: "專業設定",
          sentence: "Expert 把一項工作需要的知識、技能和工具放在同一份設定裡。在 Super Agent 模式下，主對話負責協調，執行任務的子 Agent 按分工載入設定。",
          demo: {
            copywriter: "文案",
            reviewer: "評審",
            toolsOf: "工具",
            styleGuide: "風格手冊",
            toneSheet: "語氣卡",
            checklist: "核對清單",
            handBtn: "把風格手冊交給評審",
            returnBtn: "還給文案",
            caption: "工具屬於檔案——改檔案，就是改誰拿到這項工具。"
          },
          links: [
            ["workflows", "每個階段一位"],
            ["market", "工具從這裡挑"],
            ["bot", "為子 Agent 選設定"]
          ]
        },
        market: {
          role: "能力目錄",
          sentence: "從 Market 找到 Computer Use、Experts、Skills 和 Apps。加入能力後可按任務選用，例如為寫作專家配上會議紀錄技能。",
          demo: {
            cats: [
              ["Computer Use", "接管桌面應用程式"],
              ["Experts", "現成檔案"],
              ["Skills", "任務指令"],
              ["Apps", "內建應用程式"]
            ],
            skill: "會議記錄技能",
            copywriter: "文案",
            enableBtn: "啟用",
            selectBtn: "選給「文案」檔案",
            enabledNote: "已啟用——各檔案可主動選用。",
            selectedNote: "已選入——「文案」檔案帶上了這項技能。",
            reset: "重來",
            caption: "先啟用，再由檔案主動選用——不會全員下發。"
          },
          links: [
            ["experts", "檔案按需選用"],
            ["bot", "按需選用"],
            ["files", "應用隨專案存取"]
          ]
        },
        files: {
          role: "專案檔案",
          sentence: "開啟專案資料夾，就能在一處找到原始資料、過程檔案和最終交付物。",
          demo: {
            tabs: ["團隊官網", "發表活動"],
            siteFiles: ["brief.docx", "notes.md"],
            launchFiles: ["run-sheet.md"],
            cloneBtn: "把 brief.docx 複製到「發表活動」",
            clonedNote: "已複製——切到「發表活動」就能看到。",
            copySuffix: "(副本)",
            undo: "撤銷複製",
            caption: "專案只是一個身分和資料夾——從來不是一道門。"
          },
          links: [
            ["tasks", "寫域指向這裡"],
            ["chat", "附件存這裡"],
            ["workflows", "交付物入執行"]
          ]
        }
      }
    }
  };

  /* ------------------------------------------------------------- utilities */
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) { node.className = cls; }
    if (text != null) { node.textContent = text; }
    return node;
  }

  function firstButton(node) {
    var kids = node.children || [];
    for (var i = 0; i < kids.length; i++) {
      if (kids[i].tagName === "BUTTON") { return kids[i]; }
      var found = firstButton(kids[i]);
      if (found) { return found; }
    }
    return null;
  }

  function normalizeLocale(value) {
    var raw = String(value || "").toLowerCase();
    if (!raw) { return null; }
    if (raw.indexOf("zh") === 0) {
      if (raw.indexOf("tw") > -1 || raw.indexOf("hant") > -1 ||
          raw.indexOf("hk") > -1 || raw.indexOf("mo") > -1) { return "zh-TW"; }
      return "zh-CN";
    }
    if (raw.indexOf("en") === 0) { return "en"; }
    return "en";
  }

  function detectLocale() {
    return normalizeLocale(document.documentElement.getAttribute("lang")) || "en";
  }

  /* ---------------------------------------------------------- demo builders */
  var DEMOS = {
    /* Two turns of the SAME chat: the follow-up reply reads the first turn.
     * A new chat — not a new message — is the only fresh start. */
    chat: function (host, st, c, ctx) {
      if (st.turn > 0) {
        var thread = el("div", "aw-thread");
        thread.appendChild(el("div", "aw-bubble is-user aw-in", c.asks[0]));
        thread.appendChild(el("div", "aw-bubble is-bot aw-in", c.replies[0]));
        if (st.turn > 1) {
          thread.appendChild(el("div", "aw-bubble is-user aw-in", c.asks[1]));
          thread.appendChild(el("div", "aw-bubble is-bot aw-in", c.replies[1]));
        }
        host.appendChild(thread);
      }
      var asks = el("div", "aw-asks");
      if (st.turn < 2) {
        var b = el("button", "aw-btn aw-btn--primary", c.asks[st.turn]);
        b.type = "button";
        b.addEventListener("click", function () { st.turn += 1; ctx.rerender(); });
        asks.appendChild(b);
      } else {
        var reset = el("button", "aw-reset", c.newChatBtn);
        reset.type = "button";
        reset.addEventListener("click", function () { st.turn = 0; ctx.rerender(); });
        asks.appendChild(reset);
      }
      host.appendChild(asks);
      host.appendChild(el("p", "aw-caption", c.caption));
    },

    bot: function (host, st, c, ctx) {
      var chips = el("div", "aw-memchips");
      c.mem.forEach(function (m) {
        chips.appendChild(el("span", "aw-memchip" + (st.running ? " is-lit" : ""), m));
      });
      host.appendChild(chips);
      var stateLine = el("p", "aw-botstate" + (st.running ? " is-running" : ""),
        st.running ? c.resumed : c.paused);
      if (st.running) { stateLine.classList.add("aw-in"); }
      host.appendChild(stateLine);
      var b = el("button", "aw-btn aw-btn--primary", st.running ? c.pauseBtn : c.resumeBtn);
      b.type = "button";
      b.addEventListener("click", function () { st.running = !st.running; ctx.rerender(); });
      host.appendChild(b);
      host.appendChild(el("p", "aw-caption", c.caption));
    },

    /* Write scopes are FILE PATHS. The same notes.md conflicts; Ben either
     * waits and retries after release, or claims a separate actions.csv. */
    tasks: function (host, st, c, ctx) {
      function row(who, scope, cls) {
        var r = el("div", "aw-row");
        r.appendChild(el("span", "aw-who", who));
        r.appendChild(el("span", "aw-badge " + cls, scope));
        return r;
      }
      var handedOver = st.stage === "transferred";
      host.appendChild(row(c.anna, handedOver ? c.released : c.annaScope, handedOver ? "is-neutral" : "is-ok"));
      if (st.stage === "idle") {
        var r2 = el("div", "aw-row");
        r2.appendChild(el("span", "aw-who", c.ben));
        var claim = el("button", "aw-btn aw-btn--ghost", c.claimBtn);
        claim.type = "button";
        claim.addEventListener("click", function () { st.stage = "conflict"; ctx.rerender(); });
        r2.appendChild(claim);
        host.appendChild(r2);
      } else if (st.stage === "conflict") {
        host.appendChild(row(c.ben, c.requested, "is-warn"));
        var warn = el("div", "aw-conflict aw-in");
        warn.appendChild(el("span", "aw-badge is-warn", c.conflict));
        var acts = el("div", "aw-asks");
        var wait = el("button", "aw-btn aw-btn--primary", c.waitBtn);
        wait.type = "button";
        wait.addEventListener("click", function () { st.stage = "wait"; ctx.rerender(); });
        var swap = el("button", "aw-btn aw-btn--ghost", c.switchBtn);
        swap.type = "button";
        swap.addEventListener("click", function () { st.stage = "switch"; ctx.rerender(); });
        var handover = el("button", "aw-btn aw-btn--secondary", c.takeBtn);
        handover.type = "button";
        handover.addEventListener("click", function () { st.stage = "transferred"; ctx.rerender(); });
        acts.appendChild(wait); acts.appendChild(handover); acts.appendChild(swap);
        warn.appendChild(acts);
        host.appendChild(warn);
      } else {
        var result = {
          switch: [c.benScopeSwitch, 'is-ok', c.resolvedSwitch],
          wait: [c.benScopeWait, 'is-neutral', c.resolvedWait],
          transferred: [c.annaScope, 'is-ok', c.transferred]
        }[st.stage];
        host.appendChild(row(c.ben, result[0], result[1]));
        host.appendChild(el("p", "aw-resolved aw-in", result[2]));
        var reset = el("button", "aw-reset", c.reset);
        reset.type = "button";
        reset.addEventListener("click", function () { st.stage = "idle"; ctx.rerender(); });
        host.appendChild(reset);
      }
      host.appendChild(el("p", "aw-caption", c.caption));
    },

    workflows: function (host, st, c, ctx) {
      /* In-place refresh so stage highlights transition rather than rebuild. */
      var inputChip = el("span", "aw-inputchip", "");
      var stages = el("div", "aw-stagerow");
      var nodes = c.stages.map(function (name, i) {
        if (i > 0) { stages.appendChild(el("span", "aw-stageconn", "")); }
        var n = el("span", "aw-node", name);
        stages.appendChild(n);
        return n;
      });
      var loop = el("span", "aw-loopnote", c.loopNote);
      var status = el("p", "aw-statusline", "");
      var mainBtn = el("button", "aw-btn aw-btn--primary", "");
      mainBtn.type = "button";
      var inputRow = el("p", "aw-inputrow", null);
      inputRow.appendChild(el("span", "aw-inputlabel", c.input + (c.inputColon || ":")));
      inputRow.appendChild(inputChip);
      host.appendChild(inputRow);
      host.appendChild(stages);
      host.appendChild(loop);
      host.appendChild(status);
      host.appendChild(mainBtn);
      host.appendChild(el("p", "aw-caption", c.caption));

      function refresh(newAnimation) {
        inputChip.textContent = st.input === 2 ? "feedback-brief-v2.docx" : "feedback-brief-v1.docx";
        nodes.forEach(function (n, i) {
          n.classList.remove("is-active", "is-done");
          if (st.step === 0) { return; }
          if (i < st.step - 1 && !(st.step === 4 && i === 2)) { n.classList.add("is-done"); }
          if (st.step === 1 && i === 0) { n.classList.add("is-active"); }
          if (st.step === 2 && i === 1) { n.classList.add("is-active"); }
          if ((st.step === 3 || st.step === 4) && i === (st.step === 4 ? 1 : 2)) { n.classList.add("is-active"); }
          if (st.step === 5 && i === 2) { n.classList.add("is-active"); }
        });
        if (st.step === 3) { nodes[1].classList.add("is-done"); }
        loop.classList.toggle("is-lit", st.step === 3 || st.step === 4);
        status.textContent = c.steps[st.step];
        if (newAnimation) {
          status.classList.remove("aw-in");
          void status.offsetWidth;
          status.classList.add("aw-in");
        }
        mainBtn.textContent = st.step >= 5 ? c.rerunBtn : c.advanceBtn;
      }
      mainBtn.addEventListener("click", function () {
        if (st.step >= 5) { st.step = 0; st.input = 2; }
        else { st.step += 1; }
        refresh(true);
      });
      refresh(false);
    },

    experts: function (host, st, c, ctx) {
      function card(name, tools, movedFlag) {
        var cardEl = el("div", "aw-profilecard");
        cardEl.appendChild(el("span", "aw-profilename", name));
        cardEl.appendChild(el("span", "aw-toolsof", c.toolsOf));
        var list = el("div", "aw-toollist");
        tools.forEach(function (t, i) {
          list.appendChild(el("span", "aw-toolchip" + (movedFlag && i === 0 ? " is-new aw-in" : ""), t));
        });
        cardEl.appendChild(list);
        return cardEl;
      }
      var grid = el("div", "aw-profiles");
      if (!st.moved) {
        grid.appendChild(card(c.copywriter, [c.styleGuide, c.toneSheet], false));
        grid.appendChild(card(c.reviewer, [c.checklist], false));
      } else {
        grid.appendChild(card(c.copywriter, [c.toneSheet], false));
        grid.appendChild(card(c.reviewer, [c.checklist, c.styleGuide], true));
      }
      host.appendChild(grid);
      var b = el("button", "aw-btn aw-btn--primary", st.moved ? c.returnBtn : c.handBtn);
      b.type = "button";
      b.addEventListener("click", function () { st.moved = !st.moved; ctx.rerender(); });
      host.appendChild(b);
      host.appendChild(el("p", "aw-caption", c.caption));
    },

    /* Enable makes an item selectable; a profile then selects it deliberately.
     * No blanket rollout to every Bot or Expert. */
    market: function (host, st, c, ctx) {
      var tiles = el("div", "aw-tiles");
      c.cats.forEach(function (cat) {
        var t = el("div", "aw-tile");
        t.appendChild(el("span", "aw-tilename", cat[0]));
        t.appendChild(el("span", "aw-tiledesc", cat[1]));
        tiles.appendChild(t);
      });
      host.appendChild(tiles);
      var row = el("div", "aw-skillrow");
      row.appendChild(el("span", "aw-skillname", c.skill));
      if (!st.enabled) {
        var enable = el("button", "aw-btn aw-btn--primary", c.enableBtn);
        enable.type = "button";
        enable.addEventListener("click", function () { st.enabled = true; ctx.rerender(); });
        row.appendChild(enable);
      } else if (!st.selected) {
        var select = el("button", "aw-btn aw-btn--primary", c.selectBtn);
        select.type = "button";
        select.addEventListener("click", function () { st.selected = true; ctx.rerender(); });
        row.appendChild(select);
      }
      host.appendChild(row);
      if (st.enabled && !st.selected) {
        host.appendChild(el("p", "aw-resolved aw-in", c.enabledNote));
      } else if (st.selected) {
        host.appendChild(el("p", "aw-resolved aw-in", c.selectedNote));
        var picked = el("div", "aw-row aw-in");
        picked.appendChild(el("span", "aw-who", c.copywriter));
        picked.appendChild(el("span", "aw-toolchip", c.skill));
        host.appendChild(picked);
        var reset = el("button", "aw-reset", c.reset);
        reset.type = "button";
        reset.addEventListener("click", function () { st.enabled = false; st.selected = false; ctx.rerender(); });
        host.appendChild(reset);
      }
      host.appendChild(el("p", "aw-caption", c.caption));
    },

    files: function (host, st, c, ctx) {
      var tabs = el("div", "aw-tabs");
      c.tabs.forEach(function (name, i) {
        var active = st.project === (i === 0 ? "site" : "launch");
        var t = el("button", "aw-tab" + (active ? " is-on" : ""), name);
        t.type = "button";
        t.setAttribute("aria-pressed", active ? "true" : "false");
        t.addEventListener("click", function () { st.project = i === 0 ? "site" : "launch"; ctx.rerender(); });
        tabs.appendChild(t);
      });
      host.appendChild(tabs);
      var list = el("ul", "aw-filelist");
      var names = st.project === "site" ? c.siteFiles.slice() : c.launchFiles.slice();
      if (st.project === "launch" && st.cloned) { names.push("brief.docx " + c.copySuffix); }
      names.forEach(function (name, i) {
        var li = el("li", "aw-file" + (st.project === "launch" && st.cloned && i === names.length - 1 ? " is-new aw-in" : ""), name);
        list.appendChild(li);
      });
      host.appendChild(list);
      if (!st.cloned) {
        var b = el("button", "aw-btn aw-btn--primary", c.cloneBtn);
        b.type = "button";
        b.addEventListener("click", function () { st.cloned = true; ctx.rerender(); });
        host.appendChild(b);
      } else {
        host.appendChild(el("p", "aw-resolved aw-in", c.clonedNote));
        var undo = el("button", "aw-reset", c.undo);
        undo.type = "button";
        undo.addEventListener("click", function () { st.cloned = false; ctx.rerender(); });
        host.appendChild(undo);
      }
      host.appendChild(el("p", "aw-caption", c.caption));
    }
  };

  /* --------------------------------------------------------------- mounting */
  function mount(element, options) {
    var host = typeof element === "string" ? document.querySelector(element) : element;
    if (!host || !host.appendChild) {
      throw new Error("SidaAgentWorkspace.mount: an element (or selector) is required.");
    }
    options = options || {};

    var state = {
      locale: normalizeLocale(options.locale) || detectLocale(),
      module: "chat",
      demo: {
        chat: { turn: 1 }, /* first turn pre-shown: default view opens with visible data */
        bot: { running: false },
        tasks: { stage: "idle" },
        workflows: { step: 0, input: 1 },
        experts: { moved: false },
        market: { enabled: false, selected: false },
        files: { project: "site", cloned: false }
      }
    };

    var root = el("section", "aw-root");
    root.setAttribute("lang", state.locale);
    root.setAttribute("data-aw-locale", state.locale);

    /* two-column explorer — the parent page provides the section title */
    var frame = el("div", "aw-frame");

    var nav = el("nav", "aw-nav");
    var chipRefs = {};
    LAYERS.forEach(function (layer, i) {
      var group = el("div", "aw-layergroup");
      group.appendChild(el("span", "aw-layername", ""));
      var chipRow = el("div", "aw-layerchips");
      layer.modules.forEach(function (key) {
        var chip = el("button", "aw-chip");
        chip.type = "button";
        chip.setAttribute("aria-pressed", "false");
        chip.setAttribute("data-aw-key", key);
        chip.appendChild(el("span", "aw-chipname", CANONICAL[key]));
        chip.appendChild(el("span", "aw-chiprole", ""));
        chip.addEventListener("click", function () { select(key, "chip"); });
        chipRefs[key] = chip;
        chipRow.appendChild(chip);
      });
      group.appendChild(chipRow);
      nav.appendChild(group);
    });
    frame.appendChild(nav);

    var detailHost = el("div", "aw-detail");
    detailHost.setAttribute("role", "region");
    frame.appendChild(detailHost);
    root.appendChild(frame);

    var status = el("p", "aw-sr");
    status.setAttribute("aria-live", "polite");
    root.appendChild(status);

    var foot = el("footer", "aw-foot", "");
    root.appendChild(foot);

    host.innerHTML = "";
    host.appendChild(root);

    function applySelection() {
      KEYS.forEach(function (key) {
        var on = key === state.module;
        chipRefs[key].setAttribute("aria-pressed", on ? "true" : "false");
        chipRefs[key].classList.toggle("is-on", on);
      });
    }

    function announce() {
      var L = LOC[state.locale];
      status.textContent = L.chrome.selected.replace("{m}", CANONICAL[state.module]);
    }

    function renderDetail() {
      var L = LOC[state.locale];
      var md = L.modules[state.module];
      detailHost.innerHTML = "";
      detailHost.setAttribute("aria-label", L.chrome.detailLabel + ": " + CANONICAL[state.module]);

      var panel = el("article", "aw-panel");
      var panelHead = el("header", "aw-panelhead");
      var modName = el("h3", "aw-modname", CANONICAL[state.module]);
      modName.setAttribute("tabindex", "-1");
      panelHead.appendChild(modName);
      panelHead.appendChild(el("span", "aw-modlayer",
        L.layers[LAYER_OF[state.module]].name + " · " + md.role));
      panel.appendChild(panelHead);
      panel.appendChild(el("p", "aw-sentence", md.sentence));

      var demoHost = el("div", "aw-demo");
      panel.appendChild(demoHost);
      var ctx = {
        /* Re-render the demo in place; if the clicked button is gone after
         * the re-render, keep focus inside the demo on its first control. */
        rerender: function () {
          var active = document.activeElement;
          var hadFocus = !!(active && active.nodeType === 1 && demoHost.contains(active));
          demoHost.innerHTML = "";
          DEMOS[state.module](demoHost, state.demo[state.module], md.demo, ctx);
          if (hadFocus) {
            var target = firstButton(demoHost);
            if (target) { target.focus(); }
            else { chipRefs[state.module].focus(); }
          }
        },
        select: function (key) { select(key, "link"); }
      };
      DEMOS[state.module](demoHost, state.demo[state.module], md.demo, ctx);

      var links = el("div", "aw-links");
      links.appendChild(el("span", "aw-linkstitle", L.chrome.linksTitle));
      md.links.forEach(function (pair) {
        var chip = el("button", "aw-linkchip");
        chip.type = "button";
        chip.appendChild(el("b", null, CANONICAL[pair[0]]));
        chip.appendChild(el("span", "aw-linkhint", pair[1]));
        chip.addEventListener("click", function () { select(pair[0], "link"); });
        links.appendChild(chip);
      });
      panel.appendChild(links);
      detailHost.appendChild(panel);
    }

    function updateNavTexts() {
      var L = LOC[state.locale];
      nav.setAttribute("aria-label", L.chrome.navLabel);
      foot.textContent = L.chrome.foot;
      var groups = nav.querySelectorAll(".aw-layergroup");
      Array.prototype.forEach.call(groups, function (group, i) {
        group.querySelector(".aw-layername").textContent = L.layers[i].name;
        Array.prototype.forEach.call(group.querySelectorAll(".aw-chip"), function (chip) {
          var key = chip.getAttribute("data-aw-key");
          chip.querySelector(".aw-chiprole").textContent = L.modules[key].role;
          chip.setAttribute("aria-label", CANONICAL[key] + " — " + L.modules[key].role);
        });
      });
    }

    function select(key, source) {
      key = String(key || "").toLowerCase();
      if (KEYS.indexOf(key) === -1) { return false; }
      state.module = key;
      applySelection();
      renderDetail();
      announce();
      if (source === "link") {
        detailHost.querySelector(".aw-modname").focus({ preventScroll: false });
      } else if (source === "chip") {
        /* focus stays on the chip the visitor pressed */
      } else if (root.contains(document.activeElement) && document.activeElement !== document.body) {
        detailHost.querySelector(".aw-modname").focus({ preventScroll: false });
      }
      return true;
    }

    function setLocale(locale) {
      var next = normalizeLocale(locale);
      if (!next) { return state.locale; }
      state.locale = next;
      root.setAttribute("lang", next);
      root.setAttribute("data-aw-locale", next);
      updateNavTexts();
      renderDetail();
      announce();
      return state.locale;
    }

    /* roving arrows across the layer navigation */
    nav.addEventListener("keydown", function (ev) {
      var target = ev.target;
      if (!target || !target.classList || target.className.indexOf("aw-chip") === -1) { return; }
      var key = target.getAttribute("data-aw-key");
      var idx = KEYS.indexOf(key);
      var next = null;
      if (ev.key === "ArrowDown" || ev.key === "ArrowRight") { next = KEYS[idx + 1]; }
      else if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") { next = KEYS[idx - 1]; }
      else if (ev.key === "Home") { next = KEYS[0]; }
      else if (ev.key === "End") { next = KEYS[KEYS.length - 1]; }
      if (next) {
        ev.preventDefault();
        chipRefs[next].focus();
      }
    });

    updateNavTexts();
    applySelection();
    renderDetail();
    announce();

    return {
      setLocale: setLocale,
      selectModule: function (key) { return select(key); }
    };
  }

  window.SidaAgentWorkspace = { mount: mount };
})();
