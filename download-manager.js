/* SHA3-256 (FIPS 202): Keccak-f[1600], 1088-bit rate, 0x06 domain suffix. */
function sha3_256(bytes) {
  const mask = (1n << 64n) - 1n;
  const offsets = [0,1,62,28,27,36,44,6,55,20,3,10,43,25,39,41,45,15,21,8,18,2,61,56,14];
  const constants = [0x1n,0x8082n,0x800000000000808an,0x8000000080008000n,0x808bn,0x80000001n,0x8000000080008081n,0x8000000000008009n,0x8an,0x88n,0x80008009n,0x8000000an,0x8000808bn,0x800000000000008bn,0x8000000000008089n,0x8000000000008003n,0x8000000000008002n,0x8000000000000080n,0x800an,0x800000008000000an,0x8000000080008081n,0x8000000000008080n,0x80000001n,0x8000000080008008n];
  const state = Array(25).fill(0n);
  const rotate = (value, count) => count === 0 ? value : ((value << BigInt(count)) | (value >> BigInt(64 - count))) & mask;
  const padded = new Uint8Array(Math.ceil((bytes.length + 1) / 136) * 136);
  padded.set(bytes);
  padded[bytes.length] = 0x06;
  padded[padded.length - 1] |= 0x80;
  for (let block = 0; block < padded.length; block += 136) {
    for (let i = 0; i < 136; i++) state[i >> 3] ^= BigInt(padded[block + i]) << BigInt((i % 8) * 8);
    for (const constant of constants) {
      const columns = Array.from({length:5}, (_, x) => state[x] ^ state[x+5] ^ state[x+10] ^ state[x+15] ^ state[x+20]);
      const deltas = columns.map((_, x) => columns[(x+4)%5] ^ rotate(columns[(x+1)%5], 1));
      const lanes = Array(25).fill(0n);
      for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
        const index = x + 5*y;
        lanes[y + 5*((2*x+3*y)%5)] = rotate(state[index] ^ deltas[x], offsets[index]);
      }
      for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) state[x+5*y] = lanes[x+5*y] ^ ((~lanes[(x+1)%5+5*y]) & lanes[(x+2)%5+5*y]);
      state[0] ^= constant;
    }
  }
  return Array.from({length:32}, (_, i) => Number((state[i >> 3] >> BigInt((i%8)*8)) & 255n).toString(16).padStart(2,'0')).join('');
}


// Files are fetched from the published repository, verified, then saved as browser Blobs.
(() => {
  'use strict';
  const base='https://raw.githubusercontent.com/michele-tn/skillbridge-studio/main/downloads/';
  const groups={studio:{name:'SkillBridgeStudio.zip',label:'Studio ZIP',type:'application/zip'},python:{name:'sync_and_verify_skills.py',label:'Python synchronizer',type:'text/x-python;charset=utf-8'},updater:{name:'update-taste.ps1',label:'PowerShell updater',type:'text/plain;charset=utf-8'}};
  const panel=document.querySelector('#download-feedback');
  const status=document.querySelector('#download-status');
  const saveFile=document.querySelector('#save-archive');
  const saveChecksum=document.querySelector('#save-checksum');
  const retry=document.querySelector('#retry-download');
  const source=document.querySelector('#download-source');
  let busy=false;
  let request=null;
  let aborter=null;
  let urls=[];
  const release=()=>{urls.forEach(url=>URL.revokeObjectURL(url));urls=[];};
  async function digest(bytes){
    if(typeof Worker==='undefined')return sha3_256(bytes);
    const code=sha3_256.toString()+'\nself.onmessage = event => self.postMessage(sha3_256(new Uint8Array(event.data)));';
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
    let worker;
    try{
      return await new Promise((resolve,reject)=>{
        worker=new Worker(url);
        const deadline=setTimeout(()=>reject(new Error('Checksum calculation timed out.')),45000);
        worker.onmessage=event=>{clearTimeout(deadline);resolve(event.data);};
        worker.onerror=()=>{clearTimeout(deadline);reject(new Error('Checksum calculation could not start.'));};
        worker.postMessage(bytes);
      });
    }finally{worker?.terminate();URL.revokeObjectURL(url);}
  }
  async function prepare(group,onlyChecksum=false,reveal=true){
    if(busy||!groups[group])return;
    busy=true;request={group,onlyChecksum};panel.hidden=false;panel.dataset.downloadState='loading';
    saveFile.hidden=true;saveChecksum.hidden=true;retry.hidden=true;
    const file=groups[group];source.href='https://github.com/michele-tn/skillbridge-studio/blob/main/downloads/'+file.name;
    status.textContent='Fetching '+file.label+' and its SHA3-256 checksum from the repository…';
    if(reveal)panel.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});
    aborter=new AbortController();const timeout=setTimeout(()=>aborter.abort(),30000);
    try{
      const responses=await Promise.all([fetch(base+file.name,{cache:'no-store',signal:aborter.signal}),fetch(base+file.name+'.sha3-256',{cache:'no-store',signal:aborter.signal})]);
      if(responses.some(response=>!response.ok))throw new Error('The repository could not supply both files.');
      const [data,checksum]=await Promise.all(responses.map(response=>response.arrayBuffer()));
      clearTimeout(timeout);
      const bytes=new Uint8Array(data);if(!bytes.length)throw new Error('The downloaded file is empty.');
      const record=new TextDecoder().decode(checksum).trim();
      const match=record.match(/^([a-fA-F0-9]{64})[ \t]+\*?([^\r\n]+)$/);
      if(!match||match[2].trim()!==file.name)throw new Error('The repository checksum file has an unexpected format.');
      status.textContent='Checking SHA3-256 for '+file.label+'…';
      if(await digest(bytes)!==match[1].toLowerCase())throw new Error('SHA3-256 mismatch. No automatic files were saved.');
      release();
      const descriptors=[{link:saveFile,blob:new Blob([data],{type:file.type}),name:file.name,label:'Save '+file.label},{link:saveChecksum,blob:new Blob([checksum],{type:'text/plain;charset=utf-8'}),name:file.name+'.sha3-256',label:'Save SHA3-256 file'}];
      for(const item of descriptors){const url=URL.createObjectURL(item.blob);urls.push(url);item.link.href=url;item.link.download=item.name;item.link.textContent=item.label;item.link.hidden=false;}
      if(!onlyChecksum){saveFile.click();await new Promise(resolve=>setTimeout(resolve,400));}
      saveChecksum.click();
      panel.dataset.downloadState='ready';panel.dataset.downloadGroup=group;
      status.textContent='SHA3-256 verified. '+(onlyChecksum?'Checksum download requested.':'Two downloads requested: '+file.label+' and checksum.')+' If a download is blocked, use the separate save links below.';
    }catch(error){
      panel.dataset.downloadState='error';status.textContent=error.name==='AbortError'?'The repository request timed out. No automatic files were saved. Try again.':error.message+' Try again or open the source file.';
      retry.hidden=false;
    }finally{clearTimeout(timeout);busy=false;aborter=null;}
  }
  document.querySelectorAll('[data-download-group]').forEach(link=>link.addEventListener('click',event=>{event.preventDefault();prepare(link.dataset.downloadGroup,link.dataset.downloadOnly==='checksum');}));
  retry.addEventListener('click',()=>{if(request)prepare(request.group,request.onlyChecksum);});
  addEventListener('pagehide',()=>{aborter?.abort();release();});
  const automatic=new URLSearchParams(location.search).get('download');
  if(automatic==='1'||automatic==='studio')prepare('studio',false,false);
  else if(automatic==='python'||automatic==='updater')prepare(automatic,false,false);
})();
