<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="usage-overlay" @click.self="close">
        <section
          class="usage-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="webdav-usage-title"
        >
          <header class="usage-header">
            <div class="usage-title">
              <h3 id="webdav-usage-title">
                {{ t('backup.usageDialog.title') }}
                <small v-if="usage">{{ usage.month }}</small>
              </h3>
              <p>{{ t('backup.usageDialog.subtitle') }}</p>
            </div>
            <div class="usage-header-actions">
              <button type="button" class="usage-btn" :disabled="!config || pending" @click="refresh">
                {{ t('backup.usageDialog.refresh') }}
              </button>
              <button type="button" class="usage-close" :aria-label="t('backup.usageDialog.closeAria')" @click="close">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
          </header>

          <div class="usage-body" role="status">
            <p v-if="!config" class="usage-hint">{{ t('backup.usageDialog.missingConfig') }}</p>
            <p v-else-if="pending" class="usage-hint">{{ t('backup.usageDialog.loading') }}</p>
            <p v-else-if="failed" class="usage-hint error">{{ t('backup.usageDialog.loadFailed') }}</p>
            <template v-else-if="usage">
              <div class="usage-metrics">
                <div class="metric">
                  <span>{{ t('backup.usageDialog.upload') }}</span>
                  <strong>{{ formatSize(total.submittedBytes) }}</strong>
                </div>
                <div class="metric">
                  <span>{{ t('backup.usageDialog.download') }}</span>
                  <strong>{{ formatSize(total.receivedBytes) }}</strong>
                </div>
              </div>
              <div class="usage-counts">
                <span>{{ t('backup.usageDialog.requests', { count: total.requests }) }}</span>
                <span>{{ t('backup.usageDialog.failures', { count: total.failures }) }}</span>
                <span>{{ t('backup.usageDialog.retries', { count: total.retries }) }}</span>
                <span v-if="total.uncertain" :title="t('backup.usageDialog.uncertainTitle')">
                  {{ t('backup.usageDialog.uncertain', { count: total.uncertain }) }}
                </span>
              </div>
              <table class="usage-table">
                <thead>
                  <tr>
                    <th>{{ t('backup.usageDialog.categoryCol') }}</th>
                    <th>{{ t('backup.usageDialog.upload') }}</th>
                    <th>{{ t('backup.usageDialog.download') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in rows" :key="row.category">
                    <th scope="row">{{ categoryLabel(row.category) }}</th>
                    <td>{{ formatSize(row.submittedBytes) }}</td>
                    <td>{{ formatSize(row.receivedBytes) }}</td>
                  </tr>
                </tbody>
              </table>
              <p class="usage-note">{{ t('backup.usageDialog.note') }}</p>
            </template>
          </div>

          <footer class="usage-footer">
            <span class="usage-footer-label">{{ t('backup.usageDialog.footerLabel') }}</span>
            <span v-if="loading">{{ t('backup.usageDialog.footerLoading') }}</span>
            <span v-else-if="listFailed" class="error">{{ t('backup.usageDialog.footerFailed') }}</span>
            <span v-else-if="!listedAt">{{ t('backup.usageDialog.footerNotLoaded') }}</span>
            <span v-else-if="!entries.length">{{ t('backup.usageDialog.footerEmpty') }}</span>
            <span v-else>
              {{ t('backup.usageDialog.footerSummary', { count: entries.length, size: formatSize(summary.bytes) }) }}
              <template v-if="summary.unknown">{{ t('backup.usageDialog.footerUnknownSize', { count: summary.unknown }) }}</template>
            </span>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  getWebdavUsage,
  type LegadoWebdavBackupEntry,
  type WebdavUsage,
  type WebdavUsageConfig,
} from '../api/webdav'
import { backupSummary, formatSize, summarizeUsage, type UsageCategory } from '../utils/webdavUsage'
import { t } from '../i18n'

function categoryLabel(category: UsageCategory): string {
  switch (category) {
    case 'backup':
      return t('backup.usageDialog.catBackup')
    case 'progress':
      return t('backup.usageDialog.catProgress')
    default:
      return t('backup.usageDialog.catOther')
  }
}

const props = defineProps<{
  open: boolean
  config: WebdavUsageConfig | null
  entries: LegadoWebdavBackupEntry[]
  listedAt: Date | null
  loading: boolean
  listFailed: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const summary = computed(() => backupSummary(props.entries))
const usage = ref<WebdavUsage | null>(null)
const stats = computed(() => summarizeUsage(usage.value?.categories ?? []))
const total = computed(() => stats.value.total)
// 始终展示备份恢复、进度同步、其他三个分类，即使某项本月没有活动
const rows = computed(() => stats.value.rows)
const pending = ref(false)
const failed = ref(false)
let revision = 0

function close() {
  emit('update:open', false)
}

async function refresh() {
  const current = ++revision
  usage.value = null
  failed.value = false
  pending.value = Boolean(props.config)
  if (!props.config) return
  try {
    const result = await getWebdavUsage({ ...props.config })
    if (revision === current && props.open) usage.value = result
  } catch {
    if (revision === current && props.open) failed.value = true
  } finally {
    if (revision === current) pending.value = false
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') close()
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      void refresh()
      window.addEventListener('keydown', onKeydown)
    } else {
      revision++
      pending.value = false
      window.removeEventListener('keydown', onKeydown)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  revision++
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
.usage-overlay {
  position: fixed;
  inset: 0;
  z-index: var(--z-nested-overlay);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-5);
  background: rgba(15, 23, 42, 0.5);
  backdrop-filter: blur(4px);
}

.usage-dialog {
  width: min(460px, 100%);
  max-height: min(80vh, 560px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-xl);
  font-variant-numeric: tabular-nums;
}

.usage-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-5) var(--space-5) var(--space-4);
  border-bottom: 1px solid var(--color-divider);
}

.usage-title h3 {
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
  font-size: var(--text-lg);
  font-weight: 700;
}

.usage-title small {
  color: var(--color-text-secondary);
  font-size: var(--text-xs);
  font-weight: 500;
}

.usage-title p {
  margin-top: 4px;
  color: var(--color-text-tertiary);
  font-size: var(--text-xs);
}

.usage-header-actions {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  flex-shrink: 0;
}

.usage-btn {
  min-height: 30px;
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-md);
  background: var(--color-bg-sunken);
  color: var(--color-text);
  font: inherit;
  font-size: var(--text-xs);
  font-weight: 600;
  cursor: pointer;
  transition: background var(--duration-fast), border-color var(--duration-fast);
}

.usage-btn:hover:not(:disabled) {
  background: var(--color-bg-hover);
  border-color: var(--color-border);
}

.usage-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.usage-close {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: var(--radius-md);
  background: none;
  color: var(--color-text-secondary);
  cursor: pointer;
}

.usage-close:hover {
  background: var(--color-bg-hover);
}

.usage-close svg {
  width: 16px;
  height: 16px;
}

.usage-body {
  display: grid;
  gap: var(--space-3);
  padding: var(--space-4) var(--space-5);
  overflow-y: auto;
}

.usage-hint,
.usage-note {
  color: var(--color-text-secondary);
  font-size: var(--text-xs);
  line-height: 1.6;
}

.usage-note {
  color: var(--color-text-tertiary);
}

.error {
  color: var(--color-danger);
}

.usage-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2);
}

.metric {
  display: grid;
  gap: 4px;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  background: var(--color-bg-sunken);
}

.metric span {
  color: var(--color-text-secondary);
  font-size: var(--text-xs);
}

.metric strong {
  color: var(--color-text);
  font-size: var(--text-2xl);
  font-weight: 700;
  line-height: 1.2;
}

.usage-counts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-4);
  color: var(--color-text-secondary);
  font-size: var(--text-xs);
}

.usage-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-xs);
}

.usage-table th,
.usage-table td {
  padding: var(--space-2) 0;
  border-bottom: 1px solid var(--color-divider);
  text-align: right;
  font-weight: 400;
}

.usage-table tr:last-child th,
.usage-table tr:last-child td {
  border-bottom: none;
}

.usage-table thead th {
  padding-top: 0;
  color: var(--color-text-tertiary);
}

.usage-table th:first-child {
  text-align: left;
}

.usage-table tbody th {
  color: var(--color-text);
  font-weight: 600;
}

.usage-table td {
  color: var(--color-text-secondary);
}

.usage-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-5);
  border-top: 1px solid var(--color-divider);
  background: var(--color-bg-sunken);
  color: var(--color-text-secondary);
  font-size: var(--text-xs);
}

.usage-footer-label {
  color: var(--color-text);
  font-weight: 600;
}
</style>