<script setup lang="ts">
import { computed } from 'vue';
import { Briefcase, Home, XIcon } from 'lucide-vue-next';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useSidebar } from '@/components/ui/sidebar/utils';
import { Button } from '@/components/ui/button';
import ListingDetail from './ListingDetail.vue';
import ListingList from './ListingList.vue';
import { useMapStore } from '../store/mapStore';
import type { JobPosting, NorskListing, RentalListing } from '@/types/norsk';

const props = defineProps<{
  jobPostings: JobPosting[];
  rentalListings: RentalListing[];
}>();

const mapStore = useMapStore();
const { state } = useSidebar();

const activeListings = computed<NorskListing[]>(() => {
  return mapStore.selectedCategory === 'employment' ? props.jobPostings : props.rentalListings;
});

const categoryTitle = computed(() => mapStore.selectedCategory === 'employment' ? 'Empleo' : 'Alquileres');

const openDetail = (listing: NorskListing) => {
  mapStore.selectListing(listing, true);
};
</script>

<template>
  <div class="hidden md:block">
    <Sidebar collapsible="icon">
      <SidebarContent class="flex h-screen flex-row gap-0 bg-background text-white">
        <SidebarGroup class="w-[50px] min-w-[50px] border-r bg-background">
          <SidebarGroupContent class="flex flex-col items-center pt-2">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton as-child>
                  <Button
                    type="button"
                    title="Empleo"
                    class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-background p-2 text-primary transition-colors hover:bg-secondary"
                    :class="{ '!bg-blue-600 !text-white hover:!bg-blue-600': mapStore.selectedCategory === 'employment' && mapStore.sidebarExpanded }"
                    @click="mapStore.setCategory('employment', true)">
                    <Briefcase class="h-5 w-5" />
                  </Button>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton as-child>
                  <Button
                    type="button"
                    title="Alquileres"
                    class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-background p-2 text-primary transition-colors hover:bg-secondary"
                    :class="{ '!bg-emerald-600 !text-white hover:!bg-emerald-600': mapStore.selectedCategory === 'rental' && mapStore.sidebarExpanded }"
                    @click="mapStore.setCategory('rental', true)">
                    <Home class="h-5 w-5" />
                  </Button>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <div v-if="state === 'expanded'" class="h-screen flex-1 overflow-y-auto bg-background">
          <div class="sticky top-0 z-10 flex cursor-default flex-row items-center justify-between border-b bg-background p-4 text-primary shadow-sm">
            <span class="flex flex-row items-center gap-2 font-semibold text-primary">
              <Briefcase v-if="mapStore.selectedCategory === 'employment'" class="h-4 w-4 text-blue-700" />
              <Home v-else class="h-4 w-4 text-emerald-700" />
              {{ categoryTitle }}
              <span class="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">{{ activeListings.length }}</span>
            </span>
            <button type="button" class="cursor-pointer" @click="mapStore.setSidebarExpanded(false)">
              <XIcon class="h-5 w-5" />
            </button>
          </div>

          <ListingDetail
            v-if="mapStore.detailOpen && mapStore.selectedListing"
            :listing="mapStore.selectedListing"
            @back="mapStore.closeDetail()" />
          <ListingList
            v-else
            :listings="activeListings"
            :category="mapStore.selectedCategory"
            @select="openDetail" />
        </div>
      </SidebarContent>
    </Sidebar>
  </div>
</template>
