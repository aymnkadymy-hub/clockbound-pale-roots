// Build the same mobile web presentation as one offline HTML + original PNG assets.
// Requires Deno and a local copy of this source tree. The original legacy play.html
// is retained until this tool can be run/verified on a machine with Deno.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const dist = root + 'dist/';
mkdirSync(dist + 'assets/clockworks', { recursive: true });
execFileSync('deno', ['bundle','--quiet','-o',dist+'clockbound.bundle.js',root+'web/main.js'],{stdio:'inherit'});
const bundle = readFileSync(dist+'clockbound.bundle.js','utf8').replace(/<\/script/gi,'<\\/script');
const css = readFileSync(root+'web/mobile.css','utf8');
let html = readFileSync(root+'web/index.html','utf8');
html = html.replace(/<script type="importmap" id="release-import-map">[\s\S]*?<\/script>/,'')
  .replace(/<link rel="stylesheet" href=".\/mobile\.css(?:\?[^"]*)?">/,()=>'<style>'+css+'</style>')
  .replace(/<script type="module" src=".\/main\.js(?:\?[^"]*)?"><\/script>/,()=>'<script>window.CLOCKBOUND_ASSET_BASE="./";</script>\n<script type="module">'+bundle+'</script>');
for (const name of readdirSync(root+'assets/clockworks')) if (name.endsWith('.png')) copyFileSync(root+'assets/clockworks/'+name,dist+'assets/clockworks/'+name);
writeFileSync(dist+'index.html',html);
writeFileSync(root+'play-mobile.html',html);
writeFileSync(dist+'README.txt','Open index.html locally or host the dist directory. Keep the assets directory next to it.\n');
console.log('Mobile single-file source built: dist/index.html, play-mobile.html');
