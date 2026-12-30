// The markers of the posts in the tower view: on their post, or with an arrow that points to it, and never on top of each
// other, a tower's marker or a button. Run after npm run build.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';

const file=new URL('../bread-and-bolts.html',import.meta.url).href,places=['desert','mountain-gates','ship'],sizes=[[1280,720],[844,390],[390,844]];
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  await Promise.all(places.map(async place=>{
    const count={desert:2,'mountain-gates':4,ship:5}[place];
    for(const [width,height] of sizes){
      const phone=width<1000||height<500,context=await browser.newContext({viewport:{width,height},hasTouch:phone,isMobile:phone}),page=await context.newPage(),errors: string[]=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(file+'#test'+(place==='desert'?'':'-'+place));
      await page.waitForFunction(()=>window.G,null,{timeout:60000});
      await page.evaluate(()=>{G.begin();G.S.manual=1;G.god(true);G.step(1/60);G.draw()});await page.waitForSelector('#load',{state:'detached'});
      const look=(dead: boolean)=>page.evaluate(([dead,ship])=>{
        const {S}=G,bad: unknown[]=[];let away=0,most=0;
        if(dead){G.god(false);G.damage(999,G.V(0,0,1));for(let i=0;i<60*6&&S.dead!==2;i++)G.step(1/60)}else G.view('cmd');
        const box=(e: Element)=>{const q=e.getBoundingClientRect();return {l:q.left,t:q.top,r:q.right,b:q.bottom}},shown=(e: Element)=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
        const [X,Y]=ship?[[-115,-75,-30,0,36,80,125],[-175,-120,-90,-55]]:[[-50,-25,0,25,50],[-125,-85,-55]];
        for(const x of X)for(const y of Y){
          S.cx=x;S.cy=y;G.step(1/60);for(let i=0;i<31;i++)G.step(1e-4);
          const marks=[...document.querySelectorAll('#post,#mine,.crag')].filter(shown),posts=marks.map(e=>({name:e.querySelector('em')!.textContent,e,all:[box(e),box(e.querySelector('em')!)]}));
          const others=[...[...document.querySelectorAll('.pd:not(#post,#mine,.crag)')].filter(shown).map(e=>({name:'tower or foundation',all:[box(e)]})),
            ...[...document.querySelectorAll('#team,#tc,#controls button,#chart,#stick,#actions button')].filter(shown).map(e=>({name:e.id,all:[box(e)]}))];
          most=Math.max(most,posts.length);
          posts.forEach((p,i)=>{
            for(const q of [...posts.slice(0,i),...others])for(const a of p.all)for(const b of q.all)if(a.l<b.r-1&&b.l<a.r-1&&a.t<b.b-1&&b.t<a.b-1)bad.push(['covers',p.name,q.name,x,y]);
            for(const a of p.all)if(a.l<0||a.t<0||a.r>innerWidth||a.b>innerHeight)bad.push(['off the screen',p.name,x,y]);
            // Compared with where the post really is. The ledge has its fixed place while you are alive.
            const o=G.posts[p.name!];if(!o||p.name==='Ledge'&&!dead)return;
            const s=G.scr(G.V(...o)),c=p.all[0],far=Math.hypot(s.x-(c.l+c.r)/2,s.y-(c.t+c.b)/2),off=p.e.classList.contains('off');away+=Number(off);
            if(s.z<1&&off!==far>=17.5&&Math.abs(far-18)>1.5)bad.push(['arrow',p.name,far|0,off,x,y]);
            if(off&&s.z<1){const to=parseFloat((p.e as HTMLElement).style.getPropertyValue('--to')),want=Math.atan2(s.x-(c.l+c.r)/2,(c.t+c.b)/2-s.y);if(Math.cos(to-want)<.98)bad.push(['points elsewhere',p.name,to,want,x,y])}
          })
        }
        return {bad:bad.slice(0,12),n:bad.length,away,most}
      },[dead,place==='ship'] as const);
      for(const dead of [false,true]){
        const out=await look(dead),where=`${place} ${width}x${height}${dead?' after a fall':''}`;
        assert.equal(out.n,0,where+' '+JSON.stringify(out.bad));assert.equal(out.most,count,where);assert.ok(out.away,where)
      }
      assert.deepEqual(errors,[]);await context.close()
    }
  }));
  console.log('Passed markers: on their posts or pointing to them, and clear of each other and of the buttons, in three places and on three screens.')
}finally{await browser.close()}
