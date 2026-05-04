<template>
  <div class="relative w-full h-full overflow-hidden" ref="containerRef">
    <!-- Single Panel Mode -->
    <template v-if="layoutStore.layoutMode === 'single'">
      <ModelPanel
        :panel="layoutStore.panels[0]"
        :isActive="layoutStore.activePanelId === layoutStore.panels[0].id"
        class="w-full h-full"
      />
    </template>

    <!-- Horizontal Split (Left/Right) -->
    <template v-else-if="layoutStore.layoutMode === 'horizontal'">
      <div class="flex w-full h-full">
        <ModelPanel
          :panel="layoutStore.panels[0]"
          :isActive="layoutStore.activePanelId === layoutStore.panels[0].id"
          :style="{ width: layoutStore.splitRatio + '%' }"
          class="h-full shrink-0"
        />
        <div
          class="resize-handle w-[6px] h-full flex items-center justify-center bg-surface-border shrink-0 z-10 cursor-col-resize"
          @mousedown="startResize('horizontal', $event)"
        >
          <div class="flex flex-col gap-[3px]">
            <span class="w-[3px] h-[3px] rounded-full bg-text-dim"></span>
            <span class="w-[3px] h-[3px] rounded-full bg-text-dim"></span>
            <span class="w-[3px] h-[3px] rounded-full bg-text-dim"></span>
          </div>
        </div>
        <ModelPanel
          :panel="layoutStore.panels[1]"
          :isActive="layoutStore.activePanelId === layoutStore.panels[1].id"
          class="h-full flex-1 min-w-0"
        />
      </div>
    </template>

    <!-- Vertical Split (Top/Bottom) -->
    <template v-else-if="layoutStore.layoutMode === 'vertical'">
      <div class="flex flex-col w-full h-full">
        <ModelPanel
          :panel="layoutStore.panels[0]"
          :isActive="layoutStore.activePanelId === layoutStore.panels[0].id"
          :style="{ height: layoutStore.splitRatio + '%' }"
          class="w-full shrink-0"
        />
        <div
          class="resize-handle vertical h-[6px] w-full flex items-center justify-center bg-surface-border shrink-0 z-10 cursor-row-resize"
          @mousedown="startResize('vertical', $event)"
        >
          <div class="flex gap-[3px]">
            <span class="w-[3px] h-[3px] rounded-full bg-text-dim"></span>
            <span class="w-[3px] h-[3px] rounded-full bg-text-dim"></span>
            <span class="w-[3px] h-[3px] rounded-full bg-text-dim"></span>
          </div>
        </div>
        <ModelPanel
          :panel="layoutStore.panels[1]"
          :isActive="layoutStore.activePanelId === layoutStore.panels[1].id"
          class="w-full flex-1 min-h-0"
        />
      </div>
    </template>

    <!-- Quad Grid (2x2) -->
    <template v-else-if="layoutStore.layoutMode === 'quad'">
      <div class="grid grid-cols-2 grid-rows-2 w-full h-full gap-[2px] bg-surface-border">
        <ModelPanel
          v-for="panel in layoutStore.panels.slice(0, 4)"
          :key="panel.id"
          :panel="panel"
          :isActive="layoutStore.activePanelId === panel.id"
        />
      </div>
    </template>

    <!-- Resize overlay -->
    <div
      v-if="isResizing"
      class="absolute inset-0 z-50"
      :class="resizeDirection === 'horizontal' ? 'cursor-col-resize' : 'cursor-row-resize'"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useLayoutStore } from '../stores/layout'
import ModelPanel from './ModelPanel.vue'

const layoutStore = useLayoutStore()
const containerRef = ref<HTMLElement | null>(null)
const isResizing = ref(false)
const resizeDirection = ref<'horizontal' | 'vertical'>('horizontal')

function startResize(direction: 'horizontal' | 'vertical', event: MouseEvent) {
  isResizing.value = true
  resizeDirection.value = direction
  event.preventDefault()

  const onMouseMove = (e: MouseEvent) => {
    if (!containerRef.value) return
    const rect = containerRef.value.getBoundingClientRect()
    let ratio: number
    if (direction === 'horizontal') {
      ratio = ((e.clientX - rect.left) / rect.width) * 100
    } else {
      ratio = ((e.clientY - rect.top) / rect.height) * 100
    }
    layoutStore.setSplitRatio(ratio)
  }

  const onMouseUp = () => {
    isResizing.value = false
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
  }

  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
}
</script>
