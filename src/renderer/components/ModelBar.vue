<template>
  <footer class="flex items-center h-[56px] px-4 gap-3 bg-surface-raised border-t border-surface-border shrink-0">
    <!-- Panel selector tabs -->
    <div class="flex items-center gap-1 shrink-0">
      <button
        v-for="(panel, index) in visiblePanels"
        :key="panel.id"
        @click="layoutStore.activePanelId = panel.id"
        :class="[
          'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all border',
          layoutStore.activePanelId === panel.id
            ? 'bg-brand/15 border-brand/50 text-brand-light'
            : 'bg-transparent border-transparent text-text-dim hover:text-text-muted hover:bg-surface-muted'
        ]"
      >
        <span class="text-[10px] opacity-60">{{ index + 1 }}</span>
        <span v-if="panel.modelId" class="w-[5px] h-[5px] rounded-full" :style="{ backgroundColor: getModelColor(panel.modelId) }"></span>
        {{ panel.modelId ? getModelName(panel.modelId) : '空' }}
      </button>
    </div>

    <div class="w-px h-5 bg-surface-border shrink-0"></div>

    <!-- Model Chips -->
    <div class="flex items-center gap-2 overflow-x-auto no-scrollbar">
      <button
        v-for="model in modelStore.models"
        :key="model.id"
        @click="assignModelToActive(model.id)"
        :class="[
          'model-chip flex items-center gap-2 px-3 py-[6px] rounded-full border text-[12px] whitespace-nowrap shrink-0 transition-all',
          isModelInActivePanel(model.id)
            ? 'bg-brand-muted border-brand text-indigo-200 font-medium'
            : 'bg-surface-raised border-surface-border-light text-text-secondary hover:border-brand'
        ]"
      >
        <span
          class="w-[6px] h-[6px] rounded-full shrink-0"
          :style="{ backgroundColor: model.color }"
        ></span>
        {{ model.name }}
      </button>
    </div>

    <!-- Spacer -->
    <div class="flex-1"></div>

    <!-- Active panel info -->
    <div class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-surface-overlay shrink-0">
      <svg class="w-[13px] h-[13px]" :class="activePanelCount > 0 ? 'text-accent-green' : 'text-text-dim'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="2" y="3" width="20" height="14" rx="2" />
        <line x1="8" y1="21" x2="16" y2="21" />
        <line x1="12" y1="17" x2="12" y2="21" />
      </svg>
      <span class="text-[12px]" :class="activePanelCount > 0 ? 'text-accent-green' : 'text-text-dim'">
        {{ activePanelCount }}/{{ visiblePanels.length }}
      </span>
    </div>

    <!-- Add Model Button -->
    <button
      @click="showAddModel = !showAddModel"
      class="w-[34px] h-[34px] rounded-full bg-surface-muted border border-surface-border-light flex items-center justify-center hover:bg-surface-overlay transition-colors shrink-0"
      title="添加自定义模型"
    >
      <svg class="w-4 h-4 text-text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <line x1="12" y1="5" x2="12" y2="19" />
        <line x1="5" y1="12" x2="19" y2="12" />
      </svg>
    </button>

    <!-- Add Model Popup -->
    <div
      v-if="showAddModel"
      class="absolute bottom-[64px] right-4 w-[320px] bg-surface-overlay border border-surface-border rounded-xl shadow-2xl p-4 z-50"
    >
      <h3 class="text-sm font-semibold text-text-primary mb-3">添加自定义模型</h3>
      <div class="flex flex-col gap-2.5">
        <input
          v-model="newModelName"
          placeholder="模型名称"
          class="w-full px-3 py-2 rounded-lg bg-surface-muted border border-surface-border-light text-text-primary text-sm placeholder-text-dim outline-none focus:border-brand transition-colors"
        />
        <input
          v-model="newModelUrl"
          placeholder="模型网址 (https://...)"
          class="w-full px-3 py-2 rounded-lg bg-surface-muted border border-surface-border-light text-text-primary text-sm placeholder-text-dim outline-none focus:border-brand transition-colors"
        />
        <div class="flex gap-2 mt-1">
          <button
            @click="showAddModel = false"
            class="flex-1 px-3 py-2 rounded-lg bg-surface-muted text-text-secondary text-sm hover:bg-surface-border transition-colors"
          >
            取消
          </button>
          <button
            @click="handleAddModel"
            :disabled="!newModelName || !newModelUrl"
            class="flex-1 px-3 py-2 rounded-lg bg-brand text-white text-sm font-medium hover:bg-brand-hover transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            添加
          </button>
        </div>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useModelStore } from '../stores/models'
import { useLayoutStore } from '../stores/layout'
import type { AIModel } from '../types'

const modelStore = useModelStore()
const layoutStore = useLayoutStore()

const showAddModel = ref(false)
const newModelName = ref('')
const newModelUrl = ref('')

const visiblePanels = computed(() => {
  const mode = layoutStore.layoutMode
  const count = mode === 'single' ? 1 : mode === 'quad' ? 4 : 2
  return layoutStore.panels.slice(0, count)
})

const activePanelCount = computed(() =>
  visiblePanels.value.filter(p => p.modelId).length
)

// Auto-set activePanelId to first panel if not set or not visible
watch([visiblePanels, () => layoutStore.activePanelId], () => {
  const isVisible = visiblePanels.value.some(p => p.id === layoutStore.activePanelId)
  if (!layoutStore.activePanelId || !isVisible) {
    layoutStore.activePanelId = visiblePanels.value[0]?.id || null
  }
}, { immediate: true })

function getModelName(modelId: string): string {
  return modelStore.getModel(modelId)?.name || modelId
}

function getModelColor(modelId: string): string {
  return modelStore.getModel(modelId)?.color || '#666'
}

function isModelInActivePanel(modelId: string): boolean {
  const active = visiblePanels.value.find(p => p.id === layoutStore.activePanelId)
  return active?.modelId === modelId
}

function assignModelToActive(modelId: string) {
  const targetId = layoutStore.activePanelId || visiblePanels.value[0]?.id
  if (targetId) {
    layoutStore.assignModel(targetId, modelId)
  }
}

function handleAddModel() {
  if (!newModelName.value || !newModelUrl.value) return

  const id = newModelName.value.toLowerCase().replace(/\s+/g, '-')
  const colors = ['#6366f1', '#ec4899', '#14b8a6', '#f97316', '#06b6d4', '#84cc16']
  const color = colors[modelStore.models.length % colors.length]

  const newModel: AIModel = {
    id,
    name: newModelName.value,
    url: newModelUrl.value.startsWith('http') ? newModelUrl.value : `https://${newModelUrl.value}`,
    color,
    partition: `persist:${id}`,
    icon: newModelName.value.charAt(0).toUpperCase(),
  }

  modelStore.addModel(newModel)
  newModelName.value = ''
  newModelUrl.value = ''
  showAddModel.value = false
}
</script>

<style scoped>
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
</style>
