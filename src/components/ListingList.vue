<script setup lang="ts">
import { computed, ref } from 'vue';
import { Briefcase, ChevronDownIcon, ChevronUpIcon, Home, MapPin } from 'lucide-vue-next';
import type { ListingCategory, NorskListing } from '@/types/norsk';
import {
  getEmploymentSummary,
  getRentalPriceLabel,
  getRentalSummary,
  groupListingsByPlace,
} from '@/utils/listings';

const props = defineProps<{
  listings: NorskListing[];
  category: ListingCategory;
}>();

const emit = defineEmits<{
  select: [listing: NorskListing];
}>();

const collapsedPlaces = ref<Record<string, boolean>>({});

const groupedListings = computed(() => groupListingsByPlace(props.listings, props.category));

const emptyLabel = computed(() => props.category === 'employment'
  ? 'No hay empleos cargados todavía.'
  : 'No hay alquileres cargados todavía.');

const toggleCollapse = (place: string) => {
  collapsedPlaces.value[place] = !collapsedPlaces.value[place];
};

const getPrimaryMeta = (listing: NorskListing): string => {
  return listing.category === 'employment' ? getEmploymentSummary(listing) : getRentalPriceLabel(listing);
};

const getSecondaryMeta = (listing: NorskListing): string => {
  return listing.category === 'employment' ? (listing.salaryText || '') : getRentalSummary(listing);
};

const getListingImage = (listing: NorskListing): string | undefined => {
  if (listing.imageUrl) return listing.imageUrl;
  if (listing.category === 'rental') return listing.images?.[0];
  return undefined;
};
</script>

<template>
  <div v-if="props.listings.length === 0" class="p-4 text-sm text-primary">
    {{ emptyLabel }}
  </div>

  <div v-else>
    <div v-for="group in groupedListings" :key="group.place">
      <button
        type="button"
        class="flex w-full cursor-pointer items-center justify-between border-b bg-white px-4 py-3 text-left text-primary"
        @click="toggleCollapse(group.place)">
        <span class="flex items-center gap-2">
          <MapPin class="h-4 w-4 text-gray-500" />
          <span class="text-sm font-medium text-gray-600">{{ group.place.toUpperCase() }} ({{ group.listings.length }})</span>
        </span>
        <ChevronDownIcon v-if="collapsedPlaces[group.place]" class="h-4 w-4 text-gray-500" />
        <ChevronUpIcon v-else class="h-4 w-4 text-gray-500" />
      </button>

      <div v-show="!collapsedPlaces[group.place]">
        <button
          v-for="listing in group.listings"
          :key="listing.id"
          type="button"
          class="flex w-full cursor-pointer gap-3 border-b p-4 text-left text-primary transition-colors hover:bg-secondary"
          @click="emit('select', listing)">
          <div class="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl">
            <img
              v-if="getListingImage(listing)"
              :src="getListingImage(listing)"
              :alt="listing.title"
              class="h-full w-full object-cover" />
            <div
              v-else
              class="flex h-full w-full items-center justify-center"
              :class="listing.category === 'employment'
                ? 'bg-gradient-to-br from-blue-50 via-blue-100 to-slate-100 text-blue-700'
                : 'bg-gradient-to-br from-emerald-50 via-emerald-100 to-lime-50 text-emerald-700'">
              <Briefcase v-if="listing.category === 'employment'" class="h-7 w-7" />
              <Home v-else class="h-7 w-7" />
            </div>
          </div>

          <div class="min-w-0 flex-1">
            <h4 class="line-clamp-2 pb-1 text-sm font-semibold leading-snug">{{ listing.title }}</h4>
            <p class="line-clamp-1 text-xs font-medium" :class="listing.category === 'employment' ? 'text-blue-700' : 'text-emerald-700'">
              {{ getPrimaryMeta(listing) }}
            </p>
            <p v-if="getSecondaryMeta(listing)" class="mt-1 line-clamp-1 text-xs text-gray-500">
              {{ getSecondaryMeta(listing) }}
            </p>
            <p class="mt-1 line-clamp-2 text-xs leading-relaxed text-gray-600">{{ listing.description }}</p>
          </div>
        </button>
      </div>
    </div>
  </div>
</template>
