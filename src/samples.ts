export type SampleRequest = { name: string; level: string; request: string }

export const samples: SampleRequest[] = [
  {
    name: 'A fresh start',
    level: 'Very vague',
    request: 'Hey! I need a website for my new thing. Something modern that feels right. Can you help?',
  },
  {
    name: 'The neighborhood café',
    level: 'A little context',
    request: 'We run a small café in Portland and want a simple site so more people nearby can find us. We have a logo and some photos. No firm launch date yet.',
  },
  {
    name: 'Studio North',
    level: 'Getting specific',
    request: 'Studio North needs a portfolio site to attract independent restaurant owners. Please include a home page, work gallery, about page, and contact form. We can provide project photos and copy. Hoping to launch by September 12. We have around $4,000 set aside.',
  },
  {
    name: 'Fieldwork journal',
    level: 'Mostly mapped out',
    request: 'Build a responsive editorial site for Fieldwork, our outdoor research journal. The audience is curious hikers and naturalists. We need a landing page, article index, and article detail pages with photo galleries, tags, and newsletter signup. Our editor will supply copy and images. Target launch is October 3. Budget is $8,500–$10,000. Please include two rounds of revisions. Success means readers can discover and read new field notes easily.',
  },
  {
    name: 'Harbor House',
    level: 'Detailed',
    request: 'Harbor House is a community arts nonprofit in Baltimore. We need a warm, accessible website for local families, artists, and donors, with the goal of increasing workshop signups and donations. Pages: Home, Programs, Events, About, and Get Involved. Features: event calendar, workshop registration links, donation links to our existing provider, and a staff-managed news section. Our team will provide approved copy, photos, and brand assets by August 8. Launch by September 20. Budget is $12,000, including three revision rounds. The project is done when all five pages work on mobile and desktop, registration and donation links are verified, and our team has a short handoff guide.',
  },
]
