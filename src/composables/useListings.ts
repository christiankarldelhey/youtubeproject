import { computed, ref } from 'vue';
import jobPostingsUrl from '@/data/job-postings.json?url';
import rentalListingsUrl from '@/data/rental-listings.json?url';
import type { JobPosting, NorskListing, RentalListing } from '@/types/norsk';
import { normalizeJobPostings, normalizeRentalListings } from '@/utils/listings';

const jobPostings = ref<JobPosting[]>([]);
const rentalListings = ref<RentalListing[]>([]);
const listingsLoading = ref(true);
const listingsError = ref<string | null>(null);

const loadListings = async () => {
  try {
    const [jobsResponse, rentalsResponse] = await Promise.all([
      fetch(jobPostingsUrl),
      fetch(rentalListingsUrl),
    ]);
    if (!jobsResponse.ok || !rentalsResponse.ok) throw new Error('No se pudieron cargar los datos');
    const [jobsJson, rentalsJson] = await Promise.all([
      jobsResponse.json(),
      rentalsResponse.json(),
    ]);
    jobPostings.value = normalizeJobPostings(jobsJson);
    rentalListings.value = normalizeRentalListings(rentalsJson);
  } catch (error) {
    listingsError.value = error instanceof Error ? error.message : 'Error cargando los datos';
  } finally {
    listingsLoading.value = false;
  }
};

void loadListings();

export function useListings() {
  const listings = computed<NorskListing[]>(() => [...jobPostings.value, ...rentalListings.value]);

  return {
    jobPostings,
    rentalListings,
    listings,
    listingsLoading,
    listingsError,
  };
}
