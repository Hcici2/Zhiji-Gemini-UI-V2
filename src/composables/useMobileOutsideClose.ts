import { onBeforeUnmount, onMounted, type Ref } from 'vue'

/**
 * 移动端底部批量弹层坞「点击其他区域自动收回」：
 * - 保留点击弹层内部、下拉/日历弹层、确认弹窗、列表可勾选项及切换按钮本身不误关；
 * - 点击页面其余任意空白或非勾选区域时自动收回。
 */
export function useBatchOutsideDismiss(
  active: Ref<boolean>,
  itemSelectors: string,
  onDismiss: () => void
) {
  function handlePointerDown(e: PointerEvent) {
    if (!active.value) return
    const target = e.target as HTMLElement | null
    if (!target) return
    const keepOpenSelector = [
      '.mobile-bottom-batch-dock',
      '.zh-select-menu',
      '.zh-dp-popover',
      '.zh-confirm-backdrop',
      '[data-batch-toggle]',
      itemSelectors
    ]
      .filter(Boolean)
      .join(', ')
    if (target.closest(keepOpenSelector)) return
    onDismiss()
  }

  onMounted(() => {
    document.addEventListener('pointerdown', handlePointerDown, true)
  })

  onBeforeUnmount(() => {
    document.removeEventListener('pointerdown', handlePointerDown, true)
  })
}
