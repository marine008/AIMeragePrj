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

  function assignModel(panelId: string, modelId: string) {
    const panel = panels.value.find(p => p.id === panelId)
    if (panel) {
      panel.modelId = modelId
      panel.isLoading = true
      panel.title = `会话`
    }
  }

  function setPanelLoading(panelId: string, loading: boolean) {
    const panel = panels.value.find(p => p.id === panelId)
    if (panel) {
      panel.isLoading = loading
    }
  }

  function clearPanel(panelId: string) {
    const panel = panels.value.find(p => p.id === panelId)
    if (panel) {
      panel.modelId = null
      panel.isLoading = false
      panel.title = '选择模型'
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
    clearPanel,
    setSplitRatio,
  }
})
