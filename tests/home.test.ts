import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Vector3} from 'three';
import {DOOR, GATE, LOFT, START, floorAt, obstruction, passable, soil} from '../src/farm.ts';
import {route, visibleFrom} from '../src/stalk.ts';
import {address} from '../src/place.ts';

const at = (x: number, z: number, h = 0) => new Vector3(x, floorAt(x, z) + h, z);

test('Home keeps its address on a graphics restart', () => {
  assert.equal(address({pathname: '/home', search: '', hash: ''}, 'home', false), '/home');
  assert.equal(
    address({pathname: '/bread-and-bolts.html', search: '', hash: '#home'}, 'home', false),
    '/bread-and-bolts.html#home'
  );
});
test('the road leads through the open gate and up to the front door', () => {
  for (let z = START; z >= DOOR.z + 1; z -= 0.2) {
    const x = z > 10 ? 0 : Math.min(9, (10 - z) * 0.38);
    assert.ok(passable(x, z, soil(x, z)), `blocked at ${x}, ${z}`);
  }
  assert.equal(passable(1.45, GATE, soil(1.45, GATE)), false);
  assert.equal(passable(DOOR.x, DOOR.z, 0), false);
});
test('barn slits and upstairs windows admit shots, walls and sills stop them', () => {
  const across = new Vector3(1, 0, 0),
    out = new Vector3(0, 0, 1);
  assert.equal(obstruction(at(-23, -12, 1.55), across, 12), undefined);
  assert.equal(obstruction(at(-23, -12, 0.95), across, 12)?.block.kind, 'boards');
  assert.equal(obstruction(at(9, -23, 1.66), out, 8), undefined);
  assert.equal(obstruction(at(9, -23, 0.94), out, 8)?.block.kind, 'plaster');
  assert.equal(visibleFrom(at(-4, 3, 1.7), at(-4, -3, 1.7)), true);
  assert.equal(visibleFrom(at(-4, 3, 1.7), at(-4, -3, 0.95)), false);
});
test('crouching in wheat hides you until he comes close', () => {
  const eye = at(-10, 12, 1.68);
  assert.ok(visibleFrom(eye, at(-10, 25, 1.66)));
  assert.ok(!visibleFrom(eye, at(-10, 25, 1.26)));
  assert.ok(visibleFrom(eye, at(-10, 14, 1.26)));
});
test('the hunter can use the outside staircase, enter the barn, cross vines and climb the hill', () => {
  let from = at(0, START);
  for (const goal of [at(9, -22), at(34, 1), at(-22, -10), at(-40, 11), at(0, START)]) {
    const steps = route(from, goal);
    if (goal.y === LOFT) assert.ok(steps.some(p => p.x > 16 && p.y > 0));
    for (const next of steps) {
      const samples = Math.ceil(from.distanceTo(next) * 12);
      let y = from.y;
      for (let i = 1; i <= samples; i++) {
        const {x, z} = from.clone().lerp(next, i / samples);
        assert.ok(passable(x, z, y), `walked through cover at ${x}, ${z}`);
        y = floorAt(x, z);
      }
      from = next;
    }
    assert.ok(from.distanceTo(goal) < 0.75, from.toArray().join());
  }
});
