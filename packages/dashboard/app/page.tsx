import { Header } from '@/components/Header';
import { SummaryCards } from '@/components/SummaryCards';
import { EventsTable } from '@/components/EventsTable';

export default function HomePage() {
  return (
    <div
      style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}
    >
      <Header />
      <main
        style={{
          flex: 1,
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
          maxWidth: 1200,
          width: '100%',
          margin: '0 auto',
        }}
      >
        <section>
          <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>
            Overview
          </h2>
          <SummaryCards />
        </section>
        <section>
          <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>
            Recent Events
          </h2>
          <EventsTable />
        </section>
      </main>
    </div>
  );
}
