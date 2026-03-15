<template>
  <div ref="editorContainer" class="code-editor"></div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import * as monaco from 'monaco-editor'
import { CollaborativeEditorManager } from '@/utils/collaborativeEditor'

interface Props {
  modelValue: string
  language?: string
  readOnly?: boolean
  roomId?: string // 协作房间ID
  userId?: number // 用户ID
  collaborative?: boolean // 是否启用协同编辑
}

const props = withDefaults(defineProps<Props>(), {
  language: 'java',
  readOnly: false,
  collaborative: false
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'cursor-change': [cursor: any]
  'editor-ready': [editor: monaco.editor.IStandaloneCodeEditor]
}>()

const editorContainer = ref<HTMLDivElement>()
let editor: monaco.editor.IStandaloneCodeEditor | null = null
let collaborativeManager: CollaborativeEditorManager | null = null
let isRemoteChange = false // 防止循环触发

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
    quickSuggestions: true,
    suggestOnTriggerCharacters: true,
    acceptSuggestionOnEnter: 'on',
    tabCompletion: 'on',
    wordBasedSuggestions: true,
    formatOnPaste: true,
    formatOnType: true,
    codeLens: true,
    colorDecorators: true
  })

  // 初始化协同编辑器管理器
  if (props.collaborative && props.roomId && props.userId) {
    collaborativeManager = new CollaborativeEditorManager(props.roomId, props.userId)
    collaborativeManager.setEditor(editor)
    
    // 设置回调
    collaborativeManager.onCodeChange((code) => {
      emit('update:modelValue', code)
    })
    
    // 连接 WebSocket
    collaborativeManager.connect()
  } else {
    // 非协同模式：使用原有的监听方式
    editor.onDidChangeModelContent(() => {
      if (isRemoteChange) {
        isRemoteChange = false
        return
      }
      const value = editor?.getValue() || ''
      emit('update:modelValue', value)
    })
  }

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

  // 通知父组件编辑器已准备好
  emit('editor-ready', editor)
  
  // 如果启用了协同编辑，设置用户加入/离开的回调
  if (collaborativeManager) {
    // 可以通过 editor-ready 事件获取管理器实例来设置这些回调
    // 这里先不设置，由父组件通过管理器实例设置
  }
})

watch(() => props.modelValue, (newValue) => {
  if (!editor) return
  
  const currentValue = editor.getValue()
  if (currentValue !== newValue) {
    isRemoteChange = true
    
    // 使用 executeEdits 而不是 setValue，避免光标跳转
    const model = editor.getModel()
    if (model) {
      const fullRange = model.getFullModelRange()
      editor.executeEdits('external-update', [{
        range: fullRange,
        text: newValue
      }])
    }
    
    isRemoteChange = false
  }
})

watch(() => props.language, (newLanguage) => {
  if (editor) {
    monaco.editor.setModelLanguage(editor.getModel()!, newLanguage)
  }
})

onBeforeUnmount(() => {
  if (collaborativeManager) {
    collaborativeManager.disconnect()
    collaborativeManager = null
  }
  if (editor) {
    editor.dispose()
    editor = null
  }
})

defineExpose({
  getValue: () => editor?.getValue() || '',
  setValue: (value: string) => {
    if (!editor) return
    isRemoteChange = true
    const model = editor.getModel()
    if (model) {
      const fullRange = model.getFullModelRange()
      editor.executeEdits('external-set', [{
        range: fullRange,
        text: value
      }])
    }
    isRemoteChange = false
  },
  getEditor: () => editor,
  getCollaborativeManager: () => collaborativeManager
})
</script>

<style scoped>
.code-editor {
  width: 100%;
  height: 100%;
}
</style>

<style>
/* 远程光标样式 */
.remote-cursor {
  border-left: 2px solid;
  margin-left: -1px;
  pointer-events: none;
  position: relative;
}

.remote-cursor-glyph {
  width: 2px !important;
  margin-left: -1px;
}
</style>

