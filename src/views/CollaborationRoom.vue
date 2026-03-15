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
              ref="codeEditorRef"
              v-model="code"
              :language="language"
              :room-id="roomId"
              :user-id="userStore.user?.id || 1"
              :collaborative="true"
              @cursor-change="handleCursorChange"
              @editor-ready="handleEditorReady"
            />
            <div v-if="submitResult" class="result-panel">
              <a-alert
                :type="getResultAlertType()"
                :message="getStatusText(submitResult.status, submitResult.submitStatus)"
                :description="getResultDescription()"
              >
                <template v-if="submitResult.errMsg">
                  <a-divider orientation="left">错误信息</a-divider>
                  <pre style="white-space: pre-wrap; word-wrap: break-word;">{{ submitResult.errMsg }}</pre>
                </template>
              </a-alert>
            </div>
          </a-layout-content>
        </a-layout>
      </a-layout-content>
    </a-layout>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { IconArrowLeft } from '@arco-design/web-vue/es/icon'
import CodeEditor from '@/components/CodeEditor.vue'
import { problemApi, API_BASE_URL, type Problem, type SubmitResult, type QuestionVO, type QuestionInfo } from '@/utils/api'
import { useUserStore } from '@/stores/user'
import { marked } from 'marked'

const route = useRoute()
const userStore = useUserStore()

const roomId = ref(route.params.roomId as string)
const problem = ref<Problem | null>(null)

// 不同语言的默认代码模板（与 Problem.vue 一致）
const defaultCodeTemplates: Record<string, string> = {
  java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);
        int a = scanner.nextInt();
        int b = scanner.nextInt();
        System.out.println(a + b);
        // 在这里编写你的代码
    }
}`,
  cpp: `#include <iostream>
#include <vector>
#include <string>
#include <algorithm>
using namespace std;

int main() {
    // 在这里编写你的代码
    return 0;
}`,
  python: `# 在这里编写你的代码
import sys

def main():
    # 读取输入
    # data = sys.stdin.read().split()
    pass

if __name__ == '__main__':
    main()`
}

const code = ref(defaultCodeTemplates.java)
const language = ref('java')

// 监听语言变化，更新默认代码（仅在代码为空或为默认模板时）
watch(language, (newLang) => {
  const currentCode = code.value.trim()
  const currentTemplate = defaultCodeTemplates[language.value]?.trim() || ''
  if (!currentCode || currentCode === currentTemplate) {
    code.value = defaultCodeTemplates[newLang] || ''
  }
})
const submitting = ref(false)
const submitResult = ref<SubmitResult | null>(null)
const onlineUsers = ref<Array<{ id: number; username: string }>>([])
const codeEditorRef = ref<InstanceType<typeof CodeEditor> | null>(null)
let eventSource: EventSource | null = null

const renderedContent = computed(() => {
  if (!problem.value?.content) return ''
  return marked(problem.value.content)
})

onMounted(async () => {
  setupSSE()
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

  // 协同编辑功能已集成到 CodeEditor 组件中
  // WebSocket 连接和代码同步由 CodeEditor 组件自动处理
  // 如果需要监听用户加入/离开事件，可以通过 editor-ready 事件获取管理器实例
})

const setupSSE = () => {
  // EventSource 不能带 Authorization 头，从请求参数传 token，后端从 query 解析 userId
  const token = localStorage.getItem('token')
  const url = token ? `${API_BASE_URL}/sse?token=${encodeURIComponent(token)}` : `${API_BASE_URL}/sse`
  if (!token) console.warn('SSE: 无 token，判题结果可能收不到')
  console.log('Connecting to SSE:', url)
  
  eventSource = new EventSource(url)
  
  eventSource.onopen = () => {
    console.log('SSE连接成功')
  }
  
  eventSource.onerror = (error) => {
    console.error('SSE连接错误:', error)
  }
  
  // 监听 judge_result 事件
  eventSource.addEventListener('judge_result', (event) => {
    try {
      console.log('收到评测结果(SSE):', event.data)
      const resultVO = JSON.parse(event.data)

      submitResult.value = {
        status: resultVO.status,
        submitStatus: resultVO.submitStatus,
        errMsg: resultVO.errMsg,
        judgeInfo: resultVO.judgeInfo ? {
          time: resultVO.judgeInfo.checkPoints?.[0]?.time || 0,
          memory: resultVO.judgeInfo.checkPoints?.[0]?.memory || 0,
          message: resultVO.judgeInfo.totalPass !== undefined 
            ? `通过 ${resultVO.judgeInfo.totalPass}/${resultVO.judgeInfo.total} 个测试用例`
            : '',
          checkPoints: resultVO.judgeInfo.checkPoints,
          totalPass: resultVO.judgeInfo.totalPass,
          total: resultVO.judgeInfo.total
        } : undefined
      }
    } catch (e) {
      console.error('解析评测结果失败:', e)
    }
  })
}

const handleCursorChange = () => {
  // 光标位置变化已由协同编辑器自动处理
}

const handleEditorReady = (editor: any) => {
  // 编辑器准备就绪后，设置用户加入/离开的回调
  const manager = codeEditorRef.value?.getCollaborativeManager()
  if (manager) {
    manager.onUserJoin((userId: number, username: string) => {
      if (!onlineUsers.value.find(u => u.id === userId)) {
        onlineUsers.value.push({
          id: userId,
          username: username
        })
      }
    })

    manager.onUserLeave((userId: number) => {
      onlineUsers.value = onlineUsers.value.filter(u => u.id !== userId)
    })

    // 监听评测结果 (WebSocket)
    manager.onJudgeResult((message: any) => {
      console.log('收到评测结果(WS):', message)
      // 更新结果
      submitResult.value = {
        status: message.status,
        submitStatus: message.submitStatus,
        errMsg: message.errMsg,
        judgeInfo: message.judgeInfo ? {
          time: message.judgeInfo.checkPoints?.[0]?.time || 0,
          memory: message.judgeInfo.checkPoints?.[0]?.memory || 0,
          message: message.judgeInfo.totalPass !== undefined 
            ? `通过 ${message.judgeInfo.totalPass}/${message.judgeInfo.total} 个测试用例`
            : '',
          checkPoints: message.judgeInfo.checkPoints,
          totalPass: message.judgeInfo.totalPass,
          total: message.judgeInfo.total
        } : undefined
      }
    })
  }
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
      submitStatus: submitResultVO.submitStatus, // Ensure submitStatus is carried over
      errMsg: submitResultVO.errMsg, // Ensure errMsg is carried over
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
    
    // 后续判题结果由 SSE 或 WebSocket (onJudgeResult) 推送，不轮询
  } catch (error) {
    console.error('提交失败:', error)
  } finally {
    submitting.value = false
  }
}

const getResultAlertType = () => {
  if (!submitResult.value) return 'info'
  if (submitResult.value.status === 2) return 'success'
  if (submitResult.value.status === 3) return 'error'
  return 'info'
}

const getResultDescription = () => {
  if (!submitResult.value) return ''
  return submitResult.value.judgeInfo?.message
}

const getStatusText = (status: number, submitStatus?: string) => {
  // 如果状态是待判题或判题中，返回对应文本
  if (status === 0) return '待判题'
  if (status === 1) return '判题中'
  
  // 如果判题完成，优先根据 submitStatus 返回详细状态
  if (submitStatus) {
    return getStatusTextBySubmitStatus(submitStatus)
  }
  
  const statusMap: Record<number, string> = {
    2: '通过',
    3: '失败'
  }
  return statusMap[status] || '未知'
}

const getStatusTextBySubmitStatus = (submitStatus: string) => {
  const statusMap: Record<string, string> = {
    'ACCEPTED': '答案正确',
    'WA': '答案错误',
    'TLE': '运行超时',
    'MLE': '内存超限',
    'RE': '运行错误',
    'CE': '编译错误',
    'OLE': '输出超限'
  }
  return statusMap[submitStatus] || '未知状态'
}

onBeforeUnmount(() => {
  // 协同编辑器会在组件卸载时自动断开连接
  if (eventSource) {
    eventSource.close()
    console.log('SSE连接已关闭')
  }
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

