<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Briefcase, Home } from 'lucide-vue-next';
import type { ListingCategory } from '@/types/norsk';
import { useMapStore } from '../store/mapStore';

const mapStore = useMapStore();

const selectCategory = (category: ListingCategory) => {
  if (mapStore.selectedCategory === category && mapStore.sidebarExpanded) {
    mapStore.setSidebarExpanded(false);
    return;
  }
  mapStore.setCategory(category, true);
};
</script>

<template>
  <div class="flex flex-row justify-center gap-2">
    <Button
      type="button"
      class="flex h-10 flex-1 items-center gap-2 rounded-xl bg-white p-2 text-primary transition-colors hover:bg-white"
      :class="{ '!bg-blue-600 !text-white hover:!bg-blue-600': mapStore.selectedCategory === 'employment' && mapStore.sidebarExpanded }"
      @click="selectCategory('employment')">
      <Briefcase class="h-5 w-5" />
      <span class="text-xs font-semibold">Empleo</span>
    </Button>
    <Button
      type="button"
      class="flex h-10 flex-1 items-center gap-2 rounded-xl bg-white p-2 text-primary transition-colors hover:bg-white"
      :class="{ '!bg-emerald-600 !text-white hover:!bg-emerald-600': mapStore.selectedCategory === 'rental' && mapStore.sidebarExpanded }"
      @click="selectCategory('rental')">
      <Home class="h-5 w-5" />
      <span class="text-xs font-semibold">Alquileres</span>
    </Button>
  </div>
</template>
