<template>
  <view class="position-verification-container">
    <!-- 工单信息展示区域 -->
    <view class="work-order-info-card">
      <view class="order-info-content">
        <view class="info-row">
          <view class="info-label">批次号</view>
          <view class="info-value">{{ orderInfo.batchNo }}</view>
        </view>
        <view class="info-row">
          <view class="info-label">产品名称</view>
          <view class="info-value">{{ orderInfo.brand }}</view>
        </view>
      </view>
    </view>

    <!-- 页面主体内容 -->
    <u-card class="main-content-card" :border="false" shadow>
      <template #title>
        <view class="section-title">岗位验证</view>
      </template>
      <template #body>
        <!-- 岗位列表展示 -->
        <view class="position-list">
          <view 
            class="position-item" 
            v-for="(position, index) in positions" 
            :key="index"
            @click="handleNavigate(position)"
          >
            <!-- 第一行：名称 + 动态进度文本（分子=数据库data_count，分母=岗位自定义totalCount） -->
            <view class="item-row first-row">
              <view class="item-name">{{ position.name }}</view>
              <!-- 进度文本：当data_count === totalCount时变绿 -->
              <view 
                :class="['position-status', 
                  position.hasCurrentBatchStatus ? 'verified' : 'unverified',
                  position.verificationStatus === 'COMPLETED' || position.dataCount >= position.totalCount
                    ? 'completed-green'
                    : ''
                ]"
              >
                {{ getVerificationProgress(position) }}
              </view>
            </view>

            <!-- 第二行：审批状态与内容点进度分开显示 -->
            <view class="item-row second-row">
              <text class="approval-label">审批状态</text>
              <view :class="['approval-status', approvalStatusClass(position)]">
                {{ getApprovalStatusText(position) }}
              </view>
            </view>
          </view>
        </view>
      </template>
    </u-card>
    <u-toast ref="uToast" />
  </view>
</template>

<script setup>
import { reactive } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { getWorkOrderDetail, getWorkOrderDetailByBatch } from '@/api/production.js'

const orderInfo = reactive({
  id: '',
  batchNo: '',
  brand: '',
  line: '',
  yield: '',
  remark: '',
  number: ''
})

const positions = reactive([])

const statusStepMap = {
  PENDING: 0,
  OPERATOR_SUBMITTED: 1,
  SECTION_APPROVED: 2,
  FOLLOWER_VERIFIED: 3,
  COMPLETED: 4,
  EXCEPTION: 0
}

const getVerificationProgress = (position) => {
  const dataCount = Number(position.dataCount || 0)
  const totalCount = Number(position.totalCount || 0)
  const suffix = dataCount <= 0
    ? '未上传'
    : dataCount >= totalCount
      ? '内容已齐'
      : '已上传'
  return `${dataCount}/${totalCount} ${suffix}`
}

const getApprovalStatusText = (position) => {
  const statusMap = {
    PENDING: '待提交内容',
    OPERATOR_SUBMITTED: '待段长验证',
    SECTION_APPROVED: '待跟班验证',
    FOLLOWER_VERIFIED: '待车间验证',
    COMPLETED: '验证完成',
    EXCEPTION: '验证异常'
  }
  return statusMap[position.verificationStatus] || '待提交内容'
}

const approvalStatusClass = (position) => ({
  completed: position.verificationStatus === 'COMPLETED',
  exception: position.verificationStatus === 'EXCEPTION',
  pending: !position.verificationStatus || position.verificationStatus === 'PENDING'
})

const handleNavigate = (position) => {
  const app = getApp()
  if (app && app.globalData) {
    app.globalData.currentOrder = { ...orderInfo }
  }
  const query = `id=${encodeURIComponent(orderInfo.id)}&batchNo=${encodeURIComponent(orderInfo.batchNo)}` +
    `&brand=${encodeURIComponent(orderInfo.brand || '')}&number=${encodeURIComponent(orderInfo.number || '')}` +
    `&yield=${encodeURIComponent(orderInfo.yield || '')}&taskId=${encodeURIComponent(position.taskId || '')}`
  uni.navigateTo({
    url: `${position.path}?${query}`
  })
}

const loadOrder = async (options = {}) => {
  orderInfo.id = options.id ? decodeURIComponent(options.id) : ''
  orderInfo.batchNo = options.batchNo ? decodeURIComponent(options.batchNo) : ''
  orderInfo.brand = options.brand ? decodeURIComponent(options.brand) : ''
  orderInfo.number = options.number ? decodeURIComponent(options.number) : ''
  orderInfo.yield = options.yield ? decodeURIComponent(options.yield) : ''
  if (!orderInfo.id) {
    const globalOrder = getApp()?.globalData?.currentOrder
    if (globalOrder?.id) {
      orderInfo.id = String(globalOrder.id)
      orderInfo.batchNo = globalOrder.batchNo || orderInfo.batchNo
      orderInfo.brand = globalOrder.brand || orderInfo.brand
      orderInfo.number = globalOrder.number || orderInfo.number
      orderInfo.yield = globalOrder.yield || orderInfo.yield
    }
  }
  if (!orderInfo.id && !orderInfo.batchNo) {
    uni.showToast({ title: '工单参数缺失，请返回后重新进入', icon: 'none' })
    return
  }
  const detail = orderInfo.id
    ? await getWorkOrderDetail(orderInfo.id)
    : await getWorkOrderDetailByBatch(orderInfo.batchNo)
  if (detail?.order) {
    Object.assign(orderInfo, detail.order)
    orderInfo.id = String(detail.order.id || orderInfo.id)
  }
  positions.splice(0, positions.length)
  ;(detail?.tasks || []).forEach(task => {
    positions.push({
      taskId: task.id,
      name: task.segmentName,
      pagePath: task.pagePath,
      path: task.pagePath,
      verificationStatus: task.status || 'PENDING',
      currentStep: statusStepMap[task.status] || 0,
      hasCurrentBatchStatus: task.status !== 'PENDING',
      totalCount: task.requiredCount || 1,
      dataCount: task.dataCount || 0
    })
  })
}

onLoad((options) => {
  loadOrder(options || {}).catch(error => {
    console.error('查询工单验证状态失败:', error)
    uni.showToast({ title: error?.message || '查询失败', icon: 'none' })
  })
})
</script>

<style lang="scss" scoped>
.position-verification-container {
  padding: 20rpx;
  background-color: #f5f5f5;
  min-height: 100vh;
}

.work-order-info-card {
  margin-bottom: 30rpx;
  border-radius: 12rpx;
  border: 1px solid #e0e0e0;
  padding: 20rpx;
  background-color: #ffffff;
}

.order-info-content {
  flex: 1;
}

.info-row {
  display: flex;
  justify-content: space-between;
  padding: 10rpx 0;
  font-size: 28rpx;
}

.info-label {
  color: #606266;
}

.info-value {
  color: #303133;
  font-weight: 500;
}

.main-content-card {
  border-radius: 12rpx;
  overflow: hidden;
  margin-bottom: 30rpx;
}

.section-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #303133;
  padding-bottom: 20rpx;
  border-bottom: 2rpx solid #ebeef5;
}

.position-list {
  display: flex;
  flex-direction: column;
  gap: 30rpx;
  width: 100%;
  padding: 20rpx 0;
}

.position-item {
  background-color: #ffffff;
  border-radius: 12rpx;
  padding: 20rpx 30rpx;
  box-shadow: 0 2rpx 10rpx rgba(0, 0, 0, 0.05);
  border: 1px solid #e0e0e0;
  display: flex;
  flex-direction: column;
  transition: all 0.3s ease;
  position: relative;
  overflow: hidden;
}

.position-item::after {
  content: '>';
  position: absolute;
  right: 30rpx;
  top: 25rpx;
  color: #c0c4cc;
  font-size: 32rpx;
}

.position-item:active {
  background-color: #f5f5f5;
  transform: scale(0.98);
}

.item-row {
  display: flex;
  align-items: center;
}

.first-row {
  justify-content: space-between;
  margin-bottom: 15rpx;
}

.second-row {
  justify-content: space-between;
  gap: 20rpx;
  padding-top: 12rpx;
}

.item-name {
  font-size: 32rpx;
  font-weight: 500;
  color: #303133;
}

.approval-label {
  color: #909399;
  font-size: 24rpx;
}

.approval-status {
  padding: 6rpx 16rpx;
  border-radius: 16rpx;
  font-size: 23rpx;
  background-color: #f4f4f5;
  color: #909399;
}

.approval-status.pending {
  background-color: #f4f4f5;
  color: #909399;
}

.approval-status.completed {
  background-color: #f0f9eb;
  color: #67c23a;
}

.approval-status.exception {
  background-color: #fef0f0;
  color: #f56c6c;
}

/* 岗位状态样式 */
.position-status {
  padding: 6rpx 20rpx;
  border-radius: 20rpx;
  font-size: 24rpx;
  font-weight: bold;
  transition: all 0.3s ease;
}
.unverified {
  background-color: #fef0f0;
  color: #f56c6c;
}
.verified {
  background-color: #e8f4f8;
  color: #4299e1;
}
.completed-green {
  background-color: #f0f9eb;
  color: #67c23a;
}

/* 4级验证样式 */
.verification-levels {
  display: flex;
  gap: 15rpx;
  align-items: center;
  flex-wrap: wrap;
}

.verification-level {
  flex: 1;
  min-width: 80rpx;
  text-align: center;
}

.level-number {
  font-size: 22rpx;
  padding: 4rpx 8rpx;
  border-radius: 15rpx;
  background-color: rgba(204, 204, 204, 0.1);
  color: #666;
  border: 1px solid rgba(204, 204, 204, 0.3);
  display: inline-block;
  width: 100%;
  box-sizing: border-box;
  transition: all 0.3s ease;
}

.level-number.completed {
  background-color: rgba(82, 196, 26, 0.1);
  color: #52c41a;
  border: 1px solid rgba(82, 196, 26, 0.3);
}
</style>
