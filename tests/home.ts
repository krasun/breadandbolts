// After npm run build. Run real projectiles and the end of the walk on both renderers.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {GATE, START} from '../src/farm.ts';
import {BOLTS} from '../src/game/rules.ts';

const browser = await chromium.launch({channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist']});
try {
  const errors: string[] = [];
  for (const phone of [false, true]) {
    const p = await browser.newPage({
      viewport: phone ? {width: 844, height: 390} : {width: 1440, height: 810},
      hasTouch: phone,
      isMobile: phone
    });
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', e => {
      if (e.type() === 'error' || /INVALID_OPERATION/.test(e.text())) errors.push(e.text());
    });
    await p.goto(new URL('../bread-and-bolts.html#test&home&' + (phone ? 'light' : 'full'), import.meta.url).href);
    await p.waitForFunction(() => window.G);
    await p.waitForSelector('#load', {state: 'detached'});
    const step = (seconds: number) =>
      p.evaluate(seconds => {
        for (let i = 0; i < Math.round(seconds * 30); i++) G.step(1 / 30);
        G.draw();
      }, seconds);
    assert.deepEqual(
      await p.evaluate(() => {
        G.begin();
        G.S.manual = 1;
        G.step(1 / 30);
        G.draw();
        return [G.light, G.S.p.z, G.husks.L.length, G.boss!.type, G.allies.length, G.towers.length, G.WAVES.length, G.S.bal.length];
      }),
      [phone, START, 1, 'chief', 0, 0, 0, 6]
    );
    assert.equal(await p.locator('#tc:visible,#chart:visible,#modes:visible,#team:visible').count(), 0);
    await p.keyboard.press('Tab');
    await step(2.4);
    assert.equal(await p.evaluate(() => G.S.view), 'archer');
    assert.ok(await p.evaluate(z => G.stuck.some(s => Math.abs(s.p.z - z) < 0.3), GATE));
    const old = await p.evaluate(() => G.boss!.p.toArray());
    await step(3);
    assert.ok(await p.evaluate(old => G.boss!.p.distanceTo(G.V(...old)) > 2, old));
    // No scheduled reinforcements, end-of-round countdown or music.
    await p.evaluate(() => {
      G.S.clock = 299;
      G.god(true);
    });
    await step(5);
    assert.deepEqual(
      await p.evaluate(() => [G.S.mode, G.S.wave, G.husks.L.length, G.S.q.length, document.querySelector('audio')!.paused]),
      ['play', -1, 1, 0, true]
    );
    // Give him a clear view. One shot from the chief must be able to end the round.
    await p.evaluate(() => {
      G.god(false);
      G.S.p.set(0, 0, 12);
      const h = G.boss!;
      h.p.set(0, 0, 0);
      h.route = [];
      h.yaw = 0;
      h.yr = 0;
      h.v = h.cr = 0;
      G.husks.pose(h, 0);
    });
    await step(7);
    assert.deepEqual(await p.evaluate(() => [G.S.mode, G.S.hp, G.S.dead]), ['end', 0, 1]);
    if (phone) await p.tap('#go');
    else await p.click('#go');
    await step(0.1);
    assert.deepEqual(await p.evaluate(() => [G.S.hp, G.S.dead, G.S.kills, G.husks.L.length, G.stuck.length]), [100, 0, 0, 1, 0]);
    if (phone) {
      await p.tap('#pose');
      assert.equal(await p.evaluate(() => G.S.pose), 1);
      await p.tap('#jump');
      assert.equal(await p.evaluate(() => G.S.pose), 0);
    }
    // Break a jar across the farm while hidden. He should turn to the crash.
    await step(2.5);
    assert.ok(
      await p.evaluate(() => {
        const h = G.boss!,
          b = G.S.bal[2];
        G.S.p.set(-15, 0, 19);
        G.S.pose = 1;
        G.S.cr = 1;
        h.p.set(-20, 0, 20);
        h.yaw = -1.5;
        h.route = [];
        h.v = 0;
        G.husks.pose(h, 0);
        const o = G.V(-25, 1.5, 25);
        G.loose(o, G.lob(o, b.p, G.SPEED), G.SPEED, {who: 'p', x: true, o: o.clone()});
        for (let i = 0; i < 6; i++) G.step(1 / 30);
        return b.dead && h.route.at(-1)!.distanceTo(b.p) < 3;
      })
    );
    // Walk up the outside stair.
    await p.evaluate(() => {
      G.god(true);
      G.S.p.set(17.3, 0, -16);
      G.S.yaw = G.S.pose = G.S.cr = 0;
      G.K.KeyW = 1;
    });
    await step(2.7);
    assert.ok(await p.evaluate(() => G.S.p.y > 3.1 && G.S.p.z < -26));
    // A last bolt to the chest, then a quiet walk to the farmhouse.
    await p.evaluate(bolts => {
      G.S.shots = bolts;
      G.K.KeyW = 0;
      G.S.p.set(9, 0, -12);
      const h = G.boss!;
      h.p.set(9, 0, -4);
      h.yaw = 0;
      h.v = 0;
      h.cr = 0;
      h.route = [];
      G.husks.pose(h, 0);
      const chest = h.pts[2].clone().lerp(h.pts[3], 0.5);
      chest.y -= 0.2;
      const o = G.V(9, 1.66, -12);
      G.loose(o, G.lob(o, chest, G.SPEED), G.SPEED, {who: 'p', x: true, o: o.clone()});
    }, BOLTS);
    await step(7);
    assert.deepEqual(await p.evaluate(() => [G.S.kills, G.S.over, G.S.mode, G.gun.visible]), [1, 0, 'play', false]);
    await p.evaluate(() => {
      G.S.yaw = 0;
      G.K.KeyW = 1;
    });
    await step(2.8);
    assert.equal(await p.textContent('#msg h2'), 'You are home');
    // Stay on the table, with no menu or automatic restart, until dismissed.
    assert.equal(await p.evaluate(() => G.S.mode), 'play');
    await step(4.5);
    assert.deepEqual(await p.evaluate(() => [G.S.mode, G.S.dead]), ['end', 0]);
    assert.equal(await p.locator('#menu').isVisible(), false);
    const held = await p.evaluate(() => [G.S.t, ...G.cam.position.toArray(), G.cam.fov]);
    await step(6);
    assert.deepEqual(await p.evaluate(() => [G.S.t, ...G.cam.position.toArray(), G.cam.fov]), held);
    if (phone) await p.tap('#c');
    else await p.keyboard.press('Escape');
    assert.ok(await p.locator('#menu').isVisible());
    assert.match((await p.textContent('#blurb'))!, /fresh bread/);
    if (phone) await p.tap('#go');
    else await p.click('#go');
    await step(0.3);
    assert.deepEqual(await p.evaluate(() => [G.gun.visible, G.S.p.z, G.S.kills, G.boss!.hp, G.S.bal.some(b => b.dead)]), [
      true,
      START,
      0,
      1,
      false
    ]);
    await p.evaluate(bolts => {
      G.S.shots = bolts;
    }, BOLTS);
    await step(3);
    assert.match((await p.textContent('#blurb'))!, /last bolt/);
    await p.close();
  }
  assert.deepEqual(errors, []);
  console.log('The Last Duel passed with full graphics on desktop and light graphics in touch emulation.');
} finally {
  await browser.close();
}
