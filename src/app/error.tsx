"use client";
import Link from "next/link";
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return <section className="mx-auto max-w-lg px-5 py-20 text-center"><p className="ul-eyebrow">UstazLab</p><h1 className="mt-4 text-2xl font-semibold">Бетті ашу мүмкін болмады<br />Не удалось открыть страницу</h1><p className="mt-4 text-sm leading-7 text-muted">Қайта көріңіз немесе басты бетке оралыңыз.<br />Попробуйте ещё раз или вернитесь на главную.</p><div className="mt-7 flex flex-wrap justify-center gap-3"><button className="ul-button" onClick={retry}>Қайталау / Повторить</button><Link href="/" className="ul-button ul-button-secondary">UstazLab →</Link></div></section>;
}
