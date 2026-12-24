import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { buildStatic, PUBLIC_FILES, PUBLIC_DIRS } from "../../scripts/build-netlify-static.mjs";
function fixture(t){
  const root=mkdtempSync(join(tmpdir(),"maternar-publish-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  for(const file of PUBLIC_FILES){mkdirSync(dirname(join(root,file)),{recursive:true});writeFileSync(join(root,file),"synthetic");}
  for(const dir of PUBLIC_DIRS){mkdirSync(join(root,dir),{recursive:true});writeFileSync(join(root,dir,"public.pdf"),"synthetic");}
  writeFileSync(join(root,"_redirects"),"/app /app.html 200\n");
  return root;
}
test("allowlist includes core UI, public materials and routes but omits repository internals",t=>{
  const root=fixture(t);
  mkdirSync(join(root,"backend","src"),{recursive:true});
  for(const p of ["backend/src/secret.js","package.json",".env","README.md","EMAIL-ACESSO.md","docker-compose.yml"]){
    writeFileSync(join(root,p),"synthetic private fixture");
  }
  writeFileSync(join(root,"acervo",".env"),"synthetic hidden");
  const out=buildStatic(root);
  for(const p of PUBLIC_FILES) assert(existsSync(join(out,p)),p);
  for(const d of PUBLIC_DIRS) assert(existsSync(join(out,d,"public.pdf")),d);
  for(const p of ["backend","package.json",".env","README.md","EMAIL-ACESSO.md","docker-compose.yml","acervo/.env"]) assert(!existsSync(join(out,p)),p);
  assert(!readdirSync(out).includes("netlify-dist"));
  assert.match(readFileSync(join(out,"_redirects"),"utf8"),/\/app \/app.html 200/);
  assert.match(readFileSync(join(out,"_redirects"),"utf8"),/favicon.ico \/assets\/maternar-favicon.svg 200/);
  assert.throws(()=>buildStatic(root),/already exists/);
});
test("public library symlink is refused without copying target",t=>{
  const root=fixture(t);writeFileSync(join(root,"private.pdf"),"synthetic");
  symlinkSync(join(root,"private.pdf"),join(root,"acervo","linked.pdf"));
  assert.throws(()=>buildStatic(root),/Symlink not permitted/);
  assert(!existsSync(join(root,"netlify-dist","acervo","linked.pdf")));
});
test("unexpected file types in public library are refused",t=>{
  const root=fixture(t);writeFileSync(join(root,"acervo","database.sqlite"),"synthetic");
  assert.throws(()=>buildStatic(root),/Unexpected public library file type/);
  assert(!existsSync(join(root,"netlify-dist","acervo","database.sqlite")));
});

test("symlinked parent of an explicitly allowed file is refused",t=>{
  const root=fixture(t);
  rmSync(join(root,"assets"),{recursive:true,force:true});
  mkdirSync(join(root,"private-assets"));
  writeFileSync(join(root,"private-assets","lucide.svg"),"synthetic private fixture");
  symlinkSync(join(root,"private-assets"),join(root,"assets"));
  assert.throws(()=>buildStatic(root),/Unsupported public parent/);
  assert(!existsSync(join(root,"netlify-dist","assets","lucide.svg")));
});
