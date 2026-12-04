"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Gamepad2, Plus, Play, Save, Trash2, Trophy, RotateCcw, ArrowLeft } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { gameDocumentSchema, gameModes, modeLabels, normalizeAnswer, readyGames, shuffled, type GameDocument, type GameMode } from "@/lib/games";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import LanguageSwitcher from "@/components/language-switcher";
import { gameDraftSchema } from "@/lib/game-draft";

type SavedGame = {id:string; game:GameDocument; createdAt:string; updatedAt:string};
async function api(path: string, init?: RequestInit) {
  const response = await fetch(path, {cache:"no-store", ...init});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Сұрауды орындау мүмкін болмады / Не удалось выполнить запрос");
  return result;
}
export default function GamesWorkspace({ view = "home" }: {view?:"home"|"create"|"ready"|"play"}) {
  const {locale} = useApp();
  const ru = locale === "ru";
  const router = useRouter();
  const params = useSearchParams();
  const [saved, setSaved] = useState<SavedGame[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [ownerId, setOwnerId] = useState<string | null>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string>();
  const [documentVersion, setDocumentVersion] = useState<string>();
  const loadedDraftKey = useRef<string | null>(null);
  const [draftReadyKey, setDraftReadyKey] = useState<string>();
  const [draft, setDraft] = useState<GameDocument>({...readyGames[0].game, title:"", items:[{prompt:"",answer:""},{prompt:"",answer:""}]});
  const [activeGame, setActiveGame] = useState<GameDocument>();
  useEffect(() => {
    if (view !== "play" || params.get("id") !== "preview") return;
    let active = true;
    queueMicrotask(() => { if (!active) return; try {
      const parsed = gameDocumentSchema.safeParse(JSON.parse(sessionStorage.getItem("ustazlab:game-preview") || "null"));
      if (parsed.success) setActiveGame(parsed.data);
    } catch { setError(ru ? "Предпросмотр недоступен. Вернитесь в конструктор." : "Алдын ала қарау ашылмады. Құрастыру бетіне оралыңыз."); } });
    return () => { active = false; };
  }, [view, params, ru]);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const client = getSupabaseBrowserClient();
        const user = client ? (await client.auth.getUser()).data.user : null;
        if (controller.signal.aborted) return;
        setAuthenticated(!!user);
        setOwnerId(user?.id || null);
        if (!user) return;
        const result = await api("/api/workspace/documents", {signal:controller.signal});
        const games: SavedGame[] = [];
        for (const row of result.documents || []) {
          if (row.document_type !== "Ойын") continue;
          const parsed = gameDocumentSchema.safeParse(row.content?.document);
          if (parsed.success) games.push({id:row.id,game:parsed.data,createdAt:row.created_at,updatedAt:row.updated_at});
        }
        if (!controller.signal.aborted) setSaved(games);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Ойындар жүктелмеді");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, []);
  const edit = params.get("edit");
  const draftKey = ownerId === undefined ? undefined : `ustazlab:game-draft:${ownerId || "guest"}:${edit || "new"}`;
  useEffect(() => {
    if (view !== "create" || loading || !draftKey || loadedDraftKey.current === draftKey) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      loadedDraftKey.current = draftKey;
      try {
        const cached = gameDraftSchema.safeParse(JSON.parse(sessionStorage.getItem(draftKey) || "null"));
        if (cached.success) {
          setDraft(cached.data.game);setEditingId(cached.data.id);setDocumentVersion(cached.data.updatedAt);setDraftReadyKey(draftKey);return;
        }
      } catch { /* The server copy and form remain available when tab storage is blocked. */ }
      const game = saved.find(item=>item.id===edit);
      if (game) {setDraft(structuredClone(game.game));setEditingId(game.id);setDocumentVersion(game.updatedAt);}
      else if (edit) setError(ru?"Игра не найдена или недоступна.":"Ойын табылмады немесе қолжетімсіз.");
      else {setDraft({...readyGames[0].game,title:"",items:[{prompt:"",answer:""},{prompt:"",answer:""}]});setEditingId(undefined);setDocumentVersion(undefined);}
      setDraftReadyKey(draftKey);
    });
    return () => { active = false; };
  }, [saved, edit, view, draftKey, loading, ru]);
  useEffect(() => {
    if (view !== "create" || !draftKey || draftReadyKey !== draftKey) return;
    const persistDraft = () => {
      try {sessionStorage.setItem(draftKey,JSON.stringify({game:draft,id:editingId,updatedAt:documentVersion}));}
      catch {setError(ru?"Черновик не сохранён в браузере. Сохраните игру в аккаунте.":"Құрастыру нұсқасы браузерде сақталмады. Ойынды аккаунтқа сақтаңыз.");}
    };
    const timer = window.setTimeout(persistDraft,300);
    window.addEventListener("pagehide",persistDraft);
    window.addEventListener("beforeunload",persistDraft);
    return ()=>{clearTimeout(timer);window.removeEventListener("pagehide",persistDraft);window.removeEventListener("beforeunload",persistDraft);};
  }, [draft,draftKey,draftReadyKey,editingId,documentVersion,view,ru]);
  const playId = params.get("id");
  const sourceGame = (playId === "preview" ? activeGame : undefined) || readyGames.find(item=>item.id===playId)?.game || saved.find(item=>item.id===playId)?.game;
  const selectedMode = gameModes.find(mode=>mode===params.get("mode"));
  const selected = sourceGame ? {...sourceGame, mode: selectedMode || sourceGame.mode} : undefined;
  async function save(asCopy = false) {
    if (busy) return;
    setError(""); setNotice("");
    if (!authenticated) { setError(ru ? "Для сохранения войдите в аккаунт." : "Сақтау үшін аккаунтқа кіріңіз."); return; }
    const parsed = gameDocumentSchema.safeParse(draft);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || "Тапсырмаларды тексеріңіз"); return; }
    setBusy(true);
    try {
      const id = !asCopy && editingId || crypto.randomUUID();
      const result = await api("/api/workspace/documents", {method:"PUT", headers:{"Content-Type":"application/json"}, body:JSON.stringify({
        id, type:"Ойын", title:parsed.data.title, subject:parsed.data.subject, createdAt:new Date().toISOString(), updatedAt:asCopy?undefined:documentVersion,
        form:{mode:parsed.data.mode}, sections:parsed.data.items.map(item=>({title:item.prompt.slice(0,200),content:item.answer})), document:parsed.data,
      })});
      setEditingId(id);
      setDocumentVersion(result.document.updated_at);
      setSaved(current=>[{id,game:parsed.data,createdAt:result.document.created_at,updatedAt:result.document.updated_at},...current.filter(item=>item.id!==id)]);
      setNotice(ru ? "Игра сохранена в аккаунте." : "Ойын аккаунтыңызға сақталды.");
      if (edit !== id) router.replace(`/games/create?edit=${id}`);
    } catch (err) { setError(err instanceof Error ? err.message : "Сақтау қатесі"); }
    finally { setBusy(false); }
  }
  async function remove(id:string) {
    if (!confirm(ru ? "Удалить игру?" : "Ойынды жою керек пе?")) return;
    setBusy(true); setError("");
    try { await api("/api/workspace/documents",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})}); setSaved(current=>current.filter(item=>item.id!==id)); }
    catch (err) { setError(err instanceof Error ? err.message : "Жою қатесі"); }
    finally { setBusy(false); }
  }
  function preview() {
    const parsed = gameDocumentSchema.safeParse(draft);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || "Тапсырмаларды тексеріңіз"); return; }
    try {
      sessionStorage.setItem("ustazlab:game-preview", JSON.stringify(parsed.data));
      if (draftKey) sessionStorage.setItem(draftKey,JSON.stringify({game:draft,id:editingId,updatedAt:documentVersion}));
    }
    catch { setError(ru ? "Браузер не разрешил сохранить предпросмотр." : "Браузер алдын ала қарауды сақтауға рұқсат бермеді."); return; }
    setActiveGame(parsed.data); router.push(`/games/play?id=preview${edit ? `&edit=${edit}` : ""}`);
  }
  return <div className="min-h-screen bg-background text-navy">
    <header className="border-b border-border bg-surface"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
      <Link href="/games" className="flex items-center gap-2 text-xl font-bold"><Gamepad2 className="text-purple"/>UstazLab · {ru?"Игры":"Ойындар"}</Link>
      <div className="flex flex-wrap items-center gap-3"><LanguageSwitcher/><Link className="ul-button ul-button-secondary" href="/dashboard">{ru?"Кабинет":"Жеке кабинет"}</Link></div>
    </div></header>
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <nav className="flex flex-wrap gap-2" aria-label={ru?"Разделы игр":"Ойын бөлімдері"}>
        {[["/games",ru?"Мои игры":"Менің ойындарым"],["/games/ready",ru?"Готовые игры":"Дайын ойындар"],["/games/create",ru?"Создать игру":"Ойын құру"],["/questions",ru?"Онлайн-викторина (QR)":"Онлайн викторина (QR)"]].map(([href,title])=><Link key={href} href={href} className="ul-button ul-button-secondary">{title}</Link>)}
      </nav>
      {error && <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800">{error}{!authenticated && <Link className="ml-3 underline" href="/login?next=/games">{ru?"Войти":"Кіру"}</Link>}</div>}
      {notice && <p role="status" className="rounded-xl border border-green-300 bg-green-50 p-4 text-green-900">{notice}</p>}
      {view === "play" ? selected ? <GamePlayer key={JSON.stringify(selected)} game={selected} ru={ru}/> : <div className="dashboard-card p-8"><p>{loading ? (ru?"Загрузка…":"Жүктелуде…") : (ru?"Игра не найдена. Выберите игру из списка.":"Ойын табылмады. Тізімнен ойынды таңдаңыз.")}</p><Link href="/games/ready" className="ul-button mt-4">{ru?"Выбрать игру":"Ойынды таңдау"}</Link></div>
      : view === "create" ? <section className="dashboard-card space-y-5 p-5 sm:p-8">
        <h1 className="text-3xl font-bold">{ru?"Конструктор игры":"Ойын құрастыру"}</h1>
        <p className="text-xs text-muted">{ru?"Черновик автоматически сохраняется в этой вкладке. Для доступа с другого устройства сохраните игру в аккаунте.":"Құрастыру нұсқасы осы қойындыда автоматты сақталады. Басқа құрылғыдан ашу үшін ойынды аккаунтқа сақтаңыз."}</p>
        <p className="text-sm text-muted">{ru?"Создайте задания сами. Арена — две команды играют по очереди на одном экране; для отдельных устройств используйте онлайн-викторину.":"Тапсырмаларды өзіңіз жазыңыз. Аренада екі команда бір экранда кезекпен ойнайды. Жеке құрылғылар үшін онлайн викторинаны таңдаңыз."}</p>
        <fieldset disabled={loading || draftReadyKey !== draftKey || busy} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label>{ru?"Название":"Ойын атауы"}<input required maxLength={160} className="ul-input mt-2 w-full" value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
          <label>{ru?"Предмет":"Пән"}<input maxLength={120} className="ul-input mt-2 w-full" value={draft.subject} onChange={e=>setDraft({...draft,subject:e.target.value})}/></label>
          <label>{ru?"Режим":"Режим"}<select className="ul-input mt-2 w-full" value={draft.mode} onChange={e=>setDraft({...draft,mode:e.target.value as GameMode})}>{gameModes.map(mode=><option key={mode} value={mode}>{modeLabels[mode][locale]}</option>)}</select></label>
          <label>{ru?"Секунд на вопрос / пару":"Сұраққа / жұпқа берілетін секунд"}<input type="number" min={10} max={300} className="ul-input mt-2 w-full" value={draft.seconds} onChange={e=>setDraft({...draft,seconds:Number(e.target.value)})}/></label>
        </div>
        <div className="space-y-3">{draft.items.map((item,index)=><div key={index} className="grid items-end gap-3 rounded-xl border border-border p-3 sm:grid-cols-[1fr_1fr_auto]">
          <label className="text-sm">{index+1}. {ru?"Вопрос / подсказка":"Сұрақ / сипаттама"}<input className="ul-input mt-2 w-full" maxLength={500} value={item.prompt} onChange={e=>setDraft({...draft,items:draft.items.map((row,i)=>i===index?{...row,prompt:e.target.value}:row)})}/></label>
          <label className="text-sm">{ru?"Ответ":"Жауап"}<input className="ul-input mt-2 w-full" maxLength={120} value={item.answer} onChange={e=>setDraft({...draft,items:draft.items.map((row,i)=>i===index?{...row,answer:e.target.value}:row)})}/></label>
          <button className="ul-icon-button" disabled={draft.items.length<=2} aria-label={`${ru?"Удалить задание":"Тапсырманы жою"} ${index+1}`} onClick={()=>setDraft({...draft,items:draft.items.filter((_,i)=>i!==index)})}><Trash2 size={18}/></button>
        </div>)}</div>
        <div className="flex flex-wrap gap-3"><button className="ul-button ul-button-secondary" disabled={draft.items.length>=40} onClick={()=>setDraft({...draft,items:[...draft.items,{prompt:"",answer:""}]})}><Plus size={17}/>{ru?"Добавить задание":"Тапсырма қосу"}</button><button disabled={busy} onClick={()=>void save()} className="ul-button"><Save size={17}/>{busy?(ru?"Сохранение…":"Сақталуда…"):(ru?"Сохранить":"Сақтау")}</button>{editingId && <button className="ul-button ul-button-secondary" onClick={()=>void save(true)}>{ru?"Сохранить копию":"Көшірме ретінде сақтау"}</button>}<button className="ul-button ul-button-secondary" onClick={preview}><Play size={17}/>{ru?"Проверить игру":"Ойнап тексеру"}</button></div>
        </fieldset>
      </section> : <>
        <div><h1 className="text-3xl font-bold">{view==="ready"?(ru?"Готовые игры":"Дайын ойындар"):(ru?"Игры и Арена":"Ойындар және Арена")}</h1><p className="mt-2 text-muted">{ru?"Выберите задания и режим игры. Готовые наборы работают без AI.":"Тапсырмалар жинағы мен ойын режимін таңдаңыз. Дайын ойындарға AI қажет емес."}</p></div>
        <div className="grid gap-4 md:grid-cols-3">{readyGames.map(({id,game})=><GameCard key={id} game={game} ru={ru} onPlay={mode=>{router.push(`/games/play?id=${id}&mode=${mode}`);}}/>)}</div>
        {view==="home" && <section className="space-y-4"><h2 className="text-xl font-bold">{ru?"Мои сохранённые игры":"Менің сақталған ойындарым"}</h2>
          {loading?<p role="status">{ru?"Загрузка…":"Жүктелуде…"}</p>:!authenticated?<p>{ru?"Войдите для сохранения и загрузки своих игр.":"Өз ойындарыңызды сақтау және ашу үшін аккаунтқа кіріңіз."}</p>:!saved.length?<p>{ru?"У вас пока нет сохранённых игр.":"Әзірше сақталған ойын жоқ."}</p>:<div className="grid gap-4 md:grid-cols-2">{saved.map(({id,game})=><div key={id} className="dashboard-card space-y-3 p-5"><GameCard game={game} ru={ru} onPlay={mode=>{router.push(`/games/play?id=${id}&mode=${mode}`);}}/><div className="flex gap-3"><Link className="ul-button ul-button-secondary" href={`/games/create?edit=${id}`}>{ru?"Редактировать":"Өңдеу"}</Link><button disabled={busy} className="ul-button ul-button-secondary" onClick={()=>void remove(id)}><Trash2 size={16}/>{ru?"Удалить":"Жою"}</button></div></div>)}</div>}
        </section>}
      </>}
    </main>
  </div>;
}
function GameCard({game,ru,onPlay}:{game:GameDocument;ru:boolean;onPlay:(mode:GameMode)=>void}) {
  const [mode,setMode]=useState(game.mode);
  return <article className="dashboard-card space-y-4 p-5"><Gamepad2 size={28} className="text-purple"/><h2 className="text-xl font-bold">{game.title}</h2><p className="text-sm text-muted">{game.subject} · {game.items.length} {ru?"заданий":"тапсырма"}</p><label className="block text-sm">{ru?"Режим игры":"Ойын режимі"}<select className="ul-input mt-2 w-full" value={mode} onChange={e=>setMode(e.target.value as GameMode)}>{gameModes.map(m=><option key={m} value={m}>{modeLabels[m][ru?"ru":"kk"]}</option>)}</select></label><button className="ul-button" onClick={()=>onPlay(mode)}><Play size={16}/>{ru?"Играть":"Ойнау"}</button></article>;
}

export function GamePlayer({game,ru}:{game:GameDocument;ru:boolean}) {
  const [items] = useState(()=>shuffled(game.items));
  const [order] = useState(()=>shuffled(game.items.map((_,i)=>i)));
  const [index,setIndex] = useState(0);
  const [answer,setAnswer] = useState("");
  const [scores,setScores] = useState([0,0]);
  const [feedback,setFeedback] = useState<{correct:boolean;answer:string}|null>(null);
  const [remaining,setRemaining] = useState(game.seconds);
  const [started,setStarted] = useState(false);
  const [teamNames,setTeamNames] = useState(ru?["Команда 1","Команда 2"]:["1-команда","2-команда"]);
  const [pair,setPair] = useState<number|null>(null);
  const [matched,setMatched] = useState<number[]>([]);
  const answered = useRef(false);
  const team = game.mode==="arena"?index%2:0;
  const done = game.mode==="matching" ? matched.length===items.length : index>=items.length;
  const current=items[Math.min(index,items.length-1)];
  function submit(value:string) {
    if(answered.current || done || !started) return;
    answered.current=true;
    const correct=normalizeAnswer(value)===normalizeAnswer(current.answer);
    setFeedback({correct,answer:current.answer});
    if(correct) setScores(s=>s.map((score,i)=>i===team?score+100:score));
  }
  useEffect(()=>{
    if(!started || done || feedback) return;
    const deadline=Date.now()+game.seconds*1000;
    const timer=window.setInterval(()=>{
      const left=Math.max(0,Math.ceil((deadline-Date.now())/1000)); setRemaining(left);
      if(left===0) {
        if(game.mode==="matching") { setFeedback({correct:false,answer:""}); }
        else if(!answered.current) { answered.current=true;setFeedback({correct:false,answer:current.answer}); }
      }
    },200);
    return ()=>clearInterval(timer);
  },[started,done,feedback,index,matched.length,game.seconds,game.mode,current.answer]);
  function next() { answered.current=false;setAnswer("");setFeedback(null);setRemaining(game.seconds);setIndex(i=>i+1); }
  function restart() { answered.current=false;setStarted(false);setIndex(0);setAnswer("");setFeedback(null);setScores([0,0]);setMatched([]);setPair(null);setRemaining(game.seconds); }
  const options=shuffled(items.map(item=>item.answer),()=>0.6);
  return <section className="dashboard-card space-y-6 p-5 sm:p-8">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm text-muted">{modeLabels[game.mode][ru?"ru":"kk"]}</p><h1 className="text-3xl font-bold">{game.title}</h1></div><button className="ul-button ul-button-secondary" onClick={restart}><RotateCcw size={16}/>{ru?"Заново":"Қайта бастау"}</button></div>
    {!started?<div className="space-y-5"><p>{game.mode==="arena"?(ru?"Две команды отвечают по очереди на одном экране. За верный ответ — 100 очков.":"Екі команда бір экранда кезекпен жауап береді. Дұрыс жауапқа 100 ұпай беріледі."):(ru?"За каждый верный ответ — 100 очков. Следите за временем.":"Әр дұрыс жауапқа 100 ұпай. Уақытты бақылаңыз.")}</p>{game.mode==="arena"&&<div className="grid gap-3 sm:grid-cols-2">{teamNames.map((name,i)=><label key={i}>{ru?`Название команды ${i+1}`:`${i+1}-команданың атауы`}<input maxLength={40} className="ul-input mt-2 w-full" value={name} onChange={e=>setTeamNames(names=>names.map((n,j)=>i===j?e.target.value:n))}/></label>)}</div>}<button className="ul-button" onClick={()=>setStarted(true)}><Play size={18}/>{ru?"Начать игру":"Ойынды бастау"}</button></div>
    :done?<div className="space-y-4 text-center" role="status"><Trophy size={48} className="mx-auto text-amber-500"/><h2 className="text-2xl font-bold">{ru?"Игра завершена!":"Ойын аяқталды!"}</h2>{game.mode==="arena"?<><p>{teamNames[0]}: {scores[0]} · {teamNames[1]}: {scores[1]}</p><p className="text-xl font-bold">{scores[0]===scores[1]?(ru?"Ничья":"Тең ойын"):`${ru?"Победитель":"Жеңімпаз"}: ${teamNames[scores[0]>scores[1]?0:1]}`}</p></>:<p className="text-xl">{scores[0]} / {items.length*100} {ru?"очков":"ұпай"}</p>}<Link href="/games" className="ul-button ul-button-secondary"><ArrowLeft size={16}/>{ru?"К играм":"Ойындарға оралу"}</Link></div>
    :<>
      <div className="flex flex-wrap justify-between gap-3 rounded-xl bg-background p-4 text-sm font-semibold"><span>{game.mode==="arena"?teamNames[team]:`${ru?"Счёт":"Ұпай"}: ${scores[0]}`}</span><span>{game.mode==="matching"?matched.length:index+1} / {items.length}</span><span role="timer">{remaining} {ru?"сек":"сек"}</span></div>
      {game.mode==="matching"?<div className="grid grid-cols-2 gap-3"><div className="space-y-2">{items.map((item,i)=><button key={i} disabled={matched.includes(i)||!!feedback} aria-pressed={pair===i} className={`ul-button ul-button-secondary w-full whitespace-normal ${pair===i?"ring-2 ring-blue-500":""} ${matched.includes(i)?"opacity-40":""}`} onClick={()=>setPair(i)}>{item.prompt}</button>)}</div><div className="space-y-2">{order.map(i=><button key={i} disabled={matched.includes(i)||pair===null||!!feedback} className={`ul-button ul-button-secondary w-full whitespace-normal ${matched.includes(i)?"opacity-40":""}`} onClick={()=>{if(pair===i){setMatched(m=>[...m,i]);setScores(s=>[s[0]+100,0]);setRemaining(game.seconds);}else{setScores(s=>[Math.max(0,s[0]-25),0]);}setPair(null);}}>{items[i].answer}</button>)}</div></div>
      :<><h2 className="text-2xl font-semibold">{current.prompt}</h2>{game.mode==="words"||game.mode==="arena"?<form className="flex flex-wrap gap-3" onSubmit={e=>{e.preventDefault();submit(answer);}}><label className="flex-1">{ru?"Ваш ответ":"Жауабыңыз"}<input autoComplete="off" autoFocus className="ul-input mt-2 w-full" maxLength={120} value={answer} disabled={!!feedback} onChange={e=>setAnswer(e.target.value)}/></label><button className="ul-button self-end" disabled={!!feedback||!answer.trim()}>{ru?"Ответить":"Жауап беру"}</button></form>:<div className="grid gap-3 sm:grid-cols-2">{options.map(option=><button disabled={!!feedback} key={option} className="ul-button ul-button-secondary whitespace-normal" onClick={()=>submit(option)}>{option}</button>)}</div>}</>}
      {feedback&&<div className="space-y-3 rounded-xl border border-border p-5" role="status"><p>{feedback.correct?(ru?"Верно! +100":"Дұрыс! +100"):(ru?"Ответ не засчитан.":"Жауап есептелмеді.")} {feedback.answer&&`${ru?"Верный ответ":"Дұрыс жауап"}: ${feedback.answer}`}</p><button className="ul-button" onClick={game.mode==="matching"?()=>{setFeedback(null);setRemaining(game.seconds);}:next}>{ru?"Продолжить":"Жалғастыру"}</button></div>}
    </>}
  </section>;
}
