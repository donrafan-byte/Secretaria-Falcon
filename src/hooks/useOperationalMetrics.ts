import { useMemo } from 'react';
import {
  isPublicOrderIncidentType,
  type Commission,
  type DestacamentoId,
  type FriendlyForce,
  type GangZone,
  type Incident,
  type OperationMode,
  type WantedRecord,
} from '../types/operations';

export interface DemoSeedSummary {
  total: number;
  commissions: number;
  incidents: number;
  gangZones: number;
  friendlyForces: number;
  wantedRecords: number;
}

interface UseOperationalMetricsParams {
  commissions: Commission[];
  incidents: Incident[];
  gangZones: GangZone[];
  friendlyForces: FriendlyForce[];
  wantedRecords: WantedRecord[];
  selectedDestacamento: 'ALL' | DestacamentoId;
  railSearch: string;
  railModeFilter: 'all' | OperationMode;
}

export function useOperationalMetrics({
  commissions,
  incidents,
  gangZones,
  friendlyForces,
  wantedRecords,
  selectedDestacamento,
  railSearch,
  railModeFilter,
}: UseOperationalMetricsParams) {
  const alertCommissions = useMemo(
    () =>
      commissions.filter(
        (c) => (c.alertaApoyo || c.estado === 'apoyo_requerido') && c.estado !== 'finalizada'
      ),
    [commissions]
  );

  const activePublicOrderIncidents = useMemo(
    () =>
      incidents.filter(
        (inc) => isPublicOrderIncidentType(inc.tipo) && inc.estado !== 'cerrada'
      ),
    [incidents]
  );

  const filteredMapCommissions = useMemo(() => {
    if (selectedDestacamento === 'ALL') return commissions;
    return commissions.filter(
      (c) =>
        c.alertaApoyo ||
        c.estado === 'apoyo_requerido' ||
        c.destacamento === selectedDestacamento
    );
  }, [commissions, selectedDestacamento]);

  const railCommissions = useMemo(() => {
    const q = railSearch.trim().toLowerCase();
    return commissions.filter((c) => {
      if (selectedDestacamento !== 'ALL' && c.destacamento !== selectedDestacamento) {
        return false;
      }
      if (railModeFilter !== 'all' && c.modalidad !== railModeFilter) return false;
      if (!q) return true;
      return (
        c.codigo.toLowerCase().includes(q) ||
        c.nombre.toLowerCase().includes(q) ||
        c.jefeNombre.toLowerCase().includes(q) ||
        c.sector.toLowerCase().includes(q) ||
        (c.compania || '').toLowerCase().includes(q) ||
        (c.puesto || '').toLowerCase().includes(q) ||
        c.armamento.some((w) => w.serial.toLowerCase().includes(q))
      );
    });
  }, [commissions, railSearch, railModeFilter, selectedDestacamento]);

  const nextCommissionCode = useMemo(() => {
    const prefix =
      selectedDestacamento === 'REG-CENTRAL'
        ? 'COM-CENT'
        : selectedDestacamento === 'REG-PARAGUANA'
          ? 'COM-PARAG'
          : selectedDestacamento === 'REG-COSTA'
            ? 'COM-COSTA'
            : selectedDestacamento === 'REG-SIERRA'
              ? 'COM-SIERRA'
              : selectedDestacamento === 'REG-OCCIDENTE'
                ? 'COM-OCCID'
                : selectedDestacamento === 'VIAL-FALCON'
                  ? 'COM-VIAL'
                  : 'COM-SSC';
    const pattern = new RegExp(`^${prefix}-(\\d+)$`, 'i');
    let maxNum = 0;
    for (const c of commissions) {
      const match = (c.codigo || '').trim().match(pattern);
      if (match) {
        const parsed = parseInt(match[1], 10);
        if (Number.isFinite(parsed) && parsed > maxNum) {
          maxNum = parsed;
        }
      }
    }
    const num = Math.max(commissions.length + 1, maxNum + 1);
    return `${prefix}-${String(num).padStart(2, '0')}`;
  }, [commissions, selectedDestacamento]);

  const demoSeedSummary = useMemo<DemoSeedSummary>(() => {
    const seedComm = commissions.filter((c) => c.id.startsWith('seed_')).length;
    const seedInc = incidents.filter((i) => i.id.startsWith('seed_')).length;
    const seedGang = gangZones.filter((g) => g.id.startsWith('seed_')).length;
    const seedForce = friendlyForces.filter((f) => f.id.startsWith('seed_')).length;
    const seedWanted = wantedRecords.filter((w) => w.id.startsWith('seed_')).length;
    return {
      total: seedComm + seedInc + seedGang + seedForce + seedWanted,
      commissions: seedComm,
      incidents: seedInc,
      gangZones: seedGang,
      friendlyForces: seedForce,
      wantedRecords: seedWanted,
    };
  }, [commissions, incidents, gangZones, friendlyForces, wantedRecords]);

  return {
    alertCommissions,
    activePublicOrderIncidents,
    filteredMapCommissions,
    railCommissions,
    nextCommissionCode,
    demoSeedSummary,
  };
}
