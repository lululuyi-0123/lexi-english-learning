import fs from 'node:fs/promises';
import {parsePdf,extractTextCandidates,cleanImportText} from '../server/import-parser';
async function main(){const file=process.argv[2];if(!file)throw Error('Usage: npx tsx scripts/diagnose-import.ts <file.pdf>');
  const parsed=await parsePdf(await fs.readFile(file));
  const generic=extractTextCandidates(parsed.text);
  console.log(JSON.stringify({pages:parsed.pageCount,rawCharacters:parsed.pageStats.reduce((n,p)=>n+p.characters,0),layoutCharacters:parsed.text.length,cleanCharacters:cleanImportText(parsed.text).length,tableCandidates:parsed.tableCandidates.length,genericCandidates:generic.length,pageStats:parsed.pageStats,sample:parsed.tableCandidates.slice(0,15)},null,2))}
main().catch(error=>{console.error(error);process.exitCode=1});
