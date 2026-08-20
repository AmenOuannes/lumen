import type { EventRepository } from './repository';
import type { LumenEvent } from './types';

export class InMemoryEventRepository implements EventRepository {
  private events: LumenEvent[] = [];

  async saveMany(events: LumenEvent[]): Promise<void> {
    this.events.push(...events);
  }

  getEvents(): LumenEvent[] {
    return this.events;
  }

  clear(): void {
    this.events = [];
  }
}
