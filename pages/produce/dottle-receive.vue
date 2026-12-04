<template>
  <view class="container">
    <!-- 顶部标题 -->
    <view class="header">
      <text class="header-title">烟丝接收记录</text>
    </view>

    <!-- 基础信息卡片 -->
    <view class="card">
      <!-- 牌号 -->
      <view class="form-group">
        <text class="form-label">牌号：</text>
        <view class="picker" @click="showBrandPicker = true">
          <text :class="['picker-text', receiveForm.brandName ? 'selected' : '']">
            {{ receiveForm.brandName || '请选择牌号' }}
          </text>
          <text class="picker-arrow">▾</text>
        </view>
      </view>

      <!-- 批次号 -->
      <view class="form-group">
        <text class="form-label">批次号：</text>
        <text class="batch-no">{{ receiveForm.batchNo }}</text>
      </view>

      <!-- 数量 -->
      <view class="form-group">
        <view class="label-with-hint">
          <text class="form-label">数量：</text>
          <text class="form-hint">公斤=回填的烟丝净重（非整批毛重）</text>
        </view>
        <view class="quantity-inputs">
          <view class="input-group">
            <input v-model="receiveForm.bags" type="number" class="qty-input" placeholder="0" />
            <text class="input-unit">袋</text>
          </view>
          <view class="input-group">
            <input v-model="receiveForm.weight" type="digit" class="qty-input" placeholder="公斤" />
            <text class="input-unit">公斤</text>
          </view>
        </view>
      </view>

      <!-- 班次 -->
      <view class="form-group">
        <text class="form-label">班次：</text>
        <view class="shift-options">
          <view
            v-for="shift in shiftOptions"
            :key="shift"
            :class="['shift-option', receiveForm.shift === shift ? 'selected' : '']"
            @click="receiveForm.shift = shift"
          >
            <text>{{ shift }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 逐袋称重面板 -->
    <view class="card weighing-card">
      <view class="weighing-header">
        <text class="weighing-title">逐袋称重（递减法）</text>
        <text class="weighing-formula">本袋 = 上次剩余 - 本次剩余</text>
      </view>

      <!-- 总重量 -->
      <view class="form-group">
        <view class="inline-label">
          <text class="form-label">总重量</text>
          <view class="input-group inline-input">
            <input v-model="weighing.grossTotal" type="digit" class="qty-input" placeholder="0" @blur="validateGrossTotal" />
            <text class="input-unit">kg</text>
          </view>
        </view>
      </view>

      <!-- 状态卡片 -->
      <view class="status-cards">
        <view class="status-card">
          <text class="status-label">当前剩余</text>
          <text class="status-value">{{ currentRemain }} kg</text>
        </view>
        <view class="status-card blue">
          <text class="status-label">已称出</text>
          <text class="status-value">{{ bags.length }} 袋</text>
        </view>
      </view>

      <!-- 当前第几箱 -->
      <view class="form-group">
        <view class="inline-label">
          <text class="form-label">当前第几箱</text>
          <view class="input-group inline-input">
            <input v-model.number="weighing.boxNo" type="number" class="qty-input" min="1" />
          </view>
          <text class="form-hint">箱（换箱改这里，袋号自动从1重计）</text>
        </view>
      </view>

      <!-- 称剩下 -->
      <view class="form-group">
        <view class="weigh-row">
          <view class="input-group flex-input">
            <input
              v-model="weighing.remain"
              type="digit"
              class="qty-input"
              placeholder="取出一袋后，称剩下的重量"
              @confirm="weighNext"
            />
          </view>
          <view class="btn btn-primary weigh-btn" @click="weighNext">称剩下</view>
        </view>
      </view>
    </view>

    <!-- 取袋记录 = 残烟丝标识单 -->
    <view class="card">
      <view class="table-header">
        <text class="table-title">取袋记录</text>
        <text class="table-count">{{ bags.length }} 袋</text>
      </view>
      <view class="table-title-center">残烟丝标识单</view>

      <scroll-view scroll-x="true" class="table-scroll">
        <view class="table">
          <view class="table-row table-head">
            <text class="td td-seq">编号</text>
            <text class="td td-brand">牌号</text>
            <text class="td td-weight">重量(kg)</text>
            <text class="td td-peel">剥制日期</text>
            <text class="td td-expire">过期日期</text>
            <text class="td td-receive">接收日期</text>
            <text class="td td-shift">班组</text>
            <text class="td td-action">操作</text>
          </view>
          <view v-for="(bag, idx) in bags" :key="idx" class="table-row">
            <text class="td td-seq seq">{{ bag.box }}-{{ bag.bagInBox }}</text>
            <text class="td td-brand">{{ receiveForm.brandName }}</text>
            <text class="td td-weight">{{ bag.weight.toFixed(1) }}</text>
            <text class="td td-peel">
              <picker mode="date" :value="bag.peelDate" @change="(e) => onPeelDateChange(e, idx)" class="date-picker-wrap">
                <text class="date-picker">{{ bag.peelDate }}</text>
              </picker>
            </text>
            <text class="td td-expire seq">{{ getExpireDate(bag.peelDate) }}</text>
            <text class="td td-receive">{{ receiveDate || getTodayDate() }}</text>
            <text class="td td-shift">{{ receiveForm.shift }}</text>
            <text class="td td-action" @click="removeBag(idx)">
              <text class="delete-link">删除</text>
            </text>
          </view>
          <view v-if="bags.length === 0" class="empty-row">
            <text class="empty-text">暂无取袋记录</text>
          </view>
        </view>
      </scroll-view>
    </view>

    <!-- 最后剩余说明 -->
    <view class="card dashed-card">
      <text class="section-label">最后剩余说明：</text>
      <view class="form-group">
        <picker :range="lastRemainOptions" range-key="label" @change="onLastRemainTypeChange">
          <view class="picker">
            <text class="picker-text">{{ lastRemainTypeLabel }}</text>
            <text class="picker-arrow">▾</text>
          </view>
        </picker>
      </view>
      <view class="form-group">
        <input
          v-model="weighing.lastRemainNote"
          class="qty-input full-input"
          placeholder="补充说明（如：纸箱+编织袋 约 X kg）"
        />
      </view>
    </view>

    <!-- 统计汇总 -->
    <view class="card summary-card">
      <view class="summary-line">烟丝净重（每袋合计） <text class="highlight">{{ netWeight.toFixed(2) }} kg</text> ｜ 袋数 <text class="highlight">{{ tobaccoBags }} 袋</text> ｜ 平均单袋 <text class="highlight">{{ avgPerBag.toFixed(2) }} kg</text></view>
      <view class="summary-line">包装皮重 <text class="highlight">{{ tareWeight.toFixed(2) }} kg</text>（未计入烟丝）</view>
      <view class="summary-line">最后剩余按【{{ lastRemainTypeLabel }}】处理</view>
    </view>

    <!-- 操作按钮 -->
    <view class="weigh-actions">
      <view class="btn btn-outline" @click="backfillQuantity">回填到「数量」</view>
      <view class="btn btn-outline" @click="clearWeighing">清空重称</view>
    </view>

    <!-- 逻辑说明 -->
    <view class="card logic-card">
      <text class="logic-text">逻辑：总重量是整批上秤的重量。每取出一袋后，把剩下的再上秤输入，系统自动算出这一袋 = 上一次剩余 - 本次剩余；依次往下称。取袋记录编号「箱-袋」：第一个数字是第几个箱子，第二个是该箱里的第几袋（换箱改「当前第几箱」，袋号自动从 1 重计）。最后剩的那点重量，请在「最后剩余说明」里选它是包装皮重（空袋/纸箱，不计入烟丝）还是最后一袋烟丝。点「回填」时，公斤数=每袋烟丝加起来（净重），袋数=烟丝袋数。</text>
    </view>

    <!-- 底部按钮 -->
    <view class="bottom-actions">
      <view class="btn btn-outline big" @click="saveDraft">保存草稿</view>
      <view class="btn btn-primary big" @click="submitForm">提交接收记录</view>
    </view>

    <!-- 牌号选择器 -->
    <view v-if="showBrandPicker" class="modal-overlay" @click.self="showBrandPicker = false">
      <view class="modal-content">
        <view class="modal-header">
          <text class="modal-title">选择牌号</text>
          <text class="modal-close" @click="showBrandPicker = false">×</text>
        </view>
        <scroll-view scroll-y="true" class="brand-list">
          <view
            v-for="brand in brands"
            :key="brand.batchNumber"
            :class="['brand-item', receiveForm.brandId === brand.batchNumber ? 'selected' : '']"
            @click="selectBrand(brand)"
          >
            <text>{{ brand.gradeName }}</text>
          </view>
          <view v-if="brands.length === 0" class="empty-state">
            <text class="empty-text">暂无牌号数据</text>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { getTobaccoAll } from '@/api/production'
import { saveDottleInventory, selectdottle } from '@/api/from'

// ============ 基础表单 ============
const brands = ref([])
const showBrandPicker = ref(false)

const shiftOptions = ['白班', '中班']

const receiveForm = reactive({
  brandId: null,
  brandName: '',
  batchNo: '',
  bags: '',
  weight: '',
  shift: '白班'
})

// 接收日期（固定为当天）
const receiveDate = ref((() => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
})())

// ============ 称重状态 ============
const weighing = reactive({
  grossTotal: '',
  boxNo: 1,
  remain: '',
  lastRemainNote: ''
})

const bags = ref([]) // { box, bagInBox, remain, weight, peelDate }
const lastRemainType = ref('packaging')

const lastRemainOptions = [
  { value: 'packaging', label: '包装皮重（空袋/纸箱） — 不计入烟丝' },
  { value: 'lastbag', label: '最后一袋烟丝 — 计入袋数与净重' },
  { value: 'other', label: '其他待确认' }
]

// ============ 计算属性 ============
// 当前剩余：已称过袋时 = 最后一袋的 remain；未称过 = grossTotal
const currentRemain = computed(() => {
  if (bags.value.length === 0) return parseFloat(weighing.grossTotal) || 0
  return bags.value[bags.value.length - 1].remain
})

// 最后剩余重量（gross_after）
const lastRemainKg = computed(() => currentRemain.value)

// 每袋净重之和
const sumTaken = computed(() => bags.value.reduce((sum, b) => sum + b.weight, 0))

// 烟丝袋数 / 烟丝净重 / 包装皮重
const tobaccoBags = computed(() => {
  if (bags.value.length === 0) return 0
  let count = bags.value.length
  if (lastRemainType.value === 'lastbag' && lastRemainKg.value > 0) count += 1
  return count
})

const netWeight = computed(() => {
  if (bags.value.length === 0) return 0
  let tobacco = sumTaken.value
  if (lastRemainType.value === 'lastbag' && lastRemainKg.value > 0) {
    tobacco += lastRemainKg.value
  }
  return tobacco
})

const tareWeight = computed(() => {
  if (lastRemainType.value === 'packaging') return lastRemainKg.value
  return 0
})

const avgPerBag = computed(() => {
  if (tobaccoBags.value === 0) return 0
  return netWeight.value / tobaccoBags.value
})

const lastRemainTypeLabel = computed(() => {
  const opt = lastRemainOptions.find(o => o.value === lastRemainType.value)
  return opt ? opt.label : ''
})

// ============ 方法 ============
const getTodayDate = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const getTodayBatchNo = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}${m}${d}`
}

// 计算过期日期 = 剥制日期 + 30天
const getExpireDate = (peelDate) => {
  if (!peelDate) return ''
  const date = new Date(`${peelDate}T00:00:00`)
  date.setDate(date.getDate() + 30)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const selectBrand = (brand) => {
  receiveForm.brandId = brand.batchNumber
  receiveForm.brandName = brand.gradeName
  showBrandPicker.value = false
}

// 校验总重量
const validateGrossTotal = () => {
  const gt = parseFloat(weighing.grossTotal)
  if (isNaN(gt) || gt <= 0) return
  // 不能小于已记录的剩余
  if (bags.value.length > 0) {
    const maxRemain = bags.value[bags.value.length - 1].remain
    if (gt < maxRemain) {
      uni.showToast({ title: '总重量不能小于已记录的剩余', icon: 'none' })
      weighing.grossTotal = ''
    }
  }
}

// 称剩下（递减法核心）
const weighNext = () => {
  const gt = parseFloat(weighing.grossTotal)
  if (isNaN(gt) || gt <= 0) {
    uni.showToast({ title: '请先填写总重量', icon: 'none' })
    return
  }
  const remain = parseFloat(weighing.remain)
  if (isNaN(remain) || remain < 0) {
    uni.showToast({ title: '请输入取出一袋后的剩余重量', icon: 'none' })
    return
  }
  if (remain > currentRemain.value) {
    uni.showToast({ title: '剩下的重量不能大于上一次剩余', icon: 'none' })
    return
  }
  const taken = Math.max(0, currentRemain.value - remain)
  if (taken === 0) {
    uni.showModal({
      title: '提示',
      content: '本袋将记为 0kg，是否继续？（可能漏取/误输）',
      success: (res) => {
        if (res.confirm) pushBag(remain, taken)
      }
    })
    return
  }
  pushBag(remain, taken)
}

const pushBag = (remain, taken) => {
  // 计算箱内袋号
  const boxNo = parseInt(weighing.boxNo) || 1
  const sameBoxBags = bags.value.filter(b => b.box === boxNo)
  const bagInBox = sameBoxBags.length + 1

  bags.value.push({
    box: boxNo,
    bagInBox,
    remain,
    weight: taken,
    peelDate: getTodayDate()
  })
  weighing.remain = ''
}

// 删除某袋，重新计算链条
const removeBag = (idx) => {
  uni.showModal({
    title: '确认',
    content: '删除该袋后，后续袋的重量将自动重算，是否继续？',
    success: (res) => {
      if (!res.confirm) return
      bags.value.splice(idx, 1)
      recalcChain()
    }
  })
}

// 链条重算：以 grossTotal 为起点，依次重算每袋
const recalcChain = () => {
  const gt = parseFloat(weighing.grossTotal) || 0
  let prev = gt
  // 按 box 分组重排 bagInBox
  const boxCounter = {}
  bags.value.forEach(bag => {
    bag.weight = Math.max(0, prev - bag.remain)
    prev = bag.remain
    if (!boxCounter[bag.box]) boxCounter[bag.box] = 0
    boxCounter[bag.box] += 1
    bag.bagInBox = boxCounter[bag.box]
  })
}

// 剥制日期变更
const onPeelDateChange = (e, idx) => {
  bags.value[idx].peelDate = e.detail.value
}

// 最后剩余类型变更
const onLastRemainTypeChange = (e) => {
  lastRemainType.value = lastRemainOptions[e.detail.value].value
}

// 回填到数量
const backfillQuantity = () => {
  let bagCount, kg
  if (bags.value.length === 0) {
    bagCount = 1
    kg = parseFloat(weighing.grossTotal) || 0
  } else {
    bagCount = tobaccoBags.value
    kg = netWeight.value
  }
  receiveForm.bags = String(bagCount)
  receiveForm.weight = kg.toFixed(2)
  uni.showToast({ title: '已回填到数量', icon: 'success' })
}

// 清空重称
const clearWeighing = () => {
  uni.showModal({
    title: '确认',
    content: '将清空所有称重记录，是否继续？',
    success: (res) => {
      if (!res.confirm) return
      weighing.grossTotal = ''
      weighing.remain = ''
      weighing.boxNo = 1
      weighing.lastRemainNote = ''
      bags.value = []
      lastRemainType.value = 'packaging'
      receiveForm.bags = ''
      receiveForm.weight = ''
    }
  })
}

// 保存草稿
const saveDraft = () => {
  uni.showToast({ title: '草稿已保存', icon: 'success' })
}

// 提交接收记录
const submitForm = async () => {
  if (!receiveForm.brandId) {
    uni.showToast({ title: '请选择牌号', icon: 'none' })
    return
  }
  const gt = parseFloat(weighing.grossTotal)
  if (isNaN(gt) || gt <= 0) {
    uni.showToast({ title: '请填写总重量', icon: 'none' })
    return
  }
  if (!receiveForm.bags || !receiveForm.weight) {
    uni.showToast({ title: '请回填或填写数量', icon: 'none' })
    return
  }

  try {
    // 严格对齐后端 ReceiveDottleDTO / ReceiveBagDTO 字段名
    const newBatch = {
      batchId: receiveForm.batchNo,
      brandId: receiveForm.brandId,
      receiveDate: getTodayDate(),
      // totalWeight = 整批毛重（后端作为递减法起点），不是回填净重
      totalWeight: gt,
      shiftType: receiveForm.shift,
      operator: uni.getStorageSync('userInfo')?.name || '未知',
      // 逐袋明细：字段名严格匹配 ReceiveBagDTO
      bags: bags.value.map(b => ({
        boxNo: b.box,
        remainKg: b.remain,
        peelDate: b.peelDate
      })),
      lastRemainType: lastRemainType.value,
      lastRemainNote: weighing.lastRemainNote
    }

    await saveDottleInventory(newBatch)
    uni.showToast({ title: '接收记录提交成功', icon: 'success' })
    setTimeout(() => {
      uni.navigateBack()
    }, 1500)
  } catch (error) {
    console.error('提交失败:', error)
    uni.showToast({ title: '提交失败，请重试', icon: 'none' })
  }
}

// ============ 页面初始化 ============
onLoad(async () => {
  receiveForm.batchNo = getTodayBatchNo()
  receiveDate.value = getTodayDate()
  try {
    const res = await getTobaccoAll()
    brands.value = Array.isArray(res) ? res : []
  } catch (e) {
    console.error('加载牌号失败:', e)
  }
})
</script>

<style scoped>
.container {
  padding: 20rpx;
  background-color: #f5f5f5;
  min-height: 100vh;
  padding-bottom: 180rpx;
}

/* 顶部标题 */
.header {
  padding: 20rpx 10rpx 30rpx;
}
.header-title {
  font-size: 40rpx;
  font-weight: bold;
  color: #333;
}

/* 卡片 */
.card {
  background: #fff;
  border-radius: 16rpx;
  padding: 30rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 4rpx 12rpx rgba(0,0,0,0.05);
}

/* 表单组 */
.form-group {
  margin-bottom: 30rpx;
}
.form-group:last-child {
  margin-bottom: 0;
}

.form-label {
  font-size: 30rpx;
  font-weight: bold;
  color: #333;
  display: block;
  margin-bottom: 12rpx;
}

.form-hint {
  font-size: 24rpx;
  color: #999;
  margin-left: 10rpx;
}

.label-with-hint {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
}

/* 选择器 */
.picker {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24rpx 30rpx;
  border: 2rpx solid #e1e5e9;
  border-radius: 12rpx;
  background: #f8f9fa;
}
.picker-text {
  font-size: 28rpx;
  color: #999;
}
.picker-text.selected {
  color: #333;
}
.picker-arrow {
  font-size: 24rpx;
  color: #999;
}

.batch-no {
  font-size: 36rpx;
  font-weight: bold;
  color: #1976d2;
}

/* 数量输入 */
.quantity-inputs {
  display: flex;
  gap: 20rpx;
}
.input-group {
  flex: 1;
  display: flex;
  align-items: center;
  border: 2rpx solid #e1e5e9;
  border-radius: 12rpx;
  background: #f8f9fa;
  overflow: hidden;
}
.qty-input {
  flex: 1;
  padding: 22rpx 24rpx;
  font-size: 28rpx;
  border: none;
  background: transparent;
}
.input-unit {
  padding: 0 20rpx;
  font-size: 26rpx;
  color: #666;
}

/* 班次 */
.shift-options {
  display: flex;
  gap: 20rpx;
}
.shift-option {
  padding: 20rpx 50rpx;
  border: 2rpx solid #e1e5e9;
  border-radius: 12rpx;
  font-size: 28rpx;
  color: #666;
  background: #f8f9fa;
}
.shift-option.selected {
  border-color: #1976d2;
  color: #1976d2;
  background: #e3f2fd;
  font-weight: bold;
}

/* 逐袋称重面板 */
.weighing-card {
  background: linear-gradient(135deg, #f5f9ff, #ffffff);
}
.weighing-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-bottom: 30rpx;
  padding: 20rpx;
  background: #1976d2;
  border-radius: 12rpx;
}
.weighing-title {
  font-size: 30rpx;
  font-weight: bold;
  color: #fff;
}
.weighing-formula {
  font-size: 24rpx;
  color: rgba(255,255,255,0.85);
  background: rgba(255,255,255,0.15);
  padding: 6rpx 16rpx;
  border-radius: 8rpx;
}

.inline-label {
  display: flex;
  align-items: center;
  gap: 16rpx;
  flex-wrap: wrap;
}
.inline-label .form-label {
  margin-bottom: 0;
  white-space: nowrap;
}
.inline-input {
  flex: 0 0 240rpx;
}

/* 状态卡片 */
.status-cards {
  display: flex;
  gap: 20rpx;
  margin-bottom: 30rpx;
}
.status-card {
  flex: 1;
  padding: 24rpx;
  background: #f8f9fa;
  border-radius: 12rpx;
}
.status-card.blue {
  background: #e3f2fd;
}
.status-label {
  font-size: 24rpx;
  color: #999;
  display: block;
  margin-bottom: 10rpx;
}
.status-value {
  font-size: 32rpx;
  font-weight: bold;
  color: #333;
}
.status-card.blue .status-value {
  color: #1976d2;
}

/* 称剩下行 */
.weigh-row {
  display: flex;
  gap: 16rpx;
  align-items: center;
}
.flex-input {
  flex: 1;
}
.weigh-btn {
  flex: 0 0 auto;
  padding: 24rpx 40rpx;
}

/* 按钮 */
.btn {
  text-align: center;
  border-radius: 12rpx;
  font-size: 28rpx;
  font-weight: bold;
  padding: 24rpx 30rpx;
}
.btn-primary {
  background: #1976d2;
  color: #fff;
}
.btn-outline {
  background: #fff;
  color: #1976d2;
  border: 2rpx solid #1976d2;
}
.btn.big {
  flex: 1;
  padding: 28rpx;
  font-size: 30rpx;
}

/* 取袋记录表格 */
.table-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10rpx;
}
.table-title {
  font-size: 30rpx;
  font-weight: bold;
  color: #333;
}
.table-count {
  font-size: 26rpx;
  color: #999;
}
.table-title-center {
  text-align: center;
  font-size: 32rpx;
  font-weight: bold;
  color: #333;
  margin: 20rpx 0;
}
.table-scroll {
  width: 100%;
}
.table {
  min-width: 1400rpx;
}
.table-row {
  display: flex;
  align-items: center;
  border-bottom: 1rpx solid #eee;
  padding: 20rpx 0;
}
.table-head {
  background: #f5f5f5;
  font-weight: bold;
  font-size: 26rpx;
  color: #666;
}
/* 固定列宽，保证表头与数据行严格对齐 */
.td {
  font-size: 26rpx;
  color: #333;
  padding: 0 12rpx;
  white-space: nowrap;
  overflow: visible;
  box-sizing: border-box;
}
.td-seq {
  width: 120rpx;
  flex: 0 0 120rpx;
}
.td-brand {
  width: 240rpx;
  flex: 0 0 240rpx;
}
.td-weight {
  width: 140rpx;
  flex: 0 0 140rpx;
}
.td-peel, .td-expire, .td-receive {
  width: 200rpx;
  flex: 0 0 200rpx;
}
.td-shift {
  width: 120rpx;
  flex: 0 0 120rpx;
}
.td-action {
  width: 120rpx;
  flex: 0 0 120rpx;
  text-align: center;
}
.seq {
  color: #1976d2;
  font-weight: bold;
}
.date-picker {
  color: #333;
  white-space: nowrap;
}
.date-picker-wrap {
  width: 100%;
  display: block;
  white-space: nowrap;
  overflow: visible;
}
.delete-link {
  color: #ff4757;
  font-size: 24rpx;
}
.empty-row {
  padding: 40rpx;
  text-align: center;
}
.empty-text {
  font-size: 26rpx;
  color: #999;
}

/* 最后剩余说明 */
.dashed-card {
  border: 2rpx dashed #d0d7de;
}
.section-label {
  font-size: 30rpx;
  font-weight: bold;
  color: #333;
  display: block;
  margin-bottom: 20rpx;
}
.full-input {
  background: #f8f9fa;
  border: 2rpx solid #e1e5e9;
  border-radius: 12rpx;
  width: 100%;
  box-sizing: border-box;
}

/* 统计汇总 */
.summary-card {
  background: #f8f9fa;
}
.summary-line {
  font-size: 28rpx;
  color: #333;
  margin-bottom: 16rpx;
  line-height: 1.6;
}
.summary-line:last-child {
  margin-bottom: 0;
}
.highlight {
  color: #1976d2;
  font-weight: bold;
}

/* 回填按钮行 */
.weigh-actions {
  display: flex;
  gap: 20rpx;
  margin-bottom: 24rpx;
}

/* 逻辑说明 */
.logic-card {
  background: #fafbfc;
}
.logic-text {
  font-size: 24rpx;
  color: #999;
  line-height: 1.8;
}

/* 底部按钮 */
.bottom-actions {
  display: flex;
  gap: 20rpx;
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 20rpx 30rpx;
  background: #fff;
  box-shadow: 0 -4rpx 12rpx rgba(0,0,0,0.05);
}

/* 弹窗 */
.modal-overlay {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}
.modal-content {
  background: #fff;
  width: 80%;
  max-height: 70vh;
  border-radius: 16rpx;
  overflow: hidden;
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 30rpx;
  border-bottom: 1rpx solid #eee;
}
.modal-title {
  font-size: 32rpx;
  font-weight: bold;
}
.modal-close {
  font-size: 40rpx;
  color: #999;
}
.brand-list {
  max-height: 500rpx;
}
.brand-item {
  padding: 28rpx 30rpx;
  border-bottom: 1rpx solid #f0f0f0;
  font-size: 28rpx;
}
.brand-item.selected {
  background: #e3f2fd;
  color: #1976d2;
}
.empty-state {
  padding: 60rpx 30rpx;
  text-align: center;
}
</style>
