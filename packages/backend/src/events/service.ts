import type { EventRepository } from './repository.js';
import type {
  EventFilters,
  EventPage,
  EventPagination,
  LumenEvent,
  MetricsSummary,
} from './types.js';
import { ValidationErrorException } from './types.js';
import { validateEvents } from './validator.js';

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
    const page = await this.repository.findMany({}, { limit, offset: 0 });
    return page.events;
  }

  async findMany(
    filters: EventFilters,
    pagination: EventPagination,
  ): Promise<EventPage> {
    return this.repository.findMany(filters, pagination);
  }

  async summarize(
    filters: EventFilters = {},
    groupBy?: 'model',
  ): Promise<MetricsSummary> {
    return this.repository.summarize(filters, groupBy);
  }
}
