import type { Clock } from '../../../shared/kernel/clock.js';
import type { PersonalData, PersonalDataSource } from './ports/personal-data-source.js';

export interface DataExport {
  format: 'wishlist2friends-export';
  version: 1;
  generatedAt: Date;
  data: PersonalData;
}

export class ExportMyData {
  constructor(
    private readonly source: PersonalDataSource,
    private readonly clock: Clock,
  ) {}

  async execute(userId: string): Promise<DataExport | null> {
    const data = await this.source.collect(userId);
    return data
      ? { format: 'wishlist2friends-export', version: 1, generatedAt: this.clock.now(), data }
      : null;
  }
}
