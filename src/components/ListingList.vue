<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue';
import { Briefcase, Home, MapPin } from 'lucide-vue-next';
import type { ListingCategory, NorskListing } from '@/types/norsk';
import ListingFilters from './ListingFilters.vue';
import { useListingListState } from '../composables/useListingListState';
import {
  getEmploymentSummary,
  getListingPlace,
  getRentalPriceLabel,
  getRentalSummary,
} from '@/utils/listings';

const props = defineProps<{
  listings: NorskListing[];
  category: ListingCategory;
}>();

const emit = defineEmits<{
  select: [listing: NorskListing];
}>();

const listState = useListingListState();
const initialVisibleCount = 25;
const visibleCountStep = 50;
const rootRef = useTemplateRef<HTMLElement>('root');
let scrollContainer: HTMLElement | null = null;
let restoreScrollFrame: number | undefined;

const sortedListings = computed(() => {
  return [...props.listings].sort((a, b) => {
    if (props.category === 'employment') {
      return (b.publishedAt || '').localeCompare(a.publishedAt || '') || a.title.localeCompare(b.title, 'es');
    }

    const aPrice = a.category === 'rental' ? a.estimatedMonthlyNok ?? Number.POSITIVE_INFINITY : Number.POSITIVE_INFINITY;
    const bPrice = b.category === 'rental' ? b.estimatedMonthlyNok ?? Number.POSITIVE_INFINITY : Number.POSITIVE_INFINITY;
    return aPrice - bPrice || a.title.localeCompare(b.title, 'es');
  });
});

const visibleCount = computed(() => listState.getVisibleCount(props.category, initialVisibleCount));
const visibleListings = computed(() => sortedListings.value.slice(0, visibleCount.value));
const hiddenCount = computed(() => Math.max(0, sortedListings.value.length - visibleCount.value));

const findScrollContainer = (): HTMLElement | null => {
  const element = rootRef.value?.closest('[data-list-scroll-container]');
  return element instanceof HTMLElement ? element : null;
};

const saveScrollPosition = () => {
  if (!scrollContainer) return;
  listState.setScrollTop(props.category, scrollContainer.scrollTop);
};

const restoreScrollPosition = () => {
  if (restoreScrollFrame !== undefined) cancelAnimationFrame(restoreScrollFrame);
  restoreScrollFrame = requestAnimationFrame(() => {
    const container = scrollContainer ?? findScrollContainer();
    if (!container) return;
    container.scrollTop = listState.getScrollTop(props.category);
  });
};

onMounted(() => {
  scrollContainer = findScrollContainer();
  scrollContainer?.addEventListener('scroll', saveScrollPosition, { passive: true });
  void nextTick(restoreScrollPosition);
});

onBeforeUnmount(() => {
  saveScrollPosition();
  scrollContainer?.removeEventListener('scroll', saveScrollPosition);
  if (restoreScrollFrame !== undefined) cancelAnimationFrame(restoreScrollFrame);
});

watch(() => props.category, async () => {
  await nextTick();
  restoreScrollPosition();
});

watch(() => props.listings.length, async (length) => {
  if (!length) return;
  await nextTick();
  restoreScrollPosition();
});

const emptyLabel = computed(() => props.category === 'employment'
  ? 'No hay empleos en la zona visible del mapa que coincidan con los filtros seleccionados.'
  : 'No hay alquileres en la zona visible del mapa que coincidan con el precio máximo seleccionado.');

const showMore = () => {
  listState.setVisibleCount(props.category, visibleCount.value + visibleCountStep);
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
  <div ref="root">
    <ListingFilters :category="category" />

    <div v-if="props.listings.length === 0" class="p-4 text-sm text-primary">
      {{ emptyLabel }}
    </div>

    <div v-else>
      <button
        v-for="listing in visibleListings"
        :key="listing.id"
        type="button"
        class="flex w-full cursor-pointer gap-3 border-b p-4 text-left text-primary transition-colors hover:bg-secondary"
        @click="emit('select', listing)">
        <div class="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl">
          <img
            v-if="getListingImage(listing)"
            :src="getListingImage(listing)"
            :alt="listing.title"
            loading="lazy"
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
          <p class="mt-1 flex items-center gap-1 text-xs font-medium text-gray-500">
            <MapPin class="h-3.5 w-3.5 shrink-0" />
            <span class="truncate">{{ getListingPlace(listing) }}</span>
          </p>
          <p class="mt-1 line-clamp-2 text-xs leading-relaxed text-gray-600">{{ listing.description }}</p>
        </div>
      </button>

      <button
        v-if="hiddenCount > 0"
        type="button"
        class="w-full cursor-pointer border-b bg-white px-4 py-3 text-center text-sm font-semibold text-accent transition-colors hover:bg-secondary"
        @click="showMore">
        Mostrar más resultados en esta zona ({{ hiddenCount }} restantes)
      </button>
    </div>
  </div>
</template>
