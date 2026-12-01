import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
function userDirectory(userId:string) {
  return path.join(path.resolve(process.env.STUDYAI_STORAGE_DIR || 'C:/studyai'), createHash('sha256').update(userId).digest('hex'));
}
export async function storeMedia(userId:string, dataUri:string) {
  if (!/^data:[a-zA-Z0-9.+\/-]+;base64,[a-zA-Z0-9+/=\s]+$/.test(dataUri) || Buffer.byteLength(dataUri)>4*1024*1024) throw new Error('Saved media must be a base64 data URI under 4 MB.');
  const hash=createHash('sha256').update(dataUri).digest('hex');
  const directory=userDirectory(userId);await mkdir(directory,{recursive:true});
  await writeFile(path.join(directory,hash+'.media'),dataUri,{flag:'wx'}).catch((error:NodeJS.ErrnoException)=>{if(error.code!=='EEXIST')throw error;});
  return hash;
}
export async function readMedia(userId:string, hash:string) {
  if(!/^[a-f0-9]{64}$/.test(hash))throw new Error('Invalid saved media reference.');
  return readFile(path.join(userDirectory(userId),hash+'.media'),'utf8');
}
