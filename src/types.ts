export interface Service {
  id: string;
  name: string;
  price: number; // in local currency (e.g., €)
  duration: number; // in minutes
  description: string;
  enabled?: boolean; // toggle enable/disable globally
}

export interface WorkingHours {
  start: string; // "10:00"
  end: string; // "20:00"
}

export interface MasterServiceOverride {
  serviceId: string;
  price?: number;
  duration?: number;
  enabled: boolean;
}

export interface Master {
  id: string;
  name: string;
  title: string; // e.g., "Senior Barber", "Top Master"
  avatar: string;
  rating: number;
  reviewsCount: number;
  workingDays: number[]; // [1, 2, 3, 4, 5] (Monday to Friday, etc.)
  workingHours: WorkingHours;
  services: string[]; // Service IDs
  customServices?: MasterServiceOverride[]; // Barber's custom prices/durations/service list
}

export interface Booking {
  id: string;
  masterId: string;
  masterName: string;
  serviceId: string;
  serviceName: string;
  servicePrice: number;
  clientName: string;
  clientPhone?: string; // We can make phone optional or keep it but remove it from primary client UI as requested
  clientEmail?: string; // New email field
  clientTelegram?: string;
  date: string; // "2026-07-12"
  time: string; // "11:30"
  createdAt: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
}

export interface ScheduledEmail {
  id: string;
  bookingId: string;
  clientEmail: string;
  clientName: string;
  type: 'confirmation' | 'reminder' | 'reactivation' | 'cancellation';
  subject: string;
  content: string;
  sendAt: string; // date string or "immediate"
  status: 'pending' | 'sent';
  sentAt?: string;
}

export interface TelegramConfig {
  botToken: string;
  chatId: string;
  botUsername?: string;
  webhookStatus?: 'active' | 'inactive' | 'error';
  webhookError?: string;
}

export interface Stats {
  totalBookings: number;
  totalRevenue: number;
  activeMasters: number;
  pendingBookings: number;
}

