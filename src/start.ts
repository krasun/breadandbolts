// The same script runs the page and its helper threads, so helpers add nothing to the download.
if(typeof document==='undefined')void import('./helper.ts');
else{
  const me=document.currentScript as HTMLScriptElement;
  // Taken now: the browser forgets which script is running once the first step is over. The helpers share one
  // copy, which comes from the browser's cache.
  (globalThis as unknown as {ME: ()=>Promise<string>}).ME=()=>me.src?fetch(me.src,{cache:'force-cache'}).then(r=>{if(!r.ok)throw 0;return r.text()}):Promise.resolve(me.textContent!);
  void import('./main.ts')
}
export {}
