import React from "react";
import { Scissors, LayoutDashboard, Calendar, Eye } from "lucide-react";

interface NavbarProps {
  currentView: 'home' | 'admin';
  setView: (view: 'home' | 'admin') => void;
  onBookClick: () => void;
}

export default function Navbar({ currentView, setView, onBookClick }: NavbarProps) {
  return (
    <header className="sticky top-0 z-50 bg-black/80 backdrop-blur-md border-b border-stone-800/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20" id="navbar-container">
          {/* Logo */}
          <div 
            onClick={() => setView('home')} 
            className="flex items-center space-x-3 cursor-pointer group"
            id="nav-logo"
          >
            <div className="p-2 bg-stone-900 border border-amber-500/20 rounded-lg group-hover:border-amber-500/40 transition-all duration-300">
              <Scissors className="w-5 h-5 text-amber-400 group-hover:rotate-45 transition-transform duration-500" />
            </div>
            <div>
              <span className="font-display text-xl font-bold tracking-widest text-white block">
                VIBE
              </span>
              <span className="font-sans text-[10px] text-amber-400/80 tracking-[0.25em] block uppercase -mt-1 font-semibold">
                BARBERSHOP
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center space-x-8">
            <button 
              onClick={() => { setView('home'); setTimeout(() => document.getElementById('services-section')?.scrollIntoView({ behavior: 'smooth' }), 100); }}
              className="text-stone-400 hover:text-white text-sm font-medium tracking-wider transition-colors duration-200"
              id="btn-nav-services"
            >
              Услуги
            </button>
            <button 
              onClick={() => { setView('home'); setTimeout(() => document.getElementById('team-section')?.scrollIntoView({ behavior: 'smooth' }), 100); }}
              className="text-stone-400 hover:text-white text-sm font-medium tracking-wider transition-colors duration-200"
              id="btn-nav-team"
            >
              Мастера
            </button>
            <button 
              onClick={() => { setView('home'); setTimeout(() => document.getElementById('about-section')?.scrollIntoView({ behavior: 'smooth' }), 100); }}
              className="text-stone-400 hover:text-white text-sm font-medium tracking-wider transition-colors duration-200"
              id="btn-nav-about"
            >
              О барбере
            </button>
          </nav>

          {/* Action Buttons */}
          <div className="flex items-center space-x-4">
            {currentView === 'home' ? (
              <>
                <button
                  onClick={() => setView('admin')}
                  className="flex items-center space-x-2 text-stone-400 hover:text-amber-400 text-sm font-medium tracking-wider px-3 py-2 rounded-lg hover:bg-stone-900/50 transition-all duration-200 border border-transparent hover:border-amber-500/10"
                  id="btn-to-admin"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Панель управления</span>
                </button>
                
                <button
                  onClick={onBookClick}
                  className="flex items-center space-x-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-black font-display font-semibold tracking-wider text-sm px-6 py-3 rounded-lg shadow-[0_4px_20px_rgba(212,175,55,0.15)] hover:shadow-[0_4px_25px_rgba(212,175,55,0.25)] transition-all duration-300 hover:-translate-y-0.5"
                  id="btn-header-booking"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Записаться</span>
                </button>
              </>
            ) : (
              <button
                onClick={() => setView('home')}
                className="flex items-center space-x-2 bg-stone-900 hover:bg-stone-800 border border-stone-800 hover:border-stone-700 text-white font-medium tracking-wider text-sm px-5 py-2.5 rounded-lg transition-all duration-200"
                id="btn-to-client"
              >
                <Eye className="w-4 h-4 text-amber-400" />
                <span>На сайт</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
