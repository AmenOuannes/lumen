import type { LumenEvent } from './types';

export interface EventRepository {
  saveMany(events: LumenEvent[]): Promise<void>;
}
