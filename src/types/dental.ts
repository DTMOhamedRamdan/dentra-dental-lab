export type ProtocolOption =
  | 'Verti-Prep / BOPT'
  | 'Chamfer / Rounded Shoulder'
  | 'Minimally Invasive / Veneer Prep'
  | 'Implant Screw-Retained'
  | 'Implant Cement-Retained';

export type MaterialOption = 'Zircon' | 'Veneer' | 'E.max Crown';

export type ImpressionType = 'Intraoral Scan' | 'Rubber Base';

export type TimelineStage =
  | 'new_order'
  | 'design_approved'
  | 'try_in_requested'
  | 'final_delivered';

export interface DoctorProfile {
  doctorName: string;
  clinicName: string;
  phone: string;
  address: string;
  labEndpointUrl: string;
  apiKey: string;
}

export interface ClinicOrderPayload {
  clinic_name: string;
  doctor_name?: string;
  patient_name: string;
  teeth_chart: number[];
  bridge_mode: boolean;
  bridge_connections: string[];
  protocol: ProtocolOption;
  material: MaterialOption;
  shade: string;
  impression_type: ImpressionType;
  pmma_required: boolean;
  model_required: boolean;
  review_design_before_execution: boolean;
  delivery_date: string;
  notes: string;
}

export interface TimelineEvent {
  stage: TimelineStage;
  label: string;
  timestamp: string;
}

export interface DentalOrder {
  id: string;
  serial: string;
  clinic_name: string;
  doctor_name: string;
  patient_name: string;
  teeth_chart: number[];
  bridge_mode: boolean;
  bridge_connections: string[];
  protocol: ProtocolOption;
  material: MaterialOption;
  shade: string;
  impression_type: ImpressionType;
  pmma_required: boolean;
  model_required: boolean;
  review_design_before_execution: boolean;
  created_date: string; // YYYY-MM-DD
  created_at: string; // ISO string
  delivery_date: string; // YYYY-MM-DD
  notes: string;
  stage: TimelineStage;
  lab_stage_label: string;
  sync_status: 'synced' | 'queued' | 'local';
  timeline: TimelineEvent[];
}

export interface DeliveryDateOption {
  iso: string;
  dayNameAr: string;
  shortDateAr: string;
  relativeLabelAr: string;
  offsetDays: number;
}

export interface CalendarCell {
  iso: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  procedureCount: number;
  deliveryCount: number;
}

export interface TeethSummary {
  totalUnits: number;
  bridges: number[][];
  singles: number[];
  formattedAr: string;
  formattedCode: string;
}

export const UPPER_ARCH_EXOCAD: readonly number[] = [
  18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28,
];

export const LOWER_ARCH_EXOCAD: readonly number[] = [
  48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38,
];

export const ALL_VALID_TEETH = new Set<number>([
  ...UPPER_ARCH_EXOCAD,
  ...LOWER_ARCH_EXOCAD,
]);

export const PROTOCOL_OPTIONS: readonly ProtocolOption[] = [
  'Verti-Prep / BOPT',
  'Chamfer / Rounded Shoulder',
  'Minimally Invasive / Veneer Prep',
  'Implant Screw-Retained',
  'Implant Cement-Retained',
];

export const MATERIAL_OPTIONS: readonly MaterialOption[] = [
  'Zircon',
  'Veneer',
  'E.max Crown',
];

export const IMPRESSION_OPTIONS: readonly ImpressionType[] = [
  'Intraoral Scan',
  'Rubber Base',
];

export const VITA_3D_MASTER_SHADES: readonly string[] = [
  '0M1', '0M2', '0M3',
  '1M1', '1M2',
  '2L1.5', '2L2.5', '2M1', '2M2', '2M3', '2R1.5', '2R2.5',
  '3L1.5', '3L2.5', '3M1', '3M2', '3M3', '3R1.5', '3R2.5',
  '4L1.5', '4L2.5', '4M1', '4M2', '4M3', '4R1.5', '4R2.5',
  '5M1', '5M2', '5M3',
];

export const STAGE_LABELS_AR: Record<TimelineStage, string> = {
  new_order: 'طلب جديد من العيادة - بانتظار المراجعة/السكان',
  design_approved: 'تمت موافقة التصميم',
  try_in_requested: 'طلب بروفة (Try-in)',
  final_delivered: 'استلام نهائي',
};

export const STAGE_SHORT_AR: Record<TimelineStage, string> = {
  new_order: 'طلب جديد',
  design_approved: 'موافقة تصميم',
  try_in_requested: 'طلب بروفة',
  final_delivered: 'استلام نهائي',
};

export const DENTRA_WHATSAPP_NUMBER = '201130895199';
export const DENTRA_WHATSAPP_DISPLAY = '01130895199';
export const DENTRA_MOTTO = 'كل حالة بتبدأ بنقاش.. مش بورقة أوردر';
export const DENTRA_LOGO_PATH = '/assets/aistudio/Gemini_Generated_Image_r520nar520nar520_baa23fb3.jpg';
export const DEFAULT_CLINIC_NAME = 'عيادة د. أحمد قمر';
