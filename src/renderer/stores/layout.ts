import { defineStore } from 'pinia'
import { ref, computed, nextTick } from 'vue'
import type { LayoutMode, PanelState } from '../types'

let panelCounter = 0
function createPanel(modelId: string | null = null): PanelState {
  panelCounter++
  return {
    id: `panel-${panelCounter}`,
    modelId,
    isLoading: false,
    title: modelId ? `会话 #${panelCounter}` : '选择模型',
    closing: false,
  }
}

export const useLayoutStore = defineStore('layout', () => {
  const layoutMode = ref<LayoutMode>('horizontal')
  const splitRatio = ref(50) // percentage for primary split
  const activePanelId = ref<string | null>(null)

  // Initialize with 4 panels upfront so webviews are never destroyed on layout switch
  const panels = ref<PanelState[]>([
    createPanel('deepseek'),
    createPanel('kimi'),
    createPanel(null),
    createPanel(null),
  ])

  const activePanel = computed(() =>
    panels.value.find(p => p.id === activePanelId.value) || panels.value[0]
  )

  const panelCount = computed(() => {
    switch (layoutMode.value) {
      case 'single': return 1
      case 'horizontal': return 2
      case 'vertical': return 2
      case 'quad': return 4
    }
  })

  function setLayout(mode: LayoutMode) {
    layoutMode.value = mode
    const needed = mode === 'single' ? 1 : mode === 'quad' ? 4 : 2

    // Add panels if needed
    while (panels.value.length < needed) {
      panels.value.push(createPanel(null))
    }

    // Set active panel to first if current is beyond visible
    if (!activePanelId.value) {
      activePanelId.value = panels.value[0].id
    }
  }

  async function assignModel(panelId: string, modelId: string) {
    const panel = panels.value.find(p => p.id === panelId)
    if (!panel) return

    // Skip if already showing this model
    if (panel.modelId === modelId) {
      console.log('[assignModel] Already showing', modelId, '- skipped')
      return
    }

    // 1. Save cookies of old model
    if (panel.modelId) {
      const oldModel = panel.modelId
      const oldPartition = `persist:${oldModel}`
      console.log('[assignModel] Saving cookies for', oldModel, 'partition:', oldPartition)
      try {
        const api = (window as any).electronAPI
        console.log('[assignModel] electronAPI available:', !!api, 'saveCookies:', !!api?.saveCookies)
        if (api?.saveCookies) {
          const result = await api.saveCookies(oldModel, oldPartition)
          console.log('[assignModel] saveCookies result:', result)
        }
      } catch (e) {
        console.warn(`[assignModel] Failed to save cookies for ${oldModel}:`, e)
      }
    }

    // 2. Destroy old webview by clearing modelId, then rebuild with new one
    panel.modelId = null
    panel.isLoading = true
    panel.title = '切换中...'

    await nextTick()

    // 3. Assign new model (triggers webview recreation with correct partition)
    panel.modelId = modelId
    panel.title = '会话'

    // 4. Restore saved cookies for the new model
    const newPartition = `persist:${modelId}`
    console.log('[assignModel] Restoring cookies for', modelId, 'partition:', newPartition)
    try {
      const api = (window as any).electronAPI
      if (api?.restoreCookies) {
        const result = await api.restoreCookies(modelId, newPartition)
        console.log('[assignModel] restoreCookies result:', result)
      }
    } catch (e) {
      console.warn(`[assignModel] Failed to restore cookies for ${modelId}:`, e)
    }
  }

  function setPanelLoading(panelId: string, loading: boolean) {
    const panel = panels.value.find(p => p.id === panelId)
    if (panel) {
      panel.isLoading = loading
    }
  }

  function setPanelClosing(panelId: string, closing: boolean) {
    const panel = panels.value.find(p => p.id === panelId)
    if (panel) {
      panel.closing = closing
    }
  }

  function clearPanel(panelId: string) {
    const panel = panels.value.find(p => p.id === panelId)
    if (panel) {
      panel.modelId = null
      panel.isLoading = false
      panel.title = '选择模型'
      panel.closing = false
    }
  }

  function setSplitRatio(ratio: number) {
    splitRatio.value = Math.max(20, Math.min(80, ratio))
  }

  return {
    layoutMode,
    splitRatio,
    panels,
    activePanelId,
    activePanel,
    panelCount,
    setLayout,
    assignModel,
    setPanelLoading,
    setPanelClosing,
    clearPanel,
    setSplitRatio,
  }
})
