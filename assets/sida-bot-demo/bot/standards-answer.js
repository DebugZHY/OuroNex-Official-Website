/* Citation numbers identify passages; two passages can share a document. */
const SidaStandardsAnswer = (() => {
  const steel = {code:'HK Steel Code 2011', title:'Structural Use of Steel (2023 Edition)', url:'https://www.bd.gov.hk/doc/en/resources/codes-and-references/code-and-design-manuals/SUOS2011.pdf'};
  const passages = [
    {...steel, clause:'4.3.1 · Table 4.2', page:64},
    {...steel, clause:'9.3.1.2', page:202},
    {code:'PNAP APP-168', title:'April 2026 amendments', clause:'Appendix A', page:3, url:'https://www.bd.gov.hk/doc/en/resources/codes-and-references/practice-notes-and-circular-letters/pnap/APP/APP168.pdf'},
    {code:'SCI P398', title:'Moment-resisting joints to Eurocode 3', clause:'Foreword', page:5, url:'https://steelconstruction.info/upload/Wiki-Files/5/5d/SCI_P398.pdf'}
  ];
  const href = p => `${p.url}#page=${p.page}`;
  const report = [
    'Use **1.4G + 1.6Q** for adverse dead and imposed loads in the ultimate gravity check. [1]',
    'For standard holes, the maximum bolt pitch is the lesser of 12t and 150 mm, using the thinner connected plate. Here **150 mm governs**. [2]',
    'The April 2026 amendments leave these checks unchanged. [3] Use SCI P398 for the end-plate resistance check. [4]'
  ].join('\n\n');
  const icons = {
    "book": [
        "M12 5v16",
        "M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z"
    ],
    "file": [
        "M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z",
        "M14 2v5a1 1 0 0 0 1 1h5",
        "M10 9H8",
        "M16 13H8",
        "M16 17H8"
    ],
    "chevron": [
        "m6 9 6 6 6-6"
    ]
};
  function render(React,text,streaming) {
    const h=React.createElement;
    const cited = passages.filter((p,i)=>text.includes(`[${i+1}]`));
    const icon=name=>h('svg',{className:`sc-doc-icon sc-doc-${name}`,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},icons[name].map(d=>h('path',{key:d,d})));
    const link=(p,kind,children,label)=>h('a',{key:href(p),className:`sc-doc-${kind}`,href:href(p),target:'_blank',rel:'noopener noreferrer',title:p.title,'aria-label':label},children);
    function chip(p,full) {
      const label=[p.code,full && p.title,`§${p.clause}`,`p.${p.page}`].filter(Boolean).join(' · ');
      return link(p,'chip',h(React.Fragment,null,icon('book'),h('span',null,label)),label);
    }
    function paragraph(line,index) {
      return h('p',{key:index},line.split(/(\[\d+\]|\*\*[^*]+\*\*)/g).map((part,i)=>{
        if(part.startsWith('**') && part.endsWith('**')) return h('strong',{key:i},part.slice(2,-2));
        const number=/^\[(\d+)\]$/.exec(part);
        if(!number) return part;
        const p=passages[Number(number[1])-1];
        return link(p,'marker',number[1],`Citation ${number[1]}, ${p.code}, ${p.clause}, page ${p.page}`);
      }));
    }
    return h('div',{className:'bt-astack'},h('div',{className:'bt-bubble sc-doc-answer'},
      h('div',{className:'sc-doc-primary'},h('span',null,'Primary source'),chip(passages[0],true)),
      h('div',{className:'sc-doc-prose','aria-busy':streaming||undefined},text.split('\n\n').map(paragraph)),
      !streaming && h('div',{className:'sc-doc-chips'},cited.map(p=>chip(p,false))),
      !streaming && h('details',{className:'sc-doc-evidence'},
        h('summary',null,icon('file'),`${cited.length} sources · ${new Set(cited.map(p=>p.url)).size} ${new Set(cited.map(p=>p.url)).size===1?'document':'documents'}`,icon('chevron')),
        h('ol',null,cited.map(p=>h('li',{key:href(p)},link(p,'row',h(React.Fragment,null,
          h('span',{className:'sc-doc-number'},passages.indexOf(p)+1),h('span',null,h('b',null,p.code),' ',h('span',{className:'sc-doc-clause'},`§${p.clause}`),' ',h('span',{className:'sc-doc-page-tag'},`p.${p.page}`),h('small',null,p.title))),`Open ${p.code}, ${p.clause}, page ${p.page}`)))),
        h('footer',null,'Select a source to open the official document at the cited page.'))));
  }
  return {report,render};
})();
