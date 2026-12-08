import type { Incident, IssueCategory, Locality, MicroZone } from '@/domain/entities';

export interface JabalpurMapProps {
  localities: Locality[];
  microZones: MicroZone[];
  incidents: Incident[];
  selectedLocalityId?: string;
  onSelectLocality?: (localityId: string) => void;
  heightClassName?: string;
  compact?: boolean;
  assignedZoneIds?: string[];
  defaultCategoryFilter?: IssueCategory | 'all';
}
