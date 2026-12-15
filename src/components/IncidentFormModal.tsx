import React, { useMemo, useState } from 'react';
import {
  Car,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Edit3,
  FileSearch,
  Leaf,
  MapPin,
  Megaphone,
  Pill,
  Shield,
  ShieldAlert,
  Skull,
  SlidersHorizontal,
  Target,
  X,
} from 'lucide-react';
import {
  DRUG_PRESENTATION_PRESETS,
  DRUG_TYPE_PRESETS,
  ENVIRONMENTAL_INCIDENT_TYPES,
  FIREARM_BRAND_PRESETS,
  FIREARM_CALIBER_PRESETS,
  FIREARM_TYPE_PRESETS,
  INCIDENT_SEVERITY_LABELS,
  INCIDENT_STATUS_LABELS,
  INCIDENT_TYPE_LABELS,
  OPERATION_MODE_LABELS,
  PUBLIC_ORDER_INCIDENT_TYPES,
  PUBLIC_SERVICE_PRESETS,
  ROAD_ACCESS_STATUS_LABELS,
  SECURITY_INCIDENT_TYPES,
  SECURITY_MODUS_PRESETS,
  TRAFFIC_CAUSE_PRESETS,
  TRAFFIC_INCIDENT_TYPES,
  TRUJILLO_BOUNDS,
  TRUJILLO_MAIN_ROADS,
  TRUJILLO_MUNICIPALITIES,
  TRUJILLO_PARROQUIAS_BY_MUNICIPIO,
  VENEZUELA_COURT_PRESETS,
  VIOLENT_CAUSE_PRESETS,
  VIOLENT_INCIDENT_TYPES,
  getIncidentCategory,
  isEnvironmentalIncidentType,
  isPublicOrderIncidentType,
  isTrafficIncidentType,
  isViolentIncidentType,
  type Commission,
  type DrugWeightUnit,
  type Incident,
  type IncidentCategoryGroup,
  type IncidentSeverity,
  type IncidentStatus,
  type IncidentType,
  type OperationMode,
  type RoadAccessStatus,
} from '../types/operations';
import {
  CUADRANTE_TYPE_LABELS,
  TRUJILLO_CUADRANTES_PAZ,
  findNearestCuadrante,
  getCuadranteByCode,
  type CuadrantePaz,
} from '../data/trujilloCuadrantes';
import {
  findTrujilloMunicipalityAtCoords,
  formatCoords,
  inferOperationModeFromCoords,
} from '../lib/geo';
import { GeoCoordInput } from './GeoCoordInput';
import { GeoPhotoPicker } from './GeoPhotoPicker';
import { OscAgencySelect } from './OscAgencySelect';
import { useAuth } from '../contexts/AuthContext';

export type IncidentFormPayload = Omit<
  Incident,
  'id' | 'ownerId' | 'createdAt' | 'updatedAt'
>;

interface IncidentFormModalProps {
  initialCoords: { lat: number; lng: number };
  commissions: Commission[];
  cuadrantes?: CuadrantePaz[];
  existingIncident?: Incident | null;
  defaultCommissionId?: string;
  defaultTipo?: IncidentType;
  defaultSeveridad?: IncidentSeverity;
  defaultOrganismo?: string;
  defaultTitulo?: string;
  defaultDescripcion?: string;
  defaultCuadrantePaz?: string;
  defaultMunicipio?: string;
  defaultSector?: string;
  osintSourceMeta?: {
    codigo: string;
    medioFuente: string;
    urlFuente?: string;
  } | null;
  customOscAgencies?: string[];
  onRegisterCustomOsc?: (name: string) => void;
  onStartRelocateOnMap?: (incident: Incident) => void;
  onClose: () => void;
  onSave: (payload: IncidentFormPayload, existingIncident?: Incident | null) => Promise<void>;
}

const DEFAULT_TYPE_BY_CATEGORY: Record<IncidentCategoryGroup, IncidentType> = {
  seguridad: 'robo',
  orden_publico: 'cierre_via_servicios',
  vial: 'accidente_colision',
  violento: 'homicidio',
  ambiental: 'tala_ilegal',
};

const TYPES_BY_CATEGORY: Record<IncidentCategoryGroup, IncidentType[]> = {
  seguridad: SECURITY_INCIDENT_TYPES,
  orden_publico: PUBLIC_ORDER_INCIDENT_TYPES,
  vial: TRAFFIC_INCIDENT_TYPES,
  violento: VIOLENT_INCIDENT_TYPES,
  ambiental: ENVIRONMENTAL_INCIDENT_TYPES,
};

const GOODS_CRIME_TYPES: IncidentType[] = [
  'robo',
  'hurto_generico',
  'abigeato',
  'hurto_material_estrategico',
  'contrabando_combustible',
  'trafico',
  'pirateria_lacustre',
  'estafa_delito_informatico',
];

function getShortTypeLabel(tipo: IncidentType): string {
  return INCIDENT_TYPE_LABELS[tipo].replace(
    /^(Ambiental|Tránsito|Seguridad Vial|Orden Público|Servicios Públicos):\s*/i,
    ''
  );
}

function getGoodsFieldMeta(tipo: IncidentType): { label: string; placeholder: string } {
  switch (tipo) {
    case 'abigeato':
      return {
        label: 'Semovientes / Ganado',
        placeholder: 'Ej. 6 reses bovinas, 2 equinos...',
      };
    case 'contrabando_combustible':
      return {
        label: 'Combustible Incautado',
        placeholder: 'Ej. 400 L de gasolina en 8 envases de 50L',
      };
    case 'hurto_material_estrategico':
      return {
        label: 'Material Estratégico',
        placeholder: 'Ej. 150m cable CANTV / Transformador 25kVA',
      };
    case 'trafico':
      return {
        label: 'Mercancía / Rubro',
        placeholder: 'Ej. 40 bultos sin guía SENIAT',
      };
    case 'estafa_delito_informatico':
      return {
        label: 'Monto / Medio Digital',
        placeholder: 'Ej. $350 vía pago móvil falso / WhatsApp',
      };
    default:
      return {
        label: 'Objetos / Bienes',
        placeholder: 'Ej. 2 teléfonos, efectivo, mercancía...',
      };
  }
}

export const IncidentFormModal: React.FC<IncidentFormModalProps> = ({
  initialCoords,
  commissions,
  cuadrantes = TRUJILLO_CUADRANTES_PAZ,
  existingIncident = null,
  defaultCommissionId = '',
  defaultTipo,
  defaultSeveridad,
  defaultOrganismo,
  defaultTitulo,
  defaultDescripcion,
  defaultCuadrantePaz,
  defaultMunicipio,
  defaultSector,
  osintSourceMeta = null,
  customOscAgencies = [],
  onRegisterCustomOsc,
  onStartRelocateOnMap,
  onClose,
  onSave,
}) => {
  const { permissions, activeSession } = useAuth();
  const isEditing = Boolean(existingIncident);
  const effectiveInitialCoords = existingIncident
    ? { lat: existingIncident.lat, lng: existingIncident.lng }
    : initialCoords;

  const detectedMun = useMemo(
    () => findTrujilloMunicipalityAtCoords(effectiveInitialCoords.lat, effectiveInitialCoords.lng),
    [effectiveInitialCoords.lat, effectiveInitialCoords.lng]
  );
  const nearest = useMemo(
    () => findNearestCuadrante(effectiveInitialCoords.lat, effectiveInitialCoords.lng, cuadrantes),
    [effectiveInitialCoords.lat, effectiveInitialCoords.lng, cuadrantes]
  );
  const initialCuadrante =
    getCuadranteByCode(existingIncident?.cuadrantePaz ?? defaultCuadrantePaz, cuadrantes) ??
    nearest.cuadrante;
  const inferredMode = inferOperationModeFromCoords(
    effectiveInitialCoords.lat,
    effectiveInitialCoords.lng
  );

  const [titulo, setTitulo] = useState(existingIncident?.titulo ?? defaultTitulo ?? '');
  const [tipo, setTipo] = useState<IncidentType>(
    existingIncident?.tipo ??
      defaultTipo ??
      (permissions.isRiskFocused
        ? 'falla_servicio_critico'
        : inferredMode === 'lacustre'
          ? 'pirateria_lacustre'
          : 'robo')
  );
  const [severidad, setSeveridad] = useState<IncidentSeverity>(
    existingIncident?.severidad ??
      defaultSeveridad ??
      (defaultTipo &&
      (isViolentIncidentType(defaultTipo) || defaultTipo === 'manifestacion_violenta')
        ? 'critica'
        : 'alta')
  );
  const [modalidad, setModalidad] = useState<OperationMode>(
    existingIncident?.modalidad ??
      (defaultTipo && (isTrafficIncidentType(defaultTipo) || isPublicOrderIncidentType(defaultTipo))
        ? 'terrestre'
        : inferredMode)
  );
  const [estado, setEstado] = useState<IncidentStatus>(existingIncident?.estado ?? 'abierta');
  const [cuadrantePaz, setCuadrantePaz] = useState<string>(
    existingIncident?.cuadrantePaz ?? defaultCuadrantePaz ?? initialCuadrante?.codigo ?? ''
  );
  const [sector, setSector] = useState(existingIncident?.sector ?? defaultSector ?? '');
  const [municipio, setMunicipio] = useState(
    existingIncident?.municipio ??
      defaultMunicipio ??
      detectedMun?.nombre ??
      initialCuadrante?.municipio ??
      'Miranda'
  );
  const [parroquia, setParroquia] = useState(existingIncident?.parroquia ?? '');
  const [commissionId, setCommissionId] = useState(
    existingIncident?.commissionId ?? defaultCommissionId
  );
  const [organismo, setOrganismo] = useState<string>(
    existingIncident?.organismo ??
      permissions.lockedOrganismo ??
      permissions.allowedOrganismos?.[0] ??
      defaultOrganismo ??
      commissions.find((c) => c.id === defaultCommissionId)?.organismo ??
      'POLIFALCON'
  );
  const [adiDetalle, setAdiDetalle] = useState<string>(
    existingIncident?.adiDetalle ??
      commissions.find((c) => c.id === defaultCommissionId)?.adiDetalle ??
      ''
  );
  const [reportadoPor, setReportadoPor] = useState(
    existingIncident?.reportadoPor ??
      (commissions.find((c) => c.id === defaultCommissionId)?.jefeNombre ||
        activeSession?.displayName ||
        (osintSourceMeta
          ? `Sala Situacional OSINT (${osintSourceMeta.medioFuente})`
          : 'Sala Situacional SSC Falcón'))
  );
  const [descripcion, setDescripcion] = useState(
    existingIncident?.descripcion ?? defaultDescripcion ?? ''
  );
  const [lat, setLat] = useState(effectiveInitialCoords.lat.toFixed(6));
  const [lng, setLng] = useState(effectiveInitialCoords.lng.toFixed(6));
  const [showAdvancedMeta, setShowAdvancedMeta] = useState(false);

  // Structured Road Safety / Homicide / Public Order Fields
  const [fallecidos, setFallecidos] = useState<string>(
    existingIncident
      ? String(existingIncident.fallecidos ?? 0)
      : defaultTipo === 'homicidio' || defaultTipo === 'femicidio'
        ? '1'
        : '0'
  );
  const [lesionados, setLesionados] = useState<string>(
    existingIncident ? String(existingIncident.lesionados ?? 0) : '0'
  );
  const [vehiculosInvolucrados, setVehiculosInvolucrados] = useState<string>(
    existingIncident
      ? String(existingIncident.vehiculosInvolucrados ?? 0)
      : defaultTipo && isTrafficIncidentType(defaultTipo)
        ? '2'
        : '0'
  );
  const [causaProbable, setCausaProbable] = useState(existingIncident?.causaProbable ?? '');
  const [viaAfectada, setViaAfectada] = useState(existingIncident?.viaAfectada ?? '');
  const [placasInvolucradas, setPlacasInvolucradas] = useState(
    existingIncident?.placasInvolucradas ?? ''
  );
  const [servicioPublico, setServicioPublico] = useState<string>(
    existingIncident?.servicioPublico ??
      (defaultTipo === 'cierre_via_servicios' || defaultTipo === 'falla_servicio_critico'
        ? 'Agua Potable / Acueducto'
        : '')
  );
  const [personasConcentradas, setPersonasConcentradas] = useState<string>(
    existingIncident
      ? String(existingIncident.personasConcentradas ?? 0)
      : defaultTipo && isPublicOrderIncidentType(defaultTipo)
        ? '40'
        : '0'
  );
  const [pasoHabilitado, setPasoHabilitado] = useState<RoadAccessStatus>(
    existingIncident?.pasoHabilitado ??
      (defaultTipo === 'cierre_via_servicios' || defaultTipo === 'cierre_via_gremial'
        ? 'cerrado_total'
        : 'paso_parcial')
  );

  // Adaptive Citizen Security Fields (Drugs, Firearms, Wanted Person, Vehicles, Goods)
  const [detenidosCount, setDetenidosCount] = useState<string>(
    existingIncident ? String(existingIncident.detenidosCount ?? 0) : '0'
  );
  const [drogaTipo, setDrogaTipo] = useState<string>(
    existingIncident?.drogaTipo ?? 'Marihuana (Cannabis)'
  );
  const [drogaPresentacion, setDrogaPresentacion] = useState<string>(
    existingIncident?.drogaPresentacion ?? 'Envoltorios tipo cebollita'
  );
  const [drogaPeso, setDrogaPeso] = useState<string>(
    existingIncident?.drogaPeso !== undefined ? String(existingIncident.drogaPeso) : ''
  );
  const [drogaUnidad, setDrogaUnidad] = useState<DrugWeightUnit>(
    existingIncident?.drogaUnidad ?? 'g'
  );
  const [drogaCantidad, setDrogaCantidad] = useState<string>(
    existingIncident?.drogaCantidad !== undefined ? String(existingIncident.drogaCantidad) : '1'
  );

  const [armaTipo, setArmaTipo] = useState<string>(existingIncident?.armaTipo ?? 'Pistola');
  const [armaMarca, setArmaMarca] = useState<string>(existingIncident?.armaMarca ?? '');
  const [armaCalibre, setArmaCalibre] = useState<string>(existingIncident?.armaCalibre ?? '9mm');
  const [armaSerial, setArmaSerial] = useState<string>(existingIncident?.armaSerial ?? '');
  const [armaConMunicion, setArmaConMunicion] = useState<boolean>(
    existingIncident?.armaConMunicion ?? true
  );
  const [armaCantidadMunicion, setArmaCantidadMunicion] = useState<string>(
    existingIncident?.armaCantidadMunicion !== undefined
      ? String(existingIncident.armaCantidadMunicion)
      : ''
  );

  const [solicitadoNombre, setSolicitadoNombre] = useState<string>(
    existingIncident?.solicitadoNombre ?? ''
  );
  const [solicitadoCedula, setSolicitadoCedula] = useState<string>(
    existingIncident?.solicitadoCedula ?? ''
  );
  const [solicitadoTribunal, setSolicitadoTribunal] = useState<string>(
    existingIncident?.solicitadoTribunal ?? ''
  );
  const [solicitadoCausa, setSolicitadoCausa] = useState<string>(
    existingIncident?.solicitadoCausa ?? ''
  );
  const [solicitadoFechaOrden, setSolicitadoFechaOrden] = useState<string>(
    existingIncident?.solicitadoFechaOrden ?? ''
  );

  const [vehiculoDetalle, setVehiculoDetalle] = useState<string>(
    existingIncident?.vehiculoDetalle ?? ''
  );
  const [bienesAfectados, setBienesAfectados] = useState<string>(
    existingIncident?.bienesAfectados ?? ''
  );

  const [fotoDataUrl, setFotoDataUrl] = useState(existingIncident?.fotoDataUrl ?? '');
  const [fotoCoordenadas, setFotoCoordenadas] = useState(existingIncident?.fotoCoordenadas ?? '');
  const [locatingGps, setLocatingGps] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const category = getIncidentCategory(tipo);
  const isEnvironmental = isEnvironmentalIncidentType(tipo);
  const isTraffic = isTrafficIncidentType(tipo);
  const isViolent = isViolentIncidentType(tipo);
  const isPublicOrder = isPublicOrderIncidentType(tipo);
  const isSecurity = category === 'seguridad';
  const isDrugs = tipo === 'posesion_trafico_drogas';
  const isFirearm = tipo === 'porte_ilicito_arma';
  const isWanted = tipo === 'persona_solicitada';
  const isVehicleCrime = tipo === 'hurto_vehiculo';
  const isGoodsCrime = GOODS_CRIME_TYPES.includes(tipo);
  const isInjurySecurityCrime = tipo === 'violencia_genero' || tipo === 'lesiones_personales';

  // Auto-generated concise title suggestion so the user never has to retype structured facts
  const autoTitle = useMemo(() => {
    const place = (sector.trim() || viaAfectada.trim() || municipio).slice(0, 42);
    if (isDrugs) {
      const pesoTxt = drogaPeso ? ` (${drogaPeso}${drogaUnidad})` : '';
      return `Incautación: ${drogaTipo.trim() || 'Droga'}${pesoTxt} — ${place}`.slice(0, 120);
    }
    if (isFirearm) {
      const arma = [armaTipo, armaMarca, armaCalibre].filter(Boolean).join(' ');
      return `Porte Ilícito: ${arma || 'Arma de Fuego'} — ${place}`.slice(0, 120);
    }
    if (isWanted) {
      const who = solicitadoNombre.trim() || solicitadoCedula.trim() || 'Ciudadano';
      return `Solicitado SIIPOL: ${who} — ${place}`.slice(0, 120);
    }
    if (isVehicleCrime) {
      return `${getShortTypeLabel(tipo)}: ${vehiculoDetalle.trim() || placasInvolucradas.trim() || 'Vehículo'} — ${place}`.slice(
        0,
        120
      );
    }
    if (isPublicOrder) {
      const srv = servicioPublico.trim() ? ` (${servicioPublico.trim()})` : '';
      return `${getShortTypeLabel(tipo)}${srv} — ${viaAfectada.trim() || place}`.slice(0, 120);
    }
    return `${getShortTypeLabel(tipo)} — ${place}`.slice(0, 120);
  }, [
    sector,
    viaAfectada,
    municipio,
    isDrugs,
    drogaPeso,
    drogaUnidad,
    drogaTipo,
    isFirearm,
    armaTipo,
    armaMarca,
    armaCalibre,
    isWanted,
    solicitadoNombre,
    solicitadoCedula,
    isVehicleCrime,
    tipo,
    vehiculoDetalle,
    placasInvolucradas,
    isPublicOrder,
    servicioPublico,
  ]);

  const handleCategoryQuickSwitch = (nextCat: IncidentCategoryGroup) => {
    if (nextCat === category) return;
    const nextTipo = DEFAULT_TYPE_BY_CATEGORY[nextCat];
    setTipo(nextTipo);
    if (nextCat === 'violento') {
      setSeveridad('critica');
      if (fallecidos === '0') setFallecidos('1');
    } else if (nextCat === 'vial') {
      setModalidad('terrestre');
      if (vehiculosInvolucrados === '0') setVehiculosInvolucrados('2');
    } else if (nextCat === 'orden_publico') {
      setModalidad('terrestre');
      setSeveridad('alta');
      setPasoHabilitado('cerrado_total');
      if (!servicioPublico) setServicioPublico('Agua Potable / Acueducto');
      if (personasConcentradas === '0') setPersonasConcentradas('40');
    } else if (nextCat === 'seguridad') {
      setSeveridad('alta');
    }
  };

  const handleCuadranteChange = (code: string) => {
    setCuadrantePaz(code);
    const q = getCuadranteByCode(code, cuadrantes);
    if (q) {
      setMunicipio(q.municipio);
      if (q.modalidad === 'lacustre' && !isTraffic && !isPublicOrder) {
        setModalidad('lacustre');
      }
    }
  };

  const handleUseMyGps = () => {
    if (!navigator.geolocation) {
      setError('Este navegador no soporta GPS.');
      return;
    }
    setLocatingGps(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = pos.coords.latitude;
        const nextLng = pos.coords.longitude;
        setLat(nextLat.toFixed(6));
        setLng(nextLng.toFixed(6));
        const munObj = findTrujilloMunicipalityAtCoords(nextLat, nextLng);
        const closest = findNearestCuadrante(nextLat, nextLng, cuadrantes);
        if (munObj) {
          setMunicipio(munObj.nombre);
        } else if (closest?.cuadrante) {
          setMunicipio(closest.cuadrante.municipio);
        }
        if (closest?.cuadrante) {
          setCuadrantePaz(closest.cuadrante.codigo);
        }
        setLocatingGps(false);
      },
      () => {
        setError('No se pudo obtener tu GPS actual. Verifica los permisos de ubicación.');
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const buildFallbackDescription = (): string => {
    const parts: string[] = [getShortTypeLabel(tipo)];
    if (isDrugs) {
      parts.push(
        `${drogaTipo.trim()} (${drogaPresentacion.trim()}), peso ${drogaPeso || '0'} ${drogaUnidad}, ${drogaCantidad || '1'} unid.`
      );
    } else if (isFirearm) {
      parts.push(
        `${[armaTipo, armaMarca, armaCalibre].filter(Boolean).join(' ')}${armaSerial.trim() ? ` serial ${armaSerial.trim()}` : ''}, ${armaConMunicion ? `con ${armaCantidadMunicion || 0} municiones` : 'sin munición'}`
      );
    } else if (isWanted) {
      parts.push(
        `${solicitadoNombre.trim()} (${solicitadoCedula.trim()}) requerido por ${solicitadoTribunal.trim()}, causa ${solicitadoCausa.trim()}`
      );
    } else if (isVehicleCrime) {
      parts.push(
        `${vehiculoDetalle.trim()}${placasInvolucradas.trim() ? ` · ${placasInvolucradas.trim()}` : ''}`
      );
    } else if (isPublicOrder) {
      parts.push(
        `${ROAD_ACCESS_STATUS_LABELS[pasoHabilitado]}${servicioPublico.trim() ? ` · Motivo: ${servicioPublico.trim()}` : ''}${Number(personasConcentradas) > 0 ? ` · ~${personasConcentradas} personas` : ''}${viaAfectada.trim() ? ` · ${viaAfectada.trim()}` : ''}`
      );
    } else if (isTraffic) {
      parts.push(
        `${viaAfectada.trim() || sector.trim()}${causaProbable.trim() ? ` · ${causaProbable.trim()}` : ''} · ${vehiculosInvolucrados} veh., ${lesionados} les., ${fallecidos} fall.`
      );
    } else if (isViolent) {
      parts.push(
        `${causaProbable.trim() || 'Hecho violento'} · ${fallecidos} fall., ${lesionados} her.`
      );
    } else {
      if (causaProbable.trim()) parts.push(causaProbable.trim());
      if (bienesAfectados.trim()) parts.push(bienesAfectados.trim());
    }
    if (Number(detenidosCount) > 0) parts.push(`Aprehendidos: ${detenidosCount}`);
    parts.push(`${sector.trim() || municipio}, Mcpio. ${municipio}`);
    return parts.filter(Boolean).join('. ').slice(0, 600);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedLat = Number(lat);
    const parsedLng = Number(lng);
    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
      setError('Coordenadas inválidas.');
      return;
    }
    if (
      parsedLat < TRUJILLO_BOUNDS.minLat ||
      parsedLat > TRUJILLO_BOUNDS.maxLat ||
      parsedLng < TRUJILLO_BOUNDS.minLng ||
      parsedLng > TRUJILLO_BOUNDS.maxLng
    ) {
      setError(
        `Las coordenadas (${parsedLat.toFixed(4)}, ${parsedLng.toFixed(4)}) están fuera del Estado Falcón (Lat ${TRUJILLO_BOUNDS.minLat} a ${TRUJILLO_BOUNDS.maxLat}, Lng ${TRUJILLO_BOUNDS.minLng} a ${TRUJILLO_BOUNDS.maxLng}).`
      );
      return;
    }

    const finalSector = (sector.trim() || viaAfectada.trim()).slice(0, 100);
    if (finalSector.length < 2) {
      setError('Indica el sector o referencia del lugar.');
      return;
    }

    const finalTitulo = (titulo.trim() || autoTitle).slice(0, 120);
    const finalDescripcion = (descripcion.trim() || buildFallbackDescription()).slice(0, 600);
    const finalReportadoPor = (
      reportadoPor.trim() || 'Sala Situacional SSC Falcón'
    ).slice(0, 100);

    const cleanFallecidos = Math.max(0, Math.min(200, Math.floor(Number(fallecidos) || 0)));
    const cleanLesionados = Math.max(0, Math.min(500, Math.floor(Number(lesionados) || 0)));
    const cleanVehiculos = Math.max(
      0,
      Math.min(50, Math.floor(Number(vehiculosInvolucrados) || 0))
    );
    const cleanPersonas = Math.max(
      0,
      Math.min(50000, Math.floor(Number(personasConcentradas) || 0))
    );
    const cleanDetenidos = Math.max(
      0,
      Math.min(500, Math.floor(Number(detenidosCount) || 0))
    );

    const cleanOrganismo = organismo.trim().slice(0, 80);
    if (cleanOrganismo.length < 2) {
      setError('Selecciona el Órgano de Seguridad Ciudadana (OSC) o unidad que reporta/atiende.');
      return;
    }
    const cleanAdiDetalle = cleanOrganismo === 'ADI' ? adiDetalle.trim().slice(0, 100) : '';
    if (cleanOrganismo === 'ADI' && cleanAdiDetalle.length < 3) {
      setError('Especifica cuál ADI corresponde al reporte (ej. ADI 121 Manaure, ADI 122 Paraguaná).');
      return;
    }

    const payload: IncidentFormPayload = {
      titulo: finalTitulo,
      tipo,
      severidad,
      modalidad,
      sector: finalSector,
      municipio: municipio.trim().slice(0, 80),
      ...(parroquia.trim() ? { parroquia: parroquia.trim().slice(0, 80) } : {}),
      cuadrantePaz: cuadrantePaz.trim().slice(0, 40),
      organismo: cleanOrganismo,
      ...(cleanAdiDetalle ? { adiDetalle: cleanAdiDetalle } : {}),
      descripcion: finalDescripcion,
      commissionId: commissionId.trim().slice(0, 128),
      reportadoPor: finalReportadoPor,
      lat: Number(parsedLat.toFixed(6)),
      lng: Number(parsedLng.toFixed(6)),
      estado: isEditing ? estado : 'abierta',
      fotoDataUrl,
      fotoCoordenadas: fotoCoordenadas.slice(0, 140),
    };

    if (isTraffic || isViolent) {
      payload.fallecidos = cleanFallecidos;
      payload.lesionados = cleanLesionados;
      if (causaProbable.trim()) payload.causaProbable = causaProbable.trim().slice(0, 140);
      if (isTraffic && placasInvolucradas.trim()) {
        payload.placasInvolucradas = placasInvolucradas.trim().slice(0, 120);
      }
    }
    if (isTraffic) {
      payload.vehiculosInvolucrados = cleanVehiculos;
      if (viaAfectada.trim()) payload.viaAfectada = viaAfectada.trim().slice(0, 120);
    }
    if (isPublicOrder) {
      if (viaAfectada.trim()) payload.viaAfectada = viaAfectada.trim().slice(0, 120);
      if (servicioPublico.trim()) payload.servicioPublico = servicioPublico.trim().slice(0, 80);
      payload.personasConcentradas = cleanPersonas;
      payload.pasoHabilitado = pasoHabilitado;
    }

    if (isDrugs) {
      const parsedPeso = Number(String(drogaPeso).replace(',', '.'));
      const cleanPeso =
        Number.isFinite(parsedPeso) && parsedPeso > 0
          ? Number(Math.min(1000000, parsedPeso).toFixed(2))
          : 0;
      const cleanDrogaCant = Math.max(
        0,
        Math.min(100000, Math.floor(Number(drogaCantidad) || 0))
      );
      if (drogaTipo.trim()) payload.drogaTipo = drogaTipo.trim().slice(0, 80);
      if (drogaPresentacion.trim()) {
        payload.drogaPresentacion = drogaPresentacion.trim().slice(0, 80);
      }
      if (cleanPeso > 0) {
        payload.drogaPeso = cleanPeso;
        payload.drogaUnidad = drogaUnidad;
      }
      if (cleanDrogaCant > 0) payload.drogaCantidad = cleanDrogaCant;
      if (cleanDetenidos > 0) payload.detenidosCount = cleanDetenidos;
    } else if (isFirearm) {
      const cleanMunicion = armaConMunicion
        ? Math.max(0, Math.min(50000, Math.floor(Number(armaCantidadMunicion) || 0)))
        : 0;
      if (armaTipo.trim()) payload.armaTipo = armaTipo.trim().slice(0, 60);
      if (armaMarca.trim()) payload.armaMarca = armaMarca.trim().slice(0, 60);
      if (armaCalibre.trim()) payload.armaCalibre = armaCalibre.trim().slice(0, 40);
      if (armaSerial.trim()) payload.armaSerial = armaSerial.trim().slice(0, 60);
      payload.armaConMunicion = armaConMunicion;
      payload.armaCantidadMunicion = cleanMunicion;
      if (cleanDetenidos > 0) payload.detenidosCount = cleanDetenidos;
    } else if (isWanted) {
      if (solicitadoNombre.trim()) {
        payload.solicitadoNombre = solicitadoNombre.trim().slice(0, 120);
      }
      if (solicitadoCedula.trim()) {
        payload.solicitadoCedula = solicitadoCedula.trim().slice(0, 24);
      }
      if (solicitadoTribunal.trim()) {
        payload.solicitadoTribunal = solicitadoTribunal.trim().slice(0, 140);
      }
      if (solicitadoCausa.trim()) {
        payload.solicitadoCausa = solicitadoCausa.trim().slice(0, 160);
      }
      if (solicitadoFechaOrden.trim()) {
        payload.solicitadoFechaOrden = solicitadoFechaOrden.trim().slice(0, 40);
      }
      payload.detenidosCount = Math.max(1, cleanDetenidos);
    } else if (isVehicleCrime) {
      if (vehiculoDetalle.trim()) {
        payload.vehiculoDetalle = vehiculoDetalle.trim().slice(0, 140);
      }
      if (placasInvolucradas.trim()) {
        payload.placasInvolucradas = placasInvolucradas.trim().slice(0, 120);
      }
      if (cleanDetenidos > 0) payload.detenidosCount = cleanDetenidos;
    } else if (isSecurity) {
      if (causaProbable.trim()) {
        payload.causaProbable = causaProbable.trim().slice(0, 140);
      }
      if (isGoodsCrime && bienesAfectados.trim()) {
        payload.bienesAfectados = bienesAfectados.trim().slice(0, 180);
      }
      if (isInjurySecurityCrime && cleanLesionados > 0) {
        payload.lesionados = cleanLesionados;
      }
      if (cleanDetenidos > 0) payload.detenidosCount = cleanDetenidos;
    } else if (isEnvironmental) {
      if (bienesAfectados.trim()) {
        payload.bienesAfectados = bienesAfectados.trim().slice(0, 180);
      }
      if (cleanDetenidos > 0) payload.detenidosCount = cleanDetenidos;
    }

    setSaving(true);
    try {
      await onSave(payload, existingIncident);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEditing
            ? 'No se pudo actualizar la novedad.'
            : 'No se pudo registrar la novedad.'
      );
    } finally {
      setSaving(false);
    }
  };

  const numericLat = Number.isFinite(Number(lat)) ? Number(lat) : 11.4045;
  const numericLng = Number.isFinite(Number(lng)) ? Number(lng) : -69.6734;
  const categoryTypes = TYPES_BY_CATEGORY[category];
  const requiresManualDescription =
    !isDrugs && !isFirearm && !isWanted && !isVehicleCrime && !isPublicOrder && !isTraffic && !isViolent;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[#111822] border border-slate-700 rounded-lg max-w-2xl w-full shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Compact Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {isEditing ? (
              <Edit3 className="w-5 h-5 text-amber-400 shrink-0" />
            ) : isPublicOrder ? (
              <Megaphone className="w-5 h-5 text-red-400 shrink-0" />
            ) : isTraffic ? (
              <Car className="w-5 h-5 text-sky-400 shrink-0" />
            ) : isViolent ? (
              <Skull className="w-5 h-5 text-red-400 shrink-0" />
            ) : isEnvironmental ? (
              <Leaf className="w-5 h-5 text-lime-400 shrink-0" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold text-white truncate">
                  {isEditing ? 'Modificar Novedad' : 'Registrar Novedad'}
                </h2>
                {isEditing && (
                  <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-500/50 text-amber-200">
                    Corrección
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                {municipio}
                {cuadrantePaz ? ` · ${cuadrantePaz}` : ''}
                {` · ${OPERATION_MODE_LABELS[modalidad]}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 cursor-pointer shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
          {error && (
            <div className="p-2.5 rounded bg-red-950/70 border border-red-500/40 text-xs text-red-200">
              {error}
            </div>
          )}

          {osintSourceMeta && !isEditing && (
            <div className="p-2.5 rounded-lg bg-cyan-950/55 border border-cyan-500/45 text-xs text-cyan-100 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-cyan-200">
                  Escalado desde Monitoreo OSINT ({osintSourceMeta.codigo})
                </p>
                <p className="text-[11px] text-cyan-100/85 mt-0.5">
                  Medio origen: <span className="font-semibold">{osintSourceMeta.medioFuente}</span> · Selecciona el organismo OSC y confirma los datos para despachar verificación oficial en sitio.
                </p>
              </div>
            </div>
          )}

          {/* 1. Category Selector (5 concise tabs; Protesta / Cierre in RED) */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {(
              [
                {
                  id: 'seguridad',
                  label: 'Seguridad Ciudadana',
                  Icon: ShieldAlert,
                  activeClass: 'bg-amber-950/75 border-amber-400 text-amber-100',
                },
                {
                  id: 'orden_publico',
                  label: 'Protesta / Cierre',
                  Icon: Megaphone,
                  activeClass: 'bg-red-950/85 border-red-400 text-red-100',
                },
                {
                  id: 'vial',
                  label: 'Seguridad Vial',
                  Icon: Car,
                  activeClass: 'bg-sky-900/60 border-sky-400 text-sky-100',
                },
                {
                  id: 'violento',
                  label: 'Homicidio',
                  Icon: Skull,
                  activeClass: 'bg-rose-950/80 border-rose-400 text-rose-100',
                },
                {
                  id: 'ambiental',
                  label: 'Ambiental',
                  Icon: Leaf,
                  activeClass: 'bg-emerald-950/70 border-lime-400 text-lime-100',
                },
              ] as const
            ).map(({ id, label, Icon, activeClass }) => (
              <button
                key={id}
                type="button"
                onClick={() => handleCategoryQuickSwitch(id)}
                className={`flex items-center justify-center gap-1 px-2 py-2 rounded-md border text-[11px] leading-tight font-semibold transition-colors cursor-pointer text-center ${
                  category === id
                    ? activeClass
                    : 'bg-[#0B1117] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* 2. Filtered Crime Type + Severity (+ Status when Editing) */}
          <div className={`grid grid-cols-1 ${isEditing ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-2.5`}>
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">
                Tipificación del Delito / Evento *
              </label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value as IncidentType)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              >
                {categoryTypes.map((key) => (
                  <option key={key} value={key}>
                    {getShortTypeLabel(key)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Severidad</label>
              <select
                value={severidad}
                onChange={(e) => setSeveridad(e.target.value as IncidentSeverity)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              >
                {(Object.keys(INCIDENT_SEVERITY_LABELS) as IncidentSeverity[]).map((key) => (
                  <option key={key} value={key}>
                    {INCIDENT_SEVERITY_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
            {isEditing && (
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Estado</label>
                <select
                  value={estado}
                  onChange={(e) => setEstado(e.target.value as IncidentStatus)}
                  className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  {(Object.keys(INCIDENT_STATUS_LABELS) as IncidentStatus[]).map((key) => (
                    <option key={key} value={key}>
                      {INCIDENT_STATUS_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* 2b. Mandatory Grouped OSC / ZODI / ADI Agency Selector */}
          <div className="bg-[#0D141F] border border-sky-500/35 rounded-md p-2.5">
            <OscAgencySelect
              label="Organismo / OSC / Unidad que Reporta o Atiende *"
              value={organismo}
              adiDetalle={adiDetalle}
              customAgencies={customOscAgencies}
              compact
              onChange={(nextOrg, nextAdi) => {
                setOrganismo(nextOrg);
                setAdiDetalle(nextAdi);
              }}
              onRegisterCustomAgency={onRegisterCustomOsc}
            />
          </div>

          {/* 3. Adaptive Crime-Specific Panel (Strictly non-repeating fields) */}

          {/* 3a. Drugs Seizure */}
          {isDrugs && (
            <div className="bg-emerald-950/35 border border-emerald-500/45 rounded-md p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-200">
                <Pill className="w-3.5 h-3.5 text-emerald-400" />
                Datos de la Droga Incautada
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-emerald-200/85 mb-1">
                    Tipo de Droga *
                  </label>
                  <input
                    list="drug-types-list"
                    type="text"
                    required
                    maxLength={80}
                    placeholder="Marihuana, Cocaína, Crack..."
                    value={drogaTipo}
                    onChange={(e) => setDrogaTipo(e.target.value)}
                    className="w-full bg-[#0B1117] border border-emerald-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                  <datalist id="drug-types-list">
                    {DRUG_TYPE_PRESETS.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[11px] text-emerald-200/85 mb-1">
                    Presentación *
                  </label>
                  <input
                    list="drug-presentations-list"
                    type="text"
                    required
                    maxLength={80}
                    placeholder="Envoltorios, Panelas, Pitillos..."
                    value={drogaPresentacion}
                    onChange={(e) => setDrogaPresentacion(e.target.value)}
                    className="w-full bg-[#0B1117] border border-emerald-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                  <datalist id="drug-presentations-list">
                    {DRUG_PRESENTATION_PRESETS.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-emerald-200/85 mb-1">Peso *</label>
                  <div className="flex">
                    <input
                      type="number"
                      required
                      min={0.01}
                      max={1000000}
                      step="0.01"
                      placeholder="245.5"
                      value={drogaPeso}
                      onChange={(e) => setDrogaPeso(e.target.value)}
                      className="w-full min-w-0 bg-[#0B1117] border border-emerald-700/60 rounded-l-md px-2 py-1.5 text-xs font-mono-tabular text-white focus:outline-none focus:border-emerald-400"
                    />
                    <select
                      aria-label="Unidad de peso"
                      value={drogaUnidad}
                      onChange={(e) => setDrogaUnidad(e.target.value as DrugWeightUnit)}
                      className="bg-[#14202E] border border-l-0 border-emerald-700/60 rounded-r-md px-1.5 py-1.5 text-xs font-semibold text-emerald-200"
                    >
                      <option value="g">g</option>
                      <option value="kg">kg</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-emerald-200/85 mb-1">
                    Unidades
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    placeholder="14"
                    value={drogaCantidad}
                    onChange={(e) => setDrogaCantidad(e.target.value)}
                    className="w-full bg-[#0B1117] border border-emerald-700/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/90 mb-1">Aprehendidos</label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={detenidosCount}
                    onChange={(e) => setDetenidosCount(e.target.value)}
                    className="w-full bg-[#0B1117] border border-amber-600/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-amber-200"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 3b. Firearm Seizure / Unlawful Carry */}
          {isFirearm && (
            <div className="bg-orange-950/35 border border-orange-500/45 rounded-md p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-orange-200">
                <Target className="w-3.5 h-3.5 text-orange-400" />
                Datos del Arma de Fuego
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-orange-200/85 mb-1">Tipo *</label>
                  <input
                    list="firearm-types-list"
                    type="text"
                    required
                    maxLength={60}
                    placeholder="Pistola, Revólver..."
                    value={armaTipo}
                    onChange={(e) => setArmaTipo(e.target.value)}
                    className="w-full bg-[#0B1117] border border-orange-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-orange-400"
                  />
                  <datalist id="firearm-types-list">
                    {FIREARM_TYPE_PRESETS.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[11px] text-orange-200/85 mb-1">Marca *</label>
                  <input
                    list="firearm-brands-list"
                    type="text"
                    required
                    maxLength={60}
                    placeholder="Glock, Beretta..."
                    value={armaMarca}
                    onChange={(e) => setArmaMarca(e.target.value)}
                    className="w-full bg-[#0B1117] border border-orange-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-orange-400"
                  />
                  <datalist id="firearm-brands-list">
                    {FIREARM_BRAND_PRESETS.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[11px] text-orange-200/85 mb-1">Calibre *</label>
                  <input
                    list="firearm-calibers-list"
                    type="text"
                    required
                    maxLength={40}
                    placeholder="9mm, .38..."
                    value={armaCalibre}
                    onChange={(e) => setArmaCalibre(e.target.value)}
                    className="w-full bg-[#0B1117] border border-orange-700/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-white focus:outline-none focus:border-orange-400"
                  />
                  <datalist id="firearm-calibers-list">
                    {FIREARM_CALIBER_PRESETS.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
                <div>
                  <label className="block text-[11px] text-orange-200/85 mb-1">Munición</label>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => setArmaConMunicion(true)}
                      className={`py-1.5 px-1.5 rounded text-[11px] font-semibold border cursor-pointer ${
                        armaConMunicion
                          ? 'bg-orange-600/80 border-orange-400 text-white'
                          : 'bg-[#0B1117] border-slate-700 text-slate-400'
                      }`}
                    >
                      Con
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setArmaConMunicion(false);
                        setArmaCantidadMunicion('0');
                      }}
                      className={`py-1.5 px-1.5 rounded text-[11px] font-semibold border cursor-pointer ${
                        !armaConMunicion
                          ? 'bg-slate-700 border-slate-400 text-white'
                          : 'bg-[#0B1117] border-slate-700 text-slate-400'
                      }`}
                    >
                      Sin
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-orange-200/85 mb-1">
                    Cartuchos {armaConMunicion ? '*' : ''}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    required={armaConMunicion}
                    disabled={!armaConMunicion}
                    placeholder={armaConMunicion ? 'Ej. 12' : '0'}
                    value={armaConMunicion ? armaCantidadMunicion : '0'}
                    onChange={(e) => setArmaCantidadMunicion(e.target.value)}
                    className="w-full bg-[#0B1117] border border-orange-700/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-white disabled:opacity-45"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-orange-200/85 mb-1">
                    Serial (opc.)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="ABC1234"
                    value={armaSerial}
                    onChange={(e) => setArmaSerial(e.target.value)}
                    className="w-full bg-[#0B1117] border border-orange-700/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/90 mb-1">Aprehendidos</label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={detenidosCount}
                    onChange={(e) => setDetenidosCount(e.target.value)}
                    className="w-full bg-[#0B1117] border border-amber-600/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-amber-200"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 3c. Wanted Person (SIIPOL / Court Order) */}
          {isWanted && (
            <div className="bg-indigo-950/40 border border-indigo-500/45 rounded-md p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-200">
                <FileSearch className="w-3.5 h-3.5 text-indigo-400" />
                Datos del Solicitado (SIIPOL / Tribunal)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-indigo-200/85 mb-1">
                    Nombre y Apellido *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    placeholder="Ej. Juan Carlos Pérez"
                    value={solicitadoNombre}
                    onChange={(e) => setSolicitadoNombre(e.target.value)}
                    className="w-full bg-[#0B1117] border border-indigo-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-indigo-200/85 mb-1">Cédula *</label>
                  <input
                    type="text"
                    required
                    maxLength={24}
                    placeholder="V-20.456.789"
                    value={solicitadoCedula}
                    onChange={(e) => setSolicitadoCedula(e.target.value)}
                    className="w-full bg-[#0B1117] border border-indigo-700/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-white focus:outline-none focus:border-indigo-400"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-indigo-200/85 mb-1">
                    Tribunal Solicitante *
                  </label>
                  <input
                    list="venezuela-courts-list"
                    type="text"
                    required
                    maxLength={140}
                    placeholder="Tribunal 1ro de Control — Coro / Punto Fijo"
                    value={solicitadoTribunal}
                    onChange={(e) => setSolicitadoTribunal(e.target.value)}
                    className="w-full bg-[#0B1117] border border-indigo-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-400"
                  />
                  <datalist id="venezuela-courts-list">
                    {VENEZUELA_COURT_PRESETS.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[11px] text-indigo-200/85 mb-1">
                    Causa / Expediente y Delito *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    placeholder="TP01-P-2024-001842 · Robo Agravado"
                    value={solicitadoCausa}
                    onChange={(e) => setSolicitadoCausa(e.target.value)}
                    className="w-full bg-[#0B1117] border border-indigo-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-400"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-[11px] text-indigo-200/85 mb-1">
                    Oficio / Fecha SIIPOL (opc.)
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    placeholder="Oficio 412 · 15/06/2025"
                    value={solicitadoFechaOrden}
                    onChange={(e) => setSolicitadoFechaOrden(e.target.value)}
                    className="w-full bg-[#0B1117] border border-indigo-700/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/90 mb-1">Aprehendidos</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={detenidosCount === '0' ? '1' : detenidosCount}
                    onChange={(e) => setDetenidosCount(e.target.value)}
                    className="w-full bg-[#0B1117] border border-amber-600/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-amber-200"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 3d. Vehicle / Motorcycle Crime */}
          {isVehicleCrime && (
            <div className="bg-amber-950/35 border border-amber-500/45 rounded-md p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                <Car className="w-3.5 h-3.5 text-amber-400" />
                Datos del Vehículo / Motocicleta
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-amber-200/85 mb-1">
                    Marca, Modelo y Color *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    placeholder="Moto Bera SBR 150 Azul"
                    value={vehiculoDetalle}
                    onChange={(e) => setVehiculoDetalle(e.target.value)}
                    className="w-full bg-[#0B1117] border border-amber-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/85 mb-1">
                    Placa / Seriales
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    placeholder="Placa AD904M"
                    value={placasInvolucradas}
                    onChange={(e) => setPlacasInvolucradas(e.target.value)}
                    className="w-full bg-[#0B1117] border border-amber-700/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/90 mb-1">Aprehendidos</label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={detenidosCount}
                    onChange={(e) => setDetenidosCount(e.target.value)}
                    className="w-full bg-[#0B1117] border border-amber-600/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-amber-200"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 3e. Other Citizen Security Crimes */}
          {isSecurity && !isDrugs && !isFirearm && !isWanted && !isVehicleCrime && (
            <div className="bg-amber-950/30 border border-amber-500/40 rounded-md p-3 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className={isInjurySecurityCrime ? 'sm:col-span-1' : 'sm:col-span-2'}>
                  <label className="block text-[11px] text-amber-200/85 mb-1">
                    Modalidad / Modus Operandi
                  </label>
                  <input
                    list="security-modus-list"
                    type="text"
                    maxLength={140}
                    placeholder="Ej. A mano armada, escalamiento..."
                    value={causaProbable}
                    onChange={(e) => setCausaProbable(e.target.value)}
                    className="w-full bg-[#0B1117] border border-amber-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <datalist id="security-modus-list">
                    {(SECURITY_MODUS_PRESETS[tipo] ?? []).map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>
                {isInjurySecurityCrime && (
                  <div>
                    <label className="block text-[11px] text-red-300 mb-1">Lesionados</label>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      value={lesionados}
                      onChange={(e) => setLesionados(e.target.value)}
                      className="w-full bg-[#0B1117] border border-red-600/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-red-200"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-[11px] text-amber-200/90 mb-1">Aprehendidos</label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={detenidosCount}
                    onChange={(e) => setDetenidosCount(e.target.value)}
                    className="w-full bg-[#0B1117] border border-amber-600/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-amber-200"
                  />
                </div>
              </div>
              {isGoodsCrime && (
                <div>
                  <label className="block text-[11px] text-amber-200/85 mb-1">
                    {getGoodsFieldMeta(tipo).label}
                  </label>
                  <input
                    type="text"
                    maxLength={180}
                    placeholder={getGoodsFieldMeta(tipo).placeholder}
                    value={bienesAfectados}
                    onChange={(e) => setBienesAfectados(e.target.value)}
                    className="w-full bg-[#0B1117] border border-amber-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              )}
            </div>
          )}

          {/* 3f. Public Order / Protests / Road Closures (RED theme, no duplicate motivo) */}
          {isPublicOrder && (
            <div className="bg-red-950/35 border border-red-500/45 rounded-md p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-red-200">
                <Megaphone className="w-3.5 h-3.5 text-red-400" />
                Orden Público / Cierre de Vía
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-red-200/85 mb-1">Paso Vehicular</label>
                  <select
                    value={pasoHabilitado}
                    onChange={(e) => setPasoHabilitado(e.target.value as RoadAccessStatus)}
                    className="w-full bg-[#0B1117] border border-red-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-red-400"
                  >
                    {(Object.keys(ROAD_ACCESS_STATUS_LABELS) as RoadAccessStatus[]).map((k) => (
                      <option key={k} value={k}>
                        {ROAD_ACCESS_STATUS_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-red-200/85 mb-1">
                    Servicio / Motivo
                  </label>
                  <input
                    list="public-services-list"
                    type="text"
                    maxLength={80}
                    placeholder="Agua, Electricidad, Gas..."
                    value={servicioPublico}
                    onChange={(e) => setServicioPublico(e.target.value)}
                    className="w-full bg-[#0B1117] border border-red-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-red-400"
                  />
                  <datalist id="public-services-list">
                    {PUBLIC_SERVICE_PRESETS.map((srv) => (
                      <option key={srv} value={srv} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/90 mb-1">
                    Personas Aprox.
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    value={personasConcentradas}
                    onChange={(e) => setPersonasConcentradas(e.target.value)}
                    className="w-full bg-[#0B1117] border border-red-700/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-red-200/85 mb-1">
                  Arteria / Vía Afectada
                </label>
                <input
                  list="public-order-roads-list"
                  type="text"
                  maxLength={120}
                  placeholder="Ej. Troncal 004 sentido Coro - Punto Fijo"
                  value={viaAfectada}
                  onChange={(e) => setViaAfectada(e.target.value)}
                  className="w-full bg-[#0B1117] border border-red-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-red-400"
                />
                <datalist id="public-order-roads-list">
                  {TRUJILLO_MAIN_ROADS.map((road) => (
                    <option key={road} value={road} />
                  ))}
                </datalist>
              </div>
              {!isEditing && (
                <p className="text-[11px] text-sky-200/90 bg-sky-950/40 border border-sky-500/30 rounded px-2.5 py-1.5">
                  Al guardar se abrirá el formato oficial <strong>*EN PROCESO*</strong> listo para Telegram.
                </p>
              )}
            </div>
          )}

          {/* 3g. Road Safety / Traffic Accidents */}
          {isTraffic && (
            <div className="bg-sky-950/35 border border-sky-500/40 rounded-md p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-sky-200">
                <Car className="w-3.5 h-3.5 text-sky-400" />
                Datos del Siniestro Vial
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-sky-200/80 mb-1">
                    Arteria / Troncal Afectada
                  </label>
                  <input
                    list="trujillo-roads-list"
                    type="text"
                    maxLength={120}
                    placeholder="Ej. Troncal 003 — Coro / Punto Fijo"
                    value={viaAfectada}
                    onChange={(e) => setViaAfectada(e.target.value)}
                    className="w-full bg-[#0B1117] border border-sky-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400"
                  />
                  <datalist id="trujillo-roads-list">
                    {TRUJILLO_MAIN_ROADS.map((road) => (
                      <option key={road} value={road} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[11px] text-sky-200/80 mb-1">Causa Probable</label>
                  <input
                    list="traffic-causes-list"
                    type="text"
                    maxLength={140}
                    placeholder="Exceso de velocidad, falla de frenos..."
                    value={causaProbable}
                    onChange={(e) => setCausaProbable(e.target.value)}
                    className="w-full bg-[#0B1117] border border-sky-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400"
                  />
                  <datalist id="traffic-causes-list">
                    {TRAFFIC_CAUSE_PRESETS.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                <div>
                  <label className="block text-[11px] text-sky-200/80 mb-1">Vehículos</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={vehiculosInvolucrados}
                    onChange={(e) => setVehiculosInvolucrados(e.target.value)}
                    className="w-full bg-[#0B1117] border border-sky-700/60 rounded-md px-2 py-1.5 text-xs font-mono-tabular text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/90 mb-1">Lesionados</label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={lesionados}
                    onChange={(e) => setLesionados(e.target.value)}
                    className="w-full bg-[#0B1117] border border-amber-600/60 rounded-md px-2 py-1.5 text-xs font-mono-tabular text-amber-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-red-300 mb-1">Fallecidos</label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={fallecidos}
                    onChange={(e) => setFallecidos(e.target.value)}
                    className="w-full bg-[#0B1117] border border-red-600/60 rounded-md px-2 py-1.5 text-xs font-mono-tabular text-red-200"
                  />
                </div>
                <div className="col-span-3 sm:col-span-2">
                  <label className="block text-[11px] text-sky-200/80 mb-1">Placas (opc.)</label>
                  <input
                    type="text"
                    maxLength={120}
                    placeholder="Ej. A21BC4K / Moto AD904M"
                    value={placasInvolucradas}
                    onChange={(e) => setPlacasInvolucradas(e.target.value)}
                    className="w-full bg-[#0B1117] border border-sky-700/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 3h. Homicide / Violent Crime */}
          {isViolent && (
            <div className="bg-rose-950/35 border border-rose-500/45 rounded-md p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-200">
                <Skull className="w-3.5 h-3.5 text-rose-400" />
                Hecho Violento (Enlace CICPC / Fiscalía)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-[11px] text-red-300 mb-1">Fallecidos</label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={fallecidos}
                    onChange={(e) => setFallecidos(e.target.value)}
                    className="w-full bg-[#0B1117] border border-red-600/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-red-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/90 mb-1">Heridos</label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={lesionados}
                    onChange={(e) => setLesionados(e.target.value)}
                    className="w-full bg-[#0B1117] border border-amber-600/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-amber-200"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] text-rose-200/80 mb-1">
                    Medio / Móvil Presunto
                  </label>
                  <input
                    list="violent-causes-list"
                    type="text"
                    maxLength={140}
                    placeholder="Arma de fuego, riña, resistencia al robo..."
                    value={causaProbable}
                    onChange={(e) => setCausaProbable(e.target.value)}
                    className="w-full bg-[#0B1117] border border-rose-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-rose-400"
                  />
                  <datalist id="violent-causes-list">
                    {VIOLENT_CAUSE_PRESETS.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>
            </div>
          )}

          {/* 3i. Environmental */}
          {isEnvironmental && (
            <div className="bg-emerald-950/30 border border-lime-500/40 rounded-md p-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-lime-200/85 mb-1">
                    Recurso / Área Afectada o Material Retenido
                  </label>
                  <input
                    type="text"
                    maxLength={180}
                    placeholder="Ej. 30 trozas de madera, 2 ha quemadas, maquinaria..."
                    value={bienesAfectados}
                    onChange={(e) => setBienesAfectados(e.target.value)}
                    className="w-full bg-[#0B1117] border border-emerald-700/60 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-lime-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/90 mb-1">Aprehendidos</label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={detenidosCount}
                    onChange={(e) => setDetenidosCount(e.target.value)}
                    className="w-full bg-[#0B1117] border border-amber-600/60 rounded-md px-2.5 py-1.5 text-xs font-mono-tabular text-amber-200"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 4. Single Unified Location Block (No split parroquia / duplicate coords) */}
          <div className="space-y-2.5">
            <div className={`grid grid-cols-1 ${isPublicOrder ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-2.5`}>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Municipio *</label>
                <select
                  value={municipio}
                  onChange={(e) => setMunicipio(e.target.value)}
                  className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  {TRUJILLO_MUNICIPALITIES.map((mun) => (
                    <option key={mun} value={mun}>
                      {mun}
                    </option>
                  ))}
                </select>
              </div>
              {isPublicOrder && (
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Parroquia</label>
                  <input
                    list="public-order-parroquias-list"
                    type="text"
                    maxLength={80}
                    placeholder="Ej. San Gabriel, Carirubana..."
                    value={parroquia}
                    onChange={(e) => setParroquia(e.target.value)}
                    className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                  <datalist id="public-order-parroquias-list">
                    {(TRUJILLO_PARROQUIAS_BY_MUNICIPIO[municipio] ?? []).map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>
              )}
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Sector / Referencia *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="Ej. Sector Los Médanos / Km 14"
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                  className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1">
                  <Shield className="w-3 h-3 text-teal-400" />
                  Cuadrante de Paz
                </label>
                <select
                  value={cuadrantePaz}
                  onChange={(e) => handleCuadranteChange(e.target.value)}
                  className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-2 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                >
                  <option value="">Sin asignar</option>
                  {cuadrantes.map((q) => (
                    <option key={q.codigo} value={q.codigo}>
                      {q.codigo} · {q.municipio} ({CUADRANTE_TYPE_LABELS[q.tipo]})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Compact Coords + Reporter Summary Bar (expandable on demand) */}
            <div className="bg-[#0B1117] border border-slate-800 rounded-md px-3 py-2 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-300 min-w-0">
                  <span className="font-mono-tabular text-slate-200">
                    {formatCoords(numericLat, numericLng)}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="truncate text-slate-400">Rep: {reportadoPor}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={locatingGps}
                    onClick={handleUseMyGps}
                    className="inline-flex items-center gap-1 font-semibold text-amber-300 hover:text-amber-200 cursor-pointer disabled:opacity-50"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    {locatingGps ? 'GPS...' : 'Mi GPS'}
                  </button>
                  {existingIncident && onStartRelocateOnMap && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onStartRelocateOnMap(existingIncident);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-indigo-300 hover:text-indigo-200 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Reubicar en mapa
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowAdvancedMeta((v) => !v)}
                    className="inline-flex items-center gap-1 font-semibold text-slate-300 hover:text-white cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>{showAdvancedMeta ? 'Ocultar' : 'Ajustar'}</span>
                    {showAdvancedMeta ? (
                      <ChevronUp className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                  </button>
                </div>
              </div>

              {showAdvancedMeta && (
                <div className="pt-2 border-t border-slate-800 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <GeoCoordInput
                      axis="lat"
                      label="Latitud Geográfica"
                      value={numericLat}
                      onChange={(next) => setLat(next.toFixed(6))}
                      compact
                      bgClass="bg-[#111822]"
                    />
                    <GeoCoordInput
                      axis="lng"
                      label="Longitud Geográfica"
                      value={numericLng}
                      onChange={(next) => setLng(next.toFixed(6))}
                      compact
                      bgClass="bg-[#111822]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">Ámbito</label>
                      <select
                        value={modalidad}
                        onChange={(e) => setModalidad(e.target.value as OperationMode)}
                        className="w-full bg-[#111822] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="terrestre">Terrestre</option>
                        <option value="lacustre">Marítimo / Costero</option>
                        <option value="aereo_dron">Vuelo No Tripulado (Dron)</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">
                        Comisión Asociada (Opcional)
                      </label>
                      <select
                        value={commissionId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setCommissionId(id);
                          const found = commissions.find((c) => c.id === id);
                          if (found) setReportadoPor(`${found.jefeGrado} ${found.jefeNombre}`);
                        }}
                        className="w-full bg-[#111822] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="">Ninguna / Denuncia Directa / VEN-911</option>
                        {commissions.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.codigo} — {c.jefeGrado} {c.jefeNombre}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">
                        Reportado Por
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={100}
                        value={reportadoPor}
                        onChange={(e) => setReportadoPor(e.target.value)}
                        className="w-full bg-[#111822] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 5. Concise Title (auto-generated if blank) + Brief Narrative */}
          <div className="space-y-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Título del Registro{' '}
                {!isEditing && (
                  <span className="text-slate-500">(opcional — se autogenera si lo dejas vacío)</span>
                )}
              </label>
              <input
                type="text"
                maxLength={120}
                placeholder={autoTitle}
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Relato Breve / Observaciones{' '}
                {!requiresManualDescription && (
                  <span className="text-slate-500">(opcional si ya completaste la ficha)</span>
                )}
              </label>
              <textarea
                rows={2}
                required={requiresManualDescription}
                minLength={requiresManualDescription ? 3 : undefined}
                maxLength={600}
                placeholder={
                  isTraffic
                    ? 'Dinámica del siniestro, traslados o desvío de tránsito...'
                    : isViolent
                      ? 'Resguardo de la escena, enlace CICPC/Fiscalía o datos relevantes...'
                      : isPublicOrder
                        ? 'Situación en el lugar, mediación o novedades del cierre...'
                        : 'Detalles adicionales no incluidos en la ficha (sujetos, evidencias, procedimiento)...'
                }
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                className="w-full bg-[#0B1117] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* 6. Geotagged Site Photo Picker */}
          <GeoPhotoPicker
            lat={numericLat}
            lng={numericLng}
            sector={sector || municipio}
            label={getShortTypeLabel(tipo)}
            fotoDataUrl={fotoDataUrl}
            fotoCoordenadas={fotoCoordenadas}
            onChange={({ fotoDataUrl: url, fotoCoordenadas: coordsLabel }) => {
              setFotoDataUrl(url);
              setFotoCoordenadas(coordsLabel);
            }}
          />

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-300 bg-[#192332] hover:bg-[#233145] rounded-md cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`min-h-[38px] px-5 py-2 text-xs font-semibold text-white disabled:opacity-50 rounded-md cursor-pointer ${
                isEditing
                  ? 'bg-amber-600 hover:bg-amber-500'
                  : isPublicOrder
                    ? 'bg-red-700 hover:bg-red-600'
                    : isTraffic
                      ? 'bg-sky-600 hover:bg-sky-500'
                      : isViolent
                        ? 'bg-rose-700 hover:bg-rose-600'
                        : isEnvironmental
                          ? 'bg-emerald-600 hover:bg-emerald-500'
                          : 'bg-amber-600 hover:bg-amber-500'
              }`}
            >
              {saving
                ? isEditing
                  ? 'Guardando...'
                  : 'Registrando...'
                : isEditing
                  ? 'Guardar Cambios'
                  : isPublicOrder
                    ? 'Guardar y Reportar Telegram'
                    : 'Guardar Novedad'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
