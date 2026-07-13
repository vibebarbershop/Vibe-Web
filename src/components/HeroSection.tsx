import React from "react";
import { Calendar, Phone, Clock, MapPin } from "lucide-react";

interface HeroSectionProps {
  onBookClick: () => void;
}

export default function HeroSection({ onBookClick }: HeroSectionProps) {
  return (
    <section className="relative overflow-hidden pt-12 pb-24 lg:pt-20 lg:pb-32 bg-stone-950">
      {/* Background gradients */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-amber-500/5 blur-[100px] rounded-full pointer-events-none" />
      <div className="absolute bottom-10 right-1/4 w-[500px] h-[500px] bg-stone-900/40 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center" id="hero-grid">
          
          {/* Text Content */}
          <div className="lg:col-span-7 space-y-8 text-center lg:text-left" id="hero-left">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-tight">
              Твой стиль. <br className="hidden sm:inline" />
              Твои правила. <br />
              Твой <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 underline decoration-amber-500/30">VIBE</span>.
            </h1>

            <p className="text-stone-400 text-lg max-w-xl mx-auto lg:mx-0 leading-relaxed font-light">
              Мы создаем не просто стрижки, мы формируем индивидуальность. Минималистичное пространство, сертифицированные мастера, безупречный сервис и расслабляющая атмосфера премиум-класса.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-4" id="hero-actions">
              <button
                onClick={onBookClick}
                className="w-full sm:w-auto flex items-center justify-center space-x-3 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-black font-display font-bold tracking-wider text-base px-8 py-4 rounded-xl shadow-[0_4px_30px_rgba(212,175,55,0.2)] hover:shadow-[0_4px_40px_rgba(212,175,55,0.35)] transition-all duration-300 hover:-translate-y-0.5"
                id="hero-btn-book"
              >
                <Calendar className="w-5 h-5" />
                <span>Записаться онлайн</span>
              </button>

              <button
                onClick={() => document.getElementById("services-section")?.scrollIntoView({ behavior: "smooth" })}
                className="w-full sm:w-auto flex items-center justify-center space-x-2 bg-stone-900/60 hover:bg-stone-900 border border-stone-800 hover:border-stone-700 text-stone-300 hover:text-white font-medium text-base px-8 py-4 rounded-xl transition-all duration-200"
                id="hero-btn-services"
              >
                <span>Посмотреть услуги</span>
              </button>
            </div>

            {/* Quick Details List */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 pt-8 border-t border-stone-900" id="hero-quick-details">
              <div className="flex items-center space-x-3 text-left">
                <div className="p-2.5 bg-stone-900/80 border border-stone-800 rounded-lg text-amber-400 font-sans">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <span className="block text-[11px] text-stone-500 tracking-wider uppercase font-mono">Локация</span>
                  <span className="block text-xs sm:text-sm text-stone-300 font-medium">Av. Van Volxem 248, 1190 Forest</span>
                </div>
              </div>
              
              <div className="flex items-center space-x-3 text-left">
                <div className="p-2.5 bg-stone-900/80 border border-stone-800 rounded-lg text-amber-400">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <span className="block text-[11px] text-stone-500 tracking-wider uppercase font-mono">Время работы</span>
                  <span className="block text-xs sm:text-sm text-stone-300 font-medium">Ср–Пн 10:00 - 20:00 (Вт — вых.)</span>
                </div>
              </div>

              <div className="hidden sm:flex items-center space-x-3 text-left">
                <div className="p-2.5 bg-stone-900/80 border border-stone-800 rounded-lg text-amber-400 flex items-center justify-center w-10.5 h-10.5">
                  <span className="font-bold text-xs font-mono tracking-tighter">IG</span>
                </div>
                <div>
                  <span className="block text-[11px] text-stone-500 tracking-wider uppercase font-mono">Instagram</span>
                  <a 
                    href="https://www.instagram.com/vibe.barbershop.be/" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="block text-xs sm:text-sm text-stone-300 font-medium hover:text-amber-400 transition-colors underline decoration-amber-500/20"
                  >
                    @vibe.barbershop.be
                  </a>
                </div>
              </div>
            </div>

          </div>

          {/* Hero Image Collage */}
          <div className="lg:col-span-5 relative" id="hero-right">
            <div className="relative mx-auto max-w-[360px] lg:max-w-none">
              {/* Decorative borders */}
              <div className="absolute -inset-1 bg-gradient-to-tr from-amber-500/20 to-stone-800/10 rounded-2xl blur-lg opacity-70 pointer-events-none" />
              
              <div className="relative bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden p-3 aspect-[4/5] shadow-2xl">
                <img 
                  src="/1.png" 
                  alt="Vibe Barbershop Interior" 
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover rounded-xl grayscale hover:grayscale-0 transition-all duration-700 ease-out"
                />
                
                {/* Floating Aesthetic Overlay */}
                <div className="absolute bottom-8 left-8 right-8 bg-black/80 backdrop-blur-md border border-stone-800 p-4 rounded-xl">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="block text-[10px] text-amber-400 tracking-widest font-mono uppercase">атмосфера</span>
                      <span className="block font-display text-base font-bold text-white">Премиальный ритуал</span>
                    </div>
                    <span className="text-xs text-stone-400 font-mono">Vibe ©</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
