"use client";
import { useEffect,useState } from 'react';
import { liveQuery } from 'dexie';
import { db,getCurrentUserId } from '@/lib/db';
import { syncNow,restoreConflict } from '@/lib/sync/client';
import { importWorkspace,localWorkspaces } from '@/lib/sync/import-workspace';
import type { SyncConflict } from '@/lib/sync/schema';
import { Button } from '@/components/ui/button';
import { Card,CardHeader,CardTitle,CardDescription,CardContent } from '@/components/ui/card';

export function SyncSettings(){
  const [state,setState]=useState<any>(),[conflicts,setConflicts]=useState<SyncConflict[]>([]);
  const [workspaces,setWorkspaces]=useState<{id:string;label:string}[]>([]),[source,setSource]=useState('');
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  const [signedIn,setSignedIn]=useState(false);
  useEffect(()=>{
    const userId=getCurrentUserId();setSignedIn(userId.startsWith('google_'));
    const sub=liveQuery(async()=>({state:await db.table('_syncState').get(userId),conflicts:(await db.table('_syncConflicts').where('userId').equals(userId).toArray()).filter(c=>!c.resolved)})).subscribe({next:r=>{setState(r.state);setConflicts(r.conflicts);},error:()=>setError('Could not read sync status.')});
    void localWorkspaces().then(setWorkspaces).catch(()=>setError('Could not read local workspaces.'));
    return()=>sub.unsubscribe();
  },[]);
  const run=async(action:()=>Promise<unknown>)=>{setBusy(true);setError('');setMessage('');try{await action();setMessage('Sync completed.');}catch(e){setError(e instanceof Error?e.message:'Sync failed. Your local data is safe.');}finally{setBusy(false);}};
  return <Card>
    <CardHeader><CardTitle>Sync across devices</CardTitle><CardDescription>Use the same Google account on each device. Your library syncs on sign-in, after reconnecting, and every 30 minutes while the app is open.</CardDescription></CardHeader>
    <CardContent className="space-y-4">
      {!signedIn?<p>Sign in with Google to enable database sync. Local prototype accounts stay on this browser.</p>:<>
        <p className="text-sm text-muted-foreground">Last successful sync: {state?.lastSuccess?new Date(state.lastSuccess).toLocaleString():'Not yet synced'}</p>
        <Button disabled={busy} onClick={()=>void run(syncNow)}>{busy?'Syncing…':'Sync Now'}</Button>
        {(error || state?.error)&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-900">{error || state.error}</p>}
        {message&&!error&&!state?.error&&<p role="status" className="rounded-xl bg-green-50 p-3 text-green-900">{message}</p>}
        {workspaces.length>0&&<div className="space-y-2 border-t pt-4"><p className="text-sm">Copy existing local study materials into this account. Originals stay in the local workspace. Import each workspace once to avoid duplicates.</p><select aria-label="Local workspace" value={source} onChange={e=>setSource(e.target.value)} className="w-full rounded-md border bg-background p-2"><option value="">Choose local workspace</option>{workspaces.map(w=><option key={w.id} value={w.id}>{w.label}</option>)}</select><Button variant="outline" disabled={busy||!source} onClick={()=>void run(async()=>{await importWorkspace(source);setSource('');await syncNow();})}>Copy local data and sync</Button></div>}
        {conflicts.length>0&&<div className="space-y-3 border-t pt-4"><p>Saved conflicting edits ({conflicts.length}). The server version is currently in your library. Restoring a copy replaces that record.</p>{conflicts.map(c=><div key={c.id} className="rounded-lg border p-3 space-y-2"><p className="text-sm">{c.table}: {c.data?.title || c.recordId} — {new Date(c.createdAt).toLocaleString()}</p><details><summary>Preview saved edit</summary><pre className="max-h-48 overflow-auto whitespace-pre-wrap text-xs">{JSON.stringify(c.data,null,2)}</pre></details><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>void run(()=>restoreConflict(c))}>Restore saved edit</Button><Button variant="ghost" disabled={busy} onClick={()=>void run(async()=>{await db.table('_syncConflicts').update([getCurrentUserId(),c.id],{resolved:true});await syncNow();})}>Keep current version</Button></div></div>)}</div>}
      </>}
    </CardContent>
  </Card>;
}

