<template>
  <SettingsRuleDialog
    :model-value="modelValue"
    :title="t('settings.tools.replaceRule')"
    :subtitle="t('ruleManager.allRulesSubtitle')"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="rule-toolbar">
      <span>{{ t('ruleManager.rulesCount', { count: rules.length }) }}</span>
      <div class="toolbar-actions">
        <button class="secondary-button" type="button" @click="openImport">{{ t('ruleManager.importBtn') }}</button>
        <button class="primary-button" type="button" @click="editRule()">{{ t('ruleManager.addBtn') }}</button>
      </div>
    </div>
    <div class="rule-body">
      <p v-if="loading" class="rule-state">{{ t('ruleManager.loadingRules') }}</p>
      <p v-else-if="!rules.length" class="rule-state">{{ t('ruleManager.noReplaceRules') }}</p>
      <article v-for="rule in rules" v-else :key="rule.id" class="rule-row" :class="{ muted: !rule.isEnabled }">
        <button
          class="switch-button"
          type="button"
          role="switch"
          :aria-checked="rule.isEnabled"
          :aria-label="t('ruleManager.enableAria', { name: rule.name })"
          :class="{ on: rule.isEnabled }"
          @click="toggleRule(rule)"
        ></button>
        <div class="rule-copy">
          <strong>{{ rule.name }}</strong>
          <code>{{ rule.pattern }}</code>
          <small>{{ rule.replacement || t('ruleManager.deleteLabel') }}</small>
        </div>
        <div class="rule-actions">
          <button type="button" @click="editRule(rule)">{{ t('ruleManager.editLabel') }}</button>
          <button type="button" class="danger" @click="removeRule(rule)">{{ t('ruleManager.deleteLabel') }}</button>
        </div>
      </article>
    </div>

    <div v-if="editing" class="sub-page">
      <header>
        <button class="back-button" type="button" :aria-label="t('common.back')" @click="editing = null">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <h3>{{ editing.id ? t('ruleManager.editRuleTitle') : t('ruleManager.addRuleTitle') }}</h3>
      </header>
      <div class="editor-body">
        <label>
          <span>{{ t('ruleManager.nameLabel') }}</span>
          <input v-model="editing.name" :placeholder="t('ruleManager.replaceNamePlaceholder')">
        </label>
        <label>
          <span>{{ t('ruleManager.patternLabel') }}</span>
          <textarea v-model="editing.pattern" rows="5"></textarea>
        </label>
        <label>
          <span>{{ t('ruleManager.replacementLabel') }}</span>
          <input v-model="editing.replacement" :placeholder="t('ruleManager.replacementPlaceholder')">
        </label>
        <div class="editor-divider" aria-hidden="true"></div>
        <label>
          <span>{{ t('ruleManager.scopeLabel') }}</span>
          <input v-model="editing.scope" :placeholder="t('ruleManager.scopePlaceholder')">
        </label>
        <label>
          <span>{{ t('ruleManager.excludeScopeLabel') }}</span>
          <input v-model="editing.excludeScope" :placeholder="t('ruleManager.excludeScopePlaceholder')">
        </label>
        <div class="editor-row">
          <span class="editor-label">{{ t('ruleManager.applyToLabel') }}</span>
          <div class="target-options">
            <label class="inline-check"><input v-model="editing.scopeContent" type="checkbox">{{ t('ruleManager.scopeContent') }}</label>
            <label class="inline-check"><input v-model="editing.scopeTitle" type="checkbox">{{ t('ruleManager.scopeTitle') }}</label>
          </div>
        </div>
        <div class="editor-row">
          <label class="inline-check"><input v-model="editing.isRegex" type="checkbox">{{ t('ruleManager.regexLabel') }}</label>
          <label class="order-field">
            <span>{{ t('ruleManager.orderLabel') }}</span>
            <input v-model.number="editing.order" type="number" min="1">
          </label>
        </div>
      </div>
      <footer>
        <button class="secondary-button" type="button" @click="editing = null">{{ t('common.cancel') }}</button>
        <button type="button" class="primary-button" :disabled="saving" @click="saveRule">
          {{ saving ? t('ruleManager.saving') : t('ruleManager.save') }}
        </button>
      </footer>
    </div>

    <div v-if="importing" class="sub-page">
      <header>
        <button class="back-button" type="button" :aria-label="t('common.back')" @click="closeImport">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <h3>{{ t('ruleManager.importRuleTitle') }}</h3>
      </header>
      <div class="editor-body">
        <label>
          <span>{{ t('ruleManager.jsonOrUrlLabel') }}</span>
          <textarea v-model="importUrl" rows="3" placeholder="https://example.test/rules.json"></textarea>
        </label>
        <div class="import-actions">
          <button class="primary-button" type="button" :disabled="importBusy" @click="importFromUrl">
            {{ importBusy ? t('ruleManager.importing') : t('ruleManager.importFromUrl') }}
          </button>
          <button class="secondary-button" type="button" :disabled="importBusy" @click="fileInputRef?.click()">
            {{ t('ruleManager.selectLocalJson') }}
          </button>
        </div>
        <input ref="fileInputRef" type="file" accept=".json,application/json" hidden @change="importLocalFile">
      </div>
    </div>

    <div v-if="importCandidates.length" class="sub-page">
      <header>
        <button class="back-button" type="button" :aria-label="t('common.back')" @click="closeImport">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <h3>{{ t('ruleManager.selectImportRules') }}</h3>
      </header>
      <div class="editor-body">
        <button class="select-all" type="button" @click="toggleSelectAll">
          {{ selectedCandidates.length === importCandidates.length ? t('ruleManager.deselectAll') : t('ruleManager.selectAll') }}
          {{ selectedCandidates.length }} / {{ importCandidates.length }}
        </button>
        <label v-for="candidate in importCandidates" :key="`${candidate.id}-${candidate.name}`" class="import-candidate">
          <input v-model="candidate.selected" type="checkbox">
          <span class="candidate-copy">
            <strong>{{ candidate.name || t('ruleManager.unnamedRule') }}</strong>
            <small>{{ candidate.importState === 'new' ? t('ruleManager.stateNew') : candidate.importState === 'update' ? t('ruleManager.stateUpdate') : t('ruleManager.stateExisting') }}</small>
          </span>
        </label>
      </div>
      <footer>
        <button class="secondary-button" type="button" @click="closeImport">{{ t('common.cancel') }}</button>
        <button class="primary-button" type="button" :disabled="importBusy || !selectedCandidates.length" @click="applyImport">
          {{ t('ruleManager.importCount', { count: selectedCandidates.length }) }}
        </button>
      </footer>
    </div>
  </SettingsRuleDialog>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useAppStore } from '../stores/app'
import { t } from '../i18n'
import { deleteReplaceRule, getReplaceRules, saveReplaceRule, saveReplaceRules } from '../api/replaceRule'
import { buildReplaceRuleImportMessage, normalizeLegadoReplaceRules } from '../utils/replaceRuleImport'
import type { ReplaceRule } from '../types'
import SettingsRuleDialog from './SettingsRuleDialog.vue'
import {
  markImportedRules,
  parseImportedRuleList,
  readRuleImportText,
} from '../utils/ruleImport'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const appStore = useAppStore()
const rules = ref<ReplaceRule[]>([])
const loading = ref(false)
const saving = ref(false)
const importing = ref(false)
const importBusy = ref(false)
const importUrl = ref('')
const fileInputRef = ref<HTMLInputElement | null>(null)
const editing = ref<ReplaceRule | null>(null)
const importCandidates = ref<Array<ReplaceRule & { selected: boolean; importState: 'new' | 'update' | 'same' }>>([])
const selectedCandidates = computed(() => importCandidates.value.filter((rule) => rule.selected))
const importFeedback = ref('')

async function fetchRules() {
  loading.value = true
  try {
    rules.value = await getReplaceRules()
  } catch (error) {
    appStore.showToast((error as Error).message || t('ruleManager.loadFailed'), 'error')
  } finally {
    loading.value = false
  }
}

function openImport() {
  importUrl.value = ''
  importCandidates.value = []
  importFeedback.value = ''
  importing.value = true
}

function closeImport() {
  importing.value = false
  importCandidates.value = []
  importUrl.value = ''
  importFeedback.value = ''
}

watch(() => props.modelValue, (visible) => {
  if (visible) void fetchRules()
  else closeImport()
})

onMounted(() => {
  if (props.modelValue) void fetchRules()
})

function editRule(rule?: ReplaceRule) {
  editing.value = rule
    ? {
        ...rule,
        scope: !rule.scope || rule.scope === '*' ? '' : rule.scope,
        excludeScope: rule.excludeScope || '',
        scopeContent: rule.scopeContent !== false,
        scopeTitle: rule.scopeTitle === true,
      }
    : {
        id: 0,
        name: '',
        pattern: '',
        replacement: '',
        scope: '',
        excludeScope: '',
        scopeContent: true,
        scopeTitle: false,
        isEnabled: true,
        isRegex: false,
        order: rules.value.length + 1,
      }
}

async function saveRule() {
  const rule = editing.value
  if (!rule) return
  if (!rule.name.trim() || !rule.pattern) {
    appStore.showToast(t('ruleManager.namePatternRequired'), 'warning')
    return
  }
  if (!rule.scopeContent && !rule.scopeTitle) {
    appStore.showToast(t('ruleManager.scopeRequired'), 'warning')
    return
  }
  saving.value = true
  try {
    await saveReplaceRule(rule)
    editing.value = null
    await fetchRules()
  } catch (error) {
    appStore.showToast((error as Error).message || t('ruleManager.saveFailed'), 'error')
  } finally {
    saving.value = false
  }
}

async function toggleRule(rule: ReplaceRule) {
  rule.isEnabled = !rule.isEnabled
  try {
    await saveReplaceRule(rule)
    await fetchRules()
  } catch (error) {
    appStore.showToast((error as Error).message || t('ruleManager.stateSaveFailed'), 'error')
    await fetchRules()
  }
}

async function removeRule(rule: ReplaceRule) {
  const confirmed = await appStore.confirmDialog(t('ruleManager.deleteConfirm', { name: rule.name }), {
    title: t('ruleManager.deleteRuleTitle'),
    danger: true,
  })
  if (!confirmed) return
  try {
    await deleteReplaceRule(rule)
    await fetchRules()
  } catch (error) {
    appStore.showToast((error as Error).message || t('ruleManager.deleteFailed'), 'error')
  }
}

async function importFromUrl() {
  await prepareImport(importUrl.value)
}

async function importLocalFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file || importBusy.value) return
  try {
    await prepareImport('', file)
  } finally {
    input.value = ''
  }
}

async function prepareImport(source: string, file?: File) {
  if (importBusy.value) return
  importBusy.value = true
  try {
    const text = await readRuleImportText(source, file)
    const raw = JSON.parse(text)
    const normalized = normalizeLegadoReplaceRules(
      Array.isArray(raw) ? raw : [raw],
    )
    const feedback = buildReplaceRuleImportMessage(normalized)
    const incoming = parseImportedRuleList<ReplaceRule>(normalized.rules)
    if (!incoming.length) throw new Error(feedback.text)
    importCandidates.value = markImportedRules(incoming, rules.value)
    importFeedback.value = feedback.text
    importing.value = false
  } catch (error) {
    appStore.showToast((error as Error).message || t('ruleManager.importFailed'), 'error')
  } finally {
    importBusy.value = false
  }
}

function toggleSelectAll() {
  const select = selectedCandidates.value.length !== importCandidates.value.length
  importCandidates.value.forEach((rule) => {
    rule.selected = select
  })
}

async function applyImport() {
  const selected = selectedCandidates.value
  if (!selected.length || importBusy.value) return
  importBusy.value = true
  try {
    const payload = selected.map((rule) => {
      const { selected: _selected, importState: _importState, ...rest } = rule
      return rest
    })
    const feedback = importFeedback.value
    await saveReplaceRules(payload)
    closeImport()
    await fetchRules()
    appStore.showToast(
      feedback || t('ruleManager.importedReplaceCount', { count: selected.length }),
      feedback.includes('跳过') ? 'warning' : 'success',
    )
  } catch (error) {
    appStore.showToast((error as Error).message || t('ruleManager.importFailed'), 'error')
  } finally {
    importBusy.value = false
  }
}
</script>

<style scoped>
.rule-toolbar,
.toolbar-actions,
.editor-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.rule-toolbar,
.editor-row {
  justify-content: space-between;
}

.import-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  justify-self: start;
}

.toolbar-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
}

.import-candidate {
  display: flex !important;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 10px !important;
  padding: 9px 0;
  border-bottom: 1px solid var(--color-divider);
}

.candidate-copy {
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.candidate-copy strong {
  overflow: hidden;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.candidate-copy small {
  flex: 0 0 auto;
  color: var(--color-text-tertiary);
  font-size: 10px;
}

.select-all {
  justify-self: start;
  min-height: 30px;
  padding: 0 9px;
  border: 1px solid transparent;
  border-radius: 7px;
  color: var(--color-primary);
  font-size: 12px;
  font-weight: 500;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.select-all:hover {
  background: var(--color-bg-sunken);
  border-color: var(--color-border-light);
}

.select-all:active {
  background: color-mix(in srgb, var(--color-primary) 12%, transparent);
}

.rule-toolbar {
  flex: 0 0 auto;
  padding: 12px 24px;
  border-bottom: 1px solid var(--color-divider);
  color: var(--color-text-tertiary);
  font-size: 12px;
}

.rule-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 24px 24px;
}

.rule-state {
  padding: 32px 0;
  text-align: center;
  color: var(--color-text-tertiary);
}

.rule-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
  padding: 13px 12px;
  border-bottom: 1px solid var(--color-divider);
  border-radius: 8px;
  transition: background-color 0.15s ease;
}

.rule-row:not(.muted) {
  background: color-mix(in srgb, var(--color-primary) 5%, var(--color-bg-elevated));
  border-left: 3px solid color-mix(in srgb, var(--color-primary) 58%, transparent);
}

.rule-row.muted {
  background: color-mix(in srgb, var(--color-text-secondary) 7%, var(--color-bg-elevated));
  border-left: 3px solid color-mix(in srgb, var(--color-text-tertiary) 42%, transparent);
}

.rule-row.muted .rule-copy {
  opacity: 0.62;
}

.switch-button {
  position: relative;
  width: 38px;
  height: 22px;
  flex: 0 0 auto;
  border-radius: 999px;
  background: var(--color-border);
}

.switch-button::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
  transition: transform 0.18s;
}

.switch-button.on {
  background: var(--color-primary);
}

.switch-button.on::after {
  transform: translateX(16px);
}

.rule-copy {
  min-width: 0;
  display: grid;
  gap: 5px;
}

.rule-copy strong {
  font-size: var(--text-sm);
}

.rule-copy code {
  overflow: hidden;
  color: var(--color-text-secondary);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rule-copy small {
  color: var(--color-text-tertiary);
  font-size: 11px;
}

.rule-actions {
  display: flex;
  align-items: center;
  gap: 2px;
}

.rule-actions button {
  min-height: 28px;
  padding: 4px 8px;
  border-radius: var(--radius-sm);
  color: var(--color-primary);
  font-size: 12px;
  transition: background 0.15s ease, color 0.15s ease;
}

.rule-actions button:hover {
  background: var(--color-bg-sunken);
}

.rule-actions button:active {
  background: color-mix(in srgb, var(--color-primary) 12%, transparent);
}

.rule-actions .danger {
  color: var(--color-danger);
}

.primary-button {
  min-height: 34px;
  padding: 0 14px;
  border: 1px solid color-mix(in srgb, var(--color-primary) 82%, transparent);
  border-radius: 8px;
  background: var(--color-primary);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  box-shadow: 0 2px 8px color-mix(in srgb, var(--color-primary) 20%, transparent);
  transition: filter 0.15s ease, transform 0.15s ease, opacity 0.15s ease;
}

.primary-button:hover:not(:disabled) {
  filter: brightness(1.06);
}

.primary-button:active:not(:disabled) {
  transform: translateY(1px);
}

.primary-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  box-shadow: none;
}

.secondary-button {
  min-height: 34px;
  padding: 0 12px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.secondary-button:hover:not(:disabled) {
  border-color: var(--color-border-light);
  background: var(--color-bg-sunken);
  color: var(--color-text);
}

.secondary-button:active:not(:disabled) {
  transform: translateY(1px);
}

.secondary-button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.sub-page {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  background: var(--color-bg-elevated);
}

.sub-page header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 18px 24px;
  border-bottom: 1px solid var(--color-divider);
}

.sub-page h3 {
  margin: 0;
  font-size: var(--text-md);
}

.back-button {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border-radius: 8px;
  color: var(--color-text-secondary);
  transition: background 0.15s ease, color 0.15s ease;
}

.back-button:hover {
  background: var(--color-bg-sunken);
  color: var(--color-text);
}

.back-button svg {
  width: 18px;
  height: 18px;
}

.editor-body {
  flex: 1;
  overflow-y: auto;
  display: grid;
  align-content: start;
  gap: 16px;
  padding: 20px 24px;
}

.editor-body label {
  display: grid;
  gap: 7px;
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}

.editor-body input,
.editor-body textarea {
  min-height: 38px;
  padding: 8px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg);
  color: var(--color-text);
}

.editor-body textarea {
  resize: vertical;
  font-family: 'Cascadia Mono', Consolas, monospace;
}

.inline-check {
  display: flex !important;
  align-items: center;
  gap: 7px;
}

.editor-divider {
  height: 1px;
  background: var(--color-divider);
}

.editor-label {
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}

.target-options {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 18px;
}

.switch-button:hover {
  filter: brightness(1.08);
}

.switch-button:active {
  transform: scale(0.96);
}

.order-field {
  grid-template-columns: auto 76px;
  align-items: center;
}

footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  padding: 16px 24px;
  border-top: 1px solid var(--color-divider);
}

@media (max-width: 600px) {
  .rule-toolbar,
  .rule-body,
  .sub-page header,
  .editor-body,
  footer {
    padding-left: 16px;
    padding-right: 16px;
  }

  .rule-row {
    grid-template-columns: auto minmax(0, 1fr);
  }

  .rule-actions {
    grid-column: 2;
  }

  .rule-actions button,
  .select-all {
    min-height: 36px;
  }

  .back-button {
    width: 38px;
    height: 38px;
  }

  .switch-button {
    width: 44px;
    height: 26px;
  }

  .switch-button::after {
    width: 22px;
    height: 22px;
  }

  .switch-button.on::after {
    transform: translateX(18px);
  }
}
</style>
