import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { liveQuery } from "dexie";
import { BookOpen, Brain, Layers, NotebookPen, CalendarDays, Archive } from "lucide-react";
import { db, getCurrentUserId, generateUUID, migrateLegacyLocalStorage } from "../src/lib/db";
import { isCardDue } from "../src/lib/db/spaced-repetition";
import { loadQuiz } from "../src/lib/db/quizzes";
import { InteractiveQuiz } from "../src/components/interactive-quiz";
import { Toaster } from "../src/components/ui/toaster";
import { toast } from "../src/hooks/use-toast";
import Notes from "../src/app/(main)/notes/page";
import Planner from "../src/app/(main)/planner/page";
import Backup from "../src/app/(main)/settings/data/page";
import Review from "../src/app/(main)/flashcards/session/page";
import { currentRoute } from "./navigation";

async function library() {
  const user = getCurrentUserId();
  const [decks, cards, quizzes, summaries, attempts] = await Promise.all([
    db.flashcardDecks.where("userId").equals(user).sortBy("title"),
    db.flashcards.where("userId").equals(user).toArray(),
    db.quizzes.where("userId").equals(user).sortBy("title"),
    db.summaries.where("userId").equals(user).sortBy("title"),
    db.quizAttempts.where("userId").equals(user).reverse().sortBy("completedAt"),
  ]);
  const now = new Date().toISOString();
  return { decks, quizzes, summaries, attempts, due: cards.filter(card => isCardDue(card, now)).length };
}
type Library = Awaited<ReturnType<typeof library>>;
const tools = [
  ["/notes", "Study notes", "Write, edit and export your notes.", NotebookPen],
  ["/planner", "Study planner", "Schedule goals and track your progress.", CalendarDays],
  ["/flashcards", "Flashcards", "Create cards and review saved decks.", Layers],
  ["/quiz-session/new", "Saved quizzes", "Practice questions from your library.", Brain],
  ["/summaries", "Saved summaries", "Read summaries from your backup.", BookOpen],
  ["/backup", "Backup & restore", "Move learning records between devices.", Archive],
] as const;

function CardEditor({ data }: {data: Library}) {
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const title = String(fields.get("deck")).trim(), front = String(fields.get("front")).trim(), back = String(fields.get("back")).trim();
    if (!title || !front || !back) return;
    const userId = getCurrentUserId(), now = new Date().toISOString();
    try {
      await db.transaction("rw", db.flashcardDecks, db.flashcards, async () => {
        const deck = await db.flashcardDecks.where("userId").equals(userId).filter(d => d.title === title).first();
        const deckId = deck?.id ?? generateUUID();
        const count = await db.flashcards.where("deckId").equals(deckId).count();
        await db.flashcardDecks.put({...deck, id:deckId, userId, title, totalCards:count+1, createdAt:deck?.createdAt || now, updatedAt:now});
        await db.flashcards.add({id:generateUUID(), deckId, userId, front, back, position:count, createdAt:now, nextReviewAt:now});
      });
      form.reset();
      toast({title:"Flashcard saved"});
    } catch { toast({title:"Could not save the flashcard",variant:"destructive"}); }
  }
  return <form className="paper form" onSubmit={save}><h2>Add a flashcard</h2>
    <label>Deck<input name="deck" list="decks" required placeholder="Choose or name a deck" /></label>
    <datalist id="decks">{data.decks.map(d=><option key={d.id} value={d.title}/>)}</datalist>
    <label>Question<input name="front" required /></label><label>Answer<textarea name="back" required /></label>
    <button className="action">Save card</button></form>;
}

function Quiz({ id }: {id: string}) {
  const [session,setSession] = useState<Awaited<ReturnType<typeof loadQuiz>>>();
  useEffect(()=>{ loadQuiz(id).then(setSession).catch(()=>setSession(null)); },[id]);
  if (!session) return <p>{session === null ? "This quiz could not be opened." : "Opening quiz…"}</p>;
  return <InteractiveQuiz sessionData={{...session, documentContent: session.documentContent || ""}} quizId={id}/>;
}
function Screen({path, data}: {path:string; data:Library}) {
  switch (path) {
    case "/notes": return <Notes/>;
    case "/planner": return <Planner/>;
    case "/backup": return <Backup/>;
    case "/flashcards/session": return <Review/>;
    case "/tutor": return <Quiz id={currentRoute().searchParams.get("quizId") || ""}/>;
    case "/flashcards": return <><h1>Flashcards</h1><CardEditor data={data}/><h2>Saved decks</h2>{data.decks.map(d=><a className="paper row" key={d.id} href={"#/flashcards/session?deckId="+encodeURIComponent(d.id)}>{d.title}<span>Study deck →</span></a>)}</>;
    case "/quiz-session/new": return <><h1>Saved quizzes</h1>{!data.quizzes.length && <p>Import a Study AI+ backup to practice a saved quiz.</p>}{data.quizzes.map(q=><a className="paper row" key={q.id} href={"#/tutor?quizId="+encodeURIComponent(q.id)}>{q.title}<span>{q.questionCount} questions →</span></a>)}<h2>Completed quizzes</h2>{data.attempts.filter(a=>a.status==="completed").map(a=><div className="paper row" key={a.id}>{data.quizzes.find(q=>q.id===a.quizId)?.title || "Quiz"}<span>{a.score}/{a.totalQuestions}</span></div>)}</>;
    case "/summaries": return <><h1>Saved summaries</h1>{!data.summaries.length && <p>Import a Study AI+ backup to read your summaries here.</p>}{data.summaries.map(s=><details className="paper" key={s.id}><summary>{s.title}</summary><p className="whitespace-pre-wrap mt-4">{s.editedContent ?? s.generatedContent}</p></details>)}</>;
    default: return <><header className="hero"><small>PERSONAL STUDY WORKSPACE</small><h1>Your study desk</h1><p>Pick up a saved quiz, review your cards, or plan your next study session.</p></header>
      {data.due>0 && <a className="paper row" href="#/flashcards/session?review=due">{data.due} flashcard{data.due===1?"":"s"} due<span>Review now →</span></a>}
      <div className="tiles">{tools.map(([href,title,description,Icon])=><a className="paper tile" href={"#"+href} key={href}><Icon size={22}/><h2>{title}</h2><p>{description}</p></a>)}</div></>;
  }
}
function App() {
  const [route,setRoute]=useState(location.hash);
  const [data,setData]=useState<Library>();
  const [error,setError]=useState(false);
  useEffect(()=>{
    const navigate=()=>{setRoute(location.hash);window.scrollTo(0,0);};
    window.addEventListener("hashchange",navigate);
    const subscribe=()=>liveQuery(library).subscribe({next:setData,error:()=>setError(true)});
    let sub=subscribe();
    const timer=window.setInterval(()=>{sub.unsubscribe();sub=subscribe();},60000);
    return ()=>{window.removeEventListener("hashchange",navigate);sub.unsubscribe();clearInterval(timer);};
  },[]);
  return <><div className="mast"><a href="#/dashboard">Study <b>AI+</b></a><span>Offline edition</span></div><main className="desk">
    {route && currentRoute().pathname!=="/dashboard" && <a className="home" href="#/dashboard">← Study desk</a>}
    {error?<p>Browser storage is unavailable. Enable IndexedDB to open your workspace.</p>:data?<Screen key={route} path={currentRoute().pathname} data={data}/>:<p>Opening your study desk…</p>}
    </main><footer className="foot">Learning data is saved in this browser. Export a backup to keep a separate copy.</footer><Toaster/></>;
}
migrateLegacyLocalStorage().finally(()=>createRoot(document.getElementById("root")!).render(<App/>));

