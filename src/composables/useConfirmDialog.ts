import { reactive } from 'vue'

export type ConfirmTone = 'default' | 'danger'

export interface ConfirmOptions {
  title?: string
  message: string
  confirmText?: string
  cancelText?: string
  tone?: ConfirmTone
}

interface ConfirmState {
  open: boolean
  title: string
  message: string
  confirmText: string
  cancelText: string
  tone: ConfirmTone
}

const state = reactive<ConfirmState>({
  open: false,
  title: '请确认操作',
  message: '',
  confirmText: '确定',
  cancelText: '取消',
  tone: 'default',
})

let resolver: ((value: boolean) => void) | null = null

export function askConfirm(options: ConfirmOptions | string): Promise<boolean> {
  if (resolver) {
    resolver(false)
    resolver = null
  }
  const normalized: ConfirmOptions = typeof options === 'string' ? { message: options } : options
  state.title = normalized.title || (normalized.tone === 'danger' ? '敏感操作确认' : '请确认操作')
  state.message = normalized.message
  state.confirmText = normalized.confirmText || (normalized.tone === 'danger' ? '确认执行' : '确定')
  state.cancelText = normalized.cancelText || '取消'
  state.tone = normalized.tone || 'default'
  state.open = true

  return new Promise<boolean>((resolve) => {
    resolver = resolve
  })
}

export function resolveConfirm(result: boolean): void {
  state.open = false
  if (resolver) {
    const fn = resolver
    resolver = null
    fn(result)
  }
}

export function useConfirmDialogState() {
  return {
    state,
    resolveConfirm,
  }
}
