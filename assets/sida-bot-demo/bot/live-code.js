/* Inline change cards replay the recorded patch and checks in the Software Engineer conversation. */
(() => {
  const KEYWORDS = new Set(['def', 'class', 'return', 'if', 'elif', 'else', 'for', 'in', 'is', 'not', 'None', 'with', 'as',
    'import', 'from', 'True', 'False', 'and', 'or', 'while', 'try', 'except', 'raise', 'lambda', 'pass', 'yield']);
  const esc = text => text.replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]);
  const TOKEN = /("""[\s\S]*|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?)|(#.*)|(@\w+)|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_]\w*)\b/g;

  /* Python highlighting for one line; a docstring line counts as a string as a whole. */
  function highlight(line, inDoc) {
    if (inDoc) return `<span class="lc-str">${esc(line)}</span>`;
    let out = '', last = 0;
    for (const m of line.matchAll(TOKEN)) {
      out += esc(line.slice(last, m.index));
      const [text, str, comment, deco, num, word] = m;
      if (str) out += `<span class="lc-str">${esc(text)}</span>`;
      else if (comment) out += `<span class="lc-com">${esc(text)}</span>`;
      else if (deco) out += `<span class="lc-deco">${esc(text)}</span>`;
      else if (num) out += `<span class="lc-num">${esc(text)}</span>`;
      else if (KEYWORDS.has(word)) out += `<span class="lc-kw">${esc(text)}</span>`;
      else if (word === 'self') out += `<span class="lc-self">${esc(text)}</span>`;
      else out += esc(text);
      last = m.index + text.length;
    }
    return out + esc(line.slice(last));
  }

  const cards = new Map();
  const titles = [
    ['Load price rules once', 'Look up the cached price'],
    ['Create the customer index', 'Index incoming customer records', 'Index customers loaded from CSV', 'Look up customers by ID']
  ];
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  function create(id,title,path) {
    const listeners=new Set();
    let revision=0;
    const card={id,title,path,done:false,rows:[],
      subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
      snapshot:()=>revision,
      update(){revision++;listeners.forEach(fn=>fn());}
    };
    cards.set(id,card);return card;
  }
  async function type(card,row,text,alive) {
    const step=reduced()?Infinity:9;
    for(let end=step;end<text.length && alive();end+=step){row.text=text.slice(0,end);card.update();await pause(18);}
    row.text=text;card.update();
  }
  async function play(scene,data,turnKey,post,alive) {
    if (scene==='code-terminal') {
      const card=create(turnKey+'-checks','Verification','Terminal');post(card.id);
      for(const check of data.terminal){
        if(!alive()) return;
        const row={kind:'command',text:''};card.rows.push(row);await type(card,row,'$ '+check.command,alive);
        for(const text of check.output){card.rows.push({kind:'stdout',text});card.update();await pause(reduced()?0:120);}
      }
      card.done=true;card.update();return;
    }
    const fileIndex=Number(scene.split(':')[1]);
    const file=data.files[fileIndex];let offset=0;
    for(const [index,change] of file.edits.entries()){
      if(!alive()) return;
      const card=create(`${turnKey}-${fileIndex}-${index}`,titles[fileIndex][index],file.path);
      card.added=change.insert.length;card.removed=change.remove;
      const from=file.firstLine+change.at;
      card.rows=file.before.slice(change.at,change.at+change.remove).map((text,i)=>({kind:'remove',line:from+i,text}));
      post(card.id);await pause(reduced()?40:350);
      for(const [i,text] of change.insert.entries()){
        if(!alive()) return;
        const row={kind:'add',line:from+offset+i,text:''};card.rows.push(row);
        await type(card,row,text,alive);await pause(reduced()?0:40);
      }
      await pause(reduced()?50:420);card.done=true;card.update();
      offset+=change.insert.length-change.remove;
    }
  }
  function Card({react:R,id}) {
    const card=cards.get(id),h=R.createElement;
    R.useSyncExternalStore(card.subscribe,card.snapshot);
    const body=R.useRef(null);
    R.useLayoutEffect(()=>{if(body.current && !card.done)body.current.scrollTop=body.current.scrollHeight;},[card.rows.length,card.done]);
    const terminal=card.added===undefined;
    return h('details',{className:'lc-card',open:!card.done,'data-edit-id':id,'data-state':card.done?'done':'working'},
      h('summary',null,h('span',{className:'lc-file'},card.path),h('span',{className:'lc-description'},card.title),
        terminal?null:h('span',{className:'lc-count'},`+${card.added} / −${card.removed}`),
        h('span',{className:'lc-state'},card.done?(terminal?'Passed':'Saved'):(terminal?'Running':'Editing'))),
      h('div',{className:terminal?'lc-output':'lc-diff',ref:body,tabIndex:0,'aria-label':card.title},card.rows.map((row,i)=>terminal?
        h('div',{key:i,className:'lc-'+row.kind},row.text):
        h('div',{key:i,className:'lc-line lc-'+row.kind},h('span',{className:'lc-number'},row.line),h('span',{'aria-hidden':true},row.kind==='add'?'+':'−'),h('code',{'data-raw':row.text,dangerouslySetInnerHTML:{__html:highlight(row.text,row.text.includes('"""')) || ' '}})))));
  }
  window.SidaLiveCode={play,Card};
})();
