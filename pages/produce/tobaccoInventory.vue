<template>
  <view class="daily-record-container">
    <!-- 标题 -->
    <view class="title">制丝车间膨化烟丝管理</view>

    <!-- 当前总库存 -->
    <view class="yesterday-surplus">
      <view class="surplus-item">
        <text>未加烟丝总库存：</text>
        <text class="surplus-value">
          大箱 {{ inventoryStock.large }} | 小箱 {{ inventoryStock.small }}
        </text>
      </view>
      <view class="surplus-item">
        <text>箱皮总库存：</text>
        <text class="surplus-value">
          大箱 {{ inventoryShell.large }} | 小箱 {{ inventoryShell.small }}
        </text>
      </view>
    </view>

    <!-- 日期、班别、班次 -->
    <view class="info-row">
   
      <view class="info-item">
        <text class="info-label">班别：</text>
        <text class="info-value">{{ className || '未配置' }}</text>
      </view>
      <view class="info-item">
        <text class="info-label">班次：</text>
        <picker
          mode="selector"
          :range="shifts"
          :value="selectedShiftIndex"
          @change="onShiftChange"
        >
          <text class="info-value">{{ selectedShift }}</text>
        </picker>
      </view>
	  <view class="info-item">
	    <text class="info-label">日期：</text>
	    <picker mode="date" :value="selectedDate" @change="onDateChange">
	      <text class="info-value">{{ selectedDate }}</text>
	    </picker>
	  </view>
    </view>

    <view v-if="hasCurrentRecord" class="submitted-tip">
      本班次数据已提交
    </view>

    <!-- 西库来料 -->
    <view class="production-section">
      <text class="section-title">📦 西库来料</text>
      <view class="input-row">
        <text class="input-label">大箱：</text>
        <input v-model.number="incoming.large" type="number" placeholder="大箱数量" class="number-input" :disabled="hasCurrentRecord" />
      </view>
      <view class="input-row">
        <text class="input-label">小箱：</text>
        <input v-model.number="incoming.small" type="number" placeholder="小箱数量" class="number-input" :disabled="hasCurrentRecord" />
      </view>
    </view>
    
    <!-- 加料箱数 -->
    <view class="production-section">
      <text class="section-title">⚡ 加料箱数</text>
      <view class="input-row">
        <text class="input-label">大箱：</text>
        <input v-model.number="dosing.large" type="number" placeholder="大箱数量" class="number-input" :disabled="hasCurrentRecord" />
      </view>
      <view class="input-row">
        <text class="input-label">小箱：</text>
        <input v-model.number="dosing.small" type="number" placeholder="小箱数量" class="number-input" :disabled="hasCurrentRecord" />
      </view>
    </view>
    
    <!-- 拉西库箱皮数 -->
    <view class="production-section">
      <text class="section-title">📄 拉西库箱皮数</text>
      <view class="input-row">
        <text class="input-label">大箱：</text>
        <input v-model.number="pullShell.large" type="number" placeholder="大箱数量" class="number-input" :disabled="hasCurrentRecord" />
      </view>
      <view class="input-row">
        <text class="input-label">小箱：</text>
        <input v-model.number="pullShell.small" type="number" placeholder="小箱数量" class="number-input" :disabled="hasCurrentRecord" />
      </view>
    </view>


    <!-- 提交后总库存 -->
    <view class="surplus-result">
      <text class="result-label">提交后总库存：</text>
      <view class="result-items">
        <view class="result-item">
          <text class="result-type">未加烟丝：</text>
          <text class="result-value">
            大箱 {{ totalStock.large }} | 小箱 {{ totalStock.small }}
          </text>
        </view>
        <view class="result-item">
          <text class="result-type">结余箱皮：</text>
          <text class="result-value">
            大箱 {{ totalShell.large }} | 小箱 {{ totalShell.small }}
          </text>
        </view>
      </view>
    </view>

    <!-- 提交按钮 -->
    <view class="action-buttons">
      <button class="btn-submit" :loading="submitting" :disabled="submitting || hasCurrentRecord" @click="submitData">
        {{ hasCurrentRecord ? '本班次已提交' : submitting ? '提交中...' : '提交数据' }}
      </button>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { selectInventoryContext, saveRecordInventory } from '@/api/from.js'

const formatLocalDate = date => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const inventoryStock = reactive({
  large: 0,
  small: 0
})

const inventoryShell = reactive({
  large: 0,
  small: 0
})

const shifts = ['白班', '中班', '晚班']
const selectedDate = ref(formatLocalDate(new Date()))
const selectedShift = ref('白班')
const className = ref('')
const submitting = ref(false)
const currentRecord = ref(null)

const incoming = reactive({
  large: 0,
  small: 0
})

const dosing = reactive({
  large: 0,
  small: 0
})

const pullShell = reactive({
  large: 0,
  small: 0
})

const hasCurrentRecord = computed(() => Boolean(currentRecord.value))

const totalStock = computed(() => {
  if (currentRecord.value) {
    return {
      large: currentRecord.value.leftoverLarge || 0,
      small: currentRecord.value.leftoverSmall || 0
    }
  }
  return {
    large: inventoryStock.large + Number(incoming.large || 0) - Number(dosing.large || 0),
    small: inventoryStock.small + Number(incoming.small || 0) - Number(dosing.small || 0)
  }
})

const totalShell = computed(() => {
  if (currentRecord.value) {
    return {
      large: currentRecord.value.shellBalanceLarge || 0,
      small: currentRecord.value.shellBalanceSmall || 0
    }
  }
  return {
    large: inventoryShell.large + Number(dosing.large || 0) - Number(pullShell.large || 0),
    small: inventoryShell.small + Number(dosing.small || 0) - Number(pullShell.small || 0)
  }
})

const selectedShiftIndex = computed(() => shifts.indexOf(selectedShift.value))

const onDateChange = event => {
  selectedDate.value = event.detail.value
}

const onShiftChange = event => {
  selectedShift.value = shifts[Number(event.detail.value)] || '白班'
}

const loadInventoryContext = async () => {
  try {
    const context = await selectInventoryContext(selectedDate.value, selectedShift.value)
    const inventory = context?.inventory
    const current = context?.current
    inventoryStock.large = inventory?.leftoverLarge || 0
    inventoryStock.small = inventory?.leftoverSmall || 0
    inventoryShell.large = inventory?.shellBalanceLarge || 0
    inventoryShell.small = inventory?.shellBalanceSmall || 0
    currentRecord.value = current || null

    if (current) {
      className.value = current.className || className.value
      incoming.large = current.incomingLarge || 0
      incoming.small = current.incomingSmall || 0
      dosing.large = current.dosingLarge || 0
      dosing.small = current.dosingSmall || 0
      pullShell.large = current.shellLargePulled || 0
      pullShell.small = current.shellSmallPulled || 0
    } else {
      incoming.large = 0
      incoming.small = 0
      dosing.large = 0
      dosing.small = 0
      pullShell.large = 0
      pullShell.small = 0
    }
  } catch (error) {
    currentRecord.value = null
    inventoryStock.large = 0
    inventoryStock.small = 0
    inventoryShell.large = 0
    inventoryShell.small = 0
  }
}

const submitData = async () => {
  if (hasCurrentRecord.value) {
    uni.showToast({ title: '本班次数据已提交', icon: 'none' })
    return
  }
  if (!className.value) {
    uni.showToast({ title: '当前账号未配置班别', icon: 'none' })
    return
  }

  const values = [
    incoming.large,
    incoming.small,
    dosing.large,
    dosing.small,
    pullShell.large,
    pullShell.small
  ]
  if (values.some(value => Number(value || 0) < 0)) {
    uni.showToast({ title: '数量不能为负数', icon: 'none' })
    return
  }

  submitting.value = true
  try {
    await saveRecordInventory({
      date: selectedDate.value,
      shift: selectedShift.value,
      incomingLarge: Number(incoming.large || 0),
      incomingSmall: Number(incoming.small || 0),
      dosingLarge: Number(dosing.large || 0),
      dosingSmall: Number(dosing.small || 0),
      shellLargePulled: Number(pullShell.large || 0),
      shellSmallPulled: Number(pullShell.small || 0)
    })
    uni.showToast({ title: '数据提交成功', icon: 'success' })
    await loadInventoryContext()
  } catch (error) {
    // 统一请求层已显示失败原因。
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  const userInfo = uni.getStorageSync('userInfo') || {}
  className.value = userInfo.className || userInfo.class || ''
  await loadInventoryContext()
})

watch([selectedDate, selectedShift], () => {
  loadInventoryContext()
})
</script>

<style scoped>
.daily-record-container {
  padding: 30rpx;
  background: #f5f7fa;
  min-height: 100vh;
}

/* 标题 */
.title {
  text-align: center;
  font-size: 36rpx;
  font-weight: bold;
  margin-bottom: 30rpx;
  color: #333;
}

/* 昨日结余 */
.yesterday-surplus {
  background: #e8f5e8;
  padding: 30rpx;
  border-radius: 16rpx;
  margin-bottom: 30rpx;
}

.surplus-item {
  margin-bottom: 16rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.surplus-item:last-child {
  margin-bottom: 0;
}

.surplus-value {
  color: #4CAF50;
  font-weight: bold;
  font-size: 28rpx;
}

/* 日期和班组 - 同一行，有间距 */
.info-row {
  display: flex;
  justify-content: center;   /* 三项整体居中 */
  align-items: center;
  flex-wrap: wrap;
  gap: 40rpx;                /* 三项之间的间距，可自行调整 */
  background: white;
  padding: 24rpx 30rpx;
  border-radius: 16rpx;
  margin-bottom: 30rpx;
  box-shadow: 0 4rpx 12rpx rgba(0,0,0,0.1);
}

.info-item {
  display: flex;
  align-items: center;
  justify-content: center;   /* 标签和值在项内居中 */
  flex: 0 0 auto;            /* 不拉伸，按内容宽度 */
  min-width: auto;           /* 去掉 200rpx 的强制宽度 */
}

.spacer {
  flex: 1;
}

.info-label {
  font-size: 28rpx;
  color: #606266;
  margin-right: 12rpx;
}

.info-value {
  font-size: 28rpx;
  color: #333;
  font-weight: 500;
}

.submitted-tip {
  margin-bottom: 24rpx;
  padding: 18rpx 24rpx;
  border: 1rpx solid #b7eb8f;
  border-radius: 12rpx;
  background: #f6ffed;
  color: #389e0d;
  text-align: center;
  font-size: 28rpx;
  font-weight: 500;
}

/* 生产部分 */
.production-section {
  background: white;
  padding: 30rpx;
  border-radius: 16rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 4rpx 12rpx rgba(0,0,0,0.1);
}

/*  background: white;
  padding: 20rpx;
  border-radius: 12rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.1); */

.section-title {
  font-weight: bold;
  margin-bottom: 20rpx;
  color: #333;
  display: flex;
  align-items: center;
  gap: 12rpx;
  font-size: 30rpx;
}

.input-row input {
  flex: 1;
  padding: 10rpx;
  border: 1rpx solid #ccc;
  border-radius: 8rpx;
  font-size: 28rpx;
}
.input-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 10rpx;
}

/* .input-row:last-child {
  margin-bottom: 0;
} */

.input-label {
  font-size: 28rpx;
  color: #606266;
  min-width: 120rpx;
}

.number-input {
  flex: 1;
  padding: 20rpx;
  border: 1rpx solid #dcdfe6;
  border-radius: 8rpx;
  font-size: 28rpx;
  text-align: center;
  background: white;
}

.number-input[disabled] {
  background: #f5f5f5;
  color: #666;
}

/* 结余结果 */
.surplus-result {
  background: white;
  padding: 30rpx;
  border-radius: 16rpx;
  margin-bottom: 30rpx;
  box-shadow: 0 4rpx 12rpx rgba(0,0,0,0.1);
}

.result-label {
  font-size: 30rpx;
  font-weight: bold;
  color: #333;
  margin-bottom: 20rpx;
  display: block;
}

.result-items {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.result-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.result-type {
  font-size: 28rpx;
  color: #606266;
}

.result-value {
  font-size: 28rpx;
  color: #4CAF50;
  font-weight: bold;
}

/* 提交按钮 */
.action-buttons {
  text-align: center;
}

.btn-submit {
  width: 100%;
  background: #4CAF50;
  color: white;
  border: none;
  border-radius: 16rpx;
  padding: 28rpx;
  font-size: 32rpx;
  font-weight: bold;
  box-shadow: 0 6rpx 20rpx rgba(76, 175, 80, 0.3);
}

/* 响应式调整 */
/* @media (max-width: 480px) {
  .info-row {
    flex-direction: column;
    gap: 20rpx;
    align-items: stretch;
  }
  
  .spacer {
    display: none;
  }
  
  .info-item {
    justify-content: space-between;
  }
  
  .input-row {
    flex-direction: column;
    gap: 16rpx;
    align-items: stretch;
  }
  
  .input-label {
    text-align: center;
    margin-bottom: 8rpx;
  }
} */
</style>
