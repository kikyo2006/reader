<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="modelValue" class="modal-overlay" @click="close"></div>
    </Transition>
    <Transition name="scale">
      <div v-if="modelValue" class="modal-container" @click.self="close">
        <section class="webdav-modal">
          <header class="modal-header">
            <div>
              <h2>{{ t('settings.backup.title') }}</h2>
              <p class="subtitle">{{ t('settings.backup.action') }}</p>
            </div>
            <button class="icon-btn" @click="close" :aria-label="t('common.close')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </header>

          <nav class="backup-tabs" :aria-label="t('backup.tabsAria')">
            <button
              type="button"
              :class="{ active: activeBackupTab === 'local' }"
              @click="activeBackupTab = 'local'"
            >{{ t('backup.localTab') }}</button>
            <button
              type="button"
              :class="{ active: activeBackupTab === 'webdav' }"
              @click="activeBackupTab = 'webdav'"
            >{{ t('backup.webdavTab') }}</button>
          </nav>

          <div v-if="!webdavAvailable" class="notice warning">
            <strong>{{ unavailableTitle }}</strong>
            <span>{{ unavailableMessage }}</span>
          </div>

          <template v-else>
            <div v-show="activeBackupTab === 'webdav'" class="backup-tab-content remote-tab-content">
            <section class="remote-backup-panel">
              <div class="panel-heading">
                <div>
                  <h3>{{ t('backup.webdavTitle') }}</h3>
                  <p>{{ t('backup.webdavDesc') }}</p>
                </div>
                <div class="panel-heading-actions">
                  <button class="action-btn" :disabled="remoteWorking" @click="testRemote">
                    {{ remoteWorking && remoteAction === 'test' ? t('backup.testing') : t('backup.testConnection') }}
                  </button>
                  <template v-if="isTauriRuntime()">
                    <button class="action-btn" type="button" @click="usageOpen = true">{{ t('backup.monthlyUsage') }}</button>
                    <WebdavUsageDialog
                      v-model:open="usageOpen"
                      :config="usageConfig"
                      :entries="remoteBackups"
                      :loading="remoteLoading"
                      :listed-at="listedAt"
                      :list-failed="listFailed"
                    />
                  </template>
                </div>
              </div>
              <div class="remote-config-grid">
                <input v-model.trim="remoteDraft.url" type="url" autocomplete="url" :placeholder="t('backup.urlPlaceholder')">
                <input v-model.trim="remoteDraft.account" type="text" autocomplete="username" :placeholder="t('backup.accountPlaceholder')">
                <input v-model="remoteDraft.password" type="password" autocomplete="current-password" :placeholder="t('backup.passwordPlaceholder')">
                <input v-model.trim="remoteDraft.directory" type="text" :placeholder="t('backup.directoryPlaceholder')">
              </div>
              <div class="remote-actions">
                <button class="action-btn primary" :disabled="remoteWorking" @click="saveRemoteConfig">
                  {{ t('backup.saveConfig') }}
                </button>
                <button class="action-btn" :disabled="remoteWorking || !remoteConfigured" @click="uploadRemoteBackup">
                  {{ remoteWorking && remoteAction === 'upload' ? t('backup.uploading') : t('backup.backupToWebdav') }}
                </button>
                <button class="action-btn" :disabled="remoteWorking || !remoteConfigured" @click="loadRemoteBackups">
                  {{ t('backup.refreshWebdav') }}
                </button>
              </div>
              <div class="sync-progress-toggle">
                <div class="setting-switch-copy">
                  <span>{{ t('backup.syncProgress') }}</span>
                  <small>{{ appStore.legadoSyncEnabled ? t('backup.syncProgressOnDesc') : t('backup.syncProgressOffDesc') }}</small>
                </div>
                <button
                  class="switch-control"
                  :class="{ on: appStore.legadoSyncEnabled }"
                  type="button"
                  role="switch"
                  :aria-checked="appStore.legadoSyncEnabled"
                  :aria-label="t('backup.syncProgressAria')"
                  @click="appStore.setLegadoSyncEnabled(!appStore.legadoSyncEnabled)"
                ><span></span></button>
              </div>
              <div class="sync-progress-toggle prompt-toggle">
                <div class="setting-switch-copy">
                  <span>{{ t('backup.syncPrompt') }}</span>
                  <small>{{ appStore.legadoSyncPrompt ? t('backup.syncPromptOnDesc') : t('backup.syncPromptOffDesc') }}</small>
                </div>
                <button
                  class="switch-control"
                  :class="{ on: appStore.legadoSyncPrompt }"
                  type="button"
                  role="switch"
                  :aria-checked="appStore.legadoSyncPrompt"
                  :aria-label="t('backup.syncPromptAria')"
                  :disabled="!appStore.legadoSyncEnabled"
                  @click="appStore.setLegadoSyncPrompt(!appStore.legadoSyncPrompt)"
                ><span></span></button>
              </div>
              <div v-if="remoteError" class="notice error remote-error">{{ remoteError }}</div>
              <div v-if="remoteLoading" class="empty-state compact-empty">{{ t('backup.loadingWebdav') }}</div>
              <div v-else-if="listedAt && remoteBackups.length === 0" class="empty-state compact-empty">{{ t('backup.emptyWebdav') }}</div>
              <div v-else-if="remoteBackups.length" class="remote-backup-list">
                <div v-for="entry in remoteBackups" :key="entry.name" class="remote-backup-row">
                  <div class="remote-backup-info">
                    <strong>{{ entry.name }}</strong>
                    <small>{{ knownSize(entry) ? formatSize(entry.size) : t('backup.unknownSize') }} · {{ formatDate(entry.lastModified) }}</small>
                  </div>
                  <div class="file-actions">
                    <button class="mini-btn" :disabled="remoteWorking" @click="restoreRemoteBackup(entry)">{{ t('backup.restore') }}</button>
                    <button class="mini-btn" :disabled="remoteWorking" @click="downloadRemoteBackup(entry)">{{ t('backup.download') }}</button>
                    <button class="mini-btn danger" :disabled="remoteWorking" @click="deleteRemoteBackup(entry)">{{ t('backup.delete') }}</button>
                  </div>
                </div>
              </div>
            </section>
            </div>

            <div v-show="activeBackupTab === 'local'" class="backup-tab-content local-tab-content">
            <div class="backup-location">
              <span class="backup-location-label">{{ t('backup.backupDir') }}</span>
              <code class="backup-location-path">{{ backupPath || t('common.loading') }}</code>
              <button class="action-btn" :disabled="!backupPath" @click="openFolder">
                {{ t('backup.openInFolder') }}
              </button>
            </div>

            <div class="toolbar">
              <div class="toolbar-left">
                <button class="action-btn primary" :disabled="working" @click="createBackup">
                  {{ t('backup.backupCurrentData') }}
                </button>
                <button class="action-btn" :disabled="working || loading" @click="loadFiles(currentPath)">
                  {{ t('backup.refreshList') }}
                </button>
                <button class="action-btn" :disabled="working" @click="triggerUpload">
                  {{ t('backup.uploadFile') }}
                </button>
                <input
                  ref="fileInputRef"
                  type="file"
                  multiple
                  accept=".json,.zip,application/json,application/zip"
                  class="hidden-input"
                  @change="handleUpload"
                />
              </div>
              <button
                class="action-btn danger"
                :disabled="working || selectedPaths.length === 0"
                @click="removeSelected"
              >
                {{ t('backup.deleteSelected') }}
              </button>
            </div>

            <div class="path-bar">
              <span class="path-label">{{ t('backup.currentDir') }}</span>
              <code>{{ currentPath }}</code>
            </div>

            <div v-if="errorMessage" class="notice error">
              <strong>{{ t('backup.loadFailed') }}</strong>
              <span>{{ errorMessage }}</span>
            </div>

            <div class="file-list">
              <div v-if="loading" class="empty-state">{{ t('backup.loadingFiles') }}</div>
              <div v-else-if="entries.length === 0" class="empty-state">{{ t('backup.emptyDir') }}</div>
              <div v-else v-for="entry in entries" :key="entry.path" class="file-row">
                <label class="file-check" v-if="!entry.toParent">
                  <input
                    type="checkbox"
                    :checked="selectedPaths.includes(entry.path)"
                    @change="toggleSelection(entry.path)"
                  />
                </label>
                <span v-else class="file-check placeholder"></span>

                <button
                  class="file-main"
                  :class="{ directory: entry.isDirectory }"
                  @click="openEntry(entry)"
                >
                  <span class="file-icon">{{ entry.isDirectory ? '📁' : '📄' }}</span>
                  <span class="file-name">{{ entry.name }}</span>
                </button>

                <span class="file-meta">{{ entry.isDirectory ? t('backup.directoryType') : formatSize(entry.size) }}</span>
                <span class="file-meta">{{ formatDate(entry.lastModified) }}</span>

                <div class="file-actions">
                  <button
                    v-if="!entry.isDirectory && isBackupFile(entry.name)"
                    class="mini-btn"
                    :disabled="working"
                    @click="restoreBackup(entry)"
                  >
                    {{ t('backup.restore') }}
                  </button>
                  <button
                    v-if="!entry.isDirectory"
                    class="mini-btn"
                    :disabled="working"
                    @click="downloadEntry(entry)"
                  >
                    {{ t('backup.download') }}
                  </button>
                  <button
                    v-if="!entry.toParent"
                    class="mini-btn danger"
                    :disabled="working"
                    @click="removeEntry(entry)"
                  >
                    {{ t('backup.delete') }}
                  </button>
                </div>
              </div>
            </div>
            </div>
          </template>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { isTauriRuntime } from '../api/transport'
import WebdavUsageDialog from './WebdavUsageDialog.vue'
import { formatSize, knownSize } from '../utils/webdavUsage'
import { useAppStore } from '../stores/app'
import { toError } from '../api/invoke'
import { t } from '../i18n'
import {
  createWebdavBackupArchive,
  deleteWebdavFile,
  deleteWebdavFileList,
  getWebdavBackupArchive,
  getWebdavFileList,
  getWebdavFileText,
  getWebdavHome,
  openWebdavFolder,
  testLegadoWebdav,
  listLegadoWebdavBackups,
  uploadLegadoWebdavBackup,
  saveLegadoWebdavBackupAs,
  getLegadoWebdavBackupArchive,
  deleteLegadoWebdavBackup,
  saveWebdavFileAs,
  type LegadoWebdavBackupEntry,
  type LegadoWebdavConfig,
  type WebdavFileEntry,
  uploadFilesToWebdav,
} from '../api/webdav'
import {
  createCompatibleBackupArchiveFiles,
  parseCompatibleBackupArchive,
  createWebdavBackupPayload,
  parseWebdavBackup,
  restoreWebdavBackup,
  type RestorePhase,
  type RestoreReport,
  type SkippedEntryReport,
} from '../utils/webdavBackup'

type EntryRow = WebdavFileEntry & { toParent?: boolean }

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

const appStore = useAppStore()
const fileInputRef = ref<HTMLInputElement | null>(null)
const activeBackupTab = ref<'local' | 'webdav'>('local')
const currentPath = ref('/')
const entries = ref<EntryRow[]>([])
const selectedPaths = ref<string[]>([])
const loading = ref(false)
const working = ref(false)
const errorMessage = ref('')
const backupPath = ref('')
const remoteDraft = ref<LegadoWebdavConfig>({ ...appStore.legadoWebdavConfig })
const remoteBackups = ref<LegadoWebdavBackupEntry[]>([])
const remoteLoading = ref(false)
const listedAt = ref<Date | null>(null)
const listFailed = ref(false)
let listRevision = 0
const remoteWorking = ref(false)
const remoteAction = ref<'test' | 'upload' | 'restore' | 'download' | 'delete' | ''>('')
const remoteError = ref('')
const usageOpen = ref(false)
const remoteConfigured = computed(() => Boolean(
  remoteDraft.value.url.trim() && remoteDraft.value.account.trim() && remoteDraft.value.password,
))

const usageConfig = computed(() => {
  const { url, account, directory } = remoteDraft.value
  return url.trim() && account.trim() ? { url, account, directory } : null
})

// Single-user desktop: WebDAV backup is always available.
const webdavAvailable = computed(() => true)

const unavailableTitle = computed(() => '')

const unavailableMessage = computed(() => '')

// 每次编辑都使旧请求失效，包括切换后又切回原账号的情况。
watch([remoteDraft, () => props.modelValue], () => {
  listRevision++
  remoteBackups.value = []
  listedAt.value = null
  listFailed.value = false
  remoteLoading.value = false
  remoteError.value = ''
}, { deep: true, flush: 'sync' })

watch(
  () => props.modelValue,
  (visible) => {
    if (visible && webdavAvailable.value) {
      remoteDraft.value = { ...appStore.legadoWebdavConfig }
      void loadFiles(currentPath.value)
      getWebdavHome()
        .then((home) => { backupPath.value = home.path })
        .catch(() => { backupPath.value = '' })
      if (remoteConfigured.value) void loadRemoteBackups()
    }
    if (!visible) {
      usageOpen.value = false
      errorMessage.value = ''
      selectedPaths.value = []
    }
  },
  { immediate: true },
)

function close() {
  emit('update:modelValue', false)
}

async function openFolder() {
  try {
    await openWebdavFolder()
  } catch (error) {
    appStore.showToast(errorMessageOf(error, t('backup.openFolderFailed')), 'error')
  }
}

function isBackupFile(name: string) {
  const lowerName = name.toLowerCase()
  return lowerName.endsWith('.json') || lowerName.endsWith('.zip')
}

function saveRemoteConfig() {
  appStore.setLegadoWebdavConfig({ ...remoteDraft.value, directory: remoteDraft.value.directory?.trim() || 'legado' })
  appStore.showToast(t('backup.configSaved'), 'success')
  remoteError.value = ''
}

async function testRemote() {
  remoteWorking.value = true
  remoteAction.value = 'test'
  remoteError.value = ''
  try {
    await testLegadoWebdav(remoteDraft.value)
    saveRemoteConfig()
    appStore.showToast(t('backup.connectSuccess'), 'success')
    await loadRemoteBackups()
  } catch (error) {
    remoteError.value = errorMessageOf(error, t('backup.connectFailed'))
  } finally {
    remoteWorking.value = false
    remoteAction.value = ''
  }
}

async function loadRemoteBackups() {
  if (!remoteConfigured.value) return
  const revision = ++listRevision
  remoteLoading.value = true
  remoteError.value = ''
  listFailed.value = false
  try {
    const entries = await listLegadoWebdavBackups({ ...remoteDraft.value })
    if (revision !== listRevision) return
    remoteBackups.value = entries
    listedAt.value = new Date()
  } catch {
    if (revision !== listRevision) return
    remoteBackups.value = []
    listedAt.value = null
    listFailed.value = true
    remoteError.value = t('backup.loadWebdavFailedHint')
  } finally {
    if (revision === listRevision) remoteLoading.value = false
  }
}

async function uploadRemoteBackup() {
  remoteWorking.value = true
  remoteAction.value = 'upload'
  try {
    saveRemoteConfig()
    const payload = await createWebdavBackupPayload()
    await uploadLegadoWebdavBackup(remoteDraft.value, buildBackupFilename(), createCompatibleBackupArchiveFiles(payload))
    const skipped = payload.skippedLocalBooks?.length || 0
    appStore.showToast(
      skipped
        ? t('backup.uploadedToWebdavSkipped', { skipped })
        : t('backup.uploadedToWebdav'),
      skipped ? 'warning' : 'success',
    )
    await loadRemoteBackups()
  } catch (error) {
    remoteError.value = errorMessageOf(error, t('backup.uploadBackupFailed'))
  } finally {
    remoteWorking.value = false
    remoteAction.value = ''
  }
}

async function downloadRemoteBackup(entry: LegadoWebdavBackupEntry) {
  remoteWorking.value = true
  remoteAction.value = 'download'
  try {
    const result = await saveLegadoWebdavBackupAs(remoteDraft.value, entry.name)
    if (result.saved) {
      appStore.showToast(t('backup.savedToPath', { path: result.path || t('backup.chosenLocation') }), 'success')
    }
  } catch (error) {
    remoteError.value = errorMessageOf(error, t('backup.downloadBackupFailed'))
  } finally {
    remoteWorking.value = false
    remoteAction.value = ''
  }
}

async function restoreRemoteBackup(entry: LegadoWebdavBackupEntry) {
  const ok = await appStore.confirmDialog(t('backup.confirmRestoreRemote', { name: entry.name }), { title: t('backup.confirmRestoreTitle'), danger: true })
  if (!ok) return
  remoteWorking.value = true
  remoteAction.value = 'restore'
  // 解析阶段失败时尚未触碰任何现有数据; 进入 clear 阶段就开始删旧数据了。
  // 用阶段标记而不是单个布尔量 —— 清理阶段还一个字都没写入, 不该报"已开始写入"。
  let phase: RestorePhase | null = null
  try {
    const contents = await getLegadoWebdavBackupArchive(remoteDraft.value, entry.name)
    const result = parseCompatibleBackupArchive(contents)
    const warning = clearAllWarning(result.skipped)
    if (warning && !(await appStore.confirmDialog(warning, { title: t('backup.dataClearedTitle'), danger: true }))) {
      return
    }
    const restored = await restoreWebdavBackup(result.payload, { onPhase: (p) => { phase = p } })
    const skipMessage = formatSkipReport(result.skipped, result.skippedLocalBooks)
      + formatRestoreReport(restored)
    appStore.showToast(
      t('backup.restoreCompleted', { skip: skipMessage }),
      result.skipped.length ? 'warning' : 'success',
    )
    window.setTimeout(() => window.location.reload(), 800)
  } catch (error) {
    remoteError.value = restoreErrorMessage(error, phase)
  } finally {
    remoteWorking.value = false
    remoteAction.value = ''
  }
}

async function deleteRemoteBackup(entry: LegadoWebdavBackupEntry) {
  const ok = await appStore.confirmDialog(t('backup.confirmDeleteBackup', { name: entry.name }), { title: t('backup.confirmDeleteTitle'), danger: true })
  if (!ok) return
  remoteWorking.value = true
  remoteAction.value = 'delete'
  try {
    await deleteLegadoWebdavBackup(remoteDraft.value, entry.name)
    appStore.showToast(t('backup.remoteDeleted'), 'success')
    await loadRemoteBackups()
  } catch (error) {
    remoteError.value = errorMessageOf(error, t('backup.deleteBackupFailed'))
  } finally {
    remoteWorking.value = false
    remoteAction.value = ''
  }
}

/**
 * 一类数据在备份里全部无效时, 恢复会清空它且不写回。这是不可逆的, 必须在
 * 动手前让用户确认, 而不是恢复完再告知。
 */
function clearAllWarning(skipped: SkippedEntryReport[]) {
  const files = skipped.filter((entry) => entry.allSkipped).map((entry) => entry.file)
  if (!files.length) return null
  return t('backup.clearAllWarning', { files: files.join(', ') })
}

/** 汇总恢复时被跳过的条目, 生成 attach 到成功提示后的说明。 */
function formatSkipReport(skipped: SkippedEntryReport[], skippedLocalBooks: number) {
  const parts: string[] = []
  for (const report of skipped) {
    const samples = report.samples.length ? t('backup.skipSampleWrap', { samples: report.samples.join(', ') }) : ''
    parts.push(t('backup.skipInvalidReport', { count: report.count, file: report.file, samples }))
  }
  if (skippedLocalBooks > 0) {
    parts.push(t('backup.skipLocalBooksReport', { count: skippedLocalBooks }))
  }
  return parts.length ? t('backup.skipPrefix', { parts: parts.join(', ') }) : ''
}

/** 恢复时本地书的处理结果：正文不在备份中而未写回的数量，以及被移除的失效条目。 */
function formatRestoreReport(report: RestoreReport) {
  const parts: string[] = []
  if (report.skippedLocalBooks > 0) {
    parts.push(t('backup.restoreSkippedLocal', { count: report.skippedLocalBooks }))
  }
  if (report.removedLocalBooks.length > 0) {
    parts.push(t('backup.restoreRemovedLocal', { count: report.removedLocalBooks.length }))
  }
  return parts.length ? `，${parts.join('；')}` : ''
}

/**
 * 取错误文案。统一走 `toError`：Tauri command 失败时 reject 的是**字符串**
 * （Rust `AppError` 序列化成消息串），直接读 `.message` 永远是 `undefined`，
 * 于是界面只剩兜底文案，用户看不到「备份条目 reader-rust.json 超过 64 MB」
 * 这类真正的原因。
 */
function errorMessageOf(error: unknown, fallback: string) {
  return toError(error, fallback).message
}

/**
 * 恢复失败时的提示。按**阶段**给不同文案:
 * - write: 已写了一半, 现有数据可能被部分覆盖, 必须明确告知(否则用户以为什么都没发生)。
 * - clear: 旧数据已被删但尚未写入任何东西 —— 同样是不完整状态, 但它不是"写入失败",
 *   说成"已开始写入"会让用户误判问题性质。
 * - null (解析/下载阶段): 还没碰过任何数据, 原样报错即可。
 */
function restoreErrorMessage(error: unknown, phase: RestorePhase | null) {
  const message = errorMessageOf(error, t('backup.restoreFailed'))
  if (phase === 'write') {
    return t('backup.restoreWriteFailed', { message })
  }
  if (phase === 'clear') {
    return t('backup.restoreClearFailed', { message })
  }
  return message
}

function formatDate(timestamp: number) {
  if (!timestamp) return '-'
  return new Date(timestamp).toLocaleString()
}

function toParentPath(path: string) {
  if (path === '/' || !path) return '/'
  const parts = path.split('/').filter(Boolean)
  parts.pop()
  return parts.length ? `/${parts.join('/')}` : '/'
}

function toggleSelection(path: string) {
  if (selectedPaths.value.includes(path)) {
    selectedPaths.value = selectedPaths.value.filter((item) => item !== path)
  } else {
    selectedPaths.value = selectedPaths.value.concat(path)
  }
}

async function loadFiles(path = '/') {
  loading.value = true
  errorMessage.value = ''
  try {
    const list = await getWebdavFileList(path)
    currentPath.value = path
    selectedPaths.value = []
    const rows: EntryRow[] = path !== '/'
      ? [{
          name: '..',
          size: 0,
          path: toParentPath(path),
          lastModified: 0,
          isDirectory: true,
          toParent: true,
        }]
      : []
    rows.push(...list.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1
      return a.name.localeCompare(b.name)
    }))
    entries.value = rows
  } catch (error) {
    errorMessage.value = errorMessageOf(error, t('backup.listLocalFailed'))
    entries.value = []
  } finally {
    loading.value = false
  }
}

function openEntry(entry: EntryRow) {
  if (entry.isDirectory) {
    void loadFiles(entry.path)
  }
}

function triggerUpload() {
  fileInputRef.value?.click()
}

async function handleUpload(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || [])
  if (!files.length) return
  working.value = true
  try {
    await uploadFilesToWebdav(
      files.map((file) => ({ file, name: file.name })),
      currentPath.value,
    )
    appStore.showToast(t('backup.fileUploaded'), 'success')
    await loadFiles(currentPath.value)
  } catch (error) {
    appStore.showToast(errorMessageOf(error, t('backup.uploadFailed')), 'error')
  } finally {
    working.value = false
    input.value = ''
  }
}

function buildBackupFilename() {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `backup${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-reader-desktop-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.zip`
}

async function createBackup() {
  working.value = true
  try {
    const payload = await createWebdavBackupPayload()
    await createWebdavBackupArchive(
      createCompatibleBackupArchiveFiles(payload),
      buildBackupFilename(),
      '/backups',
    )
    const skipped = payload.skippedLocalBooks?.length || 0
    appStore.showToast(
      skipped
        ? t('backup.localSavedSkipped', { skipped })
        : t('backup.localSaved'),
      skipped ? 'warning' : 'success',
    )
    await loadFiles('/backups')
  } catch (error) {
    appStore.showToast(errorMessageOf(error, t('backup.backupFailed')), 'error')
  } finally {
    working.value = false
  }
}

async function downloadEntry(entry: EntryRow) {
  working.value = true
  try {
    const result = await saveWebdavFileAs(entry.path)
    if (result.saved) {
      appStore.showToast(t('backup.savedToPath', { path: result.path || t('backup.chosenLocation') }), 'success')
    }
  } catch (error) {
    appStore.showToast(errorMessageOf(error, t('backup.downloadFailed')), 'error')
  } finally {
    working.value = false
  }
}

async function removeEntry(entry: EntryRow) {
  const ok = await appStore.confirmDialog(t('backup.confirmDeleteBackup', { name: entry.name }), { title: t('backup.confirmDeleteFileTitle'), danger: true })
  if (!ok) return
  working.value = true
  try {
    await deleteWebdavFile(entry.path)
    appStore.showToast(t('backup.fileDeleted'), 'success')
    await loadFiles(currentPath.value)
  } catch (error) {
    appStore.showToast(errorMessageOf(error, t('backup.deleteFailed')), 'error')
  } finally {
    working.value = false
  }
}

async function removeSelected() {
  if (!selectedPaths.value.length) return
  const ok = await appStore.confirmDialog(t('backup.confirmBatchDelete', { count: selectedPaths.value.length }), { title: t('backup.batchDeleteTitle'), danger: true })
  if (!ok) return
  working.value = true
  try {
    await deleteWebdavFileList(selectedPaths.value)
    appStore.showToast(t('backup.selectedDeleted'), 'success')
    await loadFiles(currentPath.value)
  } catch (error) {
    appStore.showToast(errorMessageOf(error, t('backup.batchDeleteFailed')), 'error')
  } finally {
    working.value = false
  }
}

async function restoreBackup(entry: EntryRow) {
  const ok = await appStore.confirmDialog(t('backup.confirmRestoreLocal', { name: entry.name }), { title: t('backup.confirmRestoreTitle'), danger: true })
  if (!ok) {
    return
  }

  working.value = true
  // 同上: 用阶段标记区分「已删尚未写」与「写了一半」。
  let phase: RestorePhase | null = null
  try {
    const result = entry.name.toLowerCase().endsWith('.zip')
      ? parseCompatibleBackupArchive(await getWebdavBackupArchive(entry.path))
      : {
          payload: parseWebdavBackup(await getWebdavFileText(entry.path)),
          format: 'reader' as const,
          skippedLocalBooks: 0,
          skipped: [],
        }
    const warning = clearAllWarning(result.skipped)
    if (warning && !(await appStore.confirmDialog(warning, { title: t('backup.dataClearedTitle'), danger: true }))) {
      working.value = false
      return
    }
    const restored = await restoreWebdavBackup(result.payload, { onPhase: (p) => { phase = p } })
    const skipMessage = formatSkipReport(result.skipped, result.skippedLocalBooks)
      + formatRestoreReport(restored)
    appStore.showToast(
      t('backup.restoreCompleted', { skip: skipMessage }),
      result.skipped.length ? 'warning' : 'success',
    )
    window.setTimeout(() => {
      window.location.reload()
    }, 800)
  } catch (error) {
    appStore.showToast(restoreErrorMessage(error, phase), 'error')
    working.value = false
  }
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(6px);
  z-index: var(--z-overlay);
}

.modal-container {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-6);
}

.webdav-modal {
  width: min(980px, 100%);
  max-height: min(88vh, 920px);
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-xl);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.backup-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 3px;
  margin: var(--space-4) var(--space-6) 0;
  padding: 3px;
  border-radius: var(--radius-lg);
  background: var(--color-bg-sunken);
}

.backup-tabs button {
  min-height: 38px;
  border-radius: calc(var(--radius-lg) - 3px);
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  font-weight: 600;
  transition: background var(--duration-fast), color var(--duration-fast), box-shadow var(--duration-fast), transform var(--duration-fast);
}

.backup-tabs button:hover:not(.active) {
  background: var(--color-bg-hover);
  color: var(--color-text);
}

.backup-tabs button:active {
  transform: scale(0.98);
}

.backup-tabs button.active {
  background: var(--color-bg-elevated);
  color: var(--color-text);
  box-shadow: var(--shadow-sm);
}

.backup-tab-content {
  flex: 1;
  min-height: 0;
}

.local-tab-content {
  display: flex;
  flex-direction: column;
}

.remote-tab-content {
  overflow-y: auto;
  padding-bottom: var(--space-6);
}

.remote-backup-panel {
  margin: var(--space-4) var(--space-6) 0;
  padding: var(--space-4);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-lg);
  background: var(--color-bg-sunken);
}

.panel-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
}

.panel-heading h3 {
  font-size: var(--text-md);
  font-weight: 700;
}

.panel-heading p {
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: var(--text-xs);
}

.panel-heading-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  flex-shrink: 0;
}

.remote-config-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2);
  margin-top: var(--space-3);
}

.remote-config-grid input {
  width: 100%;
  min-height: 36px;
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-md);
  background: var(--color-bg-elevated);
  color: var(--color-text);
  font: inherit;
  font-size: var(--text-sm);
}

.remote-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-top: var(--space-3);
}

.sync-progress-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-top: var(--space-3);
  padding-top: var(--space-3);
  border-top: 1px solid var(--color-divider);
}

/* 从属于「同步阅读进度」的子开关：紧贴上一行，不再画分隔线。 */
.sync-progress-toggle.prompt-toggle {
  margin-top: var(--space-2);
  padding-top: 0;
  border-top: 0;
}

.sync-progress-toggle .setting-switch-copy {
  display: grid;
  gap: 3px;
  min-width: 0;
}

.sync-progress-toggle .setting-switch-copy span {
  font-size: var(--text-sm);
  font-weight: 600;
}

.sync-progress-toggle .setting-switch-copy small {
  color: var(--color-text-tertiary);
  font-size: var(--text-xs);
  line-height: 1.4;
}

.sync-progress-toggle .switch-control {
  position: relative;
  flex: 0 0 auto;
  width: 42px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: var(--color-border);
  cursor: pointer;
  transition: background 0.2s ease;
}

.sync-progress-toggle .switch-control span {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.24);
  transition: transform 0.2s ease;
}

/* 与 SettingsDrawer 的 .switch-control 统一: 淡主色轨道 + 主色圆点。
 * 这里原本是"橙底 + 白圆点", 底改淡后白圆点会消失, 所以圆点一并着色。 */
.sync-progress-toggle .switch-control.on {
  background: var(--color-primary-soft-bg);
  box-shadow: inset 0 0 0 1px var(--color-primary-soft-border);
}

.sync-progress-toggle .switch-control.on span {
  transform: translateX(18px);
  background: var(--color-primary-soft-text);
}

.sync-progress-toggle .switch-control:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.remote-backup-list {
  margin-top: var(--space-3);
  border-top: 1px solid var(--color-divider);
}

.remote-backup-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-3) 0;
  border-bottom: 1px solid var(--color-divider);
}

.remote-backup-info {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.remote-backup-info strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--text-sm);
}

.remote-backup-info small {
  color: var(--color-text-tertiary);
  font-size: var(--text-xs);
}

.compact-empty {
  min-height: 80px;
}

.remote-error {
  margin: var(--space-3) 0 0;
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-5) var(--space-6);
  border-bottom: 1px solid var(--color-divider);
}

.modal-header h2 {
  font-size: var(--text-xl);
  font-weight: 700;
}

.subtitle {
  margin-top: var(--space-1);
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}

.icon-btn,
.action-btn,
.mini-btn,
.file-main {
  border: none;
  background: none;
  font: inherit;
}

.icon-btn {
  width: 38px;
  height: 38px;
  border-radius: var(--radius-md);
  color: var(--color-text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-btn:hover {
  background: var(--color-bg-hover);
}

.icon-btn svg {
  width: 18px;
  height: 18px;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-4) var(--space-6);
  border-bottom: 1px solid var(--color-divider);
}

.toolbar-left {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.action-btn,
.mini-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border-light);
  background: var(--color-bg-sunken);
  color: var(--color-text);
  transition: all var(--duration-fast);
}

.action-btn {
  min-height: 38px;
  padding: 0 var(--space-4);
  font-size: var(--text-sm);
  font-weight: 600;
}

.mini-btn {
  min-height: 30px;
  padding: 0 var(--space-3);
  font-size: var(--text-xs);
  font-weight: 600;
}

.action-btn.primary {
  background: var(--color-primary-soft-bg);
  border-color: var(--color-primary-soft-border);
  color: var(--color-primary-soft-text);
}

.action-btn:hover:not(:disabled),
.mini-btn:hover:not(:disabled) {
  background: var(--color-bg-hover);
  border-color: var(--color-border);
}

.action-btn.primary:hover:not(:disabled) {
  background: var(--color-primary-soft-bg-hover);
  border-color: var(--color-primary);
}

.action-btn:active:not(:disabled),
.mini-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.action-btn.danger,
.mini-btn.danger {
  color: var(--color-danger);
}

.action-btn:disabled,
.mini-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.path-bar,
.notice {
  margin: var(--space-4) var(--space-6) 0;
}

.backup-location {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin: var(--space-4) var(--space-6) 0;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  background: var(--color-bg-sunken);
  font-size: var(--text-sm);
}

.backup-location-label {
  flex-shrink: 0;
  color: var(--color-text-secondary);
}

.backup-location-path {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-text);
}

.backup-location .action-btn {
  flex-shrink: 0;
  min-height: 30px;
  padding: 0 var(--space-3);
  font-size: var(--text-xs);
}

.path-bar {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}

.path-bar code {
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-sm);
  background: var(--color-bg-sunken);
  color: var(--color-text);
}

.notice {
  display: grid;
  gap: 4px;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  font-size: var(--text-sm);
}

.notice.warning {
  background: rgba(201, 127, 58, 0.12);
  border: 1px solid rgba(201, 127, 58, 0.18);
}

.notice.error {
  background: rgba(245, 34, 45, 0.08);
  border: 1px solid rgba(245, 34, 45, 0.14);
}

.file-list {
  flex: 1;
  overflow: auto;
  padding: var(--space-4) var(--space-6) var(--space-6);
}

.file-row {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr) 90px 180px auto;
  align-items: center;
  gap: var(--space-3);
  min-height: 56px;
  padding: 0 var(--space-3);
  border-bottom: 1px solid var(--color-divider);
}

.file-row:last-child {
  border-bottom: none;
}

.file-check {
  display: flex;
  align-items: center;
  justify-content: center;
}

.file-check.placeholder {
  width: 20px;
}

.file-main {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  padding: 0;
  text-align: left;
  color: var(--color-text);
}

.file-main.directory .file-name {
  color: var(--color-primary);
}

.file-icon {
  font-size: 18px;
}

.file-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-meta {
  font-size: var(--text-xs);
  color: var(--color-text-tertiary);
}

.file-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}

.empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 220px;
  color: var(--color-text-tertiary);
  font-size: var(--text-sm);
}

.hidden-input {
  display: none;
}

@media (max-width: 768px) {
  .modal-container {
    padding: var(--space-3);
  }

  .webdav-modal {
    max-height: 92vh;
  }

  .backup-tabs {
    margin-inline: var(--space-4);
  }

  .remote-config-grid {
    grid-template-columns: 1fr;
  }

  .remote-backup-row,
  .panel-heading {
    align-items: stretch;
    flex-direction: column;
  }

  .toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .toolbar-left {
    width: 100%;
  }

  .file-row {
    grid-template-columns: 28px minmax(0, 1fr);
    padding: var(--space-3);
  }

  .file-meta {
    display: none;
  }

  .file-actions {
    grid-column: 2;
    justify-content: flex-start;
    flex-wrap: wrap;
  }
}
</style>
