// Models that helper threads made while the world went up. Whatever is missing is made on the spot.
import type {BufferGeometry} from 'three';
type Shapes=Record<string,BufferGeometry>;
export interface Built{
  outfits?:Shapes;
  parts?:Shapes;
  swatches?:Uint8Array<ArrayBuffer>;
  arbalest?:{farm:BufferGeometry;stock:BufferGeometry;bolt:BufferGeometry;string:BufferGeometry;lever:BufferGeometry[]};
  vessels?:Shapes;
  engines?:Record<string,{shapes:BufferGeometry[];grain:number}>;
}
export const BUILT: Built={};
