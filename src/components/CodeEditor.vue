<template>
  <div ref="editorContainer" class="code-editor"></div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import * as monaco from 'monaco-editor'

interface Props {
  modelValue: string
  language?: string
  readOnly?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  language: 'java',
  readOnly: false
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'cursor-change': [cursor: any]
}>()

const editorContainer = ref<HTMLDivElement>()
let editor: monaco.editor.IStandaloneCodeEditor | null = null

onMounted(() => {
  if (!editorContainer.value) return

  editor = monaco.editor.create(editorContainer.value, {
    value: props.modelValue,
    language: props.language,
    theme: 'vs',
    readOnly: props.readOnly,
    fontSize: 14,
    minimap: { enabled: true },
    automaticLayout: true,
    // 禁用代码补全，这里开启代码补全功能
    quickSuggestions: true,
    suggestOnTriggerCharacters: true,
    acceptSuggestionOnEnter: 'on',
    tabCompletion: 'on',
    wordBasedSuggestions: true,
    // 禁用其他智能功能
    formatOnPaste: true,
    formatOnType: true,
    codeLens: true,
    // 保留语法高亮
    colorDecorators: true
  })

  // 监听代码变化
  editor.onDidChangeModelContent(() => {
    const value = editor?.getValue() || ''
    emit('update:modelValue', value)
  })

  // 监听光标变化
  editor.onDidChangeCursorPosition(() => {
    const position = editor?.getPosition()
    if (position) {
      emit('cursor-change', {
        lineNumber: position.lineNumber,
        column: position.column
      })
    }
  })
})

watch(() => props.modelValue, (newValue) => {
  if (editor && editor.getValue() !== newValue) {
    editor.setValue(newValue)
  }
})

onBeforeUnmount(() => {
  if (editor) {
    editor.dispose()
  }
})

defineExpose({
  getValue: () => editor?.getValue() || '',
  setValue: (value: string) => editor?.setValue(value)
})
</script>

<style scoped>
.code-editor {
  width: 100%;
  height: 100%;
}
</style>

