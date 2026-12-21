import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-[#171233] text-white">
      <div className="glass rounded-3xl p-8 max-w-md w-full text-center space-y-5 border border-white/20 shadow-2xl">
        <div className="text-5xl"></div>
        <h1 className="text-3xl font-black tracking-tight text-white">404 — Page Not Found</h1>
        <p className="text-sm text-white/70 leading-relaxed">
          Looks like this couple memory or link doesn&apos;t exist in your private Soren space.
        </p>
        <div>
          <Link
            href="/"
            className="inline-block px-6 py-3 rounded-2xl bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 text-white font-bold text-sm shadow-xl transition active:scale-95"
          >
            ← Return to Soren Home
          </Link>
        </div>
      </div>
    </main>
  );
}
