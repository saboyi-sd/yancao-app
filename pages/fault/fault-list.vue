<template>
  <view class="container">
	  
	  <!-- 分类选择 - 优化版本 -->
	<view class="tab-container">
	  <scroll-view 
		class="tab-scroll" 
		scroll-x 
		:show-scrollbar="false"
		:scroll-left="scrollLeft"
	  >
		<view class="tab-content">
		  <view 
			v-for="(tab, index) in tabList" 
			:key="tab.type"
			class="tab-item"
			:class="{ active: activeTab === tab.type }"
			@click="handleTabClick(tab, index)"
		  >
			<text class="tab-text">{{ tab.name }}</text>
			<view class="tab-indicator"></view>
		  </view>
		</view>
	  </scroll-view>
	  
	  <!-- 统计信息 -->
	  <view class="stats-info" v-if="showStats">
		<text class="stats-text">{{ scopeTitle }} · 共{{ totalCount }}条</text>
	  </view>
	</view>


    <!-- 下拉刷新 -->
    <scroll-view
      class="scroll-view"
      scroll-y
      @scrolltolower="onScrollToLower"
      :refresher-enabled="true"
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <!-- 列表内容 -->
      <view class="list-container">
        <!-- 空状态 -->
        <u-empty
          v-if="faultList.length === 0 && !loading"
          mode="list"
          :text="emptyText"
          marginTop="100"
        />

        <!-- 加载中状态 -->
        <u-loading-page v-if="loading && faultList.length === 0" :loading="true" />

        <!-- 故障列表项 -->
        <view
		  v-for="(item, index) in faultList"
		  :key="item.id"
		  class="fault-item"
		>
		  <u-cell-group>
			<u-cell
			  :title="formatLocation(item)"
			  :label="item.description"
			  :isLink="true"
			  @click="goToDetail(item)"  
			>
			  <template #value>
				<u-tag
				  :text="statusText(item.status)"
				  :type="statusType(item.status)"
				  size="mini"
				  :style="{ height: '24px' }"
				/>
			  </template>
			</u-cell>
			<view class="item-footer">
			  <text class="report-time">上报时间: {{ formatTime(item.reportTime) }}</text>
			  <text class="reporter">上报人: {{ item.reporterName || '未知' }}</text>
			</view>
			<view v-if="canReceiveItem(item)" class="item-actions">
			  <u-button
			    type="primary"
			    size="small"
			    :text="isQualityItem(item) ? '接收异常' : '接收报警'"
			    :loading="receivingId === item.id"
			    @click.stop="receiveItem(item)"
			  />
			</view>
		  </u-cell-group>
		</view>
        <!-- 上拉加载更多指示器 -->
        <u-loadmore
          v-if="faultList.length > 0"
          :status="loadStatus"
          :line="true"
          lineColor="#eee"
        />
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import {
  getFaultListByTypeApi,
  updateAdminStatusApi,
  updateFaultStatusApi
} from '@/api/fault.js'
import { refreshCurrentUserInfo } from '@/utils/auth'
import {
  isElectricianUser,
  isFaultAdmin,
  isFaultTeamLeader,
  isMechanicUser
} from '@/utils/faultPermission'

const userInfo = ref(uni.getStorageSync('userInfo') || {})
const isAdmin = computed(() => isFaultAdmin(userInfo.value))
const isTeamLeader = computed(() => isFaultTeamLeader(userInfo.value))
const isElectrician = computed(() => isElectricianUser(userInfo.value))
const isMechanic = computed(() => isMechanicUser(userInfo.value))

const scopeTitle = computed(() => {
  if (isAdmin.value) return '车间全部异常'
  const teamName = userInfo.value.classes || userInfo.value.className || userInfo.value.class
  if (isTeamLeader.value) return `${teamName || '本班'}异常`
  if (isElectrician.value) return '电气设备异常'
  if (isMechanic.value) return '机械设备异常'
  return '我的异常上报'
})

const faultList = ref([])
const currentPage = ref(1)
const pageSize = 10
const hasMore = ref(true)
const loading = ref(false)
const refreshing = ref(false)
const loadStatus = ref('loadmore')
const activeTab = ref('all')
const scrollLeft = ref(0)
const showStats = ref(true)
const totalCount = ref(0)
const receivingId = ref(null)
let firstShow = true

const tabList = computed(() => {
  const tabs = [{ name: '全部', type: 'all' }]
  tabs.push({ name: '设备异常', type: 'device' })
  if (!isElectrician.value && !isMechanic.value) {
    tabs.push({ name: '质量/生产异常', type: 'produce' })
  }
  return tabs
})

const emptyText = computed(() => {
  if (activeTab.value === 'all') return '暂无异常信息'
  const currentTab = tabList.value.find(tab => tab.type === activeTab.value)
  return `暂无${currentTab?.name || '异常信息'}`
})

onLoad(async () => {
  await refreshUserInfo()
  loadData(true)
})

onShow(() => {
  if (firstShow) {
    firstShow = false
    return
  }
  loadData(true)
})

const statusText = (status) => {
  const map = {
    reported: '待处理',
    acknowledged: '已接收',
    progress: '处理中',
    repaired: '已完成',
    cancelled: '已取消'
  }
  return map[status] || '未知状态'
}

const statusType = (status) => {
  const types = {
    reported: 'error',
    acknowledged: 'warning',
    progress: 'warning',
    repaired: 'success',
    cancelled: 'info'
  }
  return types[status] || 'info'
}

function formatTime(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${year}-${month}-${day} ${hours}:${minutes}`
}

async function refreshUserInfo() {
  try {
    const currentUser = await refreshCurrentUserInfo()
    if (currentUser) {
      userInfo.value = currentUser
    }
  } catch (err) {
    console.error('刷新当前用户信息失败:', err)
  }
}

function formatLocation(item) {
  const line = item.line ? `${item.line}线` : '线别未维护'
  const section = item.section || '岗位未维护'
  return `${line} - ${section}`
}

function isQualityItem(item) {
  const type = item.type || ''
  return type === 'produce' || type === 'quality' || type === 'production'
}

function canReceiveItem(item) {
  if (item.status !== 'reported') return false
  if (isAdmin.value) return true
  if (isQualityItem(item)) return isTeamLeader.value
  const type = item.type || ''
  return (isElectrician.value && type.includes('electrical'))
    || (isMechanic.value && type.includes('mechanical'))
}

function receiveItem(item) {
  if (receivingId.value) return
  const quality = isQualityItem(item)
  uni.showModal({
    content: `确定接收这条${quality ? '质量异常' : '设备异常'}吗？`,
    success: async (res) => {
      if (!res.confirm) return
      receivingId.value = item.id
      try {
        const request = {
          faultId: item.id,
          status: quality ? 'progress' : 'acknowledged'
        }
        if (quality) {
          await updateAdminStatusApi(request)
        } else {
          await updateFaultStatusApi(request)
        }
        uni.$u.toast('接收成功')
        await loadData(true)
      } catch (err) {
        console.error('接收异常失败:', err)
      } finally {
        receivingId.value = null
      }
    }
  })
}

function handleTabClick(tab, index) {
  activeTab.value = tab.type
  scrollLeft.value = Math.max(0, (index - 1) * 80)
  hasMore.value = true
  loadData(true)
}

async function loadData(isRefresh = false) {
  if (loading.value || (!isRefresh && !hasMore.value)) return

  loading.value = true
  if (isRefresh) {
    currentPage.value = 1
    refreshing.value = true
  } else {
    loadStatus.value = 'loading'
  }

  try {
    const res = await getFaultListByTypeApi({
      faultType: activeTab.value === 'all' ? '' : activeTab.value,
      pageNum: currentPage.value,
      pageSize
    })
    const rows = Array.isArray(res.list) ? res.list : []

    if (isRefresh) {
      faultList.value = rows
    } else {
      const existingIds = new Set(faultList.value.map(item => item.id))
      faultList.value = [
        ...faultList.value,
        ...rows.filter(item => !existingIds.has(item.id))
      ]
    }

    totalCount.value = Number(res.total) || 0
    hasMore.value = Boolean(res.hasNextPage) || currentPage.value < (Number(res.pages) || 0)
    loadStatus.value = hasMore.value ? 'loadmore' : 'nomore'
  } catch (err) {
    console.error('加载异常列表失败:', err)
    loadStatus.value = 'loadmore'
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

function onRefresh() {
  loadData(true)
}

function onScrollToLower() {
  if (hasMore.value && !loading.value) {
    currentPage.value += 1
    loadData()
  }
}

function goToDetail(item) {
  const type = item.type || ''
  if (type === 'produce' || type === 'quality' || type === 'production') {
    uni.navigateTo({
      url: `/pages/fault/fault-produce?id=${item.id}`
    })
    return
  }
  uni.navigateTo({
    url: `/pages/fault/fault-detail?id=${item.id}`
  })
}
</script>

<style lang="scss" scoped>
.container {
  min-height: 100vh;
  background-color: #f8f8f8;
}

/* 分类选择器样式优化 */
.tab-container {
  display: flex;
  align-items: center;
  background: #fff;
  padding: 10px 16px;
  border-bottom: 1px solid #f0f0f0;
  position: sticky;
  top: 0;
  z-index: 10;
}

.tab-scroll {
  flex: 1;
  white-space: nowrap;
  height: 44px;
}

.tab-content {
  display: inline-flex;
  align-items: center;
  height: 100%;
}

.tab-item {
  position: relative;
  padding: 0 16px;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.3s ease;
  
  &.active {
    .tab-text {
      color: #2979ff;
      font-weight: 600;
    }
    
    .tab-indicator {
      transform: scaleX(1);
      opacity: 1;
    }
  }
}

.tab-text {
  font-size: 15px;
  color: #606266;
  transition: color 0.3s ease;
}

.tab-indicator {
  position: absolute;
  bottom: 0;
  left: 16px;
  right: 16px;
  height: 3px;
  background: #2979ff;
  border-radius: 2px;
  transform: scaleX(0.8);
  opacity: 0;
  transition: all 0.3s ease;
}

.stats-info {
  margin-left: 12px;
  padding-left: 12px;
  border-left: 1px solid #e8e8e8;
  flex-shrink: 0;
}

.stats-text {
  font-size: 12px;
  color: #909399;
  white-space: nowrap;
}

.scroll-view {
  height: calc(100vh - 64px); // 调整高度适应新的tab容器
}

.list-container {
  padding: 10px;
}

.fault-item {
  background-color: #fff;
  border-radius: 8px;
  overflow: hidden;
  margin-bottom: 10px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
}

.item-footer {
  display: flex;
  justify-content: space-between;
  padding: 8px 16px 12px 16px;
  font-size: 12px;
  color: #999;
}

.item-actions {
  display: flex;
  justify-content: flex-end;
  padding: 0 16px 12px;
}

.item-actions :deep(.u-button) {
  width: 160rpx;
  margin: 0;
}

/* 覆盖 u-cell 的默认边距 */
::v-deep .u-cell__body {
  padding: 12px 16px;
}

/* 响应式调整 */
@media (max-width: 375px) {
  .tab-item {
    padding: 0 12px;
  }
  
  .tab-text {
    font-size: 14px;
  }
}
</style>
