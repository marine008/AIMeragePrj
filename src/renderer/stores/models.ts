import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { DEFAULT_MODELS, type AIModel } from '../types'

export const useModelStore = defineStore('models', () => {
  const models = ref<AIModel[]>([...DEFAULT_MODELS])

  const getModel = (id: string) => models.value.find(m => m.id === id)

  const addModel = (model: AIModel) => {
    if (!models.value.find(m => m.id === model.id)) {
      models.value.push(model)
      // Also register in cookies.json so the main process knows about it
      const api = (window as any).electronAPI
      if (api?.registerModel) {
        api.registerModel(model.id, model.name, model.url).then((result: any) => {
          if (result?.success) {
            console.log(`[models] Registered ${model.id} in cookies.json`)
          } else {
            console.warn(`[models] Failed to register ${model.id}:`, result?.error)
          }
        })
      }
    }
  }

  const removeModel = (id: string) => {
    models.value = models.value.filter(m => m.id !== id)
  }

  return { models, getModel, addModel, removeModel }
})
