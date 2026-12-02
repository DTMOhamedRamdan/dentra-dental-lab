import {
  ALL_VALID_TEETH,
  CalendarCell,
  DeliveryDateOption,
  DentalOrder,
  DENTRA_MOTTO,
  DENTRA_WHATSAPP_NUMBER,
  DoctorProfile,
  LOWER_ARCH_EXOCAD,
  STAGE_LABELS_AR,
  TeethSummary,
  UPPER_ARCH_EXOCAD,
} from '../types/dental';

const AR_WEEKDAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

const AR_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatArabicDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [y, m, d] = parts;
  const monthName = AR_MONTHS[m - 1] ?? '';
  return `${d} ${monthName} ${y}`;
}

export function getArabicMonthLabel(year: number, monthIndex: number): string {
  return `${AR_MONTHS[monthIndex] ?? ''} ${year}`;
}

/**
 * Generates delivery dates starting automatically from TOMORROW for `count` days (default 14).
 */
export function generateDeliveryDates(
  baseDate: Date = new Date(),
  count = 14
): DeliveryDateOption[] {
  const results: DeliveryDateOption[] = [];
  const start = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate()
  );

  for (let i = 1; i <= count; i++) {
    const dt = new Date(start);
    dt.setDate(start.getDate() + i);
    const iso = toIsoDate(dt);
    const dayNameAr = AR_WEEKDAYS[dt.getDay()];
    const shortDateAr = `${dt.getDate()} ${AR_MONTHS[dt.getMonth()]}`;
    const relativeLabelAr =
      i === 1 ? 'غداً' : i === 2 ? 'بعد غد' : `بعد ${i} أيام`;
    results.push({
      iso,
      dayNameAr,
      shortDateAr,
      relativeLabelAr,
      offsetDays: i,
    });
  }
  return results;
}

export function makeConnectionKey(a: number, b: number): string {
  const upperIdxA = UPPER_ARCH_EXOCAD.indexOf(a);
  const upperIdxB = UPPER_ARCH_EXOCAD.indexOf(b);
  if (upperIdxA !== -1 && upperIdxB !== -1) {
    return upperIdxA < upperIdxB ? `${a}-${b}` : `${b}-${a}`;
  }
  const lowerIdxA = LOWER_ARCH_EXOCAD.indexOf(a);
  const lowerIdxB = LOWER_ARCH_EXOCAD.indexOf(b);
  if (lowerIdxA !== -1 && lowerIdxB !== -1) {
    return lowerIdxA < lowerIdxB ? `${a}-${b}` : `${b}-${a}`;
  }
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function getArchAdjacentPairs(
  arch: readonly number[]
): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < arch.length - 1; i++) {
    pairs.push([arch[i], arch[i + 1]]);
  }
  return pairs;
}

export function getImmediateNeighbors(tooth: number): number[] {
  const arch = UPPER_ARCH_EXOCAD.includes(tooth)
    ? UPPER_ARCH_EXOCAD
    : LOWER_ARCH_EXOCAD.includes(tooth)
    ? LOWER_ARCH_EXOCAD
    : [];
  const idx = arch.indexOf(tooth);
  if (idx === -1) return [];
  const neighbors: number[] = [];
  if (idx > 0) neighbors.push(arch[idx - 1]);
  if (idx < arch.length - 1) neighbors.push(arch[idx + 1]);
  return neighbors;
}

export function sortTeethByExocadOrder(teeth: number[]): number[] {
  const order = [...UPPER_ARCH_EXOCAD, ...LOWER_ARCH_EXOCAD];
  const unique = Array.from(new Set(teeth.filter((t) => ALL_VALID_TEETH.has(t))));
  return unique.sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

export function toggleToothSelection(
  selectedTeeth: number[],
  connections: string[],
  tooth: number,
  bridgeMode: boolean
): { teeth: number[]; connections: string[] } {
  if (!ALL_VALID_TEETH.has(tooth)) {
    return { teeth: selectedTeeth, connections };
  }

  const exists = selectedTeeth.includes(tooth);
  if (exists) {
    const nextTeeth = selectedTeeth.filter((t) => t !== tooth);
    const nextConns = connections.filter((key) => {
      const [a, b] = key.split('-').map(Number);
      return a !== tooth && b !== tooth;
    });
    return { teeth: sortTeethByExocadOrder(nextTeeth), connections: nextConns };
  }

  const nextTeeth = sortTeethByExocadOrder([...selectedTeeth, tooth]);
  const connSet = new Set(connections);

  if (bridgeMode) {
    for (const neighbor of getImmediateNeighbors(tooth)) {
      if (nextTeeth.includes(neighbor)) {
        connSet.add(makeConnectionKey(tooth, neighbor));
      }
    }
  }

  return { teeth: nextTeeth, connections: Array.from(connSet) };
}

export function toggleBridgeConnector(
  selectedTeeth: number[],
  connections: string[],
  toothA: number,
  toothB: number
): { teeth: number[]; connections: string[] } {
  const key = makeConnectionKey(toothA, toothB);
  const connSet = new Set(connections);
  const toothSet = new Set(selectedTeeth);

  if (connSet.has(key)) {
    connSet.delete(key);
  } else {
    toothSet.add(toothA);
    toothSet.add(toothB);
    connSet.add(key);
  }

  return {
    teeth: sortTeethByExocadOrder(Array.from(toothSet)),
    connections: Array.from(connSet),
  };
}

export function applyBridgeModeToSelection(
  selectedTeeth: number[],
  bridgeMode: boolean
): string[] {
  if (!bridgeMode) {
    return [];
  }
  const toothSet = new Set(selectedTeeth);
  const conns: string[] = [];
  for (const arch of [UPPER_ARCH_EXOCAD, LOWER_ARCH_EXOCAD]) {
    for (let i = 0; i < arch.length - 1; i++) {
      const a = arch[i];
      const b = arch[i + 1];
      if (toothSet.has(a) && toothSet.has(b)) {
        conns.push(makeConnectionKey(a, b));
      }
    }
  }
  return conns;
}

export function summarizeTeethChart(
  selectedTeeth: number[],
  connections: string[]
): TeethSummary {
  const sorted = sortTeethByExocadOrder(selectedTeeth);
  if (sorted.length === 0) {
    return {
      totalUnits: 0,
      bridges: [],
      singles: [],
      formattedAr: 'لم يتم تحديد أسنان بعد',
      formattedCode: '—',
    };
  }

  const connSet = new Set(connections);
  const bridges: number[][] = [];
  const singles: number[] = [];

  for (const arch of [UPPER_ARCH_EXOCAD, LOWER_ARCH_EXOCAD]) {
    const archSelected = arch.filter((t) => sorted.includes(t));
    if (archSelected.length === 0) continue;

    let currentGroup: number[] = [];
    for (let i = 0; i < arch.length; i++) {
      const tooth = arch[i];
      if (!sorted.includes(tooth)) {
        if (currentGroup.length > 1) {
          bridges.push(currentGroup);
        } else if (currentGroup.length === 1) {
          singles.push(currentGroup[0]);
        }
        currentGroup = [];
        continue;
      }

      if (currentGroup.length === 0) {
        currentGroup = [tooth];
      } else {
        const prev = currentGroup[currentGroup.length - 1];
        if (connSet.has(makeConnectionKey(prev, tooth))) {
          currentGroup.push(tooth);
        } else {
          if (currentGroup.length > 1) bridges.push(currentGroup);
          else singles.push(currentGroup[0]);
          currentGroup = [tooth];
        }
      }
    }
    if (currentGroup.length > 1) bridges.push(currentGroup);
    else if (currentGroup.length === 1) singles.push(currentGroup[0]);
  }

  const partsAr: string[] = [];
  const partsCode: string[] = [];

  for (const b of bridges) {
    partsAr.push(`جسر (${b[0]}–${b[b.length - 1]} · ${b.length} وحدات)`);
    partsCode.push(`Bridge[${b.join('-')}]`);
  }
  if (singles.length > 0) {
    partsAr.push(`منفرد (${singles.join('، ')})`);
    partsCode.push(`Single[${singles.join(',')}]`);
  }

  return {
    totalUnits: sorted.length,
    bridges,
    singles,
    formattedAr: partsAr.join(' + '),
    formattedCode: partsCode.join(' | '),
  };
}

/**
 * Instant search across patient name, tooth numbers, material, protocol, serial, and clinic name,
 * optionally constrained to a selected calendar day (matching either procedure or delivery date).
 */
export function filterOrders(
  orders: DentalOrder[],
  searchQuery: string,
  selectedDayIso: string | null
): DentalOrder[] {
  const q = searchQuery.trim().toLowerCase();

  return orders.filter((order) => {
    if (
      selectedDayIso &&
      order.created_date !== selectedDayIso &&
      order.delivery_date !== selectedDayIso
    ) {
      return false;
    }

    if (!q) return true;

    const haystack = [
      order.patient_name,
      order.serial,
      order.material,
      order.protocol,
      order.shade,
      order.clinic_name,
      order.notes,
      ...order.teeth_chart.map(String),
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}

/**
 * Builds a 42-cell (6-week) Arabic calendar grid starting on Saturday (السبت).
 */
export function buildCalendarMonth(
  year: number,
  monthIndex: number,
  orders: DentalOrder[],
  today: Date = new Date()
): CalendarCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  // Map JS day (0=Sun..6=Sat) to Saturday-first offset (0=Sat, 1=Sun, ..., 6=Fri)
  const startOffset = (firstOfMonth.getDay() + 1) % 7;
  const gridStart = new Date(year, monthIndex, 1 - startOffset);
  const todayIso = toIsoDate(today);

  const procedureCounts = new Map<string, number>();
  const deliveryCounts = new Map<string, number>();

  for (const order of orders) {
    if (order.created_date) {
      procedureCounts.set(
        order.created_date,
        (procedureCounts.get(order.created_date) ?? 0) + 1
      );
    }
    if (order.delivery_date) {
      deliveryCounts.set(
        order.delivery_date,
        (deliveryCounts.get(order.delivery_date) ?? 0) + 1
      );
    }
  }

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    const iso = toIsoDate(d);
    cells.push({
      iso,
      dayNumber: d.getDate(),
      inCurrentMonth: d.getMonth() === monthIndex,
      isToday: iso === todayIso,
      procedureCount: procedureCounts.get(iso) ?? 0,
      deliveryCount: deliveryCounts.get(iso) ?? 0,
    });
  }

  return cells;
}

export function validateEndpointUrl(rawUrl: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        valid: false,
        normalized: trimmed,
        error: 'يجب أن يبدأ الرابط بـ https:// أو http://',
      };
    }
    return { valid: true, normalized: trimmed.replace(/\/+$/, '') };
  } catch {
    return {
      valid: false,
      normalized: trimmed,
      error: 'صيغة رابط الخادم غير صحيحة',
    };
  }
}

export function resolveLabApiTarget(
  apiPath: string,
  labEndpointUrl: string,
  isNativeShell: boolean
): { url: string; missingRemoteEndpoint: boolean } {
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const base = labEndpointUrl.trim().replace(/\/+$/, '');
  if (base) {
    return { url: `${base}${normalizedPath}`, missingRemoteEndpoint: false };
  }
  if (isNativeShell) {
    return { url: '', missingRemoteEndpoint: true };
  }
  return { url: normalizedPath, missingRemoteEndpoint: false };
}

export function buildWhatsAppOrderText(
  order: Pick<
    DentalOrder,
    | 'serial'
    | 'clinic_name'
    | 'patient_name'
    | 'teeth_chart'
    | 'bridge_connections'
    | 'bridge_mode'
    | 'protocol'
    | 'material'
    | 'shade'
    | 'impression_type'
    | 'pmma_required'
    | 'model_required'
    | 'review_design_before_execution'
    | 'delivery_date'
    | 'notes'
    | 'stage'
  >,
  profile?: Partial<DoctorProfile>
): string {
  const summary = summarizeTeethChart(
    order.teeth_chart,
    order.bridge_connections
  );
  const clinic = order.clinic_name || profile?.clinicName || 'عيادة د. أحمد قمر';
  const doctor = profile?.doctorName ? ` (${profile.doctorName})` : '';

  const lines = [
    `🦷 *DENTRA Dental Lab*`,
    `_"${DENTRA_MOTTO}"_`,
    `━━━━━━━━━━━━━━━━━━`,
    order.serial ? `🔖 *السيريال:* ${order.serial}` : null,
    `🏥 *العيادة:* ${clinic}${doctor}`,
    `👤 *المريض:* ${order.patient_name}`,
    `📅 *موعد التسليم:* ${formatArabicDate(order.delivery_date)} (${order.delivery_date})`,
    `🦷 *الأسنان (${summary.totalUnits} وحدات):* ${summary.formattedAr}`,
    `🔗 *النمط:* ${order.bridge_mode ? 'متصل (Bridge)' : 'منفرد (Single)'}`,
    `📐 *البروتوكول:* ${order.protocol}`,
    `💎 *الخامة:* ${order.material}`,
    `🎨 *درجة اللون (VITA 3D-Master):* ${order.shade}`,
    `📷 *نوع المقاس:* ${order.impression_type}`,
    `🧪 *PMMA:* ${order.pmma_required ? 'نعم' : 'لا'}  |  🖨️ *3D Model:* ${order.model_required ? 'نعم' : 'لا'}`,
    `✅ *مراجعة التصميم قبل التنفيذ:* ${order.review_design_before_execution ? 'مفعّل' : 'غير مطلوب'}`,
    order.stage ? `📌 *المرحلة:* ${STAGE_LABELS_AR[order.stage]}` : null,
    order.notes?.trim() ? `📝 *ملاحظات فنية:* ${order.notes.trim()}` : null,
  ].filter(Boolean);

  return lines.join('\n');
}

export function buildWhatsAppUrl(
  message: string,
  phone: string = DENTRA_WHATSAPP_NUMBER
): string {
  const digits = phone.replace(/[^\d]/g, '') || DENTRA_WHATSAPP_NUMBER;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
