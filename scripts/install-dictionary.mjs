import 'dotenv/config';
import fs from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import path from 'node:path';
import pg from 'pg';
import copyStreams from 'pg-copy-streams';

const directory=path.resolve('.cache/dictionary');
const csv=path.join(directory,'ecdict.csv');
const license=path.resolve('third_party/ECDICT-LICENSE.txt');
async function download(url,target){const response=await fetch(url);if(!response.ok||!response.body)throw Error(`下载词典失败：${response.status}`);await pipeline(Readable.fromWeb(response.body),createWriteStream(target))}
const client=new pg.Client({connectionString:process.env.DATABASE_URL});
await client.connect();
try{
  const before=await client.query('SELECT count(*)::int AS count FROM "DictionaryEntry"');
  if(before.rows[0].count>0){console.log(`本地词典已有 ${before.rows[0].count} 条，跳过重复初始化。`);process.exitCode=0}
  else{
    await fs.mkdir(directory,{recursive:true});
    await fs.mkdir(path.dirname(license),{recursive:true});
    try{await fs.access(csv)}catch{await download('https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv',csv)}
    try{await fs.access(license)}catch{await download('https://raw.githubusercontent.com/skywind3000/ECDICT/master/LICENSE',license)}
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE ecdict_import (word TEXT,phonetic TEXT,definition TEXT,translation TEXT,pos TEXT,collins TEXT,oxford TEXT,tag TEXT,bnc TEXT,frq TEXT,exchange TEXT,detail TEXT,audio TEXT) ON COMMIT DROP');
    await pipeline(createReadStream(csv),client.query(copyStreams.from('COPY ecdict_import FROM STDIN WITH (FORMAT csv, HEADER true)')));
    const imported=await client.query(`INSERT INTO "DictionaryEntry" ("key","word","translation","phonetic","partOfSpeech")
      SELECT DISTINCT ON (lower(trim(word))) lower(trim(word)),trim(word),trim(translation),nullif(trim(phonetic),''),nullif(trim(pos),'')
      FROM ecdict_import
      WHERE word IS NOT NULL AND translation IS NOT NULL AND trim(word)<>'' AND trim(translation)<>''
      ORDER BY lower(trim(word)),length(translation) DESC`);
    await client.query('COMMIT');
    console.log(`本地词典已建立：${imported.rowCount} 条，主键索引按小写英文查询。`);
  }
}catch(error){await client.query('ROLLBACK').catch(()=>{});throw error}
finally{await client.end()}
