// One permanent seal per grammar point. Import only proven legacy results:
// daily aggregate counts cannot reconstruct the order of recent attempts.
(function(T){
  "use strict";
  const schools={
    knight:[1,2,3,4,5,11,21,25,26],
    elf:[6,7,8,10,14,22,23,29,34],
    mage:[9,12,13,27,28,30,31,32],
    sylph:[15,16,17,18,19,20,24,33,35]
  };
  for(const id in schools) schools[id]=schools[id].map(n=>"G"+String(n).padStart(2,"0"));
  const owner=new Map(Object.entries(schools).flatMap(([id,list])=>list.map(gp=>[gp,id])));
  function data(S){
    S.mods ||= {};
    let m=S.mods.master7;
    if(!m || typeof m!=="object" || Array.isArray(m)){
      m=S.mods.master7={};
      const history={};
      for(const day of Object.values(S.mods.study?.days||{})){
        for(const [gp,pair] of Object.entries(day?.gps||{})){
          if(!owner.has(gp)||!Array.isArray(pair))continue;
          const [n,k]=pair;
          if(!Number.isSafeInteger(n)||!Number.isSafeInteger(k)||n<1||k<0||k>n)continue;
          const h=history[gp]||=[0,0]; h[0]+=n; h[1]+=k;
        }
      }
      for(const [gp,[n,k]] of Object.entries(history)){
        if(n>=5&&k/n>=.8)m[gp]="seal";
      }
    }
    return m;
  }
  function history(S,gp){
    const v=data(S)[gp];
    return typeof v==="string"&&/^(seal|[01]{0,5})$/.test(v)?v:"";
  }
  function count(S,id){return (schools[id]||[]).filter(gp=>history(S,gp)==="seal").length}
  function awake(S,id){return !!S && Object.hasOwn(schools,id) && count(S,id)>=2}
  function record(S,gp,ok){
    if(!S||!owner.has(gp)||typeof ok!=="boolean")return;
    const prev=history(S,gp);
    if(prev==="seal")return;
    const bits=(prev+(ok?"1":"0")).slice(-5);
    const pass=bits.length===5&&bits.split("1").length>=5;
    data(S)[gp]=pass?"seal":bits;
    const hero=owner.get(gp);
    return {hero,pass,unlocked:pass&&count(S,hero)===2};
  }
  T.Master7={schools,history,count,awake,record};
})(TG);
