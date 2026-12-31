// The team, as circles along the top.
import {ARENA, GREEN, PERCHES, SAY} from '../place.ts';
import {TEST_MATE, makeTeam} from '../team.ts';
import {towerName} from './garrison.ts';
import {$, S, TEST} from './state.ts';

export let team: ReturnType<typeof makeTeam>;
export function callRoster(faces: () => ImageBitmap | HTMLImageElement | null) {
  team = makeTeam($('mates'), $('caravan'), faces, {
    caravan: () => S.st / 100,
    player: () => ({hp: S.hp, role: S.at ? towerName(S.at) : S.mound ? (GREEN ? PERCHES[S.perch || 0].name : SAY.mound) : 'Arbalest'}),
    role: h => (h.tower ? towerName(h.tower) : ARENA && !h.ally ? 'Arbalest' : SAY.guard)
  });
  if (!TEST) team.join(TEST_MATE, true);
}
