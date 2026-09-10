import type { EventRepository } from './repository';
import type { LumenEvent, MetricsSummary } from './types';
import { ValidationErrorException } from './types';
import { validateEvents } from './validator';

export class EventService {
  constructor(private repository: EventRepository) {}

  async ingest(body: unknown): Promise<number> {
    const { events, errors } = validateEvents(body);

    if (errors.length > 0) {
      throw new ValidationErrorException(errors);
    }

    await this.repository.saveMany(events);

    return events.length;
  }

  async findRecent(limit: number): Promise<LumenEvent[]> {
    return this.repository.findRecent(limit);
  }

  async summarize(): Promise<MetricsSummary> {
    return this.repository.summarize();
  }
}
