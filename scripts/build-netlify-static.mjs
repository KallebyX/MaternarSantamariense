import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Keep this explicit list aligned with backend/src/app.js (publicos).
export const PUBLIC_FILES = [
  "index.html","app.html","app.js","chat.js","chat.css","perfil-comunicacao.js",
  "agenda.js","agenda.css","avisos.js","app.css","mobile-navigation.js","mobile-navigation.css","brand.css",
  "painel.html","painel.js","redefinir.html","redefinir.js","assets/lucide.svg","assets/maternar-favicon.svg",
  "logo_maternar.png","assets/lucide-LICENSE.txt","logo_maternar_icon.png","logo_materno.png","logo_ufn.png",
  "logo_nepes.jpg","logo_ninmahub.png","logo_prefeitura.png","logo_gestar.png",
];
export const PUBLIC_DIRS = ["acervo","cursos","qualifica","produtos"];
const PUBLIC_EXT = new Set([".pdf",".svg",".docx",".png",".jpeg",".jpg",".webp",".gif"]);

export function buildStatic(root) {
  root=resolve(root);
  const out=join(root,"netlify-dist");
  // Fail closed if a stale/foreign output exists, rather than retaining old files.
  if(existsSync(out)) throw new Error("netlify-dist already exists; use a clean checkout for publish");
  mkdirSync(out);
  function copy(relative) {
    const parts=relative.split(/[\\/]/);
    let parent=root;
    for(const part of parts.slice(0,-1)){
      parent=join(parent,part);const info=lstatSync(parent);
      if(!info.isDirectory()||info.isSymbolicLink()) throw new Error("Unsupported public parent: "+relative);
    }
    const source=join(root,relative), stat=lstatSync(source);
    if(!stat.isFile()||stat.isSymbolicLink()) throw new Error("Unsupported public file: "+relative);
    const target=join(out,relative);
    mkdirSync(dirname(target),{recursive:true});
    copyFileSync(source,target);
  }
  function walk(relative) {
    const source=join(root,relative), stat=lstatSync(source);
    if(!stat.isDirectory()||stat.isSymbolicLink()) throw new Error("Unsupported public directory: "+relative);
    mkdirSync(join(out,relative),{recursive:true});
    for(const name of readdirSync(source)){
      if(name.startsWith(".")) continue;
      const rel=join(relative,name), info=lstatSync(join(root,rel));
      if(info.isSymbolicLink()) throw new Error("Symlink not permitted in public output: "+rel);
      if(info.isDirectory()) walk(rel);
      else if(info.isFile()&&PUBLIC_EXT.has(extname(name).toLowerCase())) copy(rel);
      else throw new Error("Unexpected public library file type: "+rel);
    }
  }
  for(const file of PUBLIC_FILES) copy(file);
  for(const dir of PUBLIC_DIRS) walk(dir);
  const redirects=join(root,"_redirects");
  if(!lstatSync(redirects).isFile()||lstatSync(redirects).isSymbolicLink()) throw new Error("Invalid _redirects");
  const existing=readFileSync(redirects,"utf8");
  writeFileSync(join(out,"_redirects"),existing.trimEnd()+"\n/favicon.ico /assets/maternar-favicon.svg 200\n");
  return out;
}
const entry=process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href;
if(entry===import.meta.url){
  const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
  console.log("Static allowlist built:",buildStatic(root));
}
