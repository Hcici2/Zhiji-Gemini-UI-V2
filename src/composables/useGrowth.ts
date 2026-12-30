import { computed, type Ref } from 'vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { monthlyGrowth } from '../utils/growth'

export function useGrowth(month:Ref<string>) {
  const store = useZhijiStore()
  return computed(() => monthlyGrowth(month.value,store.todayStr.value,{
    plans:store.todoHabits.value,logs:store.focusSessions.value,
    notes:store.knowledgeNotes.value,files:store.attachments.value,reviews:store.reviews.value
  }))
}
