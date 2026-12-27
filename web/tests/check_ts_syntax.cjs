/** Portable frontend syntax check; does not replace a real `npm run build`. */
const fs = require('node:fs');
const path = require('node:path');
let ts;
try { ts = require(require.resolve('typescript', { paths: [path.resolve(__dirname, '../web')] })); }
catch {
  try { ts = require('typescript'); }
  catch { throw new Error('TypeScript is missing. Run npm install inside web/ first.'); }
}
const root = path.resolve(__dirname,'../web/src');
const sources = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
    const dest = path.join(dir,entry.name);
    if (entry.isDirectory()) walk(dest);
    else if (/\.tsx?$/.test(entry.name)) sources.push(dest);
  }
}
walk(root);
let errors = 0;
for (const file of sources) {
  const source = fs.readFileSync(file,'utf8');
  const ast = ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const parseDiagnostics = ast.parseDiagnostics;
  if (parseDiagnostics.length) {
    errors += parseDiagnostics.length;
    for (const d of parseDiagnostics) {
      const pos = ast.getLineAndCharacterOfPosition(d.start || 0);
      console.error(`${path.relative(root,file)}:${pos.line+1}:${pos.character+1}: ${ts.flattenDiagnosticMessageText(d.messageText,' ')}`);
    }
  }
}
if (errors) process.exitCode=1;
else console.log(`PASS: Parsed ${sources.length} TypeScript/TSX source files without syntax errors.`);
