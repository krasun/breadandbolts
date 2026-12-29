import {stripTypeScriptTypes} from 'node:module';import fs from 'node:fs';
// A script from page/ with its types taken out, ready to run in the browser.
export const script=(name: string)=>stripTypeScriptTypes(fs.readFileSync(new URL('page/'+name+'.ts',import.meta.url),'utf8'));
