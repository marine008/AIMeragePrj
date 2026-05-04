import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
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

    // 1. If panel already has a model, save its cookies before switching
    if (panel.modelId && panel.modelId !== modelId) {
      const oldModel = panel.modelId
      // partition naming convention: persist:{modelId}
      const oldPartition = `persist:${oldModel}`
      try {
        if ((window as any).electronAPI?.saveCookies) {
          await (window as any).electronAPI.saveCookies(oldModel, oldPartition)
        }
      } catch (e) {
        console.warn(`Failed to save cookies for ${oldModel}:`, e)
      }
    }

    // 2. Switch model
    panel.modelId = modelId
    panel.isLoading = true
    panel.title = `会话`

    // 3. Restore saved cookies for the new model
    const newPartition = `persist:${modelId}`
    try {
      if ((window as any).electronAPI?.restoreCookies) {
        await (window as any).electronAPI.restoreCookies(modelId, newPartition)
      }
    } catch (e) {
      console.warn(`Failed to restore cookies for ${modelId}:`, e)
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
