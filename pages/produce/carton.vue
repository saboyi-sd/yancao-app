<template>
  <view class="daily-record-container">
    <!-- 标题 -->
    <view class="title">制丝车间片烟箱皮数量管理</view>

    <!-- 承接上班库存 -->
    <view class="yesterday-surplus">
      <text>承接上班库存：</text>
      <text style="color: #4CAF50; font-weight: bold;">
        烟箱 {{ yesterdayBox }} | 纸板 {{ yesterdayBoard }}
      </text>
    </view>

    <view v-if="hasCurrentRecord" class="submitted-tip">
      本班次数据已提交
    </view>

    <!-- 日期 & 班组 -->
    <view class="date-class">
      <picker mode="date" :value="selectedDate" @change="onDateChange">
        <text>日期：{{ selectedDate }}</text>
      </picker>
      <text>班组：{{ classIndex }}</text>
    </view>

    <!-- ===== 纸箱生产记录 ===== -->
    <view class="production-section">
      <text class="section-title">📦 纸箱产生记录</text>
      <view class="production-list">
        <view v-for="(item, index) in boxProduction" :key="'box-prod-' + index" class="production-item">
          <picker :value="item.typeIndex" :range="productionTypes" @change="onBoxProdTypeChange(index, $event)">
            <text>{{ productionTypes[item.typeIndex] }}</text>
          </picker>
          <input v-model.number="item.quantity" type="number" placeholder="数量" :disabled="hasCurrentRecord" />
          <input v-model="item.remark" placeholder="备注" />
          <button class="btn-remove" @click="removeBoxProduction(index)">×</button>
        </view>
      </view>
      <button class="btn-add-production" @click="addBoxProduction">+ 添加纸箱生产项</button>
    </view>

    <!-- 纸板生产数量 -->
    <view class="production-section">
      <text class="section-title">纸板生产数量</text>
      <view class="input-row">
        <text>纸板：</text>
        <input v-model.number="production.boardCount" type="number" placeholder="纸板数量" :disabled="hasCurrentRecord" />
      </view>
    </view>

    <!-- ===== 纸箱使用记录（整体折叠） ===== -->
    <view class="usage-module" :class="{ 'is-open': usageExpanded }">
      <view class="usage-module__header" @click="usageExpanded = !usageExpanded">
        <view class="usage-module__title-wrap">
          <text class="section-title">纸箱使用记录</text>
          <text class="usage-module__summary">
            {{ filledUsageCount > 0 ? `${filledUsageCount} 项已填写 · 合计 ${totalUsedBox} 箱` : '点击展开填写' }}
          </text>
        </view>
        <view class="usage-module__total">
          <text>合计</text>
          <text class="usage-module__total-value">{{ totalUsedBox }}</text>
          <text>箱</text>
        </view>
        <view class="usage-module__chevron"></view>
      </view>

      <view v-if="usageExpanded" class="usage-module__content">
        <view
          v-for="item in usageDisplayItems"
          :key="item.rowKey"
          class="usage-accordion-row"
          :class="{ 'has-value': Number(item.quantity || 0) > 0 }"
        >
          <view class="usage-accordion-row__head">
            <text class="usage-accordion-row__mark">{{ item.mark }}</text>
            <text class="usage-accordion-row__name">{{ item.displayLabel }}</text>
            <view class="usage-quantity-control">
              <button
                class="usage-step-btn"
                :disabled="hasCurrentRecord"
                @click="adjustUsageQuantity(item, -1)"
              >
                −
              </button>
              <input
                v-model.number="item.quantity"
                class="usage-quantity-input"
                type="number"
                min="0"
                max="9999"
                :disabled="hasCurrentRecord"
              />
              <button
                class="usage-step-btn"
                :disabled="hasCurrentRecord"
                @click="adjustUsageQuantity(item, 1)"
              >
                +
              </button>
            </view>
          </view>

          <view v-if="Number(item.quantity || 0) > 0" class="usage-accordion-row__detail">
            <input
              v-model="item.remark"
              class="usage-detail-input"
              maxlength="100"
              placeholder="备注（选填）"
              :disabled="hasCurrentRecord"
            />
          </view>
        </view>

        <view class="usage-module__footer">
          <text>纸箱使用合计 {{ totalUsedBox }} 箱</text>
          <button class="usage-collapse-btn" @click="usageExpanded = false">收起</button>
        </view>
      </view>
    </view>

    <!-- 用户填写本班结余 -->
    <view class="manual-balance-section">
      <text class="manual-balance-title">本班交班结余</text>
      <view class="manual-balance-grid">
        <view class="manual-balance-item">
          <text class="manual-balance-label">烟箱结余</text>
          <input
            v-model.number="manualSurplusBox"
            class="manual-balance-input"
            type="number"
            step="1"
            placeholder="填写烟箱结余"
            :disabled="hasCurrentRecord"
          />
        </view>
        <view class="manual-balance-item">
          <text class="manual-balance-label">纸板结余</text>
          <input
            v-model.number="manualSurplusBoard"
            class="manual-balance-input"
            type="number"
            step="1"
            placeholder="填写纸板结余"
            :disabled="hasCurrentRecord"
          />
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
import { selectBoxContext, getBoxRecordDetail, saveRecordBox } from '@/api/from.js'

const formatLocalDate = date => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const yesterdayBox = ref(0)
const yesterdayBoard = ref(0)
const selectedDate = ref(formatLocalDate(new Date()))
const classIndex = ref(uni.getStorageSync('userInfo')?.class || '')
const currentRecord = ref(null)
const submitting = ref(false)
const usageExpanded = ref(false)

const production = reactive({
  boardCount: 0
})

const productionTypes = ['正常生产', '其他']
const usageTypes = [
  '退回西库',
  '机械手垃',
  '卷包',
  '加料机',
  '除尘',
  '烟沫',
  '梗签',
  '湿垃圾',
  '其他'
]

const createProductionRow = () => ({ typeIndex: 0, quantity: 0, remark: '' })
const createBoxUsageRows = () => usageTypes.map((type, index) => ({
  type,
  displayLabel: type,
  mark: type.slice(0, 1),
  rowKey: `box-${index}`,
  quantity: 0,
  remark: ''
}))
const createBoardUsageRows = () => ([{
  type: '退回西库',
  displayLabel: '纸板退回西库',
  mark: '板',
  rowKey: 'board-return',
  quantity: 0,
  remark: ''
}])

const boxProduction = ref([createProductionRow()])
const boxUsage = ref(createBoxUsageRows())
const boardUsage = ref(createBoardUsageRows())
const manualSurplusBox = ref(null)
const manualSurplusBoard = ref(null)

const hasCurrentRecord = computed(() => Boolean(currentRecord.value))
const totalProductionBox = computed(() =>
  boxProduction.value.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
)
const totalUsedBox = computed(() =>
  boxUsage.value.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
)
const usageDisplayItems = computed(() => {
  const boxReturn = boxUsage.value.find(item => item.type === '退回西库')
  const otherBoxUsage = boxUsage.value.filter(item => item.type !== '退回西库')
  return [boxReturn, boardUsage.value[0], ...otherBoxUsage]
})
const filledUsageCount = computed(() =>
  usageDisplayItems.value.filter(item => Number(item.quantity || 0) > 0).length
)
const totalUsedBoard = computed(() =>
  boardUsage.value.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
)

const totalSurplusBox = computed(() =>
  currentRecord.value
    ? currentRecord.value.surplusBox || 0
    : yesterdayBox.value + totalProductionBox.value - totalUsedBox.value - Number(production.boardCount || 0)
)
const totalSurplusBoard = computed(() =>
  currentRecord.value
    ? currentRecord.value.surplusBoard || 0
    : yesterdayBoard.value + Number(production.boardCount || 0) - totalUsedBoard.value
)

const resetRows = () => {
  boxProduction.value = [createProductionRow()]
  boxUsage.value = createBoxUsageRows()
  boardUsage.value = createBoardUsageRows()
  manualSurplusBox.value = null
  manualSurplusBoard.value = null
  production.boardCount = 0
}

const mapTypeIndex = (options, type) => {
  const index = options.indexOf(type)
  return index < 0 ? 0 : index
}

const populateCurrentRecord = async record => {
  const response = await getBoxRecordDetail(record.id)
  const detail = response || {}
  boxProduction.value = (detail.productionBoxDetails || []).map(item => ({
    typeIndex: mapTypeIndex(productionTypes, item.type),
    quantity: item.quantity || 0,
    remark: item.remark || ''
  }))
  const usageRows = createBoxUsageRows()
  const usageMap = Object.fromEntries(usageRows.map(item => [item.type, item]))
  ;(detail.boxUsageDetails || []).forEach(item => {
    const targetType = usageTypes.includes(item.type) ? item.type : '退回西库'
    const target = usageMap[targetType]
    target.quantity += Number(item.quantity || 0)
    if (item.remark) {
      target.remark = target.remark
        ? `${target.remark}；${item.remark}`
        : item.remark
    }
  })
  boxUsage.value = usageRows
  const boardRows = createBoardUsageRows()
  ;(detail.boardUsageDetails || []).forEach(item => {
    boardRows[0].quantity += Number(item.quantity || 0)
    if (item.remark) {
      boardRows[0].remark = boardRows[0].remark
        ? `${boardRows[0].remark}；${item.remark}`
        : item.remark
    }
  })
  boardUsage.value = boardRows
  if (boxProduction.value.length === 0) boxProduction.value = [createProductionRow()]
  production.boardCount = detail.productionBoard || 0
  manualSurplusBox.value = detail.surplusBox || 0
  manualSurplusBoard.value = detail.surplusBoard || 0
}

const loadContext = async () => {
  try {
    const context = await selectBoxContext(selectedDate.value)
    const inventory = context?.inventory
    yesterdayBox.value = inventory?.surplusBox || 0
    yesterdayBoard.value = inventory?.surplusBoard || 0
    currentRecord.value = context?.current || null
    if (currentRecord.value) {
      await populateCurrentRecord(currentRecord.value)
    } else {
      resetRows()
    }
  } catch (error) {
    currentRecord.value = null
    yesterdayBox.value = 0
    yesterdayBoard.value = 0
    resetRows()
  }
}

const onDateChange = event => {
  selectedDate.value = event.detail.value
}

const onBoxProdTypeChange = (index, event) => {
  boxProduction.value[index].typeIndex = Number(event.detail.value)
}
const addBoxProduction = () => boxProduction.value.push(createProductionRow())
const removeBoxProduction = index => {
  if (boxProduction.value.length > 1) boxProduction.value.splice(index, 1)
}

const adjustUsageQuantity = (item, delta) => {
  if (hasCurrentRecord.value) return
  item.quantity = Math.max(
    0,
    Math.min(9999, Number(item.quantity || 0) + delta)
  )
}

const validateQuantities = () => {
  const quantities = [
    ...boxProduction.value.map(item => item.quantity),
    ...boxUsage.value.map(item => item.quantity),
    ...boardUsage.value.map(item => item.quantity),
    production.boardCount
  ]
  if (quantities.some(value => Number(value || 0) < 0)) {
    uni.showToast({ title: '数量不能为负数', icon: 'none' })
    return false
  }
  return true
}

const validateManualSurplus = () => {
  if (
    manualSurplusBox.value === null ||
    manualSurplusBox.value === '' ||
    manualSurplusBoard.value === null ||
    manualSurplusBoard.value === ''
  ) {
    uni.showToast({ title: '请填写本班交班结余', icon: 'none' })
    return false
  }

  const manualBox = Number(manualSurplusBox.value)
  const manualBoard = Number(manualSurplusBoard.value)
  if (!Number.isInteger(manualBox) || !Number.isInteger(manualBoard)) {
    uni.showToast({ title: '结余数量必须填写整数', icon: 'none' })
    return false
  }

  if (
    manualBox !== Number(totalSurplusBox.value) ||
    manualBoard !== Number(totalSurplusBoard.value)
  ) {
    uni.showModal({
      title: '结余不一致',
      content: `您填写：烟箱 ${manualBox}、纸板 ${manualBoard}\n系统计算：烟箱 ${totalSurplusBox.value}、纸板 ${totalSurplusBoard.value}\n请核对后重新填写`,
      showCancel: false,
      confirmText: '重新填写'
    })
    return false
  }
  return true
}

const submitData = async () => {
  if (hasCurrentRecord.value) {
    uni.showToast({ title: '本班次数据已提交', icon: 'none' })
    return
  }
  if (!validateQuantities()) return
  if (!validateManualSurplus()) return

  submitting.value = true
  try {
    await saveRecordBox({
      date: selectedDate.value,
      productionBox: boxProduction.value.map(item => ({
        type: productionTypes[item.typeIndex],
        quantity: Number(item.quantity || 0),
        remark: item.remark || ''
      })),
      productionBoard: Number(production.boardCount || 0),
      boxUsage: boxUsage.value.filter(item => Number(item.quantity || 0) > 0).map(item => ({
        type: item.type,
        quantity: Number(item.quantity || 0),
        remark: item.remark || ''
      })),
      boardUsage: boardUsage.value.filter(item => Number(item.quantity || 0) > 0).map(item => ({
        type: item.type,
        quantity: Number(item.quantity || 0),
        remark: item.remark || ''
      }))
    })
    await loadContext()
    const finalBox = currentRecord.value?.surplusBox ?? totalSurplusBox.value
    const finalBoard = currentRecord.value?.surplusBoard ?? totalSurplusBoard.value
    uni.showModal({
      title: '填写成功',
      content: `本班交班结余：烟箱 ${finalBox}，纸板 ${finalBoard}`,
      showCancel: false,
      confirmText: '知道了'
    })
  } catch (error) {
    // 统一请求层已显示失败原因。
  } finally {
    submitting.value = false
  }
}

onMounted(loadContext)
watch(selectedDate, loadContext)
</script>

<style scoped>
.daily-record-container {
  padding: 20rpx;
  background: #f9f9f9;
}

.title {
  text-align: center;
  font-size: 36rpx;
  font-weight: bold;
  margin-bottom: 20rpx;
}

.yesterday-surplus {
  background: #e8f5e8;
  padding: 20rpx;
  border-radius: 12rpx;
  margin-bottom: 20rpx;
  text-align: center;
  font-size: 30rpx;
}

.submitted-tip {
  margin-bottom: 20rpx;
  padding: 18rpx 24rpx;
  border: 1rpx solid #b7eb8f;
  border-radius: 12rpx;
  background: #f6ffed;
  color: #389e0d;
  text-align: center;
  font-size: 28rpx;
  font-weight: 500;
}

.date-class {
  display: flex;
  justify-content: space-between;
  margin-bottom: 30rpx;
  font-size: 28rpx;
}

.production-section,
.usage-section {
  background: white;
  padding: 20rpx;
  border-radius: 12rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.1);
}

.section-title {
  font-weight: bold;
  margin-bottom: 10rpx;
  color: #333;
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.input-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 10rpx;
}

.input-row input {
  flex: 1;
  padding: 10rpx;
  border: 1rpx solid #ccc;
  border-radius: 8rpx;
  font-size: 28rpx;
}

input[disabled] {
  background: #f5f5f5;
  color: #666;
}

.production-list,
.usage-list {
  margin-top: 10rpx;
}

.production-item,
.usage-item {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 10rpx;
  background: #f5f5f5;
  border-radius: 8rpx;
  margin-bottom: 10rpx;
  flex-wrap: wrap;
}

.production-item picker,
.production-item input,
.usage-item picker,
.usage-item input {
  flex: 1;
  min-width: 120rpx;
  padding: 10rpx;
  border: 1rpx solid #ddd;
  border-radius: 6rpx;
  font-size: 26rpx;
  text-align: center;
}

.btn-remove {
  width: 50rpx;
  height: 50rpx;
  background: #f44336;
  color: white;
  border: none;
  border-radius: 50%;
  font-size: 28rpx;
  line-height: 50rpx;
}

.btn-add-production,
.btn-add-usage {
  margin-top: 20rpx;
  padding: 15rpx;
  background: #1E6FBA;
  color: white;
  border: none;
  border-radius: 8rpx;
  font-size: 28rpx;
  width: 100%;
}

/* 纸箱使用记录整体折叠 */
.usage-module {
  margin-bottom: 20rpx;
  overflow: hidden;
  border: 1rpx solid #dfe5e8;
  border-radius: 12rpx;
  background: #fff;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.06);
}

.usage-module__header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 18rpx;
  gap: 16rpx;
  align-items: center;
  min-height: 116rpx;
  padding: 22rpx 24rpx;
}

.usage-module__title-wrap {
  min-width: 0;
}

.usage-module .section-title {
  display: block;
  margin-bottom: 4rpx;
  font-size: 30rpx;
}

.usage-module__summary {
  display: block;
  overflow: hidden;
  color: #8a979d;
  font-size: 22rpx;
  line-height: 32rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.usage-module__total {
  display: flex;
  align-items: baseline;
  gap: 4rpx;
  padding: 8rpx 14rpx;
  border-radius: 999rpx;
  background: #e9f6ef;
  color: #1e8b5d;
  font-size: 22rpx;
  white-space: nowrap;
}

.usage-module__total-value {
  font-size: 32rpx;
  font-weight: 700;
}

.usage-module__chevron {
  width: 12rpx;
  height: 12rpx;
  border-right: 3rpx solid #7e8d94;
  border-bottom: 3rpx solid #7e8d94;
  transform: rotate(45deg) translateY(-3rpx);
  transition: transform 160ms ease;
}

.usage-module.is-open .usage-module__chevron {
  transform: rotate(225deg) translate(-3rpx, -3rpx);
}

.usage-module__content {
  border-top: 1rpx solid #edf0f2;
}

.usage-accordion-row {
  padding: 20rpx 24rpx;
  border-bottom: 1rpx solid #edf0f2;
  background: #fff;
}

.usage-accordion-row.has-value {
  background: #fbfdfc;
}

.usage-accordion-row__head {
  display: grid;
  grid-template-columns: 52rpx minmax(0, 1fr) auto;
  gap: 16rpx;
  align-items: center;
}

.usage-accordion-row__mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52rpx;
  height: 52rpx;
  border-radius: 10rpx;
  background: #eef3f4;
  color: #506970;
  font-size: 22rpx;
  font-weight: 700;
}

.usage-accordion-row.has-value .usage-accordion-row__mark {
  background: #e9f6ef;
  color: #1e8b5d;
}

.usage-accordion-row__name {
  overflow: hidden;
  color: #2a3a41;
  font-size: 27rpx;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.usage-quantity-control {
  display: grid;
  grid-template-columns: 54rpx 116rpx 54rpx;
  gap: 8rpx;
  align-items: stretch;
}

.usage-step-btn {
  min-height: 58rpx;
  padding: 0;
  border: 1rpx solid #cfd9dd;
  border-radius: 8rpx;
  background: #fff;
  color: #2d454e;
  font-size: 32rpx;
  line-height: 58rpx;
}

.usage-step-btn::after,
.usage-collapse-btn::after {
  border: 0;
}

.usage-step-btn[disabled] {
  background: #f5f6f7;
  color: #b9c1c4;
}

.usage-quantity-input {
  width: 116rpx;
  min-height: 58rpx;
  padding: 0 6rpx;
  border: 1rpx solid #bcc9ce;
  border-radius: 8rpx;
  background: #fff;
  color: #203138;
  font-size: 28rpx;
  font-weight: 700;
  text-align: center;
}

.usage-quantity-input[disabled],
.usage-detail-input[disabled] {
  background: #f5f6f7;
  color: #7e898e;
}

.usage-accordion-row__detail {
  margin-top: 14rpx;
  padding-left: 68rpx;
}

.usage-detail-input {
  width: 100%;
  min-height: 58rpx;
  padding: 0 16rpx;
  border: 1rpx solid #d2dcdf;
  border-radius: 8rpx;
  background: #fff;
  color: #304148;
  font-size: 24rpx;
}

.usage-module__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18rpx 24rpx;
  background: #f7f9fa;
  color: #64757c;
  font-size: 24rpx;
}

.usage-collapse-btn {
  min-height: 54rpx;
  padding: 0 24rpx;
  border-radius: 8rpx;
  background: #1e8b5d;
  color: #fff;
  font-size: 24rpx;
  font-weight: 600;
  line-height: 54rpx;
}

.manual-balance-section {
  margin: 20rpx 0;
  padding: 24rpx;
  border: 1rpx solid #dfe5e8;
  border-radius: 12rpx;
  background: #fff;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.06);
}

.manual-balance-title {
  display: block;
  margin-bottom: 18rpx;
  color: #2a3a41;
  font-size: 30rpx;
  font-weight: 700;
}

.manual-balance-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx;
}

.manual-balance-item {
  min-width: 0;
}

.manual-balance-label {
  display: block;
  margin-bottom: 8rpx;
  color: #68777e;
  font-size: 24rpx;
}

.manual-balance-input {
  width: 100%;
  min-height: 64rpx;
  padding: 0 16rpx;
  border: 1rpx solid #bcc9ce;
  border-radius: 8rpx;
  background: #fff;
  color: #203138;
  font-size: 28rpx;
  font-weight: 700;
  text-align: center;
}

.manual-balance-input[disabled] {
  background: #f5f6f7;
  color: #7e898e;
}

.surplus-result {
  margin: 30rpx 0;
  text-align: center;
  font-size: 32rpx;
  font-weight: bold;
  color: #4CAF50;
}

.action-buttons {
  text-align: center;
  margin-top: 40rpx;
}

.btn-submit {
  padding: 20rpx;
  background: #4CAF50;
  color: white;
  border: none;
  border-radius: 12rpx;
  font-size: 32rpx;
  width: 200rpx;
}
</style>
