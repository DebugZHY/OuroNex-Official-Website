/* Timed replies use SIDA's native chat items. Opening a conversation only changes the view. */
window.sidaGroupChat = (() => {
  const names = new Map(window.SIDA_SHOWCASE_BOTS.map(bot => [bot.botId, bot.displayName]));
  const history = new Map();
  const listeners = new Set();
  const members = new Set(Object.values(TEAM).map(p=>p.id).filter(id=>id!==MAIN_ID));
  const states = new Map();

  let revision = 0, started = false, awaiting = false, finished = false, greeting;
  let draft = null;
  const statusListeners = new Set();
  let workingSnapshot = '[]';
  const filename = 'Project-requirements.pdf';
  const request = 'SIDA, please organise the team to review our two-storey steel frame using the attached requirements. Find a lighter floor beam, check its connection against the Hong Kong steel code, and send me the model, drawings and a cost estimate.';
  const changed = () => { revision++; listeners.forEach(fn=>fn()); };
  const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
  function setStatus(id,state) {
    if ((states.get(id) ?? 'idle') === state) return;
    states.set(id,state);
    workingSnapshot = JSON.stringify([...states].filter(([,value]) => value === 'working').map(([key]) => key));
    statusListeners.forEach(notify => notify());
    changed();
  }

  function append(thread,data) {
    const item = {...data,time:Date.now(),seq:revision};
    history.set(thread,[...(history.get(thread) || []),item]); changed(); return item;
  }
  async function say(thread,botId,text,phase,stage,uploads,standardsAnswer=false) {
    const specialistReply = thread === botId && members.has(botId);
    const units = specialistReply ? text.match(/\S+[ \t]*|\s+/g) : text.match(/\[[^\]\n]*\]\([^\n]*?\)|[\s\S]/g);
    const item=append(thread,{kind:thread===botId?'bot':'post',botId,text:'',phase,stage,uploads,standardsAnswer,streaming:true});

    const step = specialistReply ? 2 : 5;
    for (let i=0;i<units.length;i+=step) {
      const chunk = units.slice(i,i+step).join('');
      item.text+=chunk; changed();
      if (specialistReply) {
        if (i + step < units.length) {
          const delay = /[.!?]\s*$|\n/.test(chunk) ? 110 : /[,;:]\s*$/.test(chunk) ? 65 : 36 + Math.min(chunk.length,18);
          await wait(delay);
        }
      } else await wait(42);
    }
    item.streaming=false; changed();
  }
  function submit(thread,botId,files,stage) {
    const text=files.map(id=>`- [${SHOWCASE_FILES[id].name}](#file-${id})`).join('\n');
    append(thread,{kind:'post',botId,text,phase:'files',files,stage});
  }
  const tasks = [
    'Please confirm the Hong Kong load combination and the bolt-spacing limit for our two-storey frame.',
    'Use that design basis to size the floor beams. Please send the governing end forces for the joint check.',
    'Can the trial end plate carry those forces on the UB 610×305×149?',
    'That joint falls short. Try the heavier sections and send back the new end forces.',
    'Check the revised beam with all bolts between the flanges and allow more room beside the web for installation.',
    'Please price the revised member schedule using both rates.'
  ];
  const workNotes = [
    'Table 4.2 covers the gravity case. For the bolt pitch I need the thinner connected plate. I’m checking §9.3.1.2 alongside APP-168.',
    'The service-load run matches the reference within 0.081 mm. Switching to factored loads now. I’ll keep moment, shear and tension together at the governing end.',
    'The trial file gives 927.3 kN·m and 189.6 kN tension at the same end. Taking moments about the compression flange brings demand up to 983.5 kN·m.',
    'Kai’s trial joint ran out of moment resistance. I’m changing the floor beams in the frame model and extracting fresh end forces after each stiffness change.',
    'I’m laying out five rows above and five below the beam centreline. I’ve moved each column 10 mm away from the web and will recheck the end plate.',
    'The floor-beam line has 27 pieces over 162 m. I’m reconciling it with the other five groups before applying the two rates to the same steel quantity.'
  ];

  const replies = [
    SidaStandardsAnswer.report,
    'UB 610×305×149 clears the member checks. At member 13, node 19, the end moment is 927.3 kN·m, with 361.3 kN shear and 189.6 kN tension.',
    'It falls short: 660.4 kN·m resistance against 983.5 kN·m demand once axial tension is included. Please revise the section.',
    'I’ve moved the 27 floor beams to UB 1016×305×222. That saves 26.9 t against the original frame. The revised end moment is 1,080.3 kN·m.',
    'Rev P2 has 20 bolts between the flanges. The largest pitch is 120.3 mm against the 150 mm limit. Moment resistance is 1,197.7 kN·m against 1,154.6 kN·m for gravity ULS.',
    'The schedule totals 238.194 t. At HK$40/kg, the market estimate is HK$9.53 M, about HK$1.08 M below the original. The government schedule gives HK$10.29 M.'
  ];
  const question = {id:'group-budget',header:'Budget',question:'Which steelwork allowance should I carry forward?', options:[{label:'HK$9.53 M',description:'RLB market rate'},{label:'HK$10.29 M',description:'ArchSD S355 schedule rate'}]};
  function roster() { window.dispatchEvent(new StorageEvent('storage',{key:null})); }
  async function run() {
    for (let end = 0; end < request.length + 4; end += 4) {
      draft = {text:request.slice(0,end), filename};
      changed(); await wait(22);
    }
    await wait(350);
    draft = null;
    append(GROUP_ID,{kind:'user',phase:'request',text:request,uploads:[filename]});
    await wait(650);
    for (const [index,stage] of STAGES.entries()) {
      const id = TEAM[stage.who].id;
      const name = names.get(id);
      const files=[stage.file,stage.companion].filter(Boolean);
      if (stage.file==='team-report') files.unshift('steel-model');
      if (stage.file==='team-dwg') files.unshift('team-joint-model');
      setStatus(MAIN_ID,'working');
      await say(GROUP_ID,MAIN_ID,`@${name} ${tasks[index]}`,'assignment',index);

      setStatus(MAIN_ID,'idle'); setStatus(id,'working');
      const first=!history.has(id);
      await say(id,MAIN_ID,`Task from [${window.SIDA_PROJECT_ROOM.name}](#project-room)\n\n${tasks[index]}\n\nInput: ${stage.input}`,'assignment',index,first ? [filename] : undefined);

      await say(id,id,workNotes[index],'analysis',index);
      await wait(180);
      await say(id,id,`${stage.work}\n\nSaved ${files.map(key=>SHOWCASE_FILES[key].name).join(', ')}.`,'result',index,undefined,stage.who==='code');
      submit(id,id,files,index);
      await say(GROUP_ID,id,replies[index],'report',index,undefined,stage.who==='code');
      await wait(260); submit(GROUP_ID,id,files,index);
      setStatus(id,'done'); await wait(800);
    }
    setStatus(MAIN_ID,'working');
    await say(GROUP_ID,MAIN_ID,'The revised connection passes the gravity and bolt-spacing checks. Both budget options use the same member quantities.','summary');
    setStatus(MAIN_ID,'attention');
    awaiting=true;
    window.SIDA_SHOWCASE_ASKING = {...window.SIDA_SHOWCASE_ASKING,[GROUP_ID]:question};
    roster();
  }
  function start() {
    if (started) return;
    started=true;
    setStatus(MAIN_ID,'idle');
    run();
  }
  async function answer(label) {
    if (!awaiting || !question.options.some(option=>option.label===label)) return;
    awaiting=false;
    const {[GROUP_ID]:answered,...remaining}=window.SIDA_SHOWCASE_ASKING;
    window.SIDA_SHOWCASE_ASKING=remaining;
    append(GROUP_ID,{kind:'answer',questions:[question],answers:[{id:question.id,selected:[label]}]});
    setStatus(MAIN_ID,'working'); roster();
    await say(GROUP_ID,MAIN_ID,`I’ve recorded ${label} for the steelwork. Confirm the remaining load cases and installation access before releasing Rev P2 for fabrication.`,'decision');
    finished = true;
    setStatus(MAIN_ID,'done');
    roster();window.dispatchEvent(new CustomEvent('sida-showcase:turn-end',{detail:{botId:MAIN_ID,roomId:GROUP_ID}}));
  }
  return {start,answer,
    get started(){return started;},
    get finished(){return finished;},

    get draft(){return draft;},
    get running(){return started && (states.get(MAIN_ID)==='working' || [...members].some(id=>states.get(id)==='working')) && !!history.get(GROUP_ID)?.some(item=>item.kind==='post');},
    subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);}, snapshot:()=>revision,
    subscribeStatus(fn){statusListeners.add(fn);return ()=>statusListeners.delete(fn);},
    workingSnapshot:()=>workingSnapshot,
    greet(welcome,groups){greeting ??= (async()=>{
      let introFinished;
      try { introFinished = window.parent.frameElement?.sidaIntroFinished; } catch { /* Cross-origin host. */ }
      if (introFinished) await introFinished;
      await say(MAIN_ID,MAIN_ID,welcome,'welcome');
      const heading = `**${window.SIDA_SHOWCASE_QUESTION}**`;
      const menu = append(MAIN_ID,{kind:'bot',phase:'menu',text:[heading,groups[0]].filter(Boolean).join('\n\n'),streaming:true});
      for (const group of groups.slice(1)) {
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) await wait(155);
        menu.text += `\n\n${group}`;
        changed();
      }
      menu.streaming=false;changed();
      /* The options have finished appearing: auto-demo.js waits for exactly this. */
      window.dispatchEvent(new CustomEvent('sida-showcase:menu-ready'));
    })();},
    view(id){return id===MAIN_ID || id===GROUP_ID || members.has(id) ? history.get(id) ?? [] : null;},
    status:id=>states.get(id) ?? 'idle', setStatus, isMember:id=>members.has(id)
  };
})();
