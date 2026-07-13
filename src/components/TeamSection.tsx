import React from "react";
import { CalendarDays, Clock, UserCheck } from "lucide-react";
import { Master } from "../types";

interface TeamSectionProps {
  masters: Master[];
  onSelectMaster: (master: Master) => void;
}

// Helper to convert weekday indexes to Russian strings
const WEEKDAYS = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];

export default function TeamSection({ masters, onSelectMaster }: TeamSectionProps) {
  return (
    <section id="team-section" className="py-24 bg-stone-950 relative overflow-hidden">
      <div className="absolute bottom-0 left-1/3 w-96 h-96 bg-amber-500/[0.01] blur-[120px] rounded-full pointer-events-none" />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-16 space-y-4">
          <span className="text-xs font-semibold uppercase tracking-widest text-amber-400 font-mono">
            НАША КОМАНДА
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Мастера Стиля
          </h2>
          <div className="w-12 h-1 bg-amber-500 mx-auto rounded-full" />
          <p className="text-stone-400 font-light">
            Каждый наш барбер — это сертифицированный профессионал с многолетним опытом работы, тонким чувством стиля и страстью к своему делу.
          </p>
        </div>

        {/* Team Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8" id="team-grid">
          {masters.map((master) => {
            // Sort working days for clean display
            const sortedDays = [...master.workingDays].sort((a, b) => {
              // Adjust so Monday is first
              const adjA = a === 0 ? 7 : a;
              const adjB = b === 0 ? 7 : b;
              return adjA - adjB;
            });
            const daysString = sortedDays.map(day => WEEKDAYS[day]).join(", ");

            return (
              <div 
                key={master.id}
                className="group bg-stone-900/20 border border-stone-900 rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-300 hover:border-amber-500/10 hover:bg-stone-900/40"
                id={`master-card-${master.id}`}
              >
                <div>
                  {/* Portrait Box */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-950 border-b border-stone-900">
                    <img 
                      src={master.avatar} 
                      alt={master.name} 
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover grayscale group-hover:grayscale-0 group-hover:scale-105 transition-all duration-500 ease-out"
                    />
                    
                    {/* Barber level overlay */}
                    <div className="absolute bottom-4 left-4 bg-amber-500/95 text-black font-mono font-bold text-[10px] tracking-widest uppercase px-2.5 py-1.5 rounded">
                      {master.title.split("/")[0]}
                    </div>
                  </div>

                  {/* Body Info */}
                  <div className="p-6 space-y-4">
                    <div className="space-y-1">
                      <h3 className="font-display text-xl font-bold text-white group-hover:text-amber-300 transition-colors duration-200">
                        {master.name}
                      </h3>
                      <p className="text-stone-500 text-xs font-medium tracking-wide">
                        {master.title}
                      </p>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-stone-850">
                      {/* Work Days Specification */}
                      <div className="flex items-center space-x-3 text-xs text-stone-400">
                        <CalendarDays className="w-4 h-4 text-amber-500/70 shrink-0" />
                        <span>
                          <strong className="text-stone-300 font-medium">Дни работы:</strong> {daysString}
                        </span>
                      </div>

                      {/* Work Hours Specification */}
                      <div className="flex items-center space-x-3 text-xs text-stone-400">
                        <Clock className="w-4 h-4 text-amber-500/70 shrink-0" />
                        <span>
                          <strong className="text-stone-300 font-medium">Смена:</strong> {master.workingHours.start} – {master.workingHours.end}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Action */}
                <div className="p-6 pt-0">
                  <button
                    onClick={() => onSelectMaster(master)}
                    className="w-full flex items-center justify-center space-x-2 bg-stone-900 hover:bg-amber-500 border border-stone-800 hover:border-transparent text-stone-300 hover:text-black text-xs font-bold font-mono uppercase tracking-wider py-3 rounded-xl transition-all duration-300"
                    id={`btn-select-master-${master.id}`}
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Выбрать мастера</span>
                  </button>
                </div>

              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}
