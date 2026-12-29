// Downloads the music from the private R2 bucket into src/. Its license does not allow the files in a public repository.
//   node music.ts   needs access to the Cloudflare account, and skips files that are already there
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';

for (const name of ['epic-middle-eastern-percussion.m4a', 'percussion-phone.m4a']) {
  const file = 'src/' + name;
  if (fs.existsSync(file)) continue;
  execFileSync('npx', ['wrangler', 'r2', 'object', 'get', 'breadandbolts/assets/music/' + name, '--file', file, '--remote'], {stdio: 'inherit'});
}
