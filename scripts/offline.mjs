import fs from 'node:fs';
import path from 'node:path';
const dir='dist';
let html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
html=html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g,(_,url)=>'<script type="module">'+fs.readFileSync(path.join(dir,url),'utf8').replace(/<\/script/gi,'<\\/script')+'</script>');
html=html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,(_,url)=>'<style>'+fs.readFileSync(path.join(dir,url),'utf8')+'</style>');
fs.writeFileSync(path.join(dir,'tokyo-night-racing.html'),html);
