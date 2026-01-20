<template>
  <div class="room-container">
    <a-layout>
      <a-layout-header class="header">
        <div class="header-content">
          <a-button type="text" @click="$router.push('/')">
            <template #icon><icon-arrow-left /></template>
            返回
          </a-button>
          <h2>协作房间: {{ roomId }}</h2>
          <div class="users">
            <a-tag v-for="user in onlineUsers" :key="user.id" color="blue">
              {{ user.username }}
            </a-tag>
          </div>
        </div>
      </a-layout-header>
      <a-layout-content class="content">
        <a-layout>
          <a-layout-sider :width="400" class="problem-sider">
            <div class="problem-content">
              <div v-html="renderedContent" class="markdown-content"></div>
            </div>
          </a-layout-sider>
          <a-layout-content class="editor-content">
            <div class="editor-header">
              <a-space>
                <a-select v-model="language" style="width: 120px">
                  <a-option value="java">Java</a-option>
                  <a-option value="cpp">C++</a-option>
                  <a-option value="python">Python</a-option>
                </a-select>
                <a-button type="primary" @click="handleSubmit" :loading="submitting">
                  提交代码
                </a-button>
                <a-badge :count="onlineUsers.length" :number-style="{ backgroundColor: '#52c41a' }">
                  <a-button>在线用户</a-button>
                </a-badge>
              </a-space>
            </div>
            <CodeEditor
              v-model="code"
              :language="language"
              @cursor-change="handleCursorChange"
            />
            <div v-if="submitResult" class="result-panel">
              <a-alert
                :type="submitResult.status === 2 ? 'success' : 'error'"
                :message="getStatusText(submitResult.status)"
                :description="submitResult.judgeInfo?.message"
              />
            </div>
          </a-layout-content>
        </a-layout>
      </a-layout-content>
    </a-layout>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute } from 'vue-router'
import { IconArrowLeft } from '@arco-design/web-vue/es/icon'
import CodeEditor from '@/components/CodeEditor.vue'
import { problemApi, type Problem, type SubmitResult, type QuestionVO, type QuestionInfo } from '@/utils/api'
import { wsService } from '@/utils/websocket'
import { useUserStore } from '@/stores/user'
import { marked } from 'marked'
import { debounce } from 'lodash-es'

const route = useRoute()
const userStore = useUserStore()

const roomId = ref(route.params.roomId as string)
const problem = ref<Problem | null>(null)
const code = ref(`public class Main {
    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);
        //int a = scanner.nextInt();
        //int b = scanner.nextInt();
        //System.out.println(a + b);
        // 在这里编写你的代码
    }
}`)
const language = ref('java')
const submitting = ref(false)
const submitResult = ref<SubmitResult | null>(null)
const onlineUsers = ref<Array<{ id: number; username: string }>>([])

const renderedContent = computed(() => {
  if (!problem.value?.content) return ''
  return marked(problem.value.content)
})

// 防抖处理代码变化
const debouncedEmitCodeChange = debounce((code: string, cursor: any) => {
  wsService.emitCodeChange(code, cursor)
}, 300)

onMounted(async () => {
  const problemId = route.query.problemId as string
  if (problemId) {
    try {
      // 获取题目基本信息
      const res = await problemApi.getProblem(Number(problemId))
      const questionVO: QuestionVO = res.data
      
      // 获取题目详细内容
      let content = ''
      try {
        const infoRes = await problemApi.getProblemInfo(Number(problemId))
        const questionInfo: QuestionInfo = infoRes.data
        content = questionInfo.content
      } catch (error) {
        console.warn('获取题目内容失败，使用基本信息中的内容:', error)
        content = questionVO.content || ''
      }
      
      // 转换为 Problem 格式
      problem.value = {
        id: questionVO.id,
        title: questionVO.title,
        content: content,
        tags: questionVO.tags || [],
        submitNum: questionVO.submitNum || 0,
        acceptedNum: questionVO.acceptedNum || 0,
        judgeConfig: {
          timeLimit: 1000,
          memoryLimit: 256
        }
      }
    } catch (error) {
      console.error('加载题目失败:', error)
    }
  }

  // 连接WebSocket
  const userId = userStore.user?.id || 1
  wsService.connect(roomId.value, userId)

  // 监听代码变化
  wsService.onCodeChange((data) => {
    if (data.userId !== userId) {
      code.value = data.code
    }
  })

  // 监听用户加入
  wsService.onUserJoin((data) => {
    if (!onlineUsers.value.find(u => u.id === data.userId)) {
      onlineUsers.value.push({
        id: data.userId,
        username: data.username
      })
    }
  })

  // 监听用户离开
  wsService.onUserLeave((data) => {
    onlineUsers.value = onlineUsers.value.filter(u => u.id !== data.userId)
  })
})

watch(code, (newCode) => {
  // 发送代码变化（防抖）
  debouncedEmitCodeChange(newCode, { lineNumber: 1, column: 1 })
})

const handleCursorChange = () => {
  // 可以发送光标位置用于实时显示
}

const handleSubmit = async () => {
  if (!problem.value) return
  
  submitting.value = true
  submitResult.value = null
  
  try {
    const res = await problemApi.submitCode(problem.value.id, code.value, language.value)
    const submitResultVO = res.data
    
    // 转换为 SubmitResult 格式
    submitResult.value = {
      status: submitResultVO.status,
      judgeInfo: submitResultVO.judgeInfo ? {
        time: submitResultVO.judgeInfo.checkPoints?.[0]?.time || 0,
        memory: submitResultVO.judgeInfo.checkPoints?.[0]?.memory || 0,
        message: submitResultVO.judgeInfo.totalPass !== undefined 
          ? `通过 ${submitResultVO.judgeInfo.totalPass}/${submitResultVO.judgeInfo.total} 个测试用例`
          : '',
        checkPoints: submitResultVO.judgeInfo.checkPoints,
        totalPass: submitResultVO.judgeInfo.totalPass,
        total: submitResultVO.judgeInfo.total
      } : undefined
    }
    
    if (submitResult.value.status === 0 || submitResult.value.status === 1) {
      pollSubmitResult(problem.value.id)
    }
  } catch (error) {
    console.error('提交失败:', error)
  } finally {
    submitting.value = false
  }
}

const pollSubmitResult = async (questionId: number) => {
  const maxAttempts = 30
  let attempts = 0
  const userId = userStore.user?.id || 1
  
  const poll = async () => {
    if (attempts >= maxAttempts) return
    
    try {
      const res = await problemApi.getSubmitResult(questionId, userId)
      const submitResultVO = res.data
      
      // 转换为 SubmitResult 格式
      submitResult.value = {
        status: submitResultVO.status,
        judgeInfo: submitResultVO.judgeInfo ? {
          time: submitResultVO.judgeInfo.checkPoints?.[0]?.time || 0,
          memory: submitResultVO.judgeInfo.checkPoints?.[0]?.memory || 0,
          message: submitResultVO.judgeInfo.totalPass !== undefined 
            ? `通过 ${submitResultVO.judgeInfo.totalPass}/${submitResultVO.judgeInfo.total} 个测试用例`
            : '',
          checkPoints: submitResultVO.judgeInfo.checkPoints,
          totalPass: submitResultVO.judgeInfo.totalPass,
          total: submitResultVO.judgeInfo.total
        } : undefined
      }
      
      if (submitResult.value.status === 0 || submitResult.value.status === 1) {
        attempts++
        setTimeout(poll, 1000)
      }
    } catch (error) {
      console.error('获取判题结果失败:', error)
    }
  }
  
  poll()
}

const getStatusText = (status: number) => {
  const statusMap: Record<number, string> = {
    0: '待判题',
    1: '判题中',
    2: '通过',
    3: '失败'
  }
  return statusMap[status] || '未知'
}

onBeforeUnmount(() => {
  wsService.disconnect()
})
</script>

<style scoped>
.room-container {
  width: 100%;
  height: 100vh;
}

.header {
  background: #1e1e1e;
  color: white;
  padding: 0 24px;
}

.header-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 64px;
}

.header-content h2 {
  margin: 0;
  color: white;
}

.users {
  display: flex;
  gap: 8px;
}

.content {
  height: calc(100vh - 64px);
}

.problem-sider {
  background: white;
  border-right: 1px solid #e5e5e5;
  overflow-y: auto;
}

.problem-content {
  padding: 24px;
}

.markdown-content {
  line-height: 1.8;
}

.editor-content {
  display: flex;
  flex-direction: column;
  background: #1e1e1e;
}

.editor-header {
  padding: 12px 16px;
  background: #252526;
  border-bottom: 1px solid #3e3e42;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.result-panel {
  padding: 16px;
  background: #252526;
  border-top: 1px solid #3e3e42;
}
</style>

