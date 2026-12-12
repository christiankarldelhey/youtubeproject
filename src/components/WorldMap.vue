<script setup lang="ts">
import L from 'leaflet';
import { LMap, LTileLayer, LMarker, LPopup } from '@vue-leaflet/vue-leaflet';
import 'leaflet.markercluster';
import { LMarkerClusterGroup } from 'vue-leaflet-markercluster';
import { computed, onMounted, useTemplateRef, watch } from 'vue';
import { Briefcase, Home, MapPin } from 'lucide-vue-next';
import Spinner from './Spinner.vue';
import type { NorskListing } from '@/types/norsk';
import { useMap } from '../composables/useMap';
import { useMobile } from '../composables/useMobile';
import { useMapStore } from '../store/mapStore';
import { getListingPlace, getListingPosition, getRentalPriceLabel } from '@/utils/listings';

const props = defineProps<{
  listings: NorskListing[],
}>();

const { isMobile } = useMobile();
const mapStore = useMapStore();
const { initializeLeaflet, mapsList } = useMap();
const mapRef = useTemplateRef<any>('mapRef');
const mapReady = computed(() => mapStore.center.length === 2);
const isReady = computed(() => mapReady.value && props.listings.length > 0);

const markerIcons = {
  employment: {
    color: '#2563eb',
    selectedColor: '#1d4ed8',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/></svg>',
  },
  rental: {
    color: '#059669',
    selectedColor: '#047857',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
  },
};

const getMarkerIcon = (listing: NorskListing): L.Icon<L.IconOptions> => {
  const selected = mapStore.selectedListing?.id === listing.id;
  const config = markerIcons[listing.category];
  const size = selected ? 38 : 32;
  const color = selected ? config.selectedColor : config.color;

  return L.divIcon({
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid white;box-shadow:0 8px 20px rgba(15,23,42,.28);display:flex;align-items:center;justify-content:center;transform:translateZ(0);">${config.svg}</div>`,
    className: 'norsk-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
  }) as unknown as L.Icon<L.IconOptions>;
};

const moveMapCenter = () => {
  if (mapStore.flyToTarget || !mapRef.value?.leafletObject) return;
  const map = mapRef.value.leafletObject;
  const mapCenter = map.getCenter();
  mapStore.setCenter([mapCenter.lat, mapCenter.lng]);
  mapStore.setZoom(map.getZoom());
};

const onMapReady = () => {
  const map = mapRef.value?.leafletObject;
  if (!map) return;
  if (!isMobile.value) {
    map.zoomControl.setPosition('bottomright');
  } else {
    map.removeControl(map.zoomControl);
  }
};

const openListingDetails = (listing: NorskListing) => {
  mapRef.value?.leafletObject.closePopup();
  mapStore.setCategory(listing.category, true);
  mapStore.selectListing(listing, true);
};

const selectMarker = (listing: NorskListing) => {
  if (isMobile.value) {
    mapStore.openMobileListing(listing);
    return;
  }
  mapStore.selectListing(listing, false);
};

watch(
  () => mapStore.flyToTarget,
  (target) => {
    if (!target || !mapRef.value?.leafletObject) return;

    const map = mapRef.value.leafletObject;
    if (target.bbox) {
      map.fitBounds(L.latLngBounds(
        [target.bbox[1], target.bbox[0]],
        [target.bbox[3], target.bbox[2]]
      ));
    } else {
      map.flyTo(target.center, target.zoom ?? 10, {
        animate: true,
        duration: 1.6,
        easeLinearity: 0.1,
      });
    }
    mapStore.setZoom(target.zoom ?? 10);
    mapStore.setCenter(target.center);
    mapStore.clearFlyToTarget();
  }
);

watch(
  () => mapStore.sidebarExpanded,
  () => {
    setTimeout(() => {
      mapRef.value?.leafletObject?.invalidateSize();
      moveMapCenter();
    }, 120);
  }
);

onMounted(() => {
  initializeLeaflet();
});
</script>

<template>
  <l-map
    v-if="isReady"
    ref="mapRef"
    v-model:zoom="mapStore.zoom"
    :center="mapStore.center"
    @moveend="moveMapCenter"
    @ready="onMapReady">
    <l-tile-layer
      :url="mapsList.carto"
      layer-type="base"
      name="map"
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
    />

    <l-marker-cluster-group :key="`${props.listings.length}-${mapStore.selectedListing?.id ?? 'none'}`">
      <l-marker
        v-for="marker in props.listings"
        :key="marker.id"
        :lat-lng="getListingPosition(marker)"
        :icon="getMarkerIcon(marker)"
        @click="selectMarker(marker)">
        <l-popup v-if="!isMobile" class="norsk-popup">
          <button
            type="button"
            class="block w-64 cursor-pointer rounded-lg text-left"
            @click.stop="openListingDetails(marker)">
            <span class="mb-2 flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-primary">
              <MapPin class="h-3.5 w-3.5" /> {{ getListingPlace(marker) }}
            </span>
            <span class="mb-2 flex items-start gap-2">
              <span
                class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white"
                :class="marker.category === 'employment' ? 'bg-blue-600' : 'bg-emerald-600'">
                <Briefcase v-if="marker.category === 'employment'" class="h-4 w-4" />
                <Home v-else class="h-4 w-4" />
              </span>
              <span class="min-w-0">
                <span class="line-clamp-2 text-sm font-semibold leading-snug text-primary">{{ marker.title }}</span>
                <span v-if="marker.category === 'rental'" class="mt-1 block text-xs font-medium text-emerald-700">
                  {{ getRentalPriceLabel(marker) }}
                </span>
                <span v-else class="mt-1 block text-xs font-medium text-blue-700">
                  {{ marker.employer }}
                </span>
              </span>
            </span>
            <span class="mt-2 block text-xs font-semibold text-accent">Ver detalle →</span>
          </button>
        </l-popup>
      </l-marker>
    </l-marker-cluster-group>
  </l-map>

  <div v-else class="flex h-full w-full items-center justify-center bg-background">
    <div class="flex flex-col items-center">
      <p class="text-base text-primary">{{ $t('loading_map') }}</p>
      <Spinner class="mt-2" />
    </div>
  </div>
</template>

<style scoped>
:deep(.leaflet-container) {
  width: 100%;
  height: 100%;
  z-index: 1;
}

:deep(.leaflet-pane.leaflet-popup-pane) {
  z-index: 100000 !important;
}

:deep(.norsk-marker) {
  background: transparent;
  border: 0;
}
</style>
