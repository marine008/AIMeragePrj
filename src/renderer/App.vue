<template>
  <div class="flex flex-col w-full h-full bg-surface select-none">
    <TopBar />
    <SplitLayout class="flex-1 min-h-0" />
    <ModelBar />
  </div>
</template>

<script setup lang="ts">
import TopBar from './components/TopBar.vue'
import SplitLayout from './components/SplitLayout.vue'
import ModelBar from './components/ModelBar.vue'
</script>
