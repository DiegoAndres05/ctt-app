import type { FunnelStage } from '../../core/analytics/models/analytics.model';
import { dashboardPlan, kpiCaption } from './dashboard-plan';

function stage(overrides: Partial<FunnelStage>): FunnelStage {
  return {
    stage: 'verified',
    label: 'Verificadas',
    count: 4,
    conversion_from_previous: 0.4,
    conversion_from_top: 0.2,
    ...overrides,
  } as FunnelStage;
}

describe('dashboard plan by role', () => {
  it('emphasises one KPI per role and keeps the four stages', () => {
    for (const role of ['admin', 'operator', 'agent'] as const) {
      const plan = dashboardPlan(role);
      expect(plan.kpis).toHaveLength(4);
      expect(plan.kpis.filter((card) => card.emphasis)).toHaveLength(1);
      expect(new Set(plan.kpis.map((card) => card.stage)).size).toBe(4);
    }
    expect(dashboardPlan('admin').kpis.find((card) => card.emphasis)?.stage).toBe(
      'reservations_confirmed',
    );
    expect(dashboardPlan('operator').kpis[0]).toEqual({ stage: 'verified', emphasis: true });
    expect(dashboardPlan('agent').kpis[0]).toEqual({ stage: 'requests', emphasis: true });
  });

  it('puts the operator queue first and hides income from agents', () => {
    expect(dashboardPlan('operator').primary.path).toBe('/sales/verification');
    expect(dashboardPlan('operator').panels[0]).toBe('attention');
    expect(dashboardPlan('admin').panels[0]).toBe('income');
    expect(dashboardPlan('agent').panels).not.toContain('income');
  });

  it('falls back to the most limited plan while the role is unknown', () => {
    expect(dashboardPlan(null)).toBe(dashboardPlan('agent'));
  });
});

describe('KPI caption', () => {
  it('says the rate compares with the previous stage, not the previous period', () => {
    expect(kpiCaption(stage({}))).toBe('Conversión desde la etapa anterior: 40.0 %');
  });

  it('marks the first stage and missing rates as the starting point', () => {
    expect(kpiCaption(stage({ stage: 'requests' }))).toBe('Punto de partida del embudo');
    expect(kpiCaption(stage({ conversion_from_previous: null }))).toBe(
      'Punto de partida del embudo',
    );
    expect(kpiCaption(undefined)).toBe('Punto de partida del embudo');
  });
});
