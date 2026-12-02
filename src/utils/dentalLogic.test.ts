import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBridgeModeToSelection,
  buildCalendarMonth,
  buildWhatsAppOrderText,
  buildWhatsAppUrl,
  filterOrders,
  generateDeliveryDates,
  makeConnectionKey,
  resolveLabApiTarget,
  summarizeTeethChart,
  toggleBridgeConnector,
  toggleToothSelection,
  validateEndpointUrl,
} from './dentalLogic';
import type { DentalOrder } from '../types/dental';

test('generateDeliveryDates starts strictly from tomorrow for 14 days', () => {
  const base = new Date(2026, 10, 15); // 2026-11-15
  const dates = generateDeliveryDates(base, 14);
  assert.equal(dates.length, 14);
  assert.equal(dates[0].iso, '2026-11-16');
  assert.equal(dates[0].relativeLabelAr, 'غداً');
  assert.equal(dates[13].iso, '2026-11-29');
});

test('bridge mode auto-connects adjacent Exocad teeth including midline 11-21', () => {
  let state = toggleToothSelection([], [], 11, true);
  state = toggleToothSelection(state.teeth, state.connections, 21, true);
  assert.deepEqual(state.teeth, [11, 21]);
  assert.deepEqual(state.connections, [makeConnectionKey(11, 21)]);

  const summary = summarizeTeethChart(state.teeth, state.connections);
  assert.equal(summary.totalUnits, 2);
  assert.deepEqual(summary.bridges, [[11, 21]]);
  assert.deepEqual(summary.singles, []);
});

test('single mode keeps adjacent teeth independent unless connector is toggled', () => {
  let state = toggleToothSelection([], [], 14, false);
  state = toggleToothSelection(state.teeth, state.connections, 15, false);
  assert.deepEqual(state.teeth, [15, 14]);
  assert.deepEqual(state.connections, []);

  // Explicitly toggle connector circle between 14 and 15
  state = toggleBridgeConnector(state.teeth, state.connections, 14, 15);
  assert.deepEqual(state.connections, ['15-14']); // Exocad order: 15 is left of 14
  const summary = summarizeTeethChart(state.teeth, state.connections);
  assert.deepEqual(summary.bridges, [[15, 14]]);

  // Switch off bridge mode clears connections
  const cleared = applyBridgeModeToSelection(state.teeth, false);
  assert.deepEqual(cleared, []);
});

test('removing a tooth removes its bridge connections', () => {
  let state = toggleToothSelection([], [], 16, true);
  state = toggleToothSelection(state.teeth, state.connections, 15, true);
  state = toggleToothSelection(state.teeth, state.connections, 14, true);
  assert.equal(state.connections.length, 2);

  state = toggleToothSelection(state.teeth, state.connections, 15, true);
  assert.deepEqual(state.teeth, [16, 14]);
  assert.deepEqual(state.connections, []);
});

test('filterOrders matches patient, tooth number, protocol, material, serial, and calendar day', () => {
  const sampleOrders: DentalOrder[] = [
    {
      id: '1',
      serial: '#DNT-101',
      clinic_name: 'عيادة د. أحمد قمر',
      doctor_name: 'د. أحمد قمر',
      patient_name: 'سارة محمود',
      teeth_chart: [14, 15, 16],
      bridge_mode: true,
      bridge_connections: ['16-15', '15-14'],
      protocol: 'Verti-Prep / BOPT',
      material: 'Zircon',
      shade: '2M2',
      impression_type: 'Intraoral Scan',
      pmma_required: true,
      model_required: false,
      review_design_before_execution: true,
      created_date: '2026-11-10',
      created_at: '2026-11-10T09:00:00Z',
      delivery_date: '2026-11-16',
      notes: 'ملاحظة تجريبية',
      stage: 'new_order',
      lab_stage_label: 'طلب جديد من العيادة - بانتظار المراجعة/السكان',
      sync_status: 'synced',
      timeline: [],
    },
    {
      id: '2',
      serial: '#DNT-102',
      clinic_name: 'عيادة د. أحمد قمر',
      doctor_name: 'د. أحمد قمر',
      patient_name: 'كريم حسن',
      teeth_chart: [11, 21],
      bridge_mode: false,
      bridge_connections: [],
      protocol: 'Minimally Invasive / Veneer Prep',
      material: 'Veneer',
      shade: '1M1',
      impression_type: 'Rubber Base',
      pmma_required: false,
      model_required: true,
      review_design_before_execution: true,
      created_date: '2026-11-12',
      created_at: '2026-11-12T10:00:00Z',
      delivery_date: '2026-11-18',
      notes: '',
      stage: 'design_approved',
      lab_stage_label: 'تمت موافقة التصميم',
      sync_status: 'synced',
      timeline: [],
    },
  ];

  assert.equal(filterOrders(sampleOrders, 'سارة', null).length, 1);
  assert.equal(filterOrders(sampleOrders, '15', null)[0].serial, '#DNT-101');
  assert.equal(filterOrders(sampleOrders, 'Veneer', null)[0].serial, '#DNT-102');
  assert.equal(filterOrders(sampleOrders, 'BOPT', null)[0].serial, '#DNT-101');
  assert.equal(filterOrders(sampleOrders, '#DNT-102', null).length, 1);
  assert.equal(filterOrders(sampleOrders, '', '2026-11-16').length, 1);
  assert.equal(filterOrders(sampleOrders, '', '2026-11-25').length, 0);

  const cells = buildCalendarMonth(2026, 10, sampleOrders, new Date(2026, 10, 15));
  assert.equal(cells.length, 42);
  const nov10 = cells.find((c) => c.iso === '2026-11-10');
  const nov16 = cells.find((c) => c.iso === '2026-11-16');
  assert.equal(nov10?.procedureCount, 1);
  assert.equal(nov16?.deliveryCount, 1);
});

test('validateEndpointUrl rejects unsafe schemes and WhatsApp URL encodes properly', () => {
  assert.equal(validateEndpointUrl('').valid, true);
  assert.equal(validateEndpointUrl('https://lab.dentra.example/').normalized, 'https://lab.dentra.example');
  assert.equal(validateEndpointUrl('javascript:alert(1)').valid, false);

  const msg = buildWhatsAppOrderText({
    serial: '#DNT-105',
    clinic_name: 'عيادة د. أحمد قمر',
    patient_name: 'أحمد علي',
    teeth_chart: [11, 21],
    bridge_connections: ['11-21'],
    bridge_mode: true,
    protocol: 'Verti-Prep / BOPT',
    material: 'Zircon',
    shade: '2M2',
    impression_type: 'Intraoral Scan',
    pmma_required: true,
    model_required: true,
    review_design_before_execution: true,
    delivery_date: '2026-11-20',
    notes: 'تجهيز سريع',
    stage: 'new_order',
  });
  assert.ok(msg.includes('كل حالة بتبدأ بنقاش.. مش بورقة أوردر'));
  assert.ok(msg.includes('#DNT-105'));
  const url = buildWhatsAppUrl(msg);
  assert.ok(url.startsWith('https://wa.me/201130895199?text='));
});

test('resolveLabApiTarget handles web relative paths and native APK endpoint requirement', () => {
  assert.deepEqual(resolveLabApiTarget('/api/clinic-order', '', false), {
    url: '/api/clinic-order',
    missingRemoteEndpoint: false,
  });

  assert.deepEqual(resolveLabApiTarget('/api/clinic-order', '', true), {
    url: '',
    missingRemoteEndpoint: true,
  });

  assert.deepEqual(
    resolveLabApiTarget('api/clinic-order', 'https://lab.dentra.example/', true),
    {
      url: 'https://lab.dentra.example/api/clinic-order',
      missingRemoteEndpoint: false,
    }
  );
});

