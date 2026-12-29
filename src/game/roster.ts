// The team, as circles along the top.
import {TEST_MATE, makeTeam} from '../team.ts';
import {towerName} from './command.ts';
import {$, S, TEST} from './state.ts';

export let team: ReturnType<typeof makeTeam>;
export function callRoster(faces: () => ImageBitmap | HTMLImageElement | null) {
  team = makeTeam($('mates'), $('caravan'), faces, {
    caravan: () => S.st / 100,
    player: () => ({hp: S.hp, role: S.at ? towerName(S.at) : S.mound ? 'Mine entrance' : 'Arbalest'}),
    role: h => (h.tower ? towerName(h.tower) : 'Wagon guard')
  });
  if (!TEST) team.join(TEST_MATE, true);
}
