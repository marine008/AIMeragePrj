<template>
  <div
    class="relative h-full bg-surface overflow-hidden"
    :class="{ 'ring-1 ring-brand/40': isActive }"
    @click="layoutStore.activePanelId = panel.id"
  >
    <!-- Content Area - full size, sits behind the floating header -->
    <div class="absolute inset-0">
      <!-- Webview for Electron -->
      <webview
        v-if="panel.modelId && model && isElectron"
        ref="webviewRef"
        :src="model.url"
        :partition="model.partition"
        class="w-full h-full"
        allowpopups
        @did-start-loading="panel.isLoading = true"
        @did-stop-loading="panel.isLoading = false"
        @did-fail-load="handleLoadError"
        @page-title-updated="handleTitleUpdate"
      ></webview>
      <!-- iframe for browser -->
      <iframe
        v-else-if="panel.modelId && model && !isElectron"
        ref="iframeRef"
        :src="model.url"
        class="w-full h-full border-none"
        sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-downloads"
        allow="clipboard-read; clipboard-write"
        @load="handleIframeLoad"
      ></iframe>
    </div>

    <!-- Floating Panel Header - centered compact pill -->
    <div
      v-if="panel.modelId && model"
      class="absolute top-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 h-[28px] px-3 rounded-full bg-surface-raised/70 backdrop-blur-md border border-surface-border/40 shadow-md"
    >
      <span
        class="w-[6px] h-[6px] rounded-full shrink-0"
        :style="{ backgroundColor: model.color }"
      ></span>
      <span class="text-[11px] font-medium text-text-primary whitespace-nowrap">
        {{ model.name }}
      </span>
      <button
        @click.stop="handleRefresh"
        class="p-0.5 rounded-full hover:bg-surface-muted/80 transition-colors"
        title="刷新"
      >
        <svg class="w-[12px] h-[12px] text-text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
          <path d="M16 16h5v5" />
        </svg>
      </button>
      <button
        @click.stop="handleClose"
        :disabled="panel.closing"
        class="p-0.5 rounded-full hover:bg-surface-muted/80 transition-colors"
        :class="{ 'opacity-40 cursor-not-allowed': panel.closing }"
        title="关闭模型"
      >
        <svg class="w-[12px] h-[12px] text-text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>

    <!-- Opening Loading indicator -->
    <div v-if="panel.isLoading && !panel.closing" class="absolute inset-0 flex items-center justify-center bg-surface/80 z-10">
      <div class="flex flex-col items-center gap-3">
        <div class="w-8 h-8 border-2 border-brand border-t-transparent rounded-full loading-spinner"></div>
        <span class="text-text-muted text-sm">正在加载 {{ model?.name }}...</span>
      </div>
    </div>

    <!-- Closing Loading indicator -->
    <div v-if="panel.closing" class="absolute inset-0 flex items-center justify-center bg-surface/80 z-30">
      <div class="flex flex-col items-center gap-3">
        <svg class="w-8 h-8 text-brand animate-pulse" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
        <span class="text-text-muted text-sm font-medium">正在保存登录状态...</span>
      </div>
    </div>

    <!-- Empty state - no model selected -->
    <div v-if="!panel.modelId" class="absolute inset-0 flex items-center justify-center">
      <div class="flex flex-col items-center gap-4 text-center">
        <div class="w-16 h-16 rounded-2xl bg-surface-muted flex items-center justify-center">
          <svg class="w-8 h-8 text-text-dim" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="16" />
            <line x1="8" y1="12" x2="16" y2="12" />
          </svg>
        </div>
        <div>
          <p class="text-text-secondary text-sm font-medium">选择一个模型</p>
          <p class="text-text-dim text-xs mt-1">从底部模型栏点击选择要使用的 AI 模型</p>
        </div>
      </div>
    </div>

    <!-- Error state -->
    <div v-if="loadError" class="absolute inset-0 flex items-center justify-center bg-surface z-30">
      <div class="flex flex-col items-center gap-4 text-center max-w-xs">
        <div class="w-16 h-16 rounded-2xl bg-red-500/10 flex items-center justify-center">
          <svg class="w-8 h-8 text-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <circle cx="12" cy="12" r="10" />
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
          </svg>
        </div>
        <div>
          <p class="text-text-secondary text-sm font-medium">加载失败</p>
          <p class="text-text-dim text-xs mt-1">{{ loadError }}</p>
        </div>
        <button
          @click="handleRefresh"
          class="px-4 py-2 text-xs bg-surface-muted text-text-secondary rounded-lg hover:bg-surface-border-light transition-colors"
        >
          重试
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useLayoutStore } from '../stores/layout'
import { useModelStore } from '../stores/models'
import type { PanelState } from '../types'

const props = defineProps<{
  panel: PanelState
  isActive: boolean
}>()

const layoutStore = useLayoutStore()
const modelStore = useModelStore()

const model = computed(() =>
  props.panel.modelId ? modelStore.getModel(props.panel.modelId) : null
)

const isElectron = !!(window as any).electronAPI || typeof (window as any).require === 'function'

const loadError = ref<string | null>(null)
const webviewRef = ref<any>(null)
const iframeRef = ref<HTMLIFrameElement | null>(null)

// Restore cookies when model is loaded for the first time in this panel
async function restoreModelCookies() {
  if (!props.panel.modelId || !model.value) return
  try {
    if ((window as any).electronAPI?.restoreCookies) {
      await (window as any).electronAPI.restoreCookies(props.panel.modelId, model.value.partition)
    }
  } catch (e) {
    console.warn('Failed to restore cookies:', e)
  }
}

// Webview mount handler — restore cookies only for the initial load (not reassigns)
// The assignModel flow in store already handles save+restore for switches.
// This handles the case where the component mounts with a pre-assigned model.
onMounted(() => {
  if (props.panel.modelId) {
    restoreModelCookies()
  }
})

// Save cookies on unmount (panel close or layout change that destroys this panel)
onBeforeUnmount(async () => {
  if (props.panel.modelId && model.value && isElectron) {
    try {
      if ((window as any).electronAPI?.saveCookies) {
        await (window as any).electronAPI.saveCookies(props.panel.modelId, model.value.partition)
      }
    } catch (e) {
      console.warn('Failed to save cookies on unmount:', e)
    }
  }
})

function handleRefresh() {
  loadError.value = null
  props.panel.isLoading = true

  if (isElectron && webviewRef.value) {
    // Electron webview reload
    try {
      webviewRef.value.reload()
    } catch (e) {
      console.warn('webview reload failed', e)
    }
  } else if (!isElectron && iframeRef.value) {
    // Browser iframe reload
    try {
      const src = iframeRef.value.src
      iframeRef.value.src = ''
      nextTick(() => {
        if (iframeRef.value) {
          iframeRef.value.src = src
        }
      })
    } catch (e) {
      console.warn('iframe reload failed', e)
    }
  }
}

function handleLoadError(event: any) {
  if (event.errorCode === -3) return // ignore aborted loads
  loadError.value = `无法连接到 ${model.value?.name || '模型'}，请检查网络连接`
  props.panel.isLoading = false
}

async function handleClose() {
  const panel = props.panel
  const currentModel = model.value
  if (panel.closing || !currentModel) return

  // 1. Show closing loading
  layoutStore.setPanelClosing(panel.id, true)

  try {
    // 2. Save cookies — read from partition, compare with snapshot, write only if changed
    if (isElectron && (window as any).electronAPI?.saveCookies) {
      await (window as any).electronAPI.saveCookies(currentModel.id, currentModel.partition)
    }
  } catch (e) {
    console.warn('Failed to save cookies:', e)
  }

  // 3. Destroy webview (no artificial delay needed — saveCookies handles its own I/O)
  layoutStore.clearPanel(panel.id)
}

function handleTitleUpdate(event: any) {
  if (event.title && props.panel.modelId) {
    props.panel.title = event.title.substring(0, 30)
  }
}

function handleIframeLoad() {
  props.panel.isLoading = false
}

watch(() => props.panel.modelId, () => {
  if (props.panel.modelId) {
    props.panel.isLoading = true
  }
  loadError.value = null
})
</script>
