import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { selectSimulationResult, useAppStore } from '../../app/store';
import { JabalpurMap } from './JabalpurMap';

export function AdminMapPage() {
  const [params] = useSearchParams();
  const selectId = params.get('select');
  const data = useAppStore((s) => s.data);
  const scenario = useAppStore((s) => s.scenario);
  const referenceNowIso = useAppStore((s) => s.referenceNowIso);

  const hasActiveSim =
    scenario.failedPlantIds.length > 0 ||
    scenario.failedTankIds.length > 0 ||
    scenario.cutEdgeIds.length > 0 ||
    Object.keys(scenario.plantCapacityFactors ?? {}).length > 0;

  const sim = useMemo(() => {
    if (!data || !hasActiveSim) return null;
    return selectSimulationResult({ data, scenario, referenceNowIso });
  }, [data, hasActiveSim, scenario, referenceNowIso]);

  return (
    <JabalpurMap
      mode="admin"
      initialSelectedId={selectId}
      simulatedCascade={sim?.cascade ?? null}
      simulatedNodeStatuses={sim?.simulatedNodeStatuses}
    />
  );
}
