export type ListingCategory = 'employment' | 'rental';
export type ListingSource = 'eures' | 'finn' | 'airbnb' | 'other';
export type LocationPrecision = 'exact' | 'approximate';
export type RentalType = 'temporary' | 'long_term';
export type PricePeriod = 'night' | 'week' | 'month';

export interface ListingLocation {
  latitude: number;
  longitude: number;
  city?: string;
  municipality?: string;
  region?: string;
  country: 'Norway';
  precision: LocationPrecision;
}

interface BaseListing {
  id: string;
  category: ListingCategory;
  title: string;
  description: string;
  location: ListingLocation;
  source: ListingSource;
  sourceUrl: string;
  publishedAt?: string;
  imageUrl?: string;
}

export interface JobPosting extends BaseListing {
  category: 'employment';
  employer: string;
  occupation?: string;
  employmentType?: string;
  contractType?: string;
  salaryMinNokMonthly?: number;
  salaryMaxNokMonthly?: number;
  salaryText?: string;
  expiresAt?: string;
}

export interface RentalListing extends BaseListing {
  category: 'rental';
  rentalType: RentalType;
  priceNok?: number;
  pricePeriod?: PricePeriod;
  estimatedMonthlyNok?: number;
  rooms?: number;
  sizeM2?: number;
  furnished?: boolean;
  availableFrom?: string;
  availableTo?: string;
  images?: string[];
}

export type NorskListing = JobPosting | RentalListing;

export type zoom = number;
export type center = [number, number];
export type bbox = [number, number, number, number] | null;

export type MapStoreState = {
  zoom: zoom;
  center: center;
  selectedListing: NorskListing | null;
  detailOpen: boolean;
  mobileDetailOpen: boolean;
  selectedCategory: ListingCategory;
  sidebarExpanded: boolean;
  flyToTarget: { center: center; zoom?: zoom; bbox?: bbox } | null;
};
