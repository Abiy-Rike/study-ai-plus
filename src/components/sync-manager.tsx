"use client";
import { useEffect } from 'react';
import { db,getCurrentUserId } from '@/lib/db';
import { SYNC_INTERVAL_MS } from '@/lib/sync/schema';
import { syncNow } from '@/lib/sync/client';
export function SyncManager(){
  useEffect(()=>{
    let stopped=false;
    const sync=async(force=false)=>{
      if(stopped || !navigator.onLine || !getCurrentUserId().startsWith('google_'))return;
      try {
        const state=await db.table('_syncState').get(getCurrentUserId());
        if(force || !state?.lastSuccess || Date.now()-Date.parse(state.lastSuccess)>=SYNC_INTERVAL_MS)await syncNow();
      } catch { /* Persisted sync errors are shown in Data Management. */ }
    };
    void sync(true);
    const timer=setInterval(()=>void sync(),SYNC_INTERVAL_MS);
    const online=()=>void sync(true),focus=()=>void sync();
    window.addEventListener('online',online);window.addEventListener('focus',focus);
    return()=>{stopped=true;clearInterval(timer);window.removeEventListener('online',online);window.removeEventListener('focus',focus);};
  },[]);
  return null;
}
