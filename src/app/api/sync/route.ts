import { NextRequest,NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { trustedOrigin,validRequestOrigin } from '@/lib/auth-origin';
import { exchangeSync } from '@/lib/sync/server';
import { ZodError } from 'zod';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(req:NextRequest){
  try {
    const origin=trustedOrigin(req.headers);
    if(!validRequestOrigin(req.headers,origin))return NextResponse.json({error:'Invalid request origin.'},{status:403});
    const token=process.env.AUTH_SECRET?await getToken({req,secret:process.env.AUTH_SECRET,secureCookie:origin.startsWith('https://')}):null;
    if(!token?.sub || !/^google_[a-f0-9]{64}$/.test(token.sub))return NextResponse.json({error:'Sign in with Google to sync your data.'},{status:401});
    const reader=req.body?.getReader();if(!reader)return NextResponse.json({error:'Missing sync request.'},{status:400});
    const chunks:Uint8Array[]=[];let size=0;
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8*1024*1024){await reader.cancel();return NextResponse.json({error:'Sync request is too large.'},{status:413});}chunks.push(value);}
    const input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return NextResponse.json(await exchangeSync(token.sub,input),{headers:{'Cache-Control':'no-store'}});
  }catch(error){
    if(error instanceof ZodError || error instanceof SyntaxError)return NextResponse.json({error:'Invalid sync data.'},{status:400});
    const message=error instanceof Error?error.message:'';
    if(/Invalid record owner|Invalid profile owner|4 MB|base64 data URI|Server sync history/.test(message))return NextResponse.json({error:message},{status:400});
    return NextResponse.json({error:'Sync is unavailable. Your local data is safe. Check the XAMPP database and storage connection.'},{status:503});
  }
}
