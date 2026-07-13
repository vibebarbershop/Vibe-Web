import React, { useState, useEffect } from "react";
import { 
  Scissors, User, CalendarDays, Clock, Phone, ChevronRight, ChevronLeft, 
  Check, Calendar, AlertTriangle, CheckCircle2, Send 
} from "lucide-react";
import { Service, Master, Booking } from "../types";

interface BookingFlowProps {
  services: Service[];
  masters: Master[];
  bookings: Booking[];
  preSelectedService: Service | null;
  preSelectedMaster: Master | null;
  onBookingSuccess: () => void;
  onClose: () => void;
}

// Translate weekday indexes to Russian full names
const WEEKDAYS_RU = ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];

export default function BookingFlow({ 
  services, masters, bookings, preSelectedService, preSelectedMaster, onBookingSuccess, onClose 
}: BookingFlowProps) {
  // Steps: 1 = Service, 2 = Master, 3 = Date & Time, 4 = Contact, 5 = Success
  const [step, setStep] = useState<number>(1);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedMaster, setSelectedMaster] = useState<Master | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(""); // YYYY-MM-DD
  const [selectedTime, setSelectedTime] = useState<string>(""); // HH:MM
  
  // Client info
  const [clientName, setClientName] = useState<string>("");
  const [clientPhone, setClientPhone] = useState<string>("");
  const [clientEmail, setClientEmail] = useState<string>("");
  
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [createdTicket, setCreatedTicket] = useState<Booking | null>(null);

  // Helper to resolve custom service pricing for the chosen barber
  const getMasterServiceDetails = (service: Service, master: Master | null) => {
    let price = service.price;
    let duration = service.duration;
    if (master && master.customServices) {
      const override = master.customServices.find(cs => cs.serviceId === service.id);
      if (override && override.enabled) {
        if (override.price !== undefined && override.price !== null) price = override.price;
        if (override.duration !== undefined && override.duration !== null) duration = override.duration;
      }
    }
    return { price, duration };
  };

  // Apply pre-selections on mount or changes
  useEffect(() => {
    if (preSelectedService) {
      setSelectedService(preSelectedService);
      setStep(2);
    }
    if (preSelectedMaster) {
      setSelectedMaster(preSelectedMaster);
      if (preSelectedService) {
        setStep(3);
      } else {
        setStep(1);
      }
    }
  }, [preSelectedService, preSelectedMaster]);

  // Handle service select
  const handleSelectService = (service: Service) => {
    setSelectedService(service);
    // If we have preselected master or only 1 master, advance. Otherwise go to master select
    setStep(2);
  };

  // Handle master select
  const handleSelectMaster = (master: Master) => {
    setSelectedMaster(master);
    setStep(3);
  };

  // Filter masters who can perform selected service
  const filteredMasters = selectedService 
    ? masters.filter(m => m.services.includes(selectedService.id))
    : masters;

  // Generate next 14 calendar dates
  const getAvailableDates = () => {
    const dates = [];
    const today = new Date();
    
    for (let i = 0; i < 14; i++) {
      const futureDate = new Date(today);
      futureDate.setDate(today.getDate() + i);
      
      const year = futureDate.getFullYear();
      const month = String(futureDate.getMonth() + 1).padStart(2, '0');
      const day = String(futureDate.getDate()).padStart(2, '0');
      const dateString = `${year}-${month}-${day}`;
      const dayOfWeek = futureDate.getDay();
      
      // Only include date if the selected master works on this day of week
      if (selectedMaster && selectedMaster.workingDays.includes(dayOfWeek)) {
        dates.push({
          dateString,
          dayLabel: futureDate.getDate(),
          weekdayLabel: WEEKDAYS_RU[dayOfWeek].substring(0, 3),
          monthLabel: futureDate.toLocaleDateString('ru-RU', { month: 'short' }),
          raw: futureDate
        });
      }
    }
    return dates;
  };

  // Generate time slots based on master's working hours
  const getTimeSlots = () => {
    if (!selectedMaster || !selectedDate) return [];
    
    const slots: string[] = [];
    const startHour = parseInt(selectedMaster.workingHours.start.split(":")[0]);
    const startMin = parseInt(selectedMaster.workingHours.start.split(":")[1]);
    const endHour = parseInt(selectedMaster.workingHours.end.split(":")[0]);
    
    // Generate slots every 30 mins
    let currentHour = startHour;
    let currentMin = startMin;
    
    while (currentHour < endHour) {
      const timeStr = `${String(currentHour).padStart(2, '0')}:${String(currentMin).padStart(2, '0')}`;
      slots.push(timeStr);
      
      currentMin += 30;
      if (currentMin >= 60) {
        currentMin = 0;
        currentHour += 1;
      }
    }
    
    // Filter out slots that are already booked for this master on this date
    return slots.filter(time => {
      const isAlreadyBooked = bookings.some(b => 
        b.masterId === selectedMaster.id && 
        b.date === selectedDate && 
        b.time === time && 
        b.status !== "cancelled"
      );
      
      // Also filter past times if selected date is today
      const todayStr = new Date().toISOString().split('T')[0];
      if (selectedDate === todayStr) {
        const [slotH, slotM] = time.split(":").map(Number);
        const now = new Date();
        const currentH = now.getHours();
        const currentM = now.getMinutes();
        if (slotH < currentH || (slotH === currentH && slotM <= currentM)) {
          return false;
        }
      }
      
      return !isAlreadyBooked;
    });
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService || !selectedMaster || !selectedDate || !selectedTime || !clientName || !clientPhone) {
      setErrorMsg("Пожалуйста, заполните все обязательные поля (Имя и Номер телефона).");
      return;
    }
    
    setIsSubmitting(true);
    setErrorMsg("");

    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          masterId: selectedMaster.id,
          serviceId: selectedService.id,
          clientName,
          clientPhone,
          clientEmail: clientEmail || "",
          date: selectedDate,
          time: selectedTime
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Ошибка при записи. Попробуйте еще раз.");
      }

      setCreatedTicket(data);
      onBookingSuccess();
      setStep(5);
    } catch (err: any) {
      setErrorMsg(err.message || "Не удалось соединиться с сервером.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeDates = selectedMaster ? getAvailableDates() : [];
  const activeTimeSlots = selectedDate ? getTimeSlots() : [];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/90 backdrop-blur-sm flex items-center justify-center p-4">
      <div 
        className="relative bg-stone-950 border border-stone-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-[0_10px_50px_rgba(0,0,0,0.8)]"
        id="booking-modal-box"
      >
        
        {/* Header */}
        <div className="border-b border-stone-900 p-6 flex justify-between items-center bg-stone-950/90">
          <div>
            <h3 className="font-display text-xl font-bold text-white tracking-wide">
              Онлайн-Запись
            </h3>
            <p className="text-xs text-amber-400 tracking-wider uppercase font-mono mt-0.5">
              Vibe Barbershop
            </p>
          </div>
          <button 
            onClick={onClose}
            className="text-stone-500 hover:text-white p-2 hover:bg-stone-900 rounded-xl transition-all font-mono"
            id="btn-close-booking-modal"
          >
            ✕
          </button>
        </div>

        {/* Progress bar */}
        {step < 5 && (
          <div className="w-full bg-stone-900 h-1 flex">
            <div className={`h-full bg-amber-500 transition-all duration-300`} style={{ width: `${(step / 4) * 100}%` }} />
          </div>
        )}

        {/* Modal Scrollable Body */}
        <div className="p-6 md:p-8 max-h-[70vh] overflow-y-auto">
          {errorMsg && (
            <div className="mb-6 p-4 bg-red-950/50 border border-red-500/20 text-red-300 rounded-xl flex items-center space-x-3 text-sm">
              <AlertTriangle className="w-5 h-5 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STEP 1: SERVICE SELECT */}
          {step === 1 && (
            <div className="space-y-6" id="booking-step-1">
              <div className="space-y-1">
                <h4 className="text-lg font-bold text-white flex items-center gap-2">
                  <Scissors className="w-5 h-5 text-amber-400" />
                  Шаг 1: Выберите услугу
                </h4>
                <p className="text-stone-400 text-sm font-light">Какую процедуру вы хотите выполнить сегодня?</p>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {services.filter(s => s.enabled !== false).map((service) => (
                  <button
                    key={service.id}
                    onClick={() => handleSelectService(service)}
                    className={`flex items-center justify-between text-left p-4.5 rounded-2xl border transition-all duration-200 group ${
                      selectedService?.id === service.id
                        ? "border-amber-500 bg-amber-500/5 text-white"
                        : "border-stone-900 bg-stone-900/10 hover:border-stone-800 hover:bg-stone-900/30 text-stone-300"
                    }`}
                    id={`booking-service-opt-${service.id}`}
                  >
                    <div className="space-y-1 pr-4">
                      <span className="block font-medium text-white group-hover:text-amber-300 transition-colors">
                        {service.name}
                      </span>
                      <span className="block text-xs text-stone-400 font-light line-clamp-1">{service.description}</span>
                    </div>
                    
                    <div className="flex items-center space-x-4 shrink-0">
                      <div className="text-right">
                        <span className="block text-sm font-mono font-bold text-white">{service.price} €</span>
                        <span className="block text-[10px] text-stone-500 font-mono">{service.duration} мин.</span>
                      </div>
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                        selectedService?.id === service.id ? "border-amber-500 bg-amber-500 text-black" : "border-stone-800"
                      }`}>
                        {selectedService?.id === service.id && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 2: BARBER SELECT */}
          {step === 2 && (
            <div className="space-y-6" id="booking-step-2">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <h4 className="text-lg font-bold text-white flex items-center gap-2">
                    <User className="w-5 h-5 text-amber-400" />
                    Шаг 2: Выберите мастера
                  </h4>
                  <p className="text-stone-400 text-sm font-light">
                    {selectedService ? `Кто подстрижет вас под "${selectedService.name}"?` : "Выберите желаемого мастера"}
                  </p>
                </div>
                <button 
                  onClick={() => setStep(1)}
                  className="text-xs text-amber-400 font-mono flex items-center gap-1 hover:underline"
                >
                  <ChevronLeft className="w-4 h-4" /> Назад к услугам
                </button>
              </div>

              {filteredMasters.length === 0 ? (
                <div className="text-center p-8 border border-stone-900 rounded-2xl">
                  <p className="text-stone-400">К сожалению, нет мастеров, доступных для этой услуги.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {filteredMasters.map((master) => (
                    <button
                      key={master.id}
                      onClick={() => handleSelectMaster(master)}
                      className={`flex items-center p-4 rounded-2xl border transition-all text-left ${
                        selectedMaster?.id === master.id
                          ? "border-amber-500 bg-amber-500/5"
                          : "border-stone-900 bg-stone-900/10 hover:border-stone-800 hover:bg-stone-900/30"
                      }`}
                      id={`booking-master-opt-${master.id}`}
                    >
                      <img 
                        src={master.avatar} 
                        alt={master.name} 
                        className="w-16 h-16 object-cover rounded-xl border border-stone-800 mr-4"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <span className="block font-medium text-white text-base truncate">{master.name}</span>
                          <div className="flex items-center text-amber-400 text-xs shrink-0 font-bold font-mono">
                            ★ <span className="ml-0.5">{master.rating}</span>
                          </div>
                        </div>
                        <span className="block text-xs text-stone-500 mt-0.5">{master.title}</span>
                        <span className="block text-[11px] text-stone-400 mt-1 font-mono">
                          Часы работы: {master.workingHours.start} – {master.workingHours.end}
                        </span>
                      </div>
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ml-4 ${
                        selectedMaster?.id === master.id ? "border-amber-500 bg-amber-500 text-black" : "border-stone-800"
                      }`}>
                        {selectedMaster?.id === master.id && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STEP 3: DATE & TIME */}
          {step === 3 && selectedMaster && (
            <div className="space-y-6" id="booking-step-3">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <h4 className="text-lg font-bold text-white flex items-center gap-2">
                    <CalendarDays className="w-5 h-5 text-amber-400" />
                    Шаг 3: Дата и Время визита
                  </h4>
                  <p className="text-stone-400 text-sm font-light">
                    Мастер: <strong className="text-stone-200">{selectedMaster.name}</strong>
                  </p>
                </div>
                <button 
                  onClick={() => setStep(2)}
                  className="text-xs text-amber-400 font-mono flex items-center gap-1 hover:underline"
                >
                  <ChevronLeft className="w-4 h-4" /> К мастерам
                </button>
              </div>

              {/* Day selection slider / list */}
              <div className="space-y-3">
                <label className="text-xs font-mono tracking-wider uppercase text-stone-500 block">Выберите доступный день</label>
                {activeDates.length === 0 ? (
                  <div className="p-4 border border-stone-900 rounded-2xl bg-stone-950/50 text-center">
                    <p className="text-stone-400 text-sm">У этого мастера нет рабочих смен на ближайшие две недели.</p>
                  </div>
                ) : (
                  <div className="flex space-x-2 overflow-x-auto pb-2 scrollbar-none" id="date-slider">
                    {activeDates.map((item) => (
                      <button
                        type="button"
                        key={item.dateString}
                        onClick={() => {
                          setSelectedDate(item.dateString);
                          setSelectedTime(""); // reset slot on date change
                        }}
                        className={`flex-shrink-0 w-16 h-20 rounded-xl border flex flex-col justify-center items-center transition-all ${
                          selectedDate === item.dateString
                            ? "border-amber-500 bg-amber-500 text-black shadow-lg"
                            : "border-stone-900 bg-stone-900/20 hover:border-stone-800 hover:bg-stone-900/40 text-stone-300"
                        }`}
                        id={`date-opt-${item.dateString}`}
                      >
                        <span className="text-[10px] uppercase font-mono tracking-wider block opacity-70">
                          {item.weekdayLabel}
                        </span>
                        <span className="text-xl font-display font-extrabold block my-0.5 leading-none">
                          {item.dayLabel}
                        </span>
                        <span className="text-[10px] font-medium block">
                          {item.monthLabel}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Time Slot Selector */}
              {selectedDate && (
                <div className="space-y-3 pt-2">
                  <label className="text-xs font-mono tracking-wider uppercase text-stone-500 block">Доступные слоты времени</label>
                  {activeTimeSlots.length === 0 ? (
                    <div className="p-6 border border-stone-900 rounded-2xl bg-stone-950/50 text-center">
                      <p className="text-stone-400 text-sm">Все слоты забронированы или смена завершена. Выберите другой день.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2" id="time-grid-slots">
                      {activeTimeSlots.map((timeStr) => (
                        <button
                          type="button"
                          key={timeStr}
                          onClick={() => setSelectedTime(timeStr)}
                          className={`py-3 rounded-xl border text-sm font-mono font-bold transition-all ${
                            selectedTime === timeStr
                              ? "border-amber-500 bg-amber-500 text-black shadow-lg scale-105"
                              : "border-stone-900 bg-stone-900/10 hover:border-stone-850 hover:bg-stone-900/30 text-stone-300"
                          }`}
                          id={`time-opt-${timeStr}`}
                        >
                          {timeStr}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Navigation button */}
              {selectedDate && selectedTime && (
                <div className="pt-4 flex justify-end">
                  <button
                    onClick={() => setStep(4)}
                    className="flex items-center space-x-2 bg-amber-500 hover:bg-amber-600 text-black px-6 py-3.5 rounded-xl font-display font-bold text-sm tracking-wide transition-all shadow-md"
                    id="btn-goto-step4"
                  >
                    <span>Продолжить</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

            </div>
          )}

          {/* STEP 4: CLIENT CONTACT CHECKOUT */}
          {step === 4 && selectedService && selectedMaster && (
            <form onSubmit={handleBookingSubmit} className="space-y-6" id="booking-step-4">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <h4 className="text-lg font-bold text-white flex items-center gap-2">
                    <Phone className="w-5 h-5 text-amber-400" />
                    Шаг 4: Подтверждение записи
                  </h4>
                  <p className="text-stone-400 text-sm font-light">Введите ваши контакты для завершения записи.</p>
                </div>
                <button 
                  type="button"
                  onClick={() => setStep(3)}
                  className="text-xs text-amber-400 font-mono flex items-center gap-1 hover:underline"
                >
                  <ChevronLeft className="w-4 h-4" /> Назад к дате
                </button>
              </div>

              {/* Review summary ticket */}
              {(() => {
                const details = getMasterServiceDetails(selectedService, selectedMaster);
                return (
                  <div className="bg-stone-900/30 border border-stone-900 p-5 rounded-2xl space-y-3" id="booking-summary-box">
                    <h5 className="text-[10px] font-mono tracking-widest text-stone-500 uppercase">детали вашего визита</h5>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 text-sm">
                      <div>
                        <span className="text-stone-500 block text-xs">Услуга:</span>
                        <span className="text-white font-medium block">{selectedService.name} ({details.price} €)</span>
                      </div>
                      <div>
                        <span className="text-stone-500 block text-xs">Мастер:</span>
                        <span className="text-white font-medium block">{selectedMaster.name} ({selectedMaster.title.split("/")[0]})</span>
                      </div>
                      <div>
                        <span className="text-stone-500 block text-xs">Дата визита:</span>
                        <span className="text-amber-400 font-bold block">{selectedDate}</span>
                      </div>
                      <div>
                        <span className="text-stone-500 block text-xs">Время:</span>
                        <span className="text-amber-400 font-bold block">{selectedTime} ({details.duration} мин)</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Input forms */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono tracking-wider uppercase text-stone-400 block">Ваше Имя *</label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Иван"
                    className="w-full bg-stone-950 border border-stone-900 focus:border-amber-500/50 rounded-xl px-4 py-3 text-stone-200 placeholder-stone-600 focus:outline-none transition-all text-sm font-medium"
                    id="input-client-name"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-mono tracking-wider uppercase text-stone-400 block">Ваш Телефон *</label>
                  <input
                    type="tel"
                    required
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="+32 4XX XX XX XX"
                    className="w-full bg-stone-950 border border-stone-900 focus:border-amber-500/50 rounded-xl px-4 py-3 text-stone-200 placeholder-stone-600 focus:outline-none transition-all text-sm font-medium"
                    id="input-client-phone"
                  />
                  <p className="text-[10px] text-stone-500">Номер телефона необходим для связи и подтверждения записи.</p>
                </div>
              </div>

              {/* Submit trigger button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex items-center justify-center space-x-2 bg-amber-500 hover:bg-amber-600 disabled:bg-stone-800 disabled:text-stone-500 disabled:cursor-not-allowed text-black font-display font-bold tracking-wider text-base py-4 rounded-xl transition-all shadow-[0_4px_30px_rgba(212,175,55,0.15)]"
                id="btn-submit-booking"
              >
                {isSubmitting ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-black" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Записываем вас...</span>
                  </>
                ) : (
                  <>
                    <Calendar className="w-5 h-5" />
                    <span>Подтвердить и Записаться</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* STEP 5: SUCCESS TICKET */}
          {step === 5 && createdTicket && (
            <div className="text-center space-y-8 py-4" id="booking-step-5">
              <div className="flex flex-col items-center justify-center space-y-3">
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-amber-400">
                  <CheckCircle2 className="w-12 h-12" />
                </div>
                <h4 className="font-display text-2xl font-extrabold text-white">Вы успешно записаны!</h4>
                <p className="text-stone-400 text-sm max-w-sm">Ваша запись <b>автоматически подтверждена</b>. Ждем вас на сеанс в назначенное время!</p>
              </div>

              {/* Retro Receipt Aesthetic Card */}
              <div className="bg-stone-900 border border-stone-850 p-6 rounded-2xl text-left max-w-sm mx-auto space-y-4 relative shadow-2xl overflow-hidden" id="booking-receipt-ticket">
                {/* Visual punch-out designs */}
                <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-stone-950 border border-stone-850 rounded-full shrink-0" />
                <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-stone-950 border border-stone-850 rounded-full shrink-0" />

                <div className="border-b border-dashed border-stone-800 pb-4 text-center">
                  <span className="block text-xs font-mono font-bold tracking-[0.25em] text-amber-400 uppercase">VIBE BARBERSHOP</span>
                  <span className="block text-[10px] text-stone-500 font-mono mt-0.5">ID: {createdTicket.id}</span>
                </div>

                <div className="space-y-2.5 text-xs font-mono text-stone-300">
                  <div className="flex justify-between">
                    <span className="text-stone-500">КЛИЕНТ:</span>
                    <span className="font-bold text-white text-right">{createdTicket.clientName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">EMAIL:</span>
                    <span className="font-bold text-white text-right truncate max-w-[180px]">{createdTicket.clientEmail}</span>
                  </div>
                  {createdTicket.clientPhone && (
                    <div className="flex justify-between">
                      <span className="text-stone-500">ТЕЛЕФОН:</span>
                      <span className="font-bold text-white text-right">{createdTicket.clientPhone}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-stone-500">УСЛУГА:</span>
                    <span className="font-bold text-amber-400 text-right">{createdTicket.serviceName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">МАСТЕР:</span>
                    <span className="font-bold text-white text-right">{createdTicket.masterName}</span>
                  </div>
                  <div className="border-b border-stone-800 my-2 pt-1" />
                  <div className="flex justify-between text-sm">
                    <span className="text-stone-500 font-bold">ДАТА:</span>
                    <span className="font-bold text-white">{createdTicket.date}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-stone-500 font-bold">ВРЕМЯ:</span>
                    <span className="font-bold text-amber-400">{createdTicket.time}</span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span className="text-stone-500">СТАТУС:</span>
                    <span className="font-bold text-emerald-400 text-xs">АВТО-ПОДТВЕРЖДЕНА</span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span className="text-stone-500">К ОПЛАТЕ:</span>
                    <span className="font-bold text-white text-base">{createdTicket.servicePrice} €</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-stone-800 flex flex-col space-y-1 text-[10px] font-mono text-stone-500">
                  <div className="flex items-center space-x-2">
                    <span className="text-amber-400">📍</span>
                    <span>Адрес: Av. Van Volxem 248, 1190 Forest</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-amber-400">🕒</span>
                    <span>Пожалуйста, приходите за 10 минут до начала</span>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => {
                    onBookingSuccess();
                    onClose();
                  }}
                  className="w-full sm:w-auto bg-stone-900 hover:bg-stone-850 border border-stone-800 hover:border-stone-700 text-white font-medium text-sm px-8 py-3.5 rounded-xl transition-all"
                  id="btn-close-receipt"
                >
                  Закрыть и продолжить
                </button>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
