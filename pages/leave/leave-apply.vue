<template>
  <view class="page">
    <scroll-view scroll-y class="scroll-view">
      <view class="section">
        <view class="section-title">请假类型</view>
        <view class="type-grid">
          <view
            v-for="item in leaveTypeOptions"
            :key="item.value"
            class="type-item"
            :class="{ selected: form.leaveType === item.value }"
            @click="form.leaveType = item.value"
          >
            {{ item.label }}
          </view>
        </view>
      </view>

      <view class="section">
        <view class="section-title">请假班次</view>
        <view class="shift-list">
          <view
            v-for="shift in shiftOptions"
            :key="shift.value"
            class="shift-item"
            :class="{ selected: form.leaveShiftType === shift.value }"
            @click="form.leaveShiftType = shift.value"
          >
            <view class="shift-badge">{{ shift.badge }}</view>
            <view class="shift-content">
              <text class="shift-name">{{ shift.label }}</text>
              <text class="shift-time">{{ shift.time }}</text>
            </view>
            <view class="shift-check" :class="{ checked: form.leaveShiftType === shift.value }">
              <text v-if="form.leaveShiftType === shift.value">✓</text>
            </view>
          </view>
        </view>
      </view>

      <view class="section">
        <view class="section-title">请假日期</view>
        <picker mode="date" :value="form.startDate" @change="onStartDateChange">
          <view class="date-row">
            <text class="date-label">开始日期</text>
            <text class="date-value">{{ form.startDate || '请选择' }}</text>
            <text class="arrow">›</text>
          </view>
        </picker>
        <picker mode="date" :value="form.endDate" @change="onEndDateChange">
          <view class="date-row">
            <text class="date-label">结束日期</text>
            <text class="date-value">{{ form.endDate || '请选择' }}</text>
            <text class="arrow">›</text>
          </view>
        </picker>
        <view class="range-summary">
          <text>共 {{ leaveDays }} 天，{{ totalHours }} 小时</text>
          <text class="range-time">{{ calculatedTimeRange }}</text>
        </view>
      </view>

      <view class="section">
        <view class="section-title">备注</view>
        <textarea
          v-model="form.remark"
          class="remark"
          maxlength="100"
          placeholder="请填写备注信息（可选）"
        />
        <view class="char-count">{{ form.remark.length }}/100</view>
      </view>

      <view class="section">
        <view class="section-title">上传附件</view>
        <view class="upload-container">
          <upload-image ref="uploadRef" title="最多上传三张图片" :max-count="3" />
        </view>
      </view>

      <view class="submit-section">
        <button class="submit-button" :disabled="submitting" @click="handleSubmit">
          {{ submitting ? '提交中...' : '提交请假申请' }}
        </button>
      </view>
      <view class="bottom-space"></view>
    </scroll-view>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import UploadImage from '@/components/UploadImage.vue'
import { applyLeave } from '@/api/leave'

const submitting = ref(false)
const uploadRef = ref(null)

const leaveTypeOptions = [
  { label: '事假', value: 'personal' },
  { label: '病假', value: 'sick' },
  { label: '探亲假', value: 'tanqin' },
  { label: '年假', value: 'annual' },
  { label: '调休', value: 'compensatory' },
  { label: '护理假', value: 'huli' },
  { label: '工伤假', value: 'gongshang' },
  { label: '其他', value: 'other' }
]

const shiftOptions = [
  { value: 'DAY', label: '白班', badge: '白', time: '08:00 - 16:00' },
  { value: 'MID', label: '中班', badge: '中', time: '16:00 - 次日 00:00' },
  { value: 'NIGHT', label: '夜班', badge: '夜', time: '00:00 - 08:00' }
]

const today = formatDate(new Date())
const form = reactive({
  leaveType: 'personal',
  leaveShiftType: 'DAY',
  startDate: today,
  endDate: today,
  remark: ''
})

const selectedShift = computed(() =>
  shiftOptions.find(item => item.value === form.leaveShiftType)
)

const leaveDays = computed(() => {
  if (!form.startDate || !form.endDate) return 0
  const start = new Date(`${form.startDate}T00:00:00`)
  const end = new Date(`${form.endDate}T00:00:00`)
  if (end < start) return 0
  return Math.floor((end.getTime() - start.getTime()) / 86400000) + 1
})

const totalHours = computed(() => leaveDays.value * 8)

const calculatedTimeRange = computed(() => {
  if (!form.startDate || !form.endDate || leaveDays.value === 0) return ''
  if (form.leaveShiftType === 'DAY') {
    return `${form.startDate} 08:00 至 ${form.endDate} 16:00`
  }
  if (form.leaveShiftType === 'MID') {
    return `${form.startDate} 16:00 至 ${nextDate(form.endDate)} 00:00`
  }
  return `${form.startDate} 00:00 至 ${form.endDate} 08:00`
})

function onStartDateChange(event) {
  form.startDate = event.detail.value
  if (form.endDate < form.startDate) {
    form.endDate = form.startDate
  }
}

function onEndDateChange(event) {
  form.endDate = event.detail.value
}

function validateForm() {
  if (!form.leaveType) {
    showToast('请选择请假类型')
    return false
  }
  if (!form.leaveShiftType) {
    showToast('请选择请假班次')
    return false
  }
  if (!form.startDate || !form.endDate) {
    showToast('请选择请假日期')
    return false
  }
  if (form.endDate < form.startDate) {
    showToast('结束日期不能早于开始日期')
    return false
  }
  if (leaveDays.value > 31) {
    showToast('单次请假不能超过31天')
    return false
  }
  return true
}

async function handleSubmit() {
  if (!validateForm() || submitting.value) return
  submitting.value = true
  try {
    await uploadRef.value.triggerUpload()
    const imageUrls = uploadRef.value.getUploadedUrls()
    await applyLeave({
      leaveType: form.leaveType,
      leaveShiftType: form.leaveShiftType,
      startDate: form.startDate,
      endDate: form.endDate,
      images: imageUrls.join(','),
      remark: form.remark
    })
    uni.showToast({
      title: '请假申请提交成功',
      icon: 'success'
    })
    setTimeout(() => uni.navigateBack(), 800)
  } catch (error) {
    // 请求封装已经统一显示错误信息。
  } finally {
    submitting.value = false
  }
}

function formatDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function nextDate(dateValue) {
  const date = new Date(`${dateValue}T00:00:00`)
  date.setDate(date.getDate() + 1)
  return formatDate(date)
}

function showToast(title) {
  uni.showToast({ title, icon: 'none' })
}
</script>

<style lang="scss">
page {
  background: #f5f7fa;
}
</style>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: #f5f7fa;
}

.scroll-view {
  width: 100%;
  height: 100vh;
  padding: 0 24rpx;
  box-sizing: border-box;
}

.section {
  margin-top: 20rpx;
  padding: 28rpx;
  border-radius: 16rpx;
  background: #fff;
}

.section-title {
  margin-bottom: 24rpx;
  color: #303133;
  font-size: 30rpx;
  font-weight: 600;
}

.type-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 18rpx;
}

.type-item {
  min-width: 118rpx;
  padding: 14rpx 24rpx;
  border: 2rpx solid #dcdfe6;
  border-radius: 32rpx;
  color: #606266;
  font-size: 26rpx;
  text-align: center;
  box-sizing: border-box;
}

.type-item.selected {
  border-color: #409eff;
  background: #ecf5ff;
  color: #337ecc;
  font-weight: 600;
}

.shift-list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.shift-item {
  display: flex;
  align-items: center;
  padding: 24rpx;
  border: 2rpx solid #dcdfe6;
  border-radius: 14rpx;
}

.shift-item.selected {
  border-color: #409eff;
  background: #f2f8ff;
}

.shift-badge {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  background: #ecf5ff;
  color: #337ecc;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26rpx;
  font-weight: 700;
}

.shift-content {
  flex: 1;
  margin-left: 22rpx;
}

.shift-name {
  display: block;
  color: #303133;
  font-size: 30rpx;
  font-weight: 600;
}

.shift-time {
  display: block;
  margin-top: 6rpx;
  color: #909399;
  font-size: 24rpx;
}

.shift-check {
  width: 36rpx;
  height: 36rpx;
  border: 2rpx solid #c0c4cc;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 24rpx;
}

.shift-check.checked {
  border-color: #409eff;
  background: #409eff;
}

.date-row {
  display: flex;
  align-items: center;
  min-height: 88rpx;
  border-bottom: 1rpx solid #ebeef5;
}

.date-label {
  width: 150rpx;
  color: #303133;
  font-size: 28rpx;
}

.date-value {
  flex: 1;
  color: #606266;
  font-size: 28rpx;
}

.arrow {
  color: #c0c4cc;
  font-size: 38rpx;
}

.range-summary {
  margin-top: 20rpx;
  padding: 18rpx;
  border-radius: 10rpx;
  background: #f5f7fa;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  color: #409eff;
  font-size: 26rpx;
  font-weight: 600;
}

.range-time {
  color: #909399;
  font-size: 23rpx;
  font-weight: 400;
}

.remark {
  width: 100%;
  min-height: 150rpx;
  color: #303133;
  font-size: 28rpx;
  line-height: 1.6;
  box-sizing: border-box;
}

.char-count {
  text-align: right;
  color: #909399;
  font-size: 22rpx;
}

.upload-container {
  min-height: 100rpx;
}

.submit-section {
  padding: 36rpx 0 20rpx;
}

.submit-button {
  width: 100%;
  height: 92rpx;
  border-radius: 46rpx;
  background: #409eff;
  color: #fff;
  font-size: 30rpx;
  line-height: 92rpx;
}

.submit-button[disabled] {
  background: #a0cfff;
}

.bottom-space {
  height: calc(40rpx + env(safe-area-inset-bottom));
}
</style>
