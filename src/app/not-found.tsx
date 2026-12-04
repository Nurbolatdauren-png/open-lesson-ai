import Link from "next/link";
export default function NotFound() {
  return <section className="mx-auto max-w-lg px-5 py-24 text-center"><p className="text-sm font-semibold text-muted">404 · UstazLab</p><h1 className="mt-4 text-3xl font-bold">Бет табылмады / Страница не найдена</h1><Link href="/" className="ul-button mt-8">UstazLab →</Link></section>;
}
