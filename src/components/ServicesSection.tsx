import React from "react";
import { Clock, Tag, Scissors } from "lucide-react";
import { Service } from "../types";

interface ServicesSectionProps {
  services: Service[];
  onSelectService: (service: Service) => void;
}

export default function ServicesSection({ services, onSelectService }: ServicesSectionProps) {
  return (
    <section id="services-section" className="py-24 bg-stone-900/30 border-t border-stone-900 relative">
      <div className="absolute top-0 right-1/4 w-80 h-80 bg-amber-500/[0.02] blur-[80px] rounded-full pointer-events-none" />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-16 space-y-4">
          <span className="text-xs font-semibold uppercase tracking-widest text-amber-400 font-mono">
            КАТАЛОГ УСЛУГ
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Наши Услуги и Ритуалы
          </h2>
          <div className="w-12 h-1 bg-amber-500 mx-auto rounded-full" />
          <p className="text-stone-400 font-light">
            Мы объединили классические техники мужского груминга с современными трендами, чтобы вы получали безупречный результат при каждом визите.
          </p>
        </div>

        {/* Services List Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" id="services-grid">
          {services.filter(s => s.enabled !== false).map((service) => (
            <div 
              key={service.id}
              className="group bg-stone-900/40 border border-stone-850 hover:border-amber-500/20 p-6 rounded-2xl flex flex-col justify-between transition-all duration-300 hover:bg-stone-900/70 hover:shadow-2xl hover:-translate-y-1"
              id={`service-card-${service.id}`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div className="p-3 bg-stone-950 border border-stone-800 rounded-xl text-amber-400 group-hover:border-amber-500/30 group-hover:bg-amber-500/10 group-hover:text-amber-300 transition-colors duration-300">
                    <Scissors className="w-5 h-5" />
                  </div>
                  
                  {/* Price Badge */}
                  <span className="font-mono text-lg font-bold text-white bg-stone-950/60 border border-stone-800 px-3 py-1 rounded-lg">
                    {service.price} €
                  </span>
                </div>

                <div className="space-y-2">
                  <h3 className="font-display text-lg font-bold text-white group-hover:text-amber-300 transition-colors duration-200">
                    {service.name}
                  </h3>
                  <p className="text-stone-400 text-sm font-light line-clamp-3 leading-relaxed">
                    {service.description}
                  </p>
                </div>
              </div>

              {/* Card Footer / Specs */}
              <div className="mt-6 pt-5 border-t border-stone-800/60 flex items-center justify-between">
                <div className="flex items-center space-x-2 text-stone-500 font-mono text-xs">
                  <Clock className="w-4 h-4 text-stone-500" />
                  <span>{service.duration} мин.</span>
                </div>

                <button
                  onClick={() => onSelectService(service)}
                  className="text-xs font-bold font-mono uppercase tracking-wider text-amber-400 hover:text-white bg-stone-950 hover:bg-amber-500 hover:text-black border border-stone-800 hover:border-transparent px-4.5 py-2.5 rounded-lg transition-all duration-300"
                  id={`btn-select-service-${service.id}`}
                >
                  Выбрать
                </button>
              </div>

            </div>
          ))}
        </div>

      </div>
    </section>
  );
}
