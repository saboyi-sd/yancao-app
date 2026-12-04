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
              <text class="leave-type">
                {{ getLeaveTypeText(item.leaveType) }} · {{ getShiftText(item.leaveShiftType) }}
              </text>
            </view>
          </view>
          <view class="item-content">
            <text class="leave-time">{{ item.startTime }} 至 {{ item.endTime }}</text>
            <text class="leave-reason">{{ item.remark || '无备注' }}</text>
          </view>
          <view class="item-footer">
            <text class="apply-time">申请时间：{{ item.createTime }}</text>
            <view class="action-buttons" v-if="activeStatus === 'PENDING'">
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
import { ref, onMounted } from 'vue'
import { approveGroupLeave, getTeamLeaveList } from '@/api/leave'

const activeStatus = ref('PENDING');
const leaveList = ref([]);
const loading = ref(true);
const loadStatus = ref('loading');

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
  'tanqin': '探亲假',
  'annual': '年假',
  'compensatory': '调休',
  'huli': '护理假',
  'gongshang': '工伤假',
  'other': '其他'
};

// 状态文本映射
const statusMap = {
  'APPLYING': '待审批',
  'APPROVED': '已批准',
  'REJECTED': '已拒绝',
  'CANCELLED': '已取消'
};

onMounted(() => {
  loadLeaveList(true);
});

// 加载请假列表
async function loadLeaveList(isRefresh = false) {
  loading.value = true;
  
  try {
    const params = {
      status: activeStatus.value
    };
    const result = await getTeamLeaveList(params);
    leaveList.value = Array.isArray(result) ? result : [];
    loadStatus.value = 'nomore';
  } catch (error) {
    // 请求封装已经统一显示错误信息。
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
  loadStatus.value = 'nomore';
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
    await approveGroupLeave(item.id, {
      approveStatus: 'APPROVED',
      approveOpinion: '同意请假'
    });
    uni.$u.toast('批准成功');
    loadLeaveList(true);
  } catch (error) {
    // 请求封装已经统一显示错误信息。
  }
}

// 拒绝请假
async function handleReject(item) {
  try {
    await approveGroupLeave(item.id, {
      approveStatus: 'REJECTED',
      approveOpinion: '不同意请假'
    });
    uni.$u.toast('拒绝成功');
    loadLeaveList(true);
  } catch (error) {
    // 请求封装已经统一显示错误信息。
  }
}

// 获取请假类型文本
function getLeaveTypeText(typeStr) {
  const types = String(typeStr || '').split(',');
  return types.map(type => leaveTypeMap[type] || type).join('、');
}

function getShiftText(shiftType) {
  return { DAY: '白班', MID: '中班', NIGHT: '夜班' }[shiftType] || ''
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
