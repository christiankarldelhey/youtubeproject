import { computed, ref } from 'vue';
import jobPostingsJson from '@/data/job-postings.json';
import rentalListingsJson from '@/data/rental-listings.json';
import type { JobPosting, NorskListing, RentalListing } from '@/types/norsk';
import { normalizeJobPostings, normalizeRentalListings } from '@/utils/listings';

const jobPostings = ref<JobPosting[]>(normalizeJobPostings(jobPostingsJson));
const rentalListings = ref<RentalListing[]>(normalizeRentalListings(rentalListingsJson));

export function useListings() {
  const listings = computed<NorskListing[]>(() => [...jobPostings.value, ...rentalListings.value]);

  return {
    jobPostings,
    rentalListings,
    listings,
  };
}
