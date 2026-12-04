<template>
  <view class="production-info-container">
    <!-- 线组选择 -->
    <view class="line-selector">
      <view class="section-title">线组选择</view>
      <view class="line-buttons">
        <view 
          v-for="line in lineOptions" 
          :key="line"
          :class="['line-btn', { active: selectedLine === line }]"
          @click="handleLineSelect(line)"
        >
          {{ line }}
        </view>
      </view>
    </view>

    <!-- 工单列表 -->
    <view class="work-orders-container">
      <view class="section-title">工单列表 <text class="total-count">共{{ workOrders.total }}条工单</text></view>
      <view class="work-order-list">
        <!-- 工单项（适配多种场景） -->
        <view 
          v-for="(order, index) in workOrders.list" 
          :key="order.id"
          :class="['work-order-item', {
            'has-remark': order.remark,
            'has-verify-btn': isForeman || order.tasks?.length > 1
          }]"
        >
          <!-- 工单主体（点击跳转） -->
          <view class="order-body" @click="navigateToPositionVerification(order)">
            <!-- 工单编号 -->
            <view class="order-number" :style="{backgroundColor: getOrderNumberBg(order.number)}">
              {{ getOrderNumberText(order.number) }}
            </view>
            
            <!-- 工单内容 -->
            <view class="order-content">
              <view class="order-row">
                <text class="order-label">批次号</text>
                <text class="order-value important-value">{{ order.batchNo }}</text>
              </view>
              <view class="order-row">
                <text class="order-label">产品名称</text>
                <text class="order-value important-value">{{ order.brand }}</text>
              </view>
              <view class="order-row">
                <text class="order-label">线组</text>
                <text class="order-value">{{ order.line }}</text>
              </view>
              <view class="order-row">
                <text class="order-label">投料量</text>
                <text class="order-value">{{ order.yield }}</text>
              </view>
              <view class="order-row">
                <text class="order-label">生产时间</text>
                <text class="order-value">{{ formatDate(order.createTime) }}</text>
              </view>
              
              <!-- 备注内容（有备注时显示） -->
              <view v-if="(order.remark || order.images) && showRemarks[order.id]" class="remark-content">
                <view v-if="order.remark" class="remark-text-wrap">
                  <text class="order-label">备注信息</text>
                  <text class="order-value remark-text">{{ order.remark }}</text>
                </view>
                
                <!-- 图片内容 -->
                <view v-if="order.images" class="images-content">
                  <text class="order-label">图片信息</text>
                  <view class="image-list">
                    <template v-if="Array.isArray(order.images)">
                      <view 
                        v-for="(image, idx) in (showAllImages[order.id] ? order.images : [order.images[0]])" 
                        :key="idx"
                        class="image-item"
                        @click.stop="previewImage(order.images, idx)"
                      >
                        <image :src="image" mode="aspectFill" class="remark-image"></image>
                      </view>
                      
                      <view 
                        v-if="order.images.length > 1 && !showAllImages[order.id]"
                        class="more-images-btn"
                        @click.stop="toggleShowAllImages(order.id)"
                      >
                        <text class="more-images-text">更多({{ order.images.length - 1 }})</text>
                      </view>
                      
                      <view 
                        v-if="order.images.length > 1 && showAllImages[order.id]"
                        class="collapse-images-btn"
                        @click.stop="toggleShowAllImages(order.id)"
                      >
                        <text class="collapse-images-text">收起</text>
                      </view>
                    </template>
                    <template v-else-if="typeof order.images === 'string'">
                      <view class="image-item" @click.stop="previewImage([order.images], 0)">
                        <image :src="order.images" mode="aspectFill" class="remark-image"></image>
                      </view>
                    </template>
                  </view>
                </view>
              </view>
            </view>
            
            <!-- 报警按钮（有备注时显示） -->
            <view 
              v-if="order.remark" 
              class="alarm-btn"
              :class="{ 'clicked': clickedOnce[order.id] }"
              @click.stop="handleRemarkClick(order.id)"
            >
              <text class="alarm-icon">!</text>
            </view>
          </view>
          
          <!-- 多岗位用户和审核角色需要先查看本班组/本工段的岗位总览 -->
          <view v-if="isForeman || order.tasks?.length > 1" class="three-level-verify-btn" @click.stop="navigateToThreeLevelVerify(order)">
            岗位总览
          </view>
          <view v-if="order.canInitiateHandover || order.canConfirmHandover" class="handover-actions">
            <view
              v-if="order.canInitiateHandover"
              class="handover-btn handover-btn--initiate"
              @click.stop="handleHandover(order, 'initiate')"
            >
              发起交班
            </view>
            <view
              v-if="order.canConfirmHandover"
              class="handover-btn handover-btn--confirm"
              @click.stop="handleHandover(order, 'confirm')"
            >
              确认交班
            </view>
            <view
              v-if="order.canConfirmHandover"
              class="handover-btn handover-btn--reject"
              @click.stop="handleHandover(order, 'reject')"
            >
              退回交接
            </view>
          </view>
        </view>
        
        <view v-if="loading" class="loading">加载中...</view>
        <view v-else-if="workOrders.list.length === 0 && !loading" class="empty">暂无工单数据</view>
      </view>
    </view>

    <view v-if="showToast" class="custom-toast" :class="toastType">
      {{ toastMessage }}
    </view>
  </view>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import {
  getTodayWorkOrders,
  initiateShiftHandover,
  confirmShiftHandover,
  rejectShiftHandover
} from '@/api/production.js'

// Toast相关状态
const showToast = ref(false)
const toastMessage = ref('')
const toastType = ref('info')

// 显示Toast消息
const showToastMessage = (message, type = 'info') => {
  toastMessage.value = message
  toastType.value = type
  showToast.value = true
  setTimeout(() => {
    showToast.value = false
  }, 2000)
}

// 线组选项
const lineOptions = ref(['叶A', '叶B', '丝A', '丝B/C', '梗线'])
const selectedLine = ref('叶A')

// 处理线组选择
const handleLineSelect = (line) => {
  selectedLine.value = line
  queryWorkOrders()
}

// 工单数据
const workOrders = ref({
  total: 0,
  list: []
})

// 记录是否显示备注信息
const showRemarks = ref({})
// 记录已点击过的按钮
const clickedOnce = ref({})
// 记录是否显示全部图片
const showAllImages = ref({})

// 获取用户信息并判断是否为段长（核心判断逻辑）
const userInfo = ref(uni.getStorageSync('userInfo') || {})
const isForeman = computed(() => {
  const position = userInfo.value.position || ''
  const supportPosition = userInfo.value.support_position || ''
  const roles = userInfo.value.approvalRoles || []
  return position.includes('段长')
    || supportPosition.includes('段长')
    || roles.some(role => role.roleCode === 'SECTION_LEADER')
})

// 处理备注按钮点击
const handleRemarkClick = (orderId) => {
  // 切换备注显示状态
  showRemarks.value[orderId] = !showRemarks.value[orderId]
  // 标记为已点击过
  clickedOnce.value[orderId] = true
  // 重置图片显示状态
  showAllImages.value[orderId] = false
}

// 预览图片
const previewImage = (images, current) => {
  uni.previewImage({
    current: current,
    urls: images,
    showmenu: true
  })
}

// 切换显示全部图片
const toggleShowAllImages = (orderId) => {
  showAllImages.value[orderId] = !showAllImages.value[orderId]
}

// 格式化日期，只显示到日，移除T字符
const formatDate = (dateString) => {
  if (!dateString) return ''
  // 移除T字符并只截取日期部分
  return dateString.replace('T', ' ').split(' ')[0]
}

// 工单编号文本提取（适配不同工单名称）
const getOrderNumberText = (number) => {
  // 提取工单编号中的数字（如“预混柜1号”→“1”，“混丝柜12号”→“12”）
  const text = String(number || '')
  const match = text.match(/\d+/)
  return match ? match[0] : text.slice(0, 2)
}

// 工单编号背景色（按工单类型区分）
const getOrderNumberBg = (number) => {
  const text = String(number || '')
  if (text.includes('预混柜')) return '#409eff' // 蓝色
  if (text.includes('混丝柜')) return '#67c23a' // 绿色
  if (text.includes('梗线')) return '#e6a23c' // 橙色
  return '#909399' // 默认灰色
}

const setCurrentOrder = (order) => {
  const app = getApp()
  if (app && app.globalData) {
    app.globalData.currentOrder = {
      id: order.id,
      batchNo: order.batchNo,
      brand: order.brand,
      number: order.number,
      line: order.line || '',
      yield: order.yield || '',
      remark: order.remark || ''
    }
  }
}

const buildOrderQuery = (order, task) => {
  const taskParam = task && task.id ? `&taskId=${encodeURIComponent(task.id)}` : ''
  return `id=${encodeURIComponent(order.id)}&batchNo=${encodeURIComponent(order.batchNo)}` +
    `&brand=${encodeURIComponent(order.brand || '')}&number=${encodeURIComponent(order.number || '')}` +
    `&yield=${encodeURIComponent(order.yield || '')}${taskParam}`
}

const normalizePositionName = (value) => String(value || '')
  .trim()
  .replace(/(?:B\/C|[ABC])$/i, '')
  .replace('片烟入库', '片烟出库')
  .replace('丝库工/跟班验证员', '丝库')

const navigateToOverview = (order) => {
  setCurrentOrder(order)
  uni.navigateTo({
    url: `/pages/produce/position-verification?${buildOrderQuery(order)}`
  })
}

const navigateToPositionVerification = (order) => {
  if (order.pendingHandover && order.canConfirmHandover) {
    showToastMessage('请先确认上一班交班', 'warning')
    return
  }
  const tasks = order.tasks || []
  if (tasks.length === 0) {
    showToastMessage('当前账号没有可操作的岗位任务', 'warning')
    return
  }
  const userInfo = uni.getStorageSync('userInfo') || {}
  const positions = [userInfo.position, userInfo.support_position, userInfo.supportPosition]
    .filter(Boolean)
    .flatMap(value => String(value).split(','))
    .map(normalizePositionName)
    .filter(Boolean)
  const matchedTasks = tasks.filter(task => positions.includes(task.segmentName))
  setCurrentOrder(order)
  if (matchedTasks.length === 1) {
    const task = matchedTasks[0]
    uni.navigateTo({
      url: `${task.pagePath}?${buildOrderQuery(order, task)}`
    })
    return
  }
  navigateToOverview(order)
}

const navigateToThreeLevelVerify = (order) => {
  navigateToOverview(order)
}

const handleHandover = (order, action) => {
  const pending = order.pendingHandover || {}
  const actionText = action === 'initiate' ? '发起交班' : action === 'confirm' ? '确认交班' : '退回交接'
  uni.showModal({
    title: actionText,
    editable: true,
    placeholderText: action === 'reject' ? '请输入退回原因' : '请输入交班备注（可选）',
    success: async (res) => {
      if (!res.confirm) return
      if (action === 'reject' && !String(res.content || '').trim()) {
        showToastMessage('退回交接必须填写原因', 'warning')
        return
      }
      try {
        const payload = { remark: String(res.content || '').trim() }
        if (action === 'initiate') {
          await initiateShiftHandover(order.id, payload)
        } else if (action === 'confirm') {
          await confirmShiftHandover(order.id, pending.id, payload)
        } else {
          await rejectShiftHandover(order.id, pending.id, payload)
        }
        showToastMessage(`${actionText}成功`, 'success')
        await queryWorkOrders()
      } catch (error) {
        console.error(`${actionText}失败:`, error)
      }
    }
  })
}

// 加载状态
const loading = ref(false)

let lineInitialized = false

const normalizeOrderDetail = (detail) => ({
  ...(detail.order || {}),
  line: detail.order?.lineCode || detail.order?.line || '',
  tasks: detail.tasks || [],
  pendingHandover: detail.pendingHandover || null,
  canInitiateHandover: detail.canInitiateHandover === true,
  canConfirmHandover: detail.canConfirmHandover === true,
  readOnly: detail.readOnly === true,
  currentTeamCode: detail.currentTeamCode || '',
  currentShiftType: detail.currentShiftType || ''
})

const queryWorkOrders = async () => {
  loading.value = true
  try {
    const details = await getTodayWorkOrders()
    const orderList = (Array.isArray(details) ? details : []).map(normalizeOrderDetail)
    if (!lineInitialized && orderList.length > 0 && orderList[0].line) {
      selectedLine.value = orderList[0].line
      lineInitialized = true
    }

    const filteredList = orderList.filter(order => order.line === selectedLine.value)

    const sortedList = filteredList.sort((a, b) => {
      const aNumberText = String(a.number || '')
      const bNumberText = String(b.number || '')
      const aNumber = parseInt(aNumberText.match(/\d+/)?.[0]) || 0
      const bNumber = parseInt(bNumberText.match(/\d+/)?.[0]) || 0

      const aIsPremix = aNumberText.includes('预混柜')
      const bIsPremix = bNumberText.includes('预混柜')
      const aIsMixing = aNumberText.includes('混丝柜')
      const bIsMixing = bNumberText.includes('混丝柜')
      
      if (aIsPremix && !bIsPremix) return -1
      if (!aIsPremix && bIsPremix) return 1
      if (aIsMixing && !bIsMixing) return 1
      if (!aIsMixing && bIsMixing) return -1
      
      return aNumber - bNumber
    })

    workOrders.value = {
      total: sortedList.length,
      list: sortedList
    }
  } catch (error) {
    console.error('查询今日工单失败:', error)
    workOrders.value = { total: 0, list: [] }
    showToastMessage(error?.message || '工单查询失败', 'error')
  } finally {
    loading.value = false
  }
}

// 页面加载时执行查询
onMounted(() => {
  queryWorkOrders()
})
</script>

<style lang="scss" scoped>
.production-info-container {
  padding: 20rpx;
  background-color: #f8f8f8;
  min-height: 100vh;
}

.section-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #333;
  margin: 20rpx 0;
}

.total-count {
  font-size: 28rpx;
  font-weight: normal;
  color: #666;
  float: right;
}

.line-selector {
  background-color: #fff;
  padding: 20rpx;
  border-radius: 10rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.05);
}

.line-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 15rpx;
}

.line-btn {
  padding: 15rpx 30rpx;
  border: 1px solid #dcdfe6;
  border-radius: 6rpx;
  font-size: 28rpx;
  color: #606266;
  background-color: #fff;
  transition: all 0.3s;
  
  &:active {
    background-color: #f5f7fa;
  }
}

.line-btn.active {
  color: #fff;
  background-color: #409eff;
  border-color: #409eff;
}

.work-orders-container {
  background-color: #fff;
  padding: 20rpx;
  border-radius: 10rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.05);
}

.work-order-list {
  margin-top: 20rpx;
}

/* 工单项：适配有无按钮、有无备注的场景 */
.work-order-item {
  border: 1px solid #ebeef5;
  border-radius: 8rpx;
  margin-bottom: 20rpx;
  background-color: #fff;
  overflow: hidden;
  transition: box-shadow 0.3s;
  
  &:hover {
    box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.1);
  }
  
  /* 有三级验证按钮时，底部留空并添加边框 */
  &.has-verify-btn {
    padding-bottom: 0;
  }
  
  /* 有备注时，边框高亮 */
  &.has-remark {
    border-color: #f56c6c;
  }
}

/* 工单主体（包含内容+报警按钮） */
.order-body {
  display: flex;
  padding: 20rpx;
  position: relative;
  align-items: flex-start;
}

/* 工单编号：适配不同类型工单的颜色 */
.order-number {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32rpx;
  font-weight: bold;
  margin-right: 20rpx;
  flex-shrink: 0;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.1);
}

.order-content {
  flex: 1;
}

.order-row {
  display: flex;
  margin-bottom: 12rpx;
  align-items: center;
  font-size: 28rpx;
  
  &:last-child {
    margin-bottom: 0;
  }
}

.order-label {
  width: 120rpx;
  color: #606266;
  margin-right: 10rpx;
  flex-shrink: 0;
}

.order-value {
  flex: 1;
  color: #303133;
  word-break: break-all;
}

.important-value {
  font-size: 32rpx;
  font-weight: bold;
  color: #000;
}

/* 备注内容：默认隐藏，点击报警按钮显示 */
.remark-content {
  margin-top: 15rpx;
  padding-top: 15rpx;
  border-top: 1px dashed #ebeef5;
}

.remark-text-wrap {
  margin-bottom: 10rpx;
}

.remark-text {
  color: #f56c6c !important;
  font-weight: bold !important;
}

.images-content {
  margin-top: 10rpx;
}

.image-list {
  display: flex;
  flex-wrap: wrap;
  gap: 15rpx;
  margin-top: 10rpx;
}

.image-item {
  width: 160rpx;
  height: 160rpx;
  border-radius: 8rpx;
  overflow: hidden;
  border: 1px solid #ebeef5;
}

.remark-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.more-images-btn {
  width: 160rpx;
  height: 160rpx;
  border-radius: 8rpx;
  border: 1px solid #ebeef5;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #f5f7fa;
  color: #606266;
  font-size: 24rpx;
}

.collapse-images-btn {
  margin-top: 10rpx;
  padding: 8rpx 16rpx;
  background-color: #f5f7fa;
  color: #606266;
  font-size: 24rpx;
  border-radius: 4rpx;
  border: 1px solid #ebeef5;
  width: fit-content;
}

/* 报警按钮：有备注时显示 */
.alarm-btn {
  position: absolute;
  right: 20rpx;
  bottom: 20rpx;
  width: 60rpx;
  height: 60rpx;
  background-color: #f56c6c;
  color: #fff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32rpx;
  font-weight: bold;
  border: 2px solid #fff;
  box-shadow: 0 2rpx 8rpx rgba(245, 108, 108, 0.5);
  z-index: 10;
  transition: all 0.3s;
  cursor: pointer;
  
  &.clicked {
    background-color: #67c23a;
    box-shadow: 0 2rpx 8rpx rgba(103, 194, 58, 0.5);
  }
  
  &:active {
    transform: scale(0.95);
  }
}

/* 三级验证按钮：段长显示，适配不同工单高度 */
.three-level-verify-btn {
  width: 100%;
  padding: 20rpx 0;
  background-color: #1890ff;
  color: #fff;
  text-align: center;
  font-size: 32rpx;
  font-weight: 500;
  transition: background-color 0.3s;
  border-top: 1px solid #ebeef5;
  cursor: pointer;
  
  &:active {
    background-color: #096dd9;
  }
}

.handover-actions {
  display: flex;
  gap: 12rpx;
  padding: 16rpx 20rpx;
  border-top: 1px solid #ebeef5;
  background: #fafcff;
}

.handover-btn {
  flex: 1;
  padding: 16rpx 8rpx;
  border-radius: 6rpx;
  text-align: center;
  font-size: 26rpx;
  color: #fff;
}

.handover-btn--initiate {
  background: #409eff;
}

.handover-btn--confirm {
  background: #67c23a;
}

.handover-btn--reject {
  background: #f56c6c;
}

.loading,
.empty {
  text-align: center;
  padding: 60rpx 0;
  color: #909399;
  font-size: 28rpx;
}

.custom-toast {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 20rpx 40rpx;
  border-radius: 10rpx;
  background-color: rgba(0, 0, 0, 0.7);
  color: #fff;
  font-size: 28rpx;
  z-index: 9999;
  max-width: 80%;
  text-align: center;
}

.custom-toast.success {
  background-color: rgba(103, 194, 58, 0.7);
}

.custom-toast.error {
  background-color: rgba(245, 108, 108, 0.7);
}

.custom-toast.warning {
  background-color: rgba(230, 162, 60, 0.7);
}

/* 响应式适配：小屏设备优化 */
@media (max-width: 375px) {
  .order-row {
    font-size: 26rpx;
  }
  
  .order-label {
    width: 100rpx;
  }
  
  .important-value {
    font-size: 28rpx;
  }
  
  .order-number {
    width: 70rpx;
    height: 70rpx;
    font-size: 28rpx;
  }
  
  .image-item,
  .more-images-btn {
    width: 140rpx;
    height: 140rpx;
  }
}

/* 适配无备注、无图片的简洁场景 */
.work-order-item:not(.has-remark) .order-body {
  padding-bottom: 20rpx;
}

/* 适配有图片的场景 */
.work-order-item .image-list {
  margin-bottom: 10rpx;
}
</style>
