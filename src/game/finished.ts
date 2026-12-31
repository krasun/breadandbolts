// The places this player has won, kept in the browser and shown in gold on the menu's map.
import {keep, recall} from '../light.ts';
import {PLACE, SPOTS} from '../place.ts';
import type {Place} from '../place.ts';

const FINISHED = 'bread-and-bolts-finished';
// Unknown names are dropped, so a damaged value cannot break the menu.
const finishedPlaces = () => {
  const names = (recall(FINISHED) ?? '').split(',');
  return (Object.keys(SPOTS) as Place[]).filter(place => names.includes(place));
};
export function finishPlace() {
  keep(FINISHED, [...new Set([...finishedPlaces(), PLACE])].join());
  showFinished();
}
export function showFinished() {
  for (const place of finishedPlaces()) {
    const spot = document.getElementById(SPOTS[place]);
    spot?.classList.add('done');
    spot?.setAttribute('aria-description', 'Finished');
  }
}
