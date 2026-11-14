import { Sparkles, ArrowRight } from "lucide-react";
import Link from "next/link";

export default function AiPromotion() {
  return (
    <section className="animate-slide-up [animation-delay:300ms]">

      <div className="rounded-2xl border border-[#E4E7E0] bg-[#EDF1E9] p-6 sm:p-8">

        {/* Content */}
        <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">

          <div className="max-w-[550px]">

            {/* Badge */}
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#D7DED2] bg-white px-3 py-1.5">
              <Sparkles size={13} className="text-[#244B36]" />

              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#244B36]">
                AI көмекші
              </span>
            </div>

            {/* Title */}
            <h2 className="text-2xl font-semibold leading-tight tracking-tight text-[#252923] sm:text-3xl">
              Сабақ дайындауға арналған AI көмекші
            </h2>

            {/* Description */}
            <p className="mt-4 max-w-[560px] text-sm leading-7 text-[#596158]">
              Сабаққа қатысты сұрақ қойыңыз, оқу мақсатын талқылаңыз немесе жобаңызға керек мазмұнды бір диалогта жинақтаңыз.
            </p>

            {/* Button */}
            <Link href="/ai-chat" className="group mt-7 flex items-center gap-3 rounded-lg bg-[#244B36] px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#1A3928]">
              <Sparkles size={17} />

              AI көмекшіні ашу

              <ArrowRight
                size={16}
                className="transition-transform group-hover:translate-x-1"
              />
            </Link>

          </div>

        </div>
      </div>
    </section>
  );
}