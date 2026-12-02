import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {DeleteObjectCommand,GetObjectCommand,PutObjectCommand,S3Client} from '@aws-sdk/client-s3';

export interface StorageAdapter{
  save(buffer:Buffer,originalName:string):Promise<string>;
  read(key:string):Promise<Buffer>;
  remove(key:string):Promise<void>;
}
export class LocalStorageAdapter implements StorageAdapter{
  constructor(private root=path.resolve(process.env.UPLOAD_DIR||'uploads')){}
  async save(buffer:Buffer,originalName:string){await fs.mkdir(this.root,{recursive:true});const key=crypto.randomUUID()+path.extname(originalName).toLowerCase();await fs.writeFile(this.localPath(key),buffer);return key}
  localPath(key:string){if(!/^[0-9a-f-]{36}\.[a-z0-9]+$/.test(key))throw Error('无效的文件标识');return path.join(this.root,key)}
  read(key:string){return fs.readFile(this.localPath(key))}
  async remove(key:string){await fs.rm(this.localPath(key),{force:true})}
}
export class S3StorageAdapter implements StorageAdapter{
  private client:S3Client;
  private bucket:string;
  constructor(){
    const {S3_BUCKET,S3_REGION,S3_ENDPOINT,S3_ACCESS_KEY_ID,S3_SECRET_ACCESS_KEY}=process.env;
    if(!S3_BUCKET||!S3_REGION||!S3_ACCESS_KEY_ID||!S3_SECRET_ACCESS_KEY)throw Error('S3 存储缺少 bucket、region 或服务器端密钥');
    this.bucket=S3_BUCKET;
    this.client=new S3Client({region:S3_REGION,endpoint:S3_ENDPOINT||undefined,forcePathStyle:process.env.S3_FORCE_PATH_STYLE==='true',credentials:{accessKeyId:S3_ACCESS_KEY_ID,secretAccessKey:S3_SECRET_ACCESS_KEY}});
  }
  private key(key:string){if(!/^[0-9a-f-]{36}\.[a-z0-9]+$/.test(key))throw Error('无效的文件标识');return key}
  async save(buffer:Buffer,originalName:string){
    const key=this.key(crypto.randomUUID()+path.extname(originalName).toLowerCase());
    await this.client.send(new PutObjectCommand({Bucket:this.bucket,Key:key,Body:buffer,ContentType:'application/octet-stream'}));
    return key;
  }
  async read(key:string){const object=await this.client.send(new GetObjectCommand({Bucket:this.bucket,Key:this.key(key)}));if(!object.Body)throw Error('文件不存在');return Buffer.from(await object.Body.transformToByteArray())}
  async remove(key:string){await this.client.send(new DeleteObjectCommand({Bucket:this.bucket,Key:this.key(key)}))}
}
export function createStorage():StorageAdapter{const driver=process.env.STORAGE_DRIVER||'local';if(driver==='local')return new LocalStorageAdapter();if(driver==='s3')return new S3StorageAdapter();throw Error(`不支持 ${driver} 存储适配器`)}
