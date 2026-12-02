import fs from 'node:fs/promises';
import path from 'node:path';
import {createWorker} from 'tesseract.js';

export async function recognizeImage(buffer:Buffer){
  const langPath=path.resolve('.cache/ocr');
  await fs.mkdir(langPath,{recursive:true});
  for(const code of ['eng','chi_sim']){
    const target=path.join(langPath,`${code}.traineddata.gz`);
    try{await fs.access(target)}catch{await fs.copyFile(path.resolve(`node_modules/@tesseract.js-data/${code}/4.0.0/${code}.traineddata.gz`),target)}
  }
  const worker=await createWorker(['eng','chi_sim'],1,{langPath,cacheMethod:'none'});
  try{return (await worker.recognize(buffer)).data.text}
  finally{await worker.terminate()}
}
