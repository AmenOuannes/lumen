import type { EventRepository } from './repository';
import type { LumenEvent, ValidationError } from './types';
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
}
