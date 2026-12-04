<template>
  <view class="container">
    <scroll-view :enable-flex="true" style="height: 100%;">
      <!-- 审批状态筛选 -->
      <view class="filter-bar">
        <u-tabs
          v-model="activeStatus"
          :list="statusList"
          active-color="#007AFF"
          :is-scroll="false"
          @change="onStatusChange"
        />
      </view>

      <!-- 请假申请列表 -->
      <view class="list-container">
        <u-empty
          v-if="loading"
          text="加载中..."
        />
        <u-empty
          v-else-if="leaveList.length === 0"
          text="暂无请假申请"
        />
        <view
          v-for="item in leaveList"
          :key="item.id"
          class="leave-item"
          @click="viewDetail(item)"
        >
          <view class="item-header">
            <view class="user-info">
              <text class="user-name">{{ item.userName }}</text>
              <text class="leave-type">{{ getLeaveTypeText(item.leaveType) }}</text>
            </view>
          </view>
          <view class="item-content">
            <text class="leave-time">{{ item.startTime }} 至 {{ item.endTime }}</text>
            <text class="leave-reason">{{ item.reason }}</text>
          </view>
          <view class="item-footer">
            <text class="apply-time">申请时间：{{ item.createTime }}</text>
            <view class="action-buttons" v-if="item.status === 'PENDING'">
              <u-button
                size="small"
                type="default"
                text="拒绝"
                @click.stop="handleReject(item)"
              />
              <u-button
                size="small"
                type="primary"
                text="批准"
                @click.stop="handleApprove(item)"
              />
            </view>
          </view>
        </view>
      </view>

      <!-- 加载更多 -->
      <u-loadmore
        v-if="leaveList.length > 0"
        :status="loadStatus"
        :loading-text="'加载中...'"
        :nomore-text="'没有更多了'"
        @loadmore="loadMore"
      />
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { getTeamLeaveList, approveLeave, rejectLeave } from '@/api/leave';

const activeStatus = ref('PENDING');
const leaveList = ref([]);
const loading = ref(true);
const loadStatus = ref('loading');
const pageSize = ref(10);
const hasMore = ref(true);

// 状态列表
const statusList = [
  { name: '待审批', value: 'PENDING' },
  { name: '已批准', value: 'APPROVED' },
  { name: '已拒绝', value: 'REJECTED' }
];

// 请假类型文本映射
const leaveTypeMap = {
  'personal': '事假',
  'sick': '病假',
  'bereavement': '丧假',
  'marriage': '婚假',
  'other': '其他'
};

// 状态文本映射
const statusMap = {
  'pending': '待审批',
  'approved': '已批准',
  'rejected': '已拒绝'
};

onMounted(() => {
  loadLeaveList(true);
});

// 加载请假列表
async function loadLeaveList(isRefresh = false) {
  if (isRefresh) {
    leaveList.value = [];
    hasMore.value = true;
  }

  if (!hasMore.value) {
    loadStatus.value = 'nomore';
    return;
  }

  loading.value = true;
  
  try {
    const params = {
      status: activeStatus.value,
      groupName: uni.getStorageSync('userInfo').className,
    };
    console.log(params);
    const result = await getTeamLeaveList(params);
    console.log('获取班组请假列表:', result);
    
    if (result && result.length > 0) {
      if (isRefresh) {
        leaveList.value = result;
      } else {
        leaveList.value = [...leaveList.value, ...result];
      }
      
      currentPage.value++;
      hasMore.value = leaveList.value.length < result.total;
      loadStatus.value = hasMore.value ? 'loading' : 'nomore';
    } else {
      loadStatus.value = 'nomore';
    }
  } catch (error) {
    console.error('获取请假列表失败:', error);
    uni.$u.toast('获取请假列表失败');
  } finally {
    loading.value = false;
  }
}

// 状态变化处理
function onStatusChange(value) {
  activeStatus.value = value.value;
  loadLeaveList(true);
}

// 加载更多
function loadMore() {
  if (!loading.value && hasMore.value) {
    loadLeaveList(false);
  }
}

// 查看详情
function viewDetail(item) {
  uni.navigateTo({
    url: `/pages/leave/leave-detail?id=${item.id}`
  });
}

// 批准请假
async function handleApprove(item) {
  try {
    await approveLeave({
      id: item.id,
      approverId: uni.getStorageSync('userId'),
      approveRemark: '同意请假'
    });
    
    uni.$u.toast('批准成功');
    // 刷新列表
    loadLeaveList(true);
  } catch (error) {
    console.error('批准失败:', error);
    uni.$u.toast('批准失败，请重试');
  }
}

// 拒绝请假
async function handleReject(item) {
  try {
    await rejectLeave({
      id: item.id,
      approverId: uni.getStorageSync('userId'),
      rejectRemark: '拒绝请假'
    });
    
    uni.$u.toast('拒绝成功');
    // 刷新列表
    loadLeaveList(true);
  } catch (error) {
    console.error('拒绝失败:', error);
    uni.$u.toast('拒绝失败，请重试');
  }
}

// 获取请假类型文本
function getLeaveTypeText(typeStr) {
  const types = typeStr.split(',');
  return types.map(type => leaveTypeMap[type] || type).join('、');
}

// 获取状态文本
function getStatusText(status) {
  return statusMap[status] || status;
}
</script>

<style lang="scss" scoped>
.container {
  min-height: 100vh;
  background-color: #f8f8f8;
}

.filter-bar {
  background-color: #fff;
  margin-bottom: 10px;
}

.list-container {
  padding: 0 16px;
}

.leave-item {
  background-color: #fff;
  border-radius: 8px;
  padding: 16px;
  margin-bottom: 12px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.item-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.user-info {
  display: flex;
  align-items: center;
}

.user-name {
  font-size: 16px;
  font-weight: 500;
  margin-right: 12px;
}

.leave-type {
  font-size: 14px;
  color: #666;
  background-color: #f0f0f0;
  padding: 2px 8px;
  border-radius: 12px;
}

.status-tag {
  font-size: 12px;
  padding: 4px 8px;
  border-radius: 12px;
}

.status-pending {
  background-color: #fff3cd;
  color: #856404;
}

.status-approved {
  background-color: #d4edda;
  color: #155724;
}

.status-rejected {
  background-color: #f8d7da;
  color: #721c24;
}

.item-content {
  margin-bottom: 12px;
}

.leave-time {
  display: block;
  font-size: 14px;
  color: #666;
  margin-bottom: 8px;
}

.leave-reason {
  display: block;
  font-size: 14px;
  color: #333;
  line-height: 1.4;
}

.item-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.apply-time {
  font-size: 12px;
  color: #999;
}

.action-buttons {
  display: flex;
  gap: 8px;
}
</style>