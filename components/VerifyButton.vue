<template>
  <view v-if="canShowApproval" class="verify-button-container">
    <view v-if="isVerified" class="verified-status-container">
      <view class="verified-icon">✓</view>
      <view class="verified-content">
        <view class="verified-title">三级验证完成</view>
        <view class="verified-details">
          <view v-if="task?.operatorId" class="verified-item">操作人ID：{{ task.operatorId }}</view>
          <view v-if="task?.sectionLeaderId" class="verified-item">段长ID：{{ task.sectionLeaderId }}</view>
          <view v-if="task?.followerId" class="verified-item">跟班ID：{{ task.followerId }}</view>
          <view v-if="task?.workshopVerifierId" class="verified-item">车间验证ID：{{ task.workshopVerifierId }}</view>
        </view>
      </view>
    </view>

    <view v-else>
      <view class="text-display" :style="buttonStyle" @click="toggleContentVisible">
        {{ buttonText }}
        <u-icon name="arrow-down" class="arrow-icon" :class="{ 'rotate-180': isContentVisible }" size="16" />
      </view>

      <view v-if="isContentVisible" class="collapsible-content">
        <view v-if="taskStatus === 'PENDING'" class="empty-tip">请先提交本岗位验证数据</view>

        <view class="validation-step" :class="{ active: currentStep === 1, completed: currentStep > 1 }">
          <view class="step-indicator">
            <view class="step-number">{{ currentStep > 1 ? '✓' : '1' }}</view>
          </view>
          <view class="step-content">
            <view class="step-title">段长验证</view>
            <view v-if="currentStep === 1" class="step-actions">
              <u-input v-model="sectionAccount" placeholder="段长工号或手机号" />
              <u-input v-model="sectionPassword" type="password" placeholder="段长本人密码" />
              <view class="action-buttons">
                <u-button type="primary" :loading="isProcessing" @click="approve('SECTION_LEADER')">验证通过</u-button>
                <u-button type="error" :loading="isProcessing" @click="handleException('SECTION_LEADER')">异常</u-button>
              </view>
            </view>
            <view v-else-if="currentStep > 1" class="step-result">段长验证已通过</view>
          </view>
        </view>

        <view class="validation-step" :class="{ active: currentStep === 2, completed: currentStep > 2 }">
          <view class="step-indicator">
            <view class="step-number">{{ currentStep > 2 ? '✓' : '2' }}</view>
          </view>
          <view class="step-content">
            <view class="step-title">跟班验证（当前责任班组）</view>
            <view v-if="currentStep === 2" class="step-actions">
              <u-input v-model="followerAccount" placeholder="跟班验证员工号或手机号" />
              <u-input v-model="followerPassword" type="password" placeholder="跟班验证员本人密码" />
              <view class="action-buttons">
                <u-button type="primary" :loading="isProcessing" @click="approve('FOLLOWER_VERIFIER')">验证通过</u-button>
                <u-button type="error" :loading="isProcessing" @click="handleException('FOLLOWER_VERIFIER')">异常</u-button>
              </view>
            </view>
            <view v-else-if="currentStep > 2" class="step-result">跟班验证已通过</view>
          </view>
        </view>

        <view class="validation-step" :class="{ active: currentStep === 3, completed: currentStep > 3 }">
          <view class="step-indicator">
            <view class="step-number">{{ currentStep > 3 ? '✓' : '3' }}</view>
          </view>
          <view class="step-content">
            <view class="step-title">车间验证</view>
            <view v-if="currentStep === 3" class="step-actions">
              <u-input v-model="workshopAccount" placeholder="车间验证人工号或手机号" />
              <u-input v-model="workshopPassword" type="password" placeholder="车间验证人本人密码" />
              <view class="action-buttons">
                <u-button type="primary" :loading="isProcessing" @click="approve('WORKSHOP_VERIFIER')">完成验证</u-button>
                <u-button type="error" :loading="isProcessing" @click="handleException('WORKSHOP_VERIFIER')">异常</u-button>
              </view>
            </view>
          </view>
        </view>

        <view class="modal-footer">
          <u-button type="default" @click="toggleContentVisible">取消</u-button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  approveVerification,
  getVerificationTasks,
  markVerificationException
} from '@/api/production'

const props = defineProps({
  buttonText: { type: String, default: '三级验证' },
  buttonStyle: { type: Object, default: () => ({}) },
  batchId: { type: String, required: true },
  brand: { type: String, required: true },
  segment: { type: String, required: true },
  dataCount: { type: Number, required: true }
})

const emit = defineEmits(['success', 'fail', 'validate'])

const isContentVisible = ref(false)
const isProcessing = ref(false)
const currentStep = ref(1)
const task = ref(null)
const sectionAccount = ref('')
const sectionPassword = ref('')
const followerAccount = ref('')
const followerPassword = ref('')
const workshopAccount = ref('')
const workshopPassword = ref('')
const userInfo = uni.getStorageSync('userInfo') || {}

const taskStatus = computed(() => task.value?.status || 'PENDING')
const isVerified = computed(() => taskStatus.value === 'COMPLETED')
const canShowApproval = computed(() => {
  if (userInfo.role === 'ADMIN') return true
  return (userInfo.approvalRoles || []).some(role => [
    'SECTION_LEADER',
    'FOLLOWER_VERIFIER',
    'WORKSHOP_VERIFIER'
  ].includes(role.roleCode))
})

const statusStep = {
  PENDING: 1,
  OPERATOR_SUBMITTED: 1,
  SECTION_APPROVED: 2,
  FOLLOWER_VERIFIED: 3,
  COMPLETED: 4,
  EXCEPTION: 1
}

const resolveStep = (currentTask) => {
  if (!currentTask) return 1
  if (currentTask.status !== 'EXCEPTION') {
    return statusStep[currentTask.status] || 1
  }
  if (currentTask.currentStep === 'FOLLOWER_VERIFIER') return 2
  if (currentTask.currentStep === 'WORKSHOP_VERIFIER') return 3
  return 1
}

const toggleContentVisible = () => {
  isContentVisible.value = !isContentVisible.value
}

const showToast = (title, icon = 'none') => {
  uni.showToast({ title, icon, duration: 2000 })
}

const loadState = async () => {
  const tasks = await getVerificationTasks(props.batchId)
  task.value = (tasks || []).find(item => item.segmentName === props.segment) || null
  currentStep.value = resolveStep(task.value)
}

const credentials = (stepCode) => {
  if (stepCode === 'SECTION_LEADER') {
    return { account: sectionAccount.value, password: sectionPassword.value }
  }
  if (stepCode === 'FOLLOWER_VERIFIER') {
    return { account: followerAccount.value, password: followerPassword.value }
  }
  return { account: workshopAccount.value, password: workshopPassword.value }
}

const buildPayload = (stepCode, remark) => {
  const credential = credentials(stepCode)
  if (!credential.account.trim() || !credential.password.trim()) {
    throw new Error('请输入验证人账号和密码')
  }
  return {
    batchId: props.batchId,
    segment: props.segment,
    stepCode,
    account: credential.account.trim(),
    password: credential.password,
    expectedVersion: task.value?.version || 1,
    remark: remark || ''
  }
}

const applyTask = (updatedTask) => {
  task.value = updatedTask
  currentStep.value = resolveStep(updatedTask)
  sectionPassword.value = ''
  followerPassword.value = ''
  workshopPassword.value = ''
}

const approve = async (stepCode) => {
  if (!task.value || task.value.status === 'PENDING') {
    showToast('请先提交本岗位验证数据')
    return
  }
  isProcessing.value = true
  try {
    const updated = await approveVerification(buildPayload(stepCode))
    applyTask(updated)
    showToast('验证完成', 'success')
    emit('validate', { step: stepCode, success: true })
    if (updated.status === 'COMPLETED') {
      isContentVisible.value = false
      emit('success', updated)
    }
  } catch (error) {
    console.error('验证失败:', error)
    showToast(error?.message || '验证失败')
    emit('validate', { step: stepCode, success: false })
  } finally {
    isProcessing.value = false
  }
}

const handleException = (stepCode) => {
  try {
    const payload = buildPayload(stepCode)
    uni.showModal({
      title: '提交异常',
      editable: true,
      placeholderText: '请输入异常说明',
      success: async (res) => {
        if (!res.confirm) return
        const remark = String(res.content || '').trim()
        if (!remark) {
          showToast('必须填写异常说明')
          return
        }
        isProcessing.value = true
        try {
          const updated = await markVerificationException({ ...payload, remark })
          applyTask(updated)
          showToast('异常已提交', 'success')
          emit('fail', updated)
        } catch (error) {
          console.error('异常提交失败:', error)
          showToast(error?.message || '异常提交失败')
        } finally {
          isProcessing.value = false
        }
      }
    })
  } catch (error) {
    showToast(error.message || '请先填写验证人账号和密码')
  }
}

onMounted(() => {
  loadState().catch(error => {
    console.error('验证状态查询失败:', error)
  })
})
</script>

<style scoped>
.verify-button-container { margin-top: 20px; }
.text-display {
  padding: 10px 20px;
  border-radius: 4px;
  text-align: center;
  color: #fff;
  background-color: #1890ff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.arrow-icon { transition: transform 0.3s ease; }
.rotate-180 { transform: rotate(180deg); }
.collapsible-content {
  margin-top: 10px;
  padding: 15px;
  border: 1px solid #ebeef5;
  border-radius: 4px;
  background-color: #fff;
}
.empty-tip {
  margin-bottom: 14px;
  color: #e6a23c;
  font-size: 13px;
}
.validation-step {
  display: flex;
  align-items: flex-start;
  margin-bottom: 24px;
}
.step-indicator { margin-right: 12px; }
.step-number {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background-color: #e5e6eb;
  color: #666;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
}
.validation-step.active .step-number { background-color: #1890ff; color: #fff; }
.validation-step.completed .step-number { background-color: #52c41a; color: #fff; }
.step-content { flex: 1; }
.step-title { font-weight: 500; margin-bottom: 10px; color: #333; }
.step-actions { display: flex; flex-direction: column; gap: 10px; }
.action-buttons { display: flex; gap: 10px; }
.action-buttons :deep(.u-button) { flex: 1; }
.step-result { color: #52c41a; font-size: 14px; }
.modal-footer { display: flex; justify-content: flex-end; }
.verified-status-container {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  background-color: #f0f9eb;
  border: 1px solid #c2e7b0;
  border-radius: 8px;
}
.verified-icon {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background-color: #52c41a;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  margin-right: 12px;
}
.verified-content { flex: 1; }
.verified-title { font-size: 14px; font-weight: bold; color: #52c41a; margin-bottom: 4px; }
.verified-details { font-size: 12px; color: #606266; }
.verified-item { margin-bottom: 2px; }
</style>
