<template>
  <div class="problem-container">
    <a-layout>
      <a-layout-header class="header">
        <div class="header-content">
          <a-button type="text" @click="$router.push('/')">
            <template #icon><icon-arrow-left /></template>
            返回
          </a-button>
          <h2>{{ problem?.title || '加载中...' }}</h2>
          <a-space>
            <a-button type="primary" @click="showRoomDialog = true">
              创建协作房间
            </a-button>
            <a-button @click="showJoinRoomDialog = true">
              加入房间
            </a-button>
          </a-space>
        </div>
      </a-layout-header>
      <a-layout-content class="content">
        <a-layout style="height: 100%">
          <a-layout-sider :width="550" class="problem-sider">
            <a-tabs v-model:active-key="leftTabKey" class="problem-tabs">
              <a-tab-pane key="description" title="题目描述">
                <div class="problem-content">
                  <div v-html="renderedContent" class="markdown-content"></div>
                </div>
              </a-tab-pane>
              <a-tab-pane key="submission" title="提交记录">
                <div class="submission-content">
                  <!-- 等待判题界面 -->
                  <div v-if="isJudging" class="judging-panel-side">
                    <a-spin :loading="true" tip="...">
                      <div class="judging-content">
                        <div class="judging-status">
                          <h3 class="judging-title">{{ getJudgingStatusText() }}</h3>
                          <p class="judging-desc">系统正在评估您的代码，请耐心等待...</p>
                        </div>
                      </div>
                    </a-spin>
                  </div>
                  <!-- 判题结果界面 -->
                  <div v-else-if="submitResult" class="result-panel-side">
                    <a-alert
                      :type="getResultAlertType()"
                      :message="getStatusText(submitResult.status, submitResult.submitStatus)"
                      :description="getResultDescription()"
                    >
                      <template v-if="submitResult.judgeInfo">
                        <div class="judge-info">
                          <span>运行时间: {{ submitResult.judgeInfo.time }}ms</span>
                          <span>内存消耗: {{ submitResult.judgeInfo.memory }}KB</span>
                          <span v-if="submitResult.judgeInfo.total !== undefined">
                            通过测试用例: {{ submitResult.judgeInfo.totalPass }}/{{ submitResult.judgeInfo.total }}
                          </span>
                        </div>
                        <!-- 测试用例详情 -->
                        <div v-if="submitResult.judgeInfo.checkPoints && submitResult.judgeInfo.checkPoints.length > 0" class="test-cases">
                          <a-divider orientation="left">测试用例详情</a-divider>
                          <a-table
                            :columns="testCaseColumns"
                            :data="submitResult.judgeInfo.checkPoints.map((cp, index) => ({ ...cp, index: index + 1 }))"
                            :pagination="false"
                            size="small"
                            :bordered="true"
                          >
                            <template #index="{ record }">
                              用例 #{{ record.index }}
                            </template>
                            <template #status="{ record }">
                              <a-tag :color="getTestCaseStatusColor(record)">
                                {{ getTestCaseStatusText(record) }}
                              </a-tag>
                            </template>
                            <template #time="{ record }">
                              {{ record.time }}ms
                            </template>
                            <template #memory="{ record }">
                              {{ record.memory.toFixed(2) }}KB
                            </template>
                          </a-table>
                        </div>
                      </template>
                      <!-- 错误信息展示 -->
                      <template v-if="submitResult.errMsg">
                        <a-divider orientation="left">错误信息</a-divider>
                        <div class="error-message">
                          <pre class="error-text">{{ submitResult.errMsg }}</pre>
                        </div>
                      </template>
                    </a-alert>
                  </div>
                  <div v-else class="empty-submission">
                    <a-empty description="暂无提交记录" />
                  </div>
                </div>
              </a-tab-pane>
            </a-tabs>
          </a-layout-sider>
          <a-layout-content class="editor-content">
            <div class="editor-header">
              <a-space>
                <a-select v-model="language" style="width: 120px">
                  <a-option value="java">Java</a-option>
                  <a-option value="cpp">C++</a-option>
                  <a-option value="python">Python</a-option>
                </a-select>
                <a-button @click="handleRunCode" :loading="running">
                  运行代码
                </a-button>
                <a-button type="primary" @click="handleSubmit" :loading="submitting">
                  提交代码
                </a-button>
                <a-button @click="handleAIDiagnosis" :disabled="!canUseAI">
                  AI诊断
                </a-button>
              </a-space>
            </div>
            <div class="editor-wrapper">
              <CodeEditor
                v-model="code"
                :language="language"
                @cursor-change="handleCursorChange"
              />
            </div>
            <!-- 运行代码区域 -->
            <div 
              v-if="showDebugPanel" 
              class="resize-handle"
              @mousedown="startResize"
            ></div>
            <div 
              v-if="showDebugPanel" 
              class="debug-panel"
              :style="{ height: debugPanelHeight + 'px' }"
            >
              <a-card title="运行代码" :bordered="false">
                <a-row :gutter="16">
                  <a-col :span="12">
                    <a-form-item label="样例输入">
                      <a-textarea
                        v-model="debugInput"
                        :rows="12"
                        placeholder="请输入测试输入..."
                        class="debug-input"
                      />
                    </a-form-item>
                  </a-col>
                  <a-col :span="12">
                    <a-form-item label="运行结果">
                      <textarea
                        :value="debugOutput"
                        :rows="12"
                        readonly
                        placeholder=""
                        class="debug-output"
                        :class="{ 'error-output': debugError && debugError.trim() }"
                        style="width: 100%; padding: 8px; border: 1px solid var(--color-border); border-radius: 4px; font-family: 'Courier New', monospace; font-size: 13px; resize: vertical;"
                      />
                    </a-form-item>
                    <div v-if="debugResult && (debugResult.time !== undefined || debugResult.memory !== undefined)" class="debug-info">
                      <span v-if="debugResult.time !== undefined && debugResult.time !== null">运行时间: {{ debugResult.time }}ms</span>
                      <span v-if="debugResult.memory !== undefined && debugResult.memory !== null">内存消耗: {{ debugResult.memory.toFixed(2) }}KB</span>
                    </div>
                  </a-col>
                </a-row>
              </a-card>
            </div>
            <div v-if="aiResponse" class="ai-panel">
              <a-card title="AI诊断结果">
                <div class="ai-content">{{ aiResponse }}</div>
              </a-card>
            </div>
          </a-layout-content>
        </a-layout>
      </a-layout-content>
    </a-layout>

    <a-modal v-model:visible="showRoomDialog" title="创建协作房间" @ok="createRoom">
      <a-form :model="roomForm">
        <a-form-item label="房间名称">
          <a-input v-model="roomForm.name" placeholder="输入房间名称" />
        </a-form-item>
      </a-form>
    </a-modal>

    <a-modal v-model:visible="showJoinRoomDialog" title="加入房间" @ok="joinRoom">
      <a-form :model="joinRoomForm">
        <a-form-item label="房间名称">
          <a-input v-model="joinRoomForm.name" placeholder="输入房间名称" />
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { IconArrowLeft } from '@arco-design/web-vue/es/icon'
import CodeEditor from '@/components/CodeEditor.vue'
import { problemApi, aiApi, authApi, API_BASE_URL, type Problem, type SubmitResult, type QuestionVO, type QuestionInfo, type CheckPoint } from '@/utils/api'
import { useUserStore } from '@/stores/user'
import { marked } from 'marked'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const problem = ref<Problem | null>(null)

// 不同语言的默认代码模板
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
const leftTabKey = ref('description') // 左侧标签页：description 或 submission

// 监听语言变化，更新默认代码（仅在代码为空或为默认模板时）
watch(language, (newLang) => {
  const currentCode = code.value.trim()
  const currentTemplate = defaultCodeTemplates[language.value]?.trim() || ''
  
  // 如果当前代码是默认模板或者是空的，则更新为新语言的模板
  if (!currentCode || currentCode === currentTemplate) {
    code.value = defaultCodeTemplates[newLang] || ''
  }
})
const submitting = ref(false)
const submitResult = ref<SubmitResult | null>(null)
const isJudging = ref(false) // 是否正在判题
const aiResponse = ref('')
const showRoomDialog = ref(false)
const roomForm = ref({ name: '' })
const showJoinRoomDialog = ref(false)
const joinRoomForm = ref({ name: '' })

// 运行代码相关
const running = ref(false)
const showDebugPanel = ref(false)
const debugPanelHeight = ref(300) // 默认高度
const debugInput = ref('')
const debugOutput = ref('')
const debugError = ref('')
const debugResult = ref<{ time: number; memory: number } | null>(null)
let eventSource: EventSource | null = null

// 拖拽相关
const startResize = (e: MouseEvent) => {
  const startY = e.clientY
  const startHeight = debugPanelHeight.value
  
  const doDrag = (e: MouseEvent) => {
    // 向上拖动增高，向下拖动减小
    // 计算偏移量：起始Y - 当前Y (因为是底部面板，鼠标往上Y变小，高度应该增加)
    const delta = startY - e.clientY
    const newHeight = startHeight + delta
    
    // 限制最小最大高度
    if (newHeight >= 100 && newHeight <= 600) {
      debugPanelHeight.value = newHeight
    }
  }
  
  const stopDrag = () => {
    document.removeEventListener('mousemove', doDrag)
    document.removeEventListener('mouseup', stopDrag)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
  }
  
  document.addEventListener('mousemove', doDrag)
  document.addEventListener('mouseup', stopDrag)
  document.body.style.cursor = 'row-resize'
  document.body.style.userSelect = 'none'
}

// 测试用例表格列
const testCaseColumns = [
  {
    title: '测试用例',
    dataIndex: 'index',
    slotName: 'index',
    width: 90
  },
  {
    title: '状态',
    dataIndex: 'status',
    slotName: 'status',
    width: 100
  },
  {
    title: '运行时间',
    dataIndex: 'time',
    slotName: 'time',
    width: 100
  },
  {
    title: '内存消耗',
    dataIndex: 'memory',
    slotName: 'memory',
    width: 100
  }
]

const canUseAI = computed(() => {
  return submitResult.value?.status === 3 && submitResult.value.judgeInfo?.message
})

const renderedContent = computed(() => {
  if (!problem.value?.content) return ''
  return marked(problem.value.content)
})

// Mock数据，用于演示（后端未实现时使用）
const mockProblems: Record<number, Problem> = {
  1: {
    id: 1,
    title: '两数之和',
    content: `## 题目描述

给定一个整数数组 \`nums\` 和一个整数目标值 \`target\`，请你在该数组中找出 **和为目标值** \`target\` 的那 **两个** 整数，并返回它们的数组下标。

你可以假设每种输入只会对应一个答案。但是，数组中同一个元素在答案里不能重复出现。

你可以按任意顺序返回答案。

## 示例

**示例 1：**

\`\`\`
输入：nums = [2,7,11,15], target = 9
输出：[0,1]
解释：因为 nums[0] + nums[1] == 9 ，返回 [0, 1] 。
\`\`\`

**示例 2：**

\`\`\`
输入：nums = [3,2,4], target = 6
输出：[1,2]
\`\`\`

**示例 3：**

\`\`\`
输入：nums = [3,3], target = 6
输出：[0,1]
\`\`\`

## 提示

- \`2 <= nums.length <= 10^4\`
- \`-10^9 <= nums[i] <= 10^9\`
- \`-10^9 <= target <= 10^9\`
- 只会存在一个有效答案`,
    tags: ['数组', '哈希表'],
    submitNum: 1200,
    acceptedNum: 856,
    judgeConfig: {
      timeLimit: 1000,
      memoryLimit: 256
    }
  },
  2: {
    id: 2,
    title: '最长回文子串',
    content: `## 题目描述

给你一个字符串 \`s\`，找到 \`s\` 中最长的回文子串。

如果字符串的反序与原始字符串相同，则该字符串称为回文字符串。

## 示例

**示例 1：**

\`\`\`
输入：s = "babad"
输出："bab"
解释："aba" 同样是符合题意的答案。
\`\`\`

**示例 2：**

\`\`\`
输入：s = "cbbd"
输出："bb"
\`\`\`

## 提示

- \`1 <= s.length <= 1000\`
- \`s\` 仅由数字和英文字母组成`,
    tags: ['字符串', '动态规划'],
    submitNum: 890,
    acceptedNum: 423,
    judgeConfig: {
      timeLimit: 2000,
      memoryLimit: 512
    }
  },
  3: {
    id: 3,
    title: '合并两个有序链表',
    content: `## 题目描述

将两个升序链表合并为一个新的 **升序** 链表并返回。新链表是通过拼接给定的两个链表的所有节点组成的。

## 示例

**示例 1：**

\`\`\`
输入：l1 = [1,2,4], l2 = [1,3,4]
输出：[1,1,2,3,4,4]
\`\`\`

**示例 2：**

\`\`\`
输入：l1 = [], l2 = []
输出：[]
\`\`\`

**示例 3：**

\`\`\`
输入：l1 = [], l2 = [0]
输出：[0]
\`\`\`

## 提示

- 两个链表的节点数目范围是 \`[0, 50]\`
- \`-100 <= Node.val <= 100\`
- \`l1\` 和 \`l2\` 均按 **非递减顺序** 排列`,
    tags: ['链表', '递归'],
    submitNum: 1500,
    acceptedNum: 1200,
    judgeConfig: {
      timeLimit: 1000,
      memoryLimit: 256
    }
  }
}

onMounted(async () => {
  setupSSE()

  // 确保用户信息已加载，防止 userId 默认为 1 导致鉴权(401)问题
  if (!userStore.user) {
    try {
      const res = await authApi.getInfo()
      userStore.setUser(res.data)
    } catch (e) {
      console.warn('获取用户信息失败:', e)
      // 如果获取失败，可能真的需要重新登录
    }
  }

  // 优先从路由参数获取题目 ID，其次兼容 query 参数
  const rawProblemId = (route.params.id as string | undefined) ?? (route.query.problemId as string | undefined)
  const problemId = rawProblemId ? Number(rawProblemId) : NaN
  
  // 验证 problemId 是否存在且有效
  if (!rawProblemId || !problemId || isNaN(problemId)) {
    console.error('无效的题目ID:', route.params.id, route.query.problemId)
    problem.value = {
      id: 0,
      title: '题目加载失败',
      content: '## 错误\\n\\n无效的题目ID，请检查URL参数',
      tags: [],
      submitNum: 0,
      acceptedNum: 0,
      judgeConfig: {
        timeLimit: 1000,
        memoryLimit: 256
      }
    }
    return
  }
  
  try {
    // 获取题目基本信息
    const res = await problemApi.getProblem(problemId)
    const questionVO: QuestionVO = res.data
    
    // 获取题目详细内容
    let content = ''
    try {
      const infoRes = await problemApi.getProblemInfo(problemId)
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
        timeLimit: 1000, // 默认值，实际应该从后端获取
        memoryLimit: 256
      }
    }
  } catch (error) {
    console.error('加载题目失败，使用Mock数据:', error)
    // 如果API调用失败，使用Mock数据
    if (mockProblems[problemId]) {
      problem.value = mockProblems[problemId]
    } else {
      // 如果没有对应的Mock数据，使用默认数据
      problem.value = {
        id: problemId,
        title: `题目 ${route.query.problemId}`,
        content: '## 题目描述\n\n这是题目的描述内容...',
        tags: ['算法'],
        submitNum: 0,
        acceptedNum: 0,
        judgeConfig: {
          timeLimit: 1000, // 默认值
          memoryLimit: 256
        }
      }
    }
  }
})

const handleCursorChange = () => {
  // 可以在这里处理光标变化，用于协作功能
}

onBeforeUnmount(() => {
  if (eventSource) {
    eventSource.close()
    console.log('SSE连接已关闭')
  }
})

// 解析并应用 SSE 推送的判题结果（兼容 event: judge_result 或 默认 message，以及 { data: {...} } 包装）
function applyJudgeResult(rawData: string) {
  try {
    const parsed = JSON.parse(rawData)
    const resultVO = parsed?.data != null ? parsed.data : parsed

    if (resultVO == null || (typeof resultVO.status !== 'number' && resultVO.judgeInfo == null && resultVO.submitStatus == null)) {
      return false
    }

    const status = resultVO.status ?? 3
    submitResult.value = {
      status,
      submitStatus: resultVO.submitStatus,
      errMsg: resultVO.errMsg,
      judgeInfo: resultVO.judgeInfo
        ? {
            time: resultVO.judgeInfo.checkPoints?.[0]?.time ?? 0,
            memory: resultVO.judgeInfo.checkPoints?.[0]?.memory ?? 0,
            message:
              resultVO.judgeInfo.totalPass != null
                ? `通过 ${resultVO.judgeInfo.totalPass}/${resultVO.judgeInfo.total} 个测试用例`
                : '',
            checkPoints: resultVO.judgeInfo.checkPoints,
            totalPass: resultVO.judgeInfo.totalPass,
            total: resultVO.judgeInfo.total
          }
        : undefined
    }

    if (status === 2 || status === 3) {
      isJudging.value = false
    }
    return true
  } catch (e) {
    console.error('解析判题结果失败:', e)
    submitResult.value = { status: 3, errMsg: '解析评测结果失败: ' + (e as Error).message }
    isJudging.value = false
    return true
  }
}

const setupSSE = () => {
  // 连接时机：onMounted 第一行，此时 localStorage 已有 token（路由守卫已放行）
  // EventSource 不能带 Authorization 头，UserHolder 会空；必须把 token 放 URL，后端从 query 解析 userId
  const token = localStorage.getItem('token')
  const url = token ? `${API_BASE_URL}/sse?token=${encodeURIComponent(token)}` : `${API_BASE_URL}/sse`
  if (!token) console.warn('SSE: 无 token，后端无法解析 userId')
  console.log('Connecting to SSE:', url)

  eventSource = new EventSource(url)

  eventSource.onopen = () => {
    console.log('SSE连接成功')
  }

  eventSource.onerror = (e) => {
    console.error('SSE连接错误:', e)
  }

  const onJudgeData = (event: MessageEvent) => {
    console.log('SSE 收到:', event.type, event.data)
    applyJudgeResult(event.data)
  }

  // 后端发 event: judge_result 时
  eventSource.addEventListener('judge_result', onJudgeData)
  // 后端未设置 event 时走默认 message 事件（仅当像判题结果时才应用，避免误处理心跳等）
  eventSource.addEventListener('message', (event) => {
    console.log('SSE message(默认):', event.data)
    try {
      const p = JSON.parse(event.data)
      const obj = p?.data != null ? p.data : p
      if (obj && (typeof obj.status === 'number' || obj.judgeInfo != null || obj.submitStatus != null)) {
        applyJudgeResult(event.data)
      }
    } catch {
      // 非 JSON 或非判题结果，忽略
    }
  })
}

const handleRunCode = async () => {
  if (!problem.value) return
  
  // 点击运行代码时，隐藏提交结果
  submitResult.value = null
  isJudging.value = false
  
  if (!showDebugPanel.value) {
    showDebugPanel.value = true
    return
  }
  
  running.value = true
  debugOutput.value = ''
  debugError.value = ''
  debugResult.value = null
  
  try {
    const res = await problemApi.debugCode(problem.value.id, code.value, language.value, debugInput.value)
    const result = res.data
    
    // 简化逻辑：有啥显示啥
    // 优先显示 errMsg，如果没有就显示 outputText，都没有就显示提示
    // if (result.errMsg && String(result.errMsg).length > 0) {
    //   debugOutput.value = String(result.errMsg)
    //   debugError.value = String(result.errMsg)
    // } else if (result.outputText !== undefined && result.outputText !== null) {
    //   debugOutput.value = String(result.outputText)
    //   debugError.value = ''
    // } else {
    //   debugOutput.value = '没有东西展示'
    //   debugError.value = ''
    // }
    // 处理输出显示：优先显示 errMsg，否则显示 outputText
    const outputValue = result.errMsg && String(result.errMsg).trim().length > 0 
      ? String(result.errMsg)
      : (result.outputText !== undefined && result.outputText !== null ? String(result.outputText) : '')
    
    debugOutput.value = outputValue
    debugError.value = result.errMsg && String(result.errMsg).trim().length > 0 ? String(result.errMsg) : ''
    
    // 强制触发响应式更新
    await nextTick()
    console.log('debugOutput.value:', debugOutput.value)
    console.log('debugError.value:', debugError.value)
    // 显示运行时间和内存（有啥显示啥）
    if (result.time !== null && result.time !== undefined || 
        result.memory !== null && result.memory !== undefined) {
      debugResult.value = {
        time: result.time ?? 0,
        memory: result.memory ?? 0
      }
    } else {
      debugResult.value = null
    }
    
    // 如果有错误状态，添加到输出信息中
    if (result.submitStatus && result.submitStatus !== 'ACCEPTED') {
      const statusText = getStatusTextBySubmitStatus(result.submitStatus)
      debugOutput.value = (debugOutput.value ? debugOutput.value + '\n' : '') + 
        `状态: ${statusText}`
    }
  } catch (error: any) {
    console.error('运行代码失败:', error)
    debugOutput.value = error.response?.data?.message || error.message || '运行失败，请检查代码'
    debugError.value = error.response?.data?.message || error.message || '运行失败，请检查代码'
    debugResult.value = null
  } finally {
    running.value = false
  }
}

const handleSubmit = async () => {
  if (!problem.value) return
  
  submitting.value = true
  submitResult.value = null
  isJudging.value = true
  
  // 提交代码时，切换到提交记录标签页
  leftTabKey.value = 'submission'
  
  try {
    // 提交代码，后续判题结果由 SSE 的 judge_result 事件推送
    await problemApi.submitCode(problem.value.id, code.value, language.value)
    // 不轮询，只等待 SSE 推送 judge_result；isJudging 由 setupSSE 里收到 status 2/3 时关闭
  } catch (error) {
    console.error('提交失败:', error)
    isJudging.value = false
    submitResult.value = {
      status: 3,
      errMsg: '提交请求失败，请重试'
    }
  } finally {
    submitting.value = false
  }
}


const handleAIDiagnosis = async () => {
  if (!problem.value || !submitResult.value?.judgeInfo?.message) return
  
  try {
    const res = await aiApi.getDiagnosis(
      problem.value.id,
      code.value,
      submitResult.value.judgeInfo.message
    )
    aiResponse.value = res.data
  } catch (error) {
    console.error('AI诊断失败:', error)
  }
}

const getStatusText = (status: number, submitStatus?: string) => {
  // 如果状态是待判题或判题中，返回对应文本
  if (status === 0) return '待判题'
  if (status === 1) return '判题中'
  
  // 如果判题完成，优先根据 submitStatus 返回详细状态
  if (submitStatus) {
    return getStatusTextBySubmitStatus(submitStatus)
  }
  
  // 根据 status 返回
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
    'OLE': '输出超限',
    'ERROR': '系统错误/运行异常'
  }
  return statusMap[submitStatus] || '未知状态'
}

const getTestCaseStatusText = (checkPoint: CheckPoint) => {
  if (checkPoint.accepted) {
    return '通过'
  }
  if (checkPoint.submitStatus) {
    return getStatusTextBySubmitStatus(checkPoint.submitStatus)
  }
  return '未通过'
}

const getTestCaseStatusColor = (checkPoint: CheckPoint) => {
  if (checkPoint.accepted) {
    return 'green'
  }
  if (checkPoint.submitStatus) {
    const colorMap: Record<string, string> = {
      'WA': 'orange',
      'TLE': 'red',
      'MLE': 'red',
      'RE': 'red',
      'CE': 'purple',
      'OLE': 'red'
    }
    return colorMap[checkPoint.submitStatus] || 'default'
  }
  return 'default'
}

const getJudgingStatusText = () => {
  if (!submitResult.value) return '正在提交...'
  if (submitResult.value.status === 0) return '待判题'
  if (submitResult.value.status === 1) return '判题中'
  return '处理中...'
}

const getResultAlertType = () => {
  if (!submitResult.value) return 'info'
  
  // 只有当 submitStatus 明确是 ACCEPTED 时才显示成功
  if (submitResult.value.submitStatus === 'ACCEPTED') {
    return 'success'
  }
  
  // 如果有 submitStatus 但不是 ACCEPTED（如 WA, TLE, RE 等），显示错误
  if (submitResult.value.submitStatus) {
    return 'error'
  }
  
  // 检查是否所有测试用例都通过了
  if (submitResult.value.judgeInfo?.total !== undefined) {
    const allPassed = submitResult.value.judgeInfo.totalPass === submitResult.value.judgeInfo.total
    if (allPassed && submitResult.value.status === 2) {
      return 'success'
    }
    if (!allPassed) {
      return 'error'
    }
  }
  
  // 根据 status 判断
  if (submitResult.value.status === 2) {
    return 'success'
  }
  
  return 'error'
}

const getResultDescription = () => {
  if (!submitResult.value) return ''
  
  let desc = ''
  
  // 如果未通过所有测试用例，显示 submitStatus
  if (submitResult.value.submitStatus && submitResult.value.submitStatus !== 'ACCEPTED') {
    desc = `状态: ${getStatusTextBySubmitStatus(submitResult.value.submitStatus)}`
  }
  
  if (submitResult.value.judgeInfo?.message) {
    desc += (desc ? '\n' : '') + submitResult.value.judgeInfo.message
  }
  
  return desc || undefined
}

const createRoom = () => {
  if (!roomForm.value.name || !problem.value?.id) {
    console.error('创建房间失败：房间名或题目ID无效', roomForm.value.name, problem.value?.id)
    return
  }
  const roomId = roomForm.value.name
  router.push(`/room/${roomId}?problemId=${problem.value.id}`)
}

const joinRoom = () => {
  if (!joinRoomForm.value.name || !problem.value?.id) {
    console.error('加入房间失败：房间名或题目ID无效', joinRoomForm.value.name, problem.value?.id)
    return
  }
  const roomId = joinRoomForm.value.name
  router.push(`/room/${roomId}?problemId=${problem.value.id}`)
}

onBeforeUnmount(() => {
  // 清理工作
})
</script>

<style scoped>
.problem-container {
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

.content {
  height: calc(100vh - 64px);
}

.problem-sider {
  background: white;
  border-right: 1px solid #e5e5e5;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.problem-tabs {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.problem-tabs :deep(.arco-tabs-content) {
  flex: 1;
  overflow-y: auto;
}

.problem-content {
  padding: 24px;
}

.submission-content {
  padding: 24px;
  height: 100%;
  overflow-y: auto;
}

.empty-submission {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 300px;
}

.judging-panel-side {
  padding: 24px;
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.result-panel-side {
  padding: 0;
}

.result-panel-side :deep(.arco-alert) {
  margin-bottom: 0;
}

.result-panel-side .judge-info {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
  color: #86909c;
}

.result-panel-side .test-cases {
  margin-top: 16px;
}

.result-panel-side .test-cases :deep(.arco-table) {
  font-size: 12px;
}

.result-panel-side .test-cases :deep(.arco-table-container) {
  overflow-x: auto;
}

.result-panel-side .test-cases :deep(.arco-table-th),
.result-panel-side .test-cases :deep(.arco-table-td) {
  white-space: nowrap;
}

.result-panel-side .error-message {
  margin-top: 12px;
}

.markdown-content {
  line-height: 1.8;
}

.markdown-content :deep(h1),
.markdown-content :deep(h2),
.markdown-content :deep(h3) {
  margin-top: 24px;
  margin-bottom: 16px;
}

.markdown-content :deep(code) {
  background: #f5f5f5;
  padding: 2px 6px;
  border-radius: 3px;
  font-family: 'Courier New', monospace;
}

.markdown-content :deep(pre) {
  background: #f5f5f5;
  color: #333;
  padding: 16px;
  border-radius: 4px;
  overflow-x: auto;
  border: 1px solid #e5e5e5;
}

.markdown-content :deep(pre code) {
  background: transparent;
  padding: 0;
  color: #333;
}

.editor-content {
  display: flex;
  flex-direction: column;
  background: #ffffff;
  flex: 1;
  min-height: 0;
}

.editor-header {
  padding: 12px 16px;
  background: #fafafa;
  border-bottom: 1px solid #e5e5e5;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-shrink: 0;
}

.editor-wrapper {
  flex: 1;
  min-height: 0;
  position: relative;
}



.judging-content {
  text-align: center;
}

.judging-status {
  margin-top: 16px;
}

.judging-title {
  margin: 0 0 8px 0;
  font-size: 18px;
  font-weight: 500;
  color: #1d2129;
}

.judging-desc {
  margin: 0;
  font-size: 14px;
  color: #86909c;
}

.result-panel {
  padding: 16px;
  background: #fafafa;
  border-top: 1px solid #e5e5e5;
}

.judge-info {
  margin-top: 8px;
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: #999;
  flex-wrap: wrap;
}

.error-message {
  margin-top: 8px;
  padding: 12px;
  background: #fff2f0;
  border: 1px solid #ffccc7;
  border-radius: 4px;
}

.error-text {
  color: #f53f3f;
  font-size: 13px;
  line-height: 1.6;
  font-family: 'Courier New', monospace;
  white-space: pre-wrap;
  word-break: break-all;
  margin: 0;
}

.test-cases {
  margin-top: 16px;
}

.debug-panel {
  padding: 16px;
  background: #fafafa;
  border-top: 1px solid #e5e5e5;
  overflow-y: auto;
  /* height 由 style 控制 */
}

.resize-handle {
  height: 8px;
  background: #f0f0f0;
  cursor: row-resize;
  border-top: 1px solid #e5e5e5;
  border-bottom: 1px solid #e5e5e5;
  transition: background 0.2s;
  display: flex;
  justify-content: center;
  align-items: center;
}

.resize-handle:hover {
  background: #e0e0e0;
}

.resize-handle::after {
  content: '';
  width: 32px;
  height: 4px;
  background: #ccc;
  border-radius: 2px;
}

.debug-input,
.debug-output {
  font-family: 'Courier New', monospace;
  font-size: 13px;
  width: 100%;
  padding: 8px;
  border: 1px solid var(--color-border, #d9d9d9);
  border-radius: 4px;
  resize: vertical;
  box-sizing: border-box;
}

.debug-output {
  background: #fff;
}

.debug-output.error-output {
  background: #fff2f0;
  border-color: #ffccc7;
}

.debug-output:focus {
  outline: none;
  border-color: var(--color-primary, #165dff);
}

.debug-info {
  margin-top: 8px;
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: #86909c;
}

.debug-error {
  margin-top: 8px;
  padding: 8px;
  background: #fff2f0;
  border: 1px solid #ffccc7;
  border-radius: 4px;
}

.debug-error pre {
  margin: 0;
  color: #f53f3f;
  font-size: 12px;
  font-family: 'Courier New', monospace;
  white-space: pre-wrap;
  word-break: break-all;
}

.ai-panel {
  padding: 16px;
  background: #fafafa;
  border-top: 1px solid #e5e5e5;
  max-height: 200px;
  overflow-y: auto;
}

.ai-content {
  white-space: pre-wrap;
  line-height: 1.6;
}
</style>
