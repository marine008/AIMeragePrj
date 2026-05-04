import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { DEFAULT_MODELS, type AIModel } from '../types'

export const useModelStore = defineStore('models', () => {
  const models = ref<AIModel[]>([...DEFAULT_MODELS])

  const getModel = (id: string) => models.value.find(m => m.id === id)

  const addModel = (model: AIModel) => {
    if (!models.value.find(m => m.id === model.id)) {
      models.value.push(model)
    }
  }

  const removeModel = (id: string) => {
    models.value = models.value.filter(m => m.id !== id)
  }

  return { models, getModel, addModel, removeModel }
})
