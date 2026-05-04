<template>
  <header class="drag-region flex items-center justify-between h-[44px] px-5 bg-surface-raised border-b border-surface-border shrink-0">
    <!-- Left: Logo -->
    <div class="no-drag flex items-center gap-2.5">
      <div class="w-[26px] h-[26px] rounded-md bg-brand flex items-center justify-center">
        <span class="text-white text-[10px] font-bold">AI</span>
      </div>
      <span class="text-text-primary text-[15px] font-semibold tracking-tight">AIMerge</span>
    </div>

    <!-- Center: Layout Switcher (icon only, order: 单窗/上下/左右/四格) -->
    <div class="no-drag flex items-center gap-0.5 p-0.5 rounded-lg bg-surface-muted">
      <button
        v-for="mode in layoutModes"
        :key="mode.value"
        @click="layoutStore.setLayout(mode.value)"
        :title="mode.label"
        :class="[
          'flex items-center justify-center w-[30px] h-[26px] rounded-md transition-all duration-150',
          layoutStore.layoutMode === mode.value
            ? 'bg-brand text-white shadow-sm'
            : 'text-text-muted hover:text-text-secondary hover:bg-surface-overlay'
        ]"
      >
        <component :is="mode.icon" class="w-[14px] h-[14px]" />
      </button>
    </div>

    <!-- Right: Window Controls only (no new session / settings) -->
    <div class="no-drag flex items-center gap-1">
      <button class="p-1.5 rounded hover:bg-surface-muted transition-colors" title="最小化" @click="minimize">
        <MinusIcon class="w-3.5 h-3.5 text-text-muted" />
      </button>
      <button class="p-1.5 rounded hover:bg-surface-muted transition-colors" title="最大化" @click="maximize">
        <MaximizeIcon class="w-3.5 h-3.5 text-text-muted" />
      </button>
      <button class="p-1.5 rounded hover:bg-red-500/20 transition-colors group" title="关闭" @click="closeWin">
        <XIcon class="w-3.5 h-3.5 text-text-muted group-hover:text-red-400" />
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
import { useLayoutStore } from '../stores/layout'
import type { LayoutMode } from '../types'
import { h, type FunctionalComponent } from 'vue'

// Icon: Single window (square)
const SquareIcon: FunctionalComponent = () =>
  h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, [
    h('rect', { x: '3', y: '3', width: '18', height: '18', rx: '2' }),
  ])

// Icon: Vertical split (top/bottom - two horizontal bars)
const RowsIcon: FunctionalComponent = () =>
  h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, [
    h('rect', { x: '3', y: '3', width: '18', height: '7', rx: '1' }),
    h('rect', { x: '3', y: '14', width: '18', height: '7', rx: '1' }),
  ])

// Icon: Horizontal split (left/right - two vertical columns)
const ColumnsIcon: FunctionalComponent = () =>
  h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, [
    h('rect', { x: '3', y: '3', width: '7', height: '18', rx: '1' }),
    h('rect', { x: '14', y: '3', width: '7', height: '18', rx: '1' }),
  ])

// Icon: Quad grid (2x2)
const GridIcon: FunctionalComponent = () =>
  h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, [
    h('rect', { x: '3', y: '3', width: '7', height: '7', rx: '1' }),
    h('rect', { x: '14', y: '3', width: '7', height: '7', rx: '1' }),
    h('rect', { x: '3', y: '14', width: '7', height: '7', rx: '1' }),
    h('rect', { x: '14', y: '14', width: '7', height: '7', rx: '1' }),
  ])

// Window control icons
const MinusIcon: FunctionalComponent = () =>
  h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2' }, [
    h('line', { x1: '5', y1: '12', x2: '19', y2: '12' }),
  ])

const MaximizeIcon: FunctionalComponent = () =>
  h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2' }, [
    h('rect', { x: '3', y: '3', width: '18', height: '18', rx: '2' }),
  ])

const XIcon: FunctionalComponent = () =>
  h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' }, [
    h('line', { x1: '18', y1: '6', x2: '6', y2: '18' }),
    h('line', { x1: '6', y1: '6', x2: '18', y2: '18' }),
  ])

const layoutStore = useLayoutStore()

// Order: 单窗 → 上下 → 左右 → 四格
const layoutModes: { value: LayoutMode; label: string; icon: FunctionalComponent }[] = [
  { value: 'single', label: '单窗', icon: SquareIcon },
  { value: 'vertical', label: '上下', icon: RowsIcon },
  { value: 'horizontal', label: '左右', icon: ColumnsIcon },
  { value: 'quad', label: '四格', icon: GridIcon },
]

function minimize() {
  (window as any).electronAPI?.minimize()
}
function maximize() {
  (window as any).electronAPI?.maximize()
}
function closeWin() {
  (window as any).electronAPI?.close()
}
</script>
