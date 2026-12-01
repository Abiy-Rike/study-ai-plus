"use client";
import { useEffect, useState } from 'react';
import { db } from '@/lib/db';
import { SyncManager } from '@/components/sync-manager';
import { syncNow } from '@/lib/sync/client';

export function SessionBridge({children}: {children: React.ReactNode}) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    (async () => {
      const response = await fetch('/api/auth/session', {cache:'no-store'});
      const session = response.ok ? await response.json() : null;
      const user = session?.user;
      if (user?.id?.startsWith('google_')) {
        if (localStorage.getItem('studyai_google_user_id') !== user.id) {
          for (const key of Object.keys(localStorage)) if (key.startsWith('active')) localStorage.removeItem(key);
        }
        const existing = await db.usersLocalProfile.get(user.id);
        const now = new Date().toISOString();
        await db.usersLocalProfile.put({...existing, userId:user.id, email:user.email || '', displayName:user.name || 'Learner', createdAt:existing?.createdAt || now, updatedAt:now});
        localStorage.setItem('studyai_google_user_id',user.id);
        localStorage.setItem('userName',user.name || 'Learner');
        localStorage.setItem('userEmail',user.email || '');
        if (user.image) localStorage.setItem('userProfilePic',user.image); else localStorage.removeItem('userProfilePic');
        localStorage.setItem('isLoggedIn','true');
        // Pull this account's library before pages perform their initial reads.
        await syncNow().catch(()=>{});
      } else if (localStorage.getItem('studyai_google_user_id') || !['localhost','127.0.0.1'].includes(location.hostname)) {
        localStorage.removeItem('studyai_google_user_id');
        localStorage.removeItem('isLoggedIn');
        location.replace('/login'); return;
      }
      if (active) { window.dispatchEvent(new Event('storage')); setReady(true); }
    })().catch(() => { if (active) setFailed(true); });
    return () => { active=false; };
  }, []);
  if (failed) return <div className="p-8 text-center">Could not verify your session. <button onClick={()=>location.reload()} className="underline">Retry</button></div>;
  return ready ? <><SyncManager />{children}</> : <div className="p-8 text-center text-muted-foreground" role="status">Opening your learning workspace…</div>;
}
