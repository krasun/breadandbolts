// Shaped worlds and finished models stay in the browser, because they come out the same every time. Workers store them here.
// index.html reads them back with stored(). It opens the same database, so both must create the same two stores.
export interface Part{role: string;[more: string]: unknown}
export type Shelf=[version: string,place: string];
export function store(kind: 'worlds'|'models',[version,place]: Shelf,part: Part){
  return new Promise<void>(done=>{
    const q=indexedDB.open('bread-and-bolts',1);q.onerror=()=>done();
    q.onupgradeneeded=()=>{for(const k of['worlds','models'])q.result.createObjectStore(k)};
    q.onsuccess=()=>{
      const db=q.result,end=()=>{db.close();done()};
      try{
        const t=db.transaction(kind,'readwrite'),kept=t.objectStore(kind);t.oncomplete=t.onabort=end;
        // Whatever an older version made, or other graphics need, goes.
        kept.delete(IDBKeyRange.upperBound(version+'/',true));kept.delete(IDBKeyRange.lowerBound(version+'0'));
        kept.put(part,version+'/'+place+'/'+part.role)
      }catch{end()}
    }
  })
}
