<template>
  <view class="container">
    <scroll-view class="scroll-container" scroll-y>
      <!-- 请假类型 -->
      <view class="section">
        <view class="section-title">请假类型</view>
        <view class="checkbox-container">
          <view 
            v-for="item in leaveTypeOptions" 
            :key="item.value"
            class="checkbox-item"
            :class="{ 'selected': form.leaveType === item.value }"
            @click="toggleType(item.value)"
          >
            <view class="checkbox-icon" :class="{ 'checked': form.leaveType === item.value }">
              <text v-if="form.leaveType === item.value" class="checkmark">✓</text>
            </view>
            <text class="checkbox-label">{{ item.label }}</text>
          </view>
        </view>
      </view>

      <!-- 请假时间 -->
      <view class="section">
        <view class="section-title">请假时间</view>
        <view class="time-inputs">
          <view class="input-row" @click="openStartPicker">
            <text class="input-label">开始时间</text>
            <view class="input-value">{{ form.startTime ? form.startTime : '请选择开始时间' }}</view>
            <text class="arrow">›</text>
          </view>
          <view class="input-row" @click="openEndPicker">
            <text class="input-label">结束时间</text>
            <view class="input-value">{{ form.endTime ? form.endTime : '请选择结束时间' }}</view>
            <text class="arrow">›</text>
          </view>
        </view>
      </view>

      <!-- 备注 -->
      <view class="section">
        <view class="section-title">备注</view>
        <textarea
          v-model="form.remark"
          placeholder="请填写备注信息（可选）"
          class="remark-textarea"
          maxlength="100"
        />
        <view class="char-count">{{ form.remark.length }}/100</view>
      </view>

      <!-- 上传附件 -->
      <view class="section">
        <view class="section-title">上传附件</view>
        <view class="upload-container">
          <upload-image
            ref="uploadRef"
            title="最多上传三张图片"
            :max-count="3"
          />
        </view>
      </view>

      <!-- 提交按钮 -->
      <view class="submit-section">
        <button 
          class="submit-btn" 
          :class="{ 'btn-disabled': submitting }"
          :disabled="submitting"
          @click="handleSubmit"
        >
          {{ submitting ? '提交中...' : '提交请假申请' }}
        </button>
      </view>

      <!-- 空白占位 -->
      <view style="height: 30px;"></view>
    </scroll-view>

    <!-- 开始时间选择器 -->
    <up-datetime-picker
      :show="showStartPicker"
      v-model="startTimeValue"
      mode="datetime"
      @confirm="showStartPicker = false"
      @cancel="showStartPicker = false"
    ></up-datetime-picker>

    <!-- 结束时间选择器 -->
    <up-datetime-picker
      :show="showEndPicker"
      v-model="endTimeValue"
      mode="datetime"
      @confirm="showEndPicker = false"
      @cancel="showEndPicker = false"
    ></up-datetime-picker>
  </view>
</template>

<script setup>
import { ref, reactive, watch } from 'vue'
import UploadImage from '@/components/UploadImage.vue'
import { applyLeave} from '@/api/leave'
const submitting = ref(false);
const uploadRef = ref(null);
const showStartPicker = ref(false);
const showEndPicker = ref(false);
const startTimeValue = ref(Date.now());
const endTimeValue = ref(Date.now());

// 请假类型选项
const leaveTypeOptions = [
  { label: '事假', value: 'personal' },
  { label: '病假', value: 'sick' },
  { label: '探亲假', value: 'tanqin' },
  { label: '年假', value: 'annual' },
  { label: '调休', value: 'compensatory' },
  { label: '护理假', value: 'huli' },
  { label: '工伤假', value: 'gongshang' },
  { label: '其他', value: 'other' }
];

// 表单数据
const form = reactive({
  leaveType: '',
  startTime: '',
  endTime: '',
  remark: ''
});

// 格式化日期
function formatDate(timestamp) {
  if (!timestamp || isNaN(timestamp)) return '';
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const seconds = date.getSeconds().toString().padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

// 监听时间变化
watch(startTimeValue, (newVal) => {
  form.startTime = formatDate(newVal);
});

watch(endTimeValue, (newVal) => {
  form.endTime = formatDate(newVal);
});

// 切换请假类型
function toggleType(value) {
  form.leaveType = value;
}

// 打开开始时间选择器
function openStartPicker() {
  if (form.startTime) {
    const timestamp = new Date(form.startTime).getTime();
    if (!isNaN(timestamp)) {
      startTimeValue.value = timestamp;
    }
  }
  showStartPicker.value = true;
}

// 打开结束时间选择器
function openEndPicker() {
  if (form.endTime) {
    const timestamp = new Date(form.endTime).getTime();
    if (!isNaN(timestamp)) {
      endTimeValue.value = timestamp;
    }
  }
  showEndPicker.value = true;
}

// 表单验证
function validateForm() {
  if (!form.leaveType) {
    uni.showToast({
      title: '请选择请假类型',
      icon: 'none'
    });
    return false;
  }
  if (!form.startTime) {
    uni.showToast({
      title: '请选择开始时间',
      icon: 'none'
    });
    return false;
  }
  if (!form.endTime) {
    uni.showToast({
      title: '请选择结束时间',
      icon: 'none'
    });
    return false;
  }
  return true;
}

// 提交表单
async function handleSubmit() {
  if (!validateForm()) return;
  if (submitting.value) return;

  submitting.value = true;
  
  try {
    // 上传图片
    await uploadRef.value.triggerUpload();
    const imageUrls = uploadRef.value.getUploadedUrls();

    const userInfo = uni.getStorageSync('userInfo') || {};

    // 构建请假数据
    const leaveData = {
      userId: uni.getStorageSync('userId'),
      userName: userInfo.username || '',
      groupName: userInfo.className || '',
      leaveType: form.leaveType,
      startTime: form.startTime,
      endTime: form.endTime,
      images: imageUrls.join(','),
      remark: form.remark
    };
    
    console.log('提交的请假数据:', leaveData);
    
    // 调用API
    await applyLeave(leaveData);

    uni.showToast({
      title: '请假申请提交成功！',
      icon: 'success'
    });
    
    // 跳转回上一页
    setTimeout(() => {
      uni.navigateBack();
    }, 800);

  } catch (err) {
    console.error('提交失败:', err);
    uni.showToast({
      title: err.message || '请假申请提交失败，请重试',
      icon: 'none'
    });
  } finally {
    submitting.value = false;
  }
}
</script>

<style lang="scss">
page {
  background-color: #f5f5f5;
}

.container {
  min-height: 100vh;
  background-color: #f5f5f5;
}

.scroll-container {
  height: 100vh;
  padding: 0 15px 120px;
}

.section {
  background-color: #fff;
  margin: 12px 0;
  border-radius: 10px;
  overflow: hidden;
}

.section-title {
  padding: 15px 15px 10px;
  font-size: 16px;
  font-weight: 500;
  color: #333;
  border-bottom: 1px solid #eee;
}

.checkbox-container {
  display: flex;
  flex-wrap: wrap;
  padding: 10px 15px;
  gap: 12px;
}

.checkbox-item {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 20px;
  background-color: #fafafa;
  transition: all 0.3s ease;
}

.checkbox-item.selected {
  border-color: #007aff;
  background-color: #e6f2ff;
}

.checkbox-icon {
  width: 18px;
  height: 18px;
  border: 1px solid #ccc;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 6px;
  font-size: 12px;
  color: white;
}

.checkbox-icon.checked {
  background-color: #007aff;
  border-color: #007aff;
}

.checkmark {
  font-size: 12px;
  line-height: 1;
}

.checkbox-label {
  font-size: 14px;
  color: #333;
}

.time-inputs {
  padding: 10px 15px;
}

.input-row {
  display: flex;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid #eee;
}

.input-row:last-child {
  border-bottom: none;
}

.input-label {
  font-size: 15px;
  color: #333;
  width: 80px;
}

.input-value {
  flex: 1;
  font-size: 14px;
  color: #666;
}

.arrow {
  font-size: 18px;
  color: #ccc;
  margin-left: 5px;
}

.remark-textarea {
  width: 100%;
  min-height: 100px;
  padding: 15px;
  font-size: 14px;
  color: #333;
  line-height: 1.5;
  border: none;
}

.char-count {
  text-align: right;
  padding: 5px 15px 15px;
  font-size: 12px;
  color: #999;
}

.upload-container {
  padding: 15px;
}

.submit-section {
  padding: 20px 15px;
  margin: 20px 0 0;
}

.submit-btn {
  width: 100%;
  height: 48px;
  background: linear-gradient(135deg, #007aff, #00aaff);
  color: white;
  border: none;
  border-radius: 24px;
  font-size: 16px;
  font-weight: 500;
}

.btn-disabled {
  background: #ccc;
}
</style>