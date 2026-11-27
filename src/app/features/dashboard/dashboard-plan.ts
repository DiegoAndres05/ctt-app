import {
  formatRate,
  type FunnelStage,
  type FunnelStageId,
} from '../../core/analytics/models/analytics.model';
import type { AppRole } from '../../core/auth/models/user.model';

/** Side panels of the home screen, in the order a role reads them. */
export type DashboardPanel = 'attention' | 'income' | 'times';

export interface DashboardAction {
  label: string;
  path: string;
}

/**
 * What the home screen puts first for each role (audit §7.2, B-24). Only the order and the
 * emphasis change: every figure still comes from the same analytics RPCs.
 */
export interface DashboardPlan {
  kpis: readonly { stage: FunnelStageId; emphasis: boolean }[];
  panels: readonly DashboardPanel[];
  primary: DashboardAction;
  secondary: DashboardAction;
}

const NEW_REQUEST: DashboardAction = { label: 'Nueva solicitud', path: '/sales/requests/new' };
const FUNNEL: DashboardAction = { label: 'Ver embudo', path: '/reports/funnel' };
const QUEUE: DashboardAction = { label: 'Cola de verificación', path: '/sales/verification' };

const PLANS: Readonly<Record<AppRole, DashboardPlan>> = {
  // Admin: the outcome of the month (confirmed bookings) and the money first.
  admin: {
    kpis: [
      { stage: 'requests', emphasis: false },
      { stage: 'verified', emphasis: false },
      { stage: 'quotations_issued', emphasis: false },
      { stage: 'reservations_confirmed', emphasis: true },
    ],
    panels: ['income', 'attention', 'times'],
    primary: NEW_REQUEST,
    secondary: FUNNEL,
  },
  // Operator: availability checks are the bottleneck they own; the queue is the first stop.
  operator: {
    kpis: [
      { stage: 'verified', emphasis: true },
      { stage: 'requests', emphasis: false },
      { stage: 'quotations_issued', emphasis: false },
      { stage: 'reservations_confirmed', emphasis: false },
    ],
    panels: ['attention', 'times', 'income'],
    primary: QUEUE,
    secondary: NEW_REQUEST,
  },
  // Agent: intake and proposals are their work; income is not visible to the role.
  agent: {
    kpis: [
      { stage: 'requests', emphasis: true },
      { stage: 'quotations_issued', emphasis: false },
      { stage: 'reservations_confirmed', emphasis: false },
      { stage: 'verified', emphasis: false },
    ],
    panels: ['attention', 'times'],
    primary: NEW_REQUEST,
    secondary: FUNNEL,
  },
};

/** The plan of a role; an unknown role (still loading) gets the most limited one. */
export function dashboardPlan(role: AppRole | null): DashboardPlan {
  return PLANS[role ?? 'agent'];
}

/**
 * Caption under a KPI count. The rate compares a stage with the stage before it in the same
 * month, never with the previous period, so the words say exactly that.
 */
export function kpiCaption(stage: FunnelStage | undefined): string {
  if (!stage || stage.stage === 'requests' || stage.conversion_from_previous == null) {
    return 'Punto de partida del embudo';
  }
  return `Conversión desde la etapa anterior: ${formatRate(stage.conversion_from_previous)}`;
}
