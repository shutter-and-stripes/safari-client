import { useEffect, useState } from 'react';
import { cmsService } from '../services/api';

export type TourStatus = 'enquiry' | 'sold_out';

export interface UpcomingTourDate {
  label: string;
  note?: string;
}

export interface WhyChooseUsItem {
  title: string;
  desc: string;
}

export interface FounderNote {
  name: string;
  subtitle: string;
  experience: string;
  quote: string;
}

export interface ParkReference {
  name: string;
  slug: string;
}

export interface UpcomingTour {
  slug: string;
  dest: string;
  /** Set in the admin panel. Missing means open for enquiry. */
  status?: TourStatus;
  title: string;
  tagline: string;
  subtitle?: string;
  description?: string;
  bookingStatus?: string;
  travelPeriod?: string;
  availability?: string;
  highlights: string[];
  dates: UpcomingTourDate[];
  poster: string;
  instagram: string;
  isFeatured?: boolean;
  premiumParks?: ParkReference[];
  alsoExploreParks?: ParkReference[];
  whyChooseUs?: WhyChooseUsItem[];
  founderNote?: FounderNote;
}

// Starting list, used until tours are first saved in the admin panel (/admin/tours) or if the API is unreachable.
export const UPCOMING_TOURS: UpcomingTour[] = [
  {
    slug: 'tadoba-andhari',
    dest: 'tadoba-andhari',
    title: 'Tadoba-Andhari Tiger Reserve',
    tagline: 'The Tigress Trails & Valentine Canopy Escape',
    highlights: [
      '2 Nights and 3 Days',
      '4 Thrilling Safaris (Core and Buffer)',
      'AC comfortable transfers to and from Nagpur',
      'Max 6 pax',
      'All Meals',
    ],
    dates: [
      { label: '12–14th February, 2027', note: 'The Valentine Canopy Escape · Luxurious stay with safaris' },
    ],
    poster: '/assets/img/instagram/Tadoba-Andhari.webp',
    instagram: 'https://www.instagram.com/stories/highlights/18118800712963632/',
  },
  {
    slug: 'umred-karhandla',
    dest: 'umred-karhandla',
    title: 'Umred-Karhandla Wildlife Sanctuary',
    tagline: 'The Tigress Trails · Women-Only Departure',
    highlights: ['2 Nights / 3 Days', '4 Safaris (Core & Buffer)', 'Transfers from Nagpur', 'Max 6 pax', 'All Meals'],
    dates: [
      { label: '23–25 Dec', note: 'The Tigress Trails · Women-Only' },
      { label: '2–4 Jan 2026' },
      { label: '8–10 Jan 2026' },
    ],
    poster: '/assets/img/instagram/Umred.webp',
    instagram: 'https://www.instagram.com/stories/highlights/18118800712963632/',
  },
  {
    slug: 'tadoba-full-day',
    dest: 'tadoba-andhari',
    title: 'Tadoba-Andhari — Full Day Safari',
    tagline: 'Dawn to dusk in the core and buffer',
    highlights: ['Full Day Safari (Core & Buffer)', 'Group of 3–4 people', 'All Meals & Transportation', 'Well-guided jungle tours', 'Accommodation'],
    dates: [
      { label: 'Jan – Mar 2027' },
    ],
    poster: '/assets/img/instagram/Tadoba-Andhari-Full-Day.webp',
    instagram: 'https://www.instagram.com/stories/highlights/18118800712963632/',
  },
  {
    slug: 'the-tigress-trails',
    dest: 'the-tigress-trails',
    status: 'sold_out',
    title: 'The Tigress Trails',
    tagline: "Our women's only safari",
    highlights: ['Women-only safari', 'Small group of 5', 'All 5 seats booked'],
    dates: [{ label: '27 December 2026', note: 'The Tigress Trails · Women-Only' }],
    poster: '/assets/img/instagram/Tigress-Trails.jpg',
    instagram: 'https://www.instagram.com/p/DhIe_WVhq4c/',
  },
];

export const TOURS_KEY = 'upcoming_tours';

export const fetchTours = async (): Promise<UpcomingTour[]> => {
  const saved = await cmsService.getContent(TOURS_KEY);
  return Array.isArray(saved?.tours) ? saved.tours : UPCOMING_TOURS;
};

/** Tours for the public pages; null while loading. */
export const useUpcomingTours = (): UpcomingTour[] | null => {
  const [tours, setTours] = useState<UpcomingTour[] | null>(null);
  useEffect(() => {
    fetchTours().then(setTours).catch(() => setTours(UPCOMING_TOURS));
  }, []);
  return tours;
};
