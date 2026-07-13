import React, { useState, useEffect } from "react";
import { 
  KeyRound, ShieldCheck, Lock, LogIn, Star, MapPin, Phone, Clock, 
  HelpCircle, Sparkles, Scissors, Bot
} from "lucide-react";
import { Master, Service, Booking } from "./types";
import Navbar from "./components/Navbar";
import HeroSection from "./components/HeroSection";
import ServicesSection from "./components/ServicesSection";
import TeamSection from "./components/TeamSection";
import BookingFlow from "./components/BookingFlow";
import AdminPanel from "./components/AdminPanel";

export default function App() {
  const [view, setView] = useState<'home' | 'admin'>('home');
  const [isBookingOpen, setIsBookingOpen] = useState<boolean>(false);
  
  // Pre-selection variables for booking wizard
  const [preSelectedService, setPreSelectedService] = useState<Service | null>(null);
  const [preSelectedMaster, setPreSelectedMaster] = useState<Master | null>(null);

  // Database lists
  const [services, setServices] = useState<Service[]>([]);
  const [masters, setMasters] = useState<Master[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Authentication State
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [passcode, setPasscode] = useState<string>("");
  const [loginError, setLoginError] = useState<string>("");

  useEffect(() => {
    fetchAllData();

    // Check if the current URL path is /admin or /admin/
    const path = window.location.pathname;
    if (path === "/admin" || path === "/admin/") {
      setView('admin');
    } else {
      setView('home');
    }

    // Set up popstate listener to handle browser Back/Forward navigation
    const handlePopState = () => {
      const p = window.location.pathname;
      if (p === "/admin" || p === "/admin/") {
        setView('admin');
      } else {
        setView('home');
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const fetchAllData = async () => {
    setIsLoading(true);
    try {
      const [resServices, resMasters, resBookings] = await Promise.all([
        fetch("/api/services"),
        fetch("/api/masters"),
        fetch("/api/bookings")
      ]);

      const [servicesData, mastersData, bookingsData] = await Promise.all([
        resServices.json(),
        resMasters.json(),
        resBookings.json()
      ]);

      setServices(servicesData);
      setMasters(mastersData);
      setBookings(bookingsData);
    } catch (err) {
      console.error("Failed to fetch initial application data from server:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenBooking = () => {
    setPreSelectedService(null);
    setPreSelectedMaster(null);
    setIsBookingOpen(true);
  };

  const handleSelectServiceDirectly = (service: Service) => {
    setPreSelectedService(service);
    setPreSelectedMaster(null);
    setIsBookingOpen(true);
  };

  const handleSelectMasterDirectly = (master: Master) => {
    setPreSelectedMaster(master);
    setPreSelectedService(null);
    setIsBookingOpen(true);
  };

  // Login handler
  const handleAdminLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    if (passcode === "202917") {
      setIsAdminAuthenticated(true);
      setPasscode("");
    } else {
      setLoginError("Неверный пароль доступа.");
    }
  };

  const handleAdminLogout = () => {
    setIsAdminAuthenticated(false);
    window.history.pushState({}, '', '/');
    setView('home');
  };

  return (
    <div className="min-h-screen bg-stone-950 text-stone-200 selection:bg-amber-500 selection:text-black">
      {/* Navbar always visible, controls routing */}
      <Navbar 
        currentView={view} 
        setView={(newView) => {
          if (newView === 'home') {
            window.history.pushState({}, '', '/');
          } else if (newView === 'admin') {
            window.history.pushState({}, '', '/admin/');
          }
          setView(newView);
        }} 
        onBookClick={handleOpenBooking} 
      />

      {isLoading ? (
        <div className="flex flex-col items-center justify-center min-h-[70vh] space-y-4">
          <svg className="animate-spin h-8 w-8 text-amber-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span className="text-xs font-mono uppercase tracking-widest text-stone-500">Загрузка Vibe Barbershop...</span>
        </div>
      ) : (
        <>
          {/* VIEW 1: CLIENT FACING HOMEPAGE */}
          {view === 'home' && (
            <main className="fade-in">
              <HeroSection onBookClick={handleOpenBooking} />
              
              <ServicesSection 
                services={services} 
                onSelectService={handleSelectServiceDirectly} 
              />
              
              <TeamSection 
                masters={masters} 
                onSelectMaster={handleSelectMasterDirectly} 
              />

              {/* Aesthetic About section */}
              <section id="about-section" className="py-24 bg-stone-900/10 border-t border-stone-900 relative">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                    
                    <div className="space-y-6">
                      <span className="text-xs font-semibold uppercase tracking-widest text-amber-400 font-mono">ФИЛОСОФИЯ</span>
                      <h3 className="font-display text-3xl font-extrabold text-white">Больше чем просто стрижка</h3>
                      <div className="w-10 h-1 bg-amber-500 rounded-full" />
                      <p className="text-stone-400 font-light leading-relaxed">
                        Vibe Barbershop — это премиальное мужское пространство, где лаконичность скандинавского дизайна сочетается с брутальной классикой. Мы верим, что забота о себе — это важнейший ритуал каждого современного мужчины.
                      </p>
                      <p className="text-stone-400 font-light leading-relaxed">
                        Пока наши мастера работают над вашим образом, вы можете насладиться чашкой свежеобжаренного кофе, элитным сортом виски или просто расслабиться под качественный лаунж-сет. Мы продумали каждую деталь, чтобы ваш визит стал лучшей частью дня.
                      </p>
                    </div>

                    <div className="aspect-video lg:aspect-square bg-stone-900 rounded-2xl overflow-hidden border border-stone-850 p-2 shadow-2xl">
                      <img 
                        src="/2.png" 
                        alt="Styling process" 
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover rounded-xl grayscale hover:grayscale-0 transition-all duration-700"
                      />
                    </div>

                  </div>
                </div>
              </section>

              {/* CLIENT PAGE FOOTER */}
              <footer className="bg-stone-950 border-t border-stone-900 py-16 text-sm text-stone-500">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8">
                  
                  <div className="space-y-4">
                    <div className="flex items-center space-x-2">
                      <Scissors className="w-5 h-5 text-amber-400" />
                      <span className="font-display font-bold text-white tracking-widest text-lg">VIBE</span>
                    </div>
                    <p className="text-stone-400 font-light text-xs leading-relaxed">
                      Премиальное пространство мужского стиля и груминга. Стрижем с характером, бреем по королевским традициям.
                    </p>
                    <span className="block text-[10px] text-stone-600 font-mono pt-2">© 2026 Vibe Barbershop • Все права защищены.</span>
                  </div>

                  <div className="space-y-4">
                    <h4 className="font-mono text-xs font-bold uppercase text-white tracking-wider">Контакты и Адрес</h4>
                    <ul className="space-y-2.5 text-xs text-stone-400">
                      <li className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-amber-500/70 shrink-0 mt-0.5" />
                        <span>Av. Van Volxem 248, 1190 Forest</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-amber-500/70" />
                        <span>Ср–Пн | 10:00–20:00 (Вт — выходной)</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="text-amber-500/70 font-bold font-mono">IG</span>
                        <a 
                          href="https://www.instagram.com/vibe.barbershop.be/" 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="hover:text-amber-400 underline transition-colors"
                        >
                          @vibe.barbershop.be
                        </a>
                      </li>
                    </ul>
                  </div>



                  <div className="space-y-4">
                    <h4 className="font-mono text-xs font-bold uppercase text-white tracking-wider">Способы оплаты</h4>
                    <p className="text-xs text-stone-400 font-light leading-relaxed">
                      Мы принимаем наличные, а также любые банковские карты (Visa, Mastercard, Maestro) и бесконтактную оплату через Apple Pay / Google Pay.
                    </p>
                    <div className="text-[10px] text-stone-500 font-mono">
                      Безналичный расчет • Наличные
                    </div>
                  </div>

                </div>
              </footer>
            </main>
          )}

          {/* VIEW 2: ADMIN PANEL WITH PASSCODE GATE */}
          {view === 'admin' && (
            <div className="fade-in">
              {isAdminAuthenticated ? (
                <div>
                  {/* Authenticated header strip */}
                  <div className="bg-stone-900 border-b border-stone-850 px-4 sm:px-6 lg:px-8 py-3.5 flex justify-between items-center text-xs">
                    <div className="flex items-center space-x-2 text-emerald-400 font-mono font-bold">
                      <ShieldCheck className="w-4 h-4" />
                      <span>ВЫ ВОШЛИ КАК АДМИНИСТРАТОР</span>
                    </div>
                    
                    <button
                      onClick={handleAdminLogout}
                      className="text-stone-400 hover:text-white font-mono uppercase font-semibold tracking-wider hover:underline"
                    >
                      Выйти из сессии [✕]
                    </button>
                  </div>
                  
                  {/* Admin dashboard view */}
                  <AdminPanel 
                    masters={masters} 
                    services={services} 
                    bookings={bookings} 
                    refreshData={fetchAllData} 
                  />
                </div>
              ) : (
                /* Sleek aesthetic Passcode login screen */
                <div className="min-h-[80vh] flex items-center justify-center p-4 bg-stone-950">
                  <div 
                    className="bg-stone-900/40 border border-stone-900 p-8 rounded-3xl w-full max-w-md space-y-8 relative overflow-hidden"
                    id="admin-login-box"
                  >
                    {/* Floating soft gold accent */}
                    <div className="absolute -top-10 -right-10 w-24 h-24 bg-amber-500/10 blur-xl rounded-full" />

                    <div className="text-center space-y-3">
                      <div className="p-3.5 bg-stone-950 border border-stone-850 rounded-2xl w-fit mx-auto text-amber-400">
                        <Lock className="w-6 h-6" />
                      </div>
                      <div>
                        <h2 className="font-display text-xl font-bold text-white tracking-wide">Панель управления Vibe</h2>
                        <p className="text-stone-500 text-xs mt-1">Авторизуйтесь, чтобы продолжить работу</p>
                      </div>
                    </div>

                    {loginError && (
                      <div className="p-4 bg-red-950/20 border border-red-500/20 text-red-400 rounded-xl text-xs leading-relaxed">
                        {loginError}
                      </div>
                    )}

                    <form onSubmit={handleAdminLoginSubmit} className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-mono tracking-widest uppercase text-stone-400 block">ПИН-КОД ДЛЯ ВХОДА *</label>
                        <input
                          type="password"
                          required
                          value={passcode}
                          onChange={(e) => setPasscode(e.target.value)}
                          placeholder="••••"
                          className="w-full bg-stone-950 border border-stone-850 rounded-xl px-4 py-3 text-center text-lg font-mono tracking-[0.5em] font-black focus:outline-none focus:border-amber-500/50 text-white"
                          id="input-admin-passcode"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full flex items-center justify-center space-x-2 bg-amber-500 hover:bg-amber-600 text-black font-display font-bold tracking-wider text-sm py-3.5 rounded-xl transition-all shadow-md"
                        id="btn-login-submit"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>Авторизоваться</span>
                      </button>
                    </form>

                    {/* Login form */}

                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* RENDER DYNAMIC BOOKING MODAL */}
      {isBookingOpen && (
        <BookingFlow 
          services={services}
          masters={masters}
          bookings={bookings}
          preSelectedService={preSelectedService}
          preSelectedMaster={preSelectedMaster}
          onBookingSuccess={fetchAllData}
          onClose={() => setIsBookingOpen(false)}
        />
      )}

    </div>
  );
}
