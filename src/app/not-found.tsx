import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center p-5 bg-[#0A0714] text-[#F6EFE6]">
      <div className="w-full max-w-md rounded-[24px] bg-[#171233]/85 border border-white/[0.08] p-8 sm:p-10 text-center space-y-6 shadow-[0_30px_70px_rgba(4,2,12,0.72)]">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-[#3A2148]/60 border border-white/[0.08] flex items-center justify-center text-[#F3D7A1]">
          <Compass className="w-6 h-6" strokeWidth={1.5} aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#F6EFE6]/45 hd-tnum">
            Error 404
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-[#F3D7A1]">
            Lost in the quiet
          </h1>
          <p className="text-sm text-[#F6EFE6]/65 leading-relaxed max-w-xs mx-auto">
            This link or memory doesn&apos;t exist in your private Hlubia space.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#E7A0B6] text-[#0A0714] font-semibold text-sm hover:brightness-105 active:scale-[0.985] transition-[transform,filter]"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          <span>Return to Hlubia</span>
        </Link>
      </div>
    </main>
  );
}
